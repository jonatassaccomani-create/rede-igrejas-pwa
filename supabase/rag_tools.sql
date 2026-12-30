-- ============================================================================
-- Funções SQL Determinísticas para Tool Calling do Assistente (RAG Híbrido)
-- Todas usam SECURITY INVOKER para respeitar estritamente o RLS por church_id.
-- O LLM NUNCA deve somar ou calcular números de cabeça; sempre usar estas RPCs.
-- Executar após supabase/schema.sql
-- ============================================================================

-- 1. Resumo consolidado do período (somas determinísticas)
CREATE OR REPLACE FUNCTION public.get_period_summary(
  p_period_type    public.report_period_type DEFAULT 'semestral',
  p_reference_date DATE DEFAULT DATE '2026-07-01'
)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH visible_churches AS (
    SELECT id FROM public.churches WHERE status = 'active'
  ),
  visible_reports AS (
    SELECT r.*
    FROM public.church_reports r
    JOIN visible_churches vc ON vc.id = r.church_id
    WHERE r.period_type = p_period_type
      AND r.reference_date = p_reference_date
      AND r.status IN ('submitted', 'reviewed')
  )
  SELECT jsonb_build_object(
    'period_type', p_period_type,
    'reference_date', p_reference_date,
    'total_churches', (SELECT count(*) FROM visible_churches),
    'submitted_count', (SELECT count(*) FROM visible_reports),
    'pending_count', (SELECT count(*) FROM visible_churches) - (SELECT count(*) FROM visible_reports),
    'members_total', COALESCE((SELECT sum(members_count) FROM visible_reports), 0),
    'regular_attendees_total', COALESCE((SELECT sum(regular_attendees_count) FROM visible_reports), 0),
    'adult_cells_total', COALESCE((SELECT sum(adult_cells_count) FROM visible_reports), 0),
    'youth_cells_total', COALESCE((SELECT sum(youth_cells_count) FROM visible_reports), 0),
    'total_cells', COALESCE((SELECT sum(adult_cells_count + youth_cells_count) FROM visible_reports), 0),
    'children_total', COALESCE((SELECT sum(children_count) FROM visible_reports), 0),
    'members_left_total', COALESCE((SELECT sum(members_left_count) FROM visible_reports), 0),
    'encounter_participants_total', COALESCE((SELECT sum(encounter_participants_count) FROM visible_reports), 0),
    'baptisms_total', COALESCE((SELECT sum(baptisms_count) FROM visible_reports), 0),
    'maturity_graduates_total', COALESCE((SELECT sum(maturity_graduates_count) FROM visible_reports), 0),
    'ctl_graduates_total', COALESCE((SELECT sum(ctl_graduates_count) FROM visible_reports), 0),
    'goal_cells_total', COALESCE((SELECT sum(goal_cells) FROM visible_reports), 0),
    'goal_children_total', COALESCE((SELECT sum(goal_children) FROM visible_reports), 0),
    'goal_encounters_total', COALESCE((SELECT sum(goal_encounters) FROM visible_reports), 0),
    'goal_members_total', COALESCE((SELECT sum(goal_members) FROM visible_reports), 0),
    'goal_baptisms_total', COALESCE((SELECT sum(goal_baptisms) FROM visible_reports), 0)
  );
$$;

