-- ============================================================================
-- Schema Inicial — Gestão de Relatórios da Rede de Igrejas (Alinhado ao PDF Real)
-- Backend: Supabase (PostgreSQL + Auth + Storage + pgvector)
-- Suporta relatórios SEMESTRAIS (modelo atual da planilha) e MENSAIS (opcional).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================================
-- 1. Tipos Enumerados (Enums)
-- ============================================================================

DO $$ BEGIN
  CREATE TYPE public.church_status AS ENUM ('active', 'inactive', 'planting');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('admin', 'pastor');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.report_period_type AS ENUM ('semestral', 'mensal');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.report_status AS ENUM ('draft', 'submitted', 'reviewed');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.encounter_type AS ENUM (
    'none',
    'casa_de_milagres',
    'encontro_com_deus',
    'outro'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.course_status AS ENUM ('completed', 'in_progress', 'not_held');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.document_category AS ENUM ('biblia', 'estudo', 'musica', 'ata');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- ============================================================================
-- 2. Tabelas Principais
-- ============================================================================

-- 2.1 Igrejas (central e congregações filiais)
CREATE TABLE IF NOT EXISTS public.churches (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name           TEXT NOT NULL UNIQUE,
  city           TEXT NOT NULL,
  pastor_name    TEXT NOT NULL DEFAULT '',
  status         public.church_status NOT NULL DEFAULT 'active',
  is_central     BOOLEAN NOT NULL DEFAULT FALSE,
  contact_email  TEXT,
  contact_phone  TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Garante que exista no máximo uma igreja marcada como central
CREATE UNIQUE INDEX IF NOT EXISTS idx_churches_single_central
  ON public.churches (is_central)
  WHERE is_central = TRUE;

-- 2.2 Perfis de Usuário (vinculados ao auth.users do Supabase)
CREATE TABLE IF NOT EXISTS public.profiles (
  id          UUID PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email       TEXT NOT NULL UNIQUE,
  full_name   TEXT NOT NULL,
  role        public.user_role NOT NULL DEFAULT 'pastor',
  church_id   UUID REFERENCES public.churches (id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT chk_pastor_has_church CHECK (role = 'admin' OR church_id IS NOT NULL)
);

-- 2.3 Relatórios da Igreja (espelha 100% as colunas da planilha enviada em PDF)
CREATE TABLE IF NOT EXISTS public.church_reports (
  id                           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  church_id                    UUID NOT NULL REFERENCES public.churches (id) ON DELETE CASCADE,

  -- Identificação do período
  -- Ex. semestral: period_type='semestral', reference_date='2026-01-01', period_label='1º Semestre 2026'
  -- Ex. mensal:    period_type='mensal',    reference_date='2026-12-01', period_label='Dezembro/2026'
  period_type                  public.report_period_type NOT NULL DEFAULT 'semestral',
  reference_date               DATE NOT NULL,
  period_label                 TEXT NOT NULL,
  target_period_label          TEXT, -- ex.: '2º Semestre 2026'

  -- Bloco 1: Membresia, Frequência e Células
  members_count                INTEGER NOT NULL DEFAULT 0 CHECK (members_count >= 0),           -- Total de membros (adultos e jovens)
  regular_attendees_count      INTEGER NOT NULL DEFAULT 0 CHECK (regular_attendees_count >= 0), -- Total FA's (Frequentadores Assíduos)
  adult_cells_count            INTEGER NOT NULL DEFAULT 0 CHECK (adult_cells_count >= 0),       -- Total de células de adultos
  youth_cells_count            INTEGER NOT NULL DEFAULT 0 CHECK (youth_cells_count >= 0),       -- Total de células de jovens
  children_count               INTEGER NOT NULL DEFAULT 0 CHECK (children_count >= 0),          -- Total de crianças
  members_left_count           INTEGER NOT NULL DEFAULT 0 CHECK (members_left_count >= 0),      -- Desligados do rol (perdidos)

  -- Bloco 2: Encontros e Batismos
  encounter_type               public.encounter_type NOT NULL DEFAULT 'none',
  encounter_participants_count INTEGER NOT NULL DEFAULT 0 CHECK (encounter_participants_count >= 0),
  baptisms_count               INTEGER NOT NULL DEFAULT 0 CHECK (baptisms_count >= 0),

  -- Bloco 3: Capacitação (evita texto livre em campo numérico!)
  maturity_status              public.course_status NOT NULL DEFAULT 'not_held',
  maturity_graduates_count     INTEGER NOT NULL DEFAULT 0 CHECK (maturity_graduates_count >= 0),
  ctl_status                   public.course_status NOT NULL DEFAULT 'not_held',
  ctl_graduates_count          INTEGER NOT NULL DEFAULT 0 CHECK (ctl_graduates_count >= 0),

  -- Bloco 4: Alvos para o próximo período
  goal_cells                   INTEGER NOT NULL DEFAULT 0 CHECK (goal_cells >= 0),
  goal_cells_note              TEXT, -- ex.: 'Sem multiplicação neste semestre'
  goal_children                INTEGER NOT NULL DEFAULT 0 CHECK (goal_children >= 0),
  goal_encounters              INTEGER NOT NULL DEFAULT 0 CHECK (goal_encounters >= 0),
  goal_members                 INTEGER NOT NULL DEFAULT 0 CHECK (goal_members >= 0),
  goal_baptisms                INTEGER NOT NULL DEFAULT 0 CHECK (goal_baptisms >= 0),

  -- Bloco 5: Cuidado pastoral e observações (opcional, usado também pelo Assistente RAG)
  prayer_requests              TEXT,
  notes                        TEXT,

  -- Metadados de envio
  status                       public.report_status NOT NULL DEFAULT 'submitted',
  submitted_at                 TIMESTAMPTZ,
  created_by                   UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at                   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                   TIMESTAMPTZ NOT NULL DEFAULT now(),

  CONSTRAINT chk_reference_date_first_day
    CHECK (reference_date = date_trunc('month', reference_date)::date),
  CONSTRAINT uq_church_reports_church_period
    UNIQUE (church_id, period_type, reference_date)
);

CREATE INDEX IF NOT EXISTS idx_church_reports_period
  ON public.church_reports (period_type, reference_date DESC);

CREATE INDEX IF NOT EXISTS idx_church_reports_church_period
  ON public.church_reports (church_id, reference_date DESC);

-- 2.4 Documentos de Conhecimento para RAG Híbrido (Bíblia, Estudos, Músicas, Atas)
CREATE TABLE IF NOT EXISTS public.knowledge_documents (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title          TEXT NOT NULL,
  category       public.document_category NOT NULL,
  file_path      TEXT NOT NULL,
  content_chunk  TEXT NOT NULL,
  chunk_index    INTEGER NOT NULL DEFAULT 0 CHECK (chunk_index >= 0),
  church_id      UUID REFERENCES public.churches (id) ON DELETE CASCADE, -- NULL = compartilhado com toda a rede
  metadata       JSONB NOT NULL DEFAULT '{}'::jsonb,
  embedding      vector(768),
  uploaded_by    UUID REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_documents_category
  ON public.knowledge_documents (category);

CREATE INDEX IF NOT EXISTS idx_knowledge_documents_church_id
  ON public.knowledge_documents (church_id);

CREATE INDEX IF NOT EXISTS idx_knowledge_documents_embedding_hnsw
  ON public.knowledge_documents
  USING hnsw (embedding vector_cosine_ops);

-- ============================================================================
-- 3. Triggers de Atualização (updated_at) e Integridade
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_churches_updated_at ON public.churches;
CREATE TRIGGER trg_churches_updated_at
  BEFORE UPDATE ON public.churches
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_church_reports_updated_at ON public.church_reports;
CREATE TRIGGER trg_church_reports_updated_at
  BEFORE UPDATE ON public.church_reports
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

CREATE OR REPLACE FUNCTION public.handle_report_submitted_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status = 'submitted' AND NEW.submitted_at IS NULL THEN
    NEW.submitted_at = now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_church_reports_submitted_at ON public.church_reports;
CREATE TRIGGER trg_church_reports_submitted_at
  BEFORE INSERT OR UPDATE ON public.church_reports
  FOR EACH ROW EXECUTE FUNCTION public.handle_report_submitted_at();

-- ============================================================================
-- 4. Funções Auxiliares de Segurança (evitam recursão infinita no RLS)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_user_church_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT church_id FROM public.profiles WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(public.current_user_role() = 'admin', FALSE);
$$;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_user_church_id() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.current_user_church_id() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated, service_role;

-- ============================================================================
-- 5. Row Level Security (RLS)
-- ============================================================================

ALTER TABLE public.churches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.church_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_documents ENABLE ROW LEVEL SECURITY;

-- 5.1 churches
DROP POLICY IF EXISTS churches_select_admin ON public.churches;
CREATE POLICY churches_select_admin
  ON public.churches FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS churches_select_own ON public.churches;
CREATE POLICY churches_select_own
  ON public.churches FOR SELECT TO authenticated
  USING (id = public.current_user_church_id());

DROP POLICY IF EXISTS churches_manage_admin ON public.churches;
CREATE POLICY churches_manage_admin
  ON public.churches FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5.2 profiles
DROP POLICY IF EXISTS profiles_select_admin ON public.profiles;
CREATE POLICY profiles_select_admin
  ON public.profiles FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own
  ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = public.current_user_role()
    AND church_id IS NOT DISTINCT FROM public.current_user_church_id()
  );

DROP POLICY IF EXISTS profiles_manage_admin ON public.profiles;
CREATE POLICY profiles_manage_admin
  ON public.profiles FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 5.3 church_reports
DROP POLICY IF EXISTS church_reports_select_admin ON public.church_reports;
CREATE POLICY church_reports_select_admin
  ON public.church_reports FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS church_reports_select_own ON public.church_reports;
CREATE POLICY church_reports_select_own
  ON public.church_reports FOR SELECT TO authenticated
  USING (church_id = public.current_user_church_id());

DROP POLICY IF EXISTS church_reports_insert_own ON public.church_reports;
CREATE POLICY church_reports_insert_own
  ON public.church_reports FOR INSERT TO authenticated
  WITH CHECK (
    public.is_admin()
    OR (
      church_id = public.current_user_church_id()
      AND created_by = auth.uid()
      AND status IN ('draft', 'submitted')
    )
  );

DROP POLICY IF EXISTS church_reports_update_own ON public.church_reports;
CREATE POLICY church_reports_update_own
  ON public.church_reports FOR UPDATE TO authenticated
  USING (
    public.is_admin()
    OR church_id = public.current_user_church_id()
  )
  WITH CHECK (
    public.is_admin()
    OR (
      church_id = public.current_user_church_id()
      AND status IN ('draft', 'submitted')
    )
  );

DROP POLICY IF EXISTS church_reports_delete_admin ON public.church_reports;
CREATE POLICY church_reports_delete_admin
  ON public.church_reports FOR DELETE TO authenticated
  USING (public.is_admin());

-- 5.4 knowledge_documents
DROP POLICY IF EXISTS knowledge_documents_select_admin ON public.knowledge_documents;
CREATE POLICY knowledge_documents_select_admin
  ON public.knowledge_documents FOR SELECT TO authenticated
  USING (public.is_admin());

DROP POLICY IF EXISTS knowledge_documents_select_pastor ON public.knowledge_documents;
CREATE POLICY knowledge_documents_select_pastor
  ON public.knowledge_documents FOR SELECT TO authenticated
  USING (
    (church_id IS NULL AND category IN ('biblia', 'estudo', 'musica'))
    OR (church_id = public.current_user_church_id())
  );

DROP POLICY IF EXISTS knowledge_documents_manage_admin ON public.knowledge_documents;
CREATE POLICY knowledge_documents_manage_admin
  ON public.knowledge_documents FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- ============================================================================
-- 6. Busca Vetorial (RPC) — Respeita RLS (SECURITY INVOKER)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.match_knowledge_documents(
  query_embedding vector(768),
  match_count     INTEGER DEFAULT 6,
  filter_category public.document_category DEFAULT NULL,
  similarity_threshold DOUBLE PRECISION DEFAULT 0.45
)
RETURNS TABLE (
  id             UUID,
  title          TEXT,
  category       public.document_category,
  file_path      TEXT,
  content_chunk  TEXT,
  metadata       JSONB,
  similarity     DOUBLE PRECISION
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    kd.id,
    kd.title,
    kd.category,
    kd.file_path,
    kd.content_chunk,
    kd.metadata,
    1 - (kd.embedding <=> query_embedding) AS similarity
  FROM public.knowledge_documents kd
  WHERE kd.embedding IS NOT NULL
    AND (filter_category IS NULL OR kd.category = filter_category)
    AND (1 - (kd.embedding <=> query_embedding)) >= similarity_threshold
  ORDER BY kd.embedding <=> query_embedding
  LIMIT match_count;
$$;

-- ============================================================================
-- 7. Bucket de Storage Privado
-- ============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('church-documents', 'church-documents', FALSE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS storage_church_docs_read ON storage.objects;
CREATE POLICY storage_church_docs_read
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'church-documents'
    AND (
      public.is_admin()
      OR (storage.foldername(name))[1] IN ('biblia', 'estudo', 'musica')
      OR (storage.foldername(name))[1] = public.current_user_church_id()::text
    )
  );

DROP POLICY IF EXISTS storage_church_docs_admin_write ON storage.objects;
CREATE POLICY storage_church_docs_admin_write
  ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'church-documents' AND public.is_admin())
  WITH CHECK (bucket_id = 'church-documents' AND public.is_admin());