-- 2. Lista determinística de igrejas com relatório pendente no período
CREATE OR REPLACE FUNCTION public.list_missing_reports(
  p_period_type    public.report_period_type DEFAULT 'semestral',
  p_reference_date DATE DEFAULT DATE '2026-07-01'
)
RETURNS TABLE (
  church_id   UUID,
  church_name TEXT,
  city        TEXT,
  pastor_name TEXT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    c.id AS church_id,
    c.name AS church_name,
    c.city,
    c.pastor_name
  FROM public.churches c
  WHERE c.status = 'active'
    AND NOT EXISTS (
      SELECT 1
      FROM public.church_reports r
      WHERE r.church_id = c.id
        AND r.period_type = p_period_type
        AND r.reference_date = p_reference_date
        AND r.status IN ('submitted', 'reviewed')
    )
  ORDER BY c.name ASC;
$$;

-- 3. Comparativo determinístico de saúde por igreja (atual x período anterior)
CREATE OR REPLACE FUNCTION public.compare_church_health(
  p_period_type    public.report_period_type DEFAULT 'semestral',
  p_reference_date DATE DEFAULT DATE '2026-07-01',
  p_previous_date  DATE DEFAULT DATE '2026-01-01'
)
RETURNS TABLE (
  church_id              UUID,
  church_name            TEXT,
  submitted              BOOLEAN,
  members_current        INTEGER,
  members_previous       INTEGER,
  members_delta_pct      NUMERIC(6, 2),
  fas_current            INTEGER,
  fas_previous           INTEGER,
  fas_delta_pct          NUMERIC(6, 2),
  members_left_current   INTEGER,
  churn_rate_pct         NUMERIC(6, 2),
  health_level           TEXT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH curr AS (
    SELECT * FROM public.church_reports
    WHERE period_type = p_period_type
      AND reference_date = p_reference_date
      AND status IN ('submitted', 'reviewed')
  ),
  prev AS (
    SELECT * FROM public.church_reports
    WHERE period_type = p_period_type
      AND reference_date = p_previous_date
      AND status IN ('submitted', 'reviewed')
  )
  SELECT
    c.id AS church_id,
    c.name AS church_name,
    (cr.id IS NOT NULL) AS submitted,
    COALESCE(cr.members_count, 0) AS members_current,
    COALESCE(pr.members_count, 0) AS members_previous,
    CASE
      WHEN cr.id IS NOT NULL AND pr.members_count > 0
        THEN ROUND(((cr.members_count - pr.members_count)::numeric / pr.members_count) * 100, 2)
      ELSE NULL
    END AS members_delta_pct,
    COALESCE(cr.regular_attendees_count, 0) AS fas_current,
    COALESCE(pr.regular_attendees_count, 0) AS fas_previous,
    CASE
      WHEN cr.id IS NOT NULL AND pr.regular_attendees_count > 0
        THEN ROUND(((cr.regular_attendees_count - pr.regular_attendees_count)::numeric / pr.regular_attendees_count) * 100, 2)
      ELSE NULL
    END AS fas_delta_pct,
    COALESCE(cr.members_left_count, 0) AS members_left_current,
    CASE
      WHEN cr.id IS NOT NULL AND cr.members_count > 0
        THEN ROUND((cr.members_left_count::numeric / cr.members_count) * 100, 2)
      ELSE NULL
    END AS churn_rate_pct,
    CASE
      WHEN cr.id IS NULL THEN 'red'
      WHEN cr.members_count > 0 AND (cr.members_left_count::numeric / cr.members_count) > 0.15 THEN 'red'
      WHEN pr.members_count > 0 AND ((cr.members_count - pr.members_count)::numeric / pr.members_count) < -0.15 THEN 'red'
      WHEN pr.regular_attendees_count > 0 AND ((cr.regular_attendees_count - pr.regular_attendees_count)::numeric / pr.regular_attendees_count) < -0.15 THEN 'red'
      WHEN cr.members_count > 0 AND (cr.members_left_count::numeric / cr.members_count) > 0.08 THEN 'yellow'
      WHEN cr.encounter_type = 'none' AND cr.baptisms_count = 0 THEN 'yellow'
      WHEN cr.maturity_status = 'in_progress' OR cr.ctl_status = 'in_progress' THEN 'yellow'
      ELSE 'green'
    END AS health_level
  FROM public.churches c
  LEFT JOIN curr cr ON cr.church_id = c.id
  LEFT JOIN prev pr ON pr.church_id = c.id
  WHERE c.status = 'active'
  ORDER BY c.name ASC;
$$;

GRANT EXECUTE ON FUNCTION public.get_period_summary(public.report_period_type, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.list_missing_reports(public.report_period_type, DATE) TO authenticated;
GRANT EXECUTE ON FUNCTION public.compare_church_health(public.report_period_type, DATE, DATE) TO authenticated;
