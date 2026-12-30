export type PeriodType = 'semestral' | 'mensal';

export interface ChurchRow {
  id: string;
  name: string;
  city: string;
  pastor_name: string;
  status: 'active' | 'inactive' | 'planting';
  is_central: boolean;
  contact_email: string | null;
  contact_phone: string | null;
}

export interface ChurchReportRow {
  id: string;
  church_id: string;
  period_type: PeriodType;
  reference_date: string;
  period_label: string;
  target_period_label: string | null;
  members_count: number;
  regular_attendees_count: number;
  adult_cells_count: number;
  youth_cells_count: number;
  children_count: number;
  members_left_count: number;
  encounter_type: 'none' | 'casa_de_milagres' | 'encontro_com_deus' | 'outro';
  encounter_participants_count: number;
  baptisms_count: number;
  maturity_status: 'completed' | 'in_progress' | 'not_held';
  maturity_graduates_count: number;
  ctl_status: 'completed' | 'in_progress' | 'not_held';
  ctl_graduates_count: number;
  goal_cells: number;
  goal_cells_note: string | null;
  goal_children: number;
  goal_encounters: number;
  goal_members: number;
  goal_baptisms: number;
  prayer_requests: string | null;
  notes: string | null;
  status: 'draft' | 'submitted' | 'reviewed';
  submitted_at: string | null;
}

export interface AutomationConfig {
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  appBaseUrl: string;
  periodType: PeriodType;
  referenceDate: string;
  periodLabel: string;
  previousReferenceDate: string;
  previousPeriodLabel: string;
  dryRun: boolean;
  resendApiKey: string;
  emailFrom: string;
  adminSummaryEmail: string;
  whatsappProvider: 'none' | 'evolution' | 'zapi';
  whatsappApiUrl: string;
  whatsappApiToken: string;
  whatsappInstance: string;
}

function getPreviousPeriod(periodType: PeriodType, referenceDate: string): {
  referenceDate: string;
  periodLabel: string;
} {
  const [y, m] = referenceDate.split('-').map(Number);
  if (periodType === 'semestral') {
    if (m >= 7) {
      return { referenceDate: `${y}-01-01`, periodLabel: `1º Semestre ${y}` };
    }
    return { referenceDate: `${y - 1}-07-01`, periodLabel: `2º Semestre ${y - 1}` };
  }
  const d = new Date(Date.UTC(y, m - 2, 1));
  const prevYear = d.getUTCFullYear();
  const prevMonth = String(d.getUTCMonth() + 1).padStart(2, '0');
  const monthName = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    timeZone: 'UTC',
  }).format(d);
  const capitalized = monthName.charAt(0).toUpperCase() + monthName.slice(1);
  return {
    referenceDate: `${prevYear}-${prevMonth}-01`,
    periodLabel: `${capitalized}/${prevYear}`,
  };
}

function inferDefaultPeriod(periodType: PeriodType): {
  referenceDate: string;
  periodLabel: string;
} {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;

  if (periodType === 'semestral') {
    if (m >= 7) {
      return { referenceDate: `${y}-07-01`, periodLabel: `2º Semestre ${y}` };
    }
    return { referenceDate: `${y}-01-01`, periodLabel: `1º Semestre ${y}` };
  }

  const mm = String(m).padStart(2, '0');
  const monthName = new Intl.DateTimeFormat('pt-BR', {
    month: 'long',
    timeZone: 'UTC',
  }).format(now);
  const capitalized = monthName.charAt(0).toUpperCase() + monthName.slice(1);
  return {
    referenceDate: `${y}-${mm}-01`,
    periodLabel: `${capitalized}/${y}`,
  };
}

export function loadConfig(): AutomationConfig {
  const periodType: PeriodType =
    process.env.REPORT_PERIOD_TYPE === 'mensal' ? 'mensal' : 'semestral';
  const inferred = inferDefaultPeriod(periodType);
  const referenceDate = process.env.REFERENCE_DATE || inferred.referenceDate;
  const periodLabel = process.env.PERIOD_LABEL || inferred.periodLabel;
  const prev = getPreviousPeriod(periodType, referenceDate);

  const rawProvider = (process.env.WHATSAPP_PROVIDER || 'none').toLowerCase();
  const whatsappProvider: 'none' | 'evolution' | 'zapi' =
    rawProvider === 'evolution' || rawProvider === 'zapi' ? rawProvider : 'none';

  const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  const dryRun =
    process.env.DRY_RUN === 'true' || !supabaseUrl || !supabaseServiceRoleKey;

  return {
    supabaseUrl,
    supabaseServiceRoleKey,
    appBaseUrl: (process.env.APP_BASE_URL || 'https://exemplo.github.io/rede-igrejas').replace(
      /\/+$/,
      ''
    ),
    periodType,
    referenceDate,
    periodLabel,
    previousReferenceDate: process.env.PREVIOUS_REFERENCE_DATE || prev.referenceDate,
    previousPeriodLabel: process.env.PREVIOUS_PERIOD_LABEL || prev.periodLabel,
    dryRun,
    resendApiKey: process.env.RESEND_API_KEY || '',
    emailFrom: process.env.EMAIL_FROM || 'relatorios@suaigreja.org.br',
    adminSummaryEmail: process.env.ADMIN_SUMMARY_EMAIL || '',
    whatsappProvider,
    whatsappApiUrl: (process.env.WHATSAPP_API_URL || '').replace(/\/+$/, ''),
    whatsappApiToken: process.env.WHATSAPP_API_TOKEN || '',
    whatsappInstance: process.env.WHATSAPP_INSTANCE || '',
  };
}

/**
 * Fallback com apenas o cadastro das 12 igrejas (números zerados) para modo dry-run local.
 */
export const FALLBACK_CHURCHES: ChurchRow[] = [
  { id: 'ch-adoracao-e-fe', name: 'ADORAÇÃO E FÉ', city: 'Igreja Central', pastor_name: '', status: 'active', is_central: true, contact_email: null, contact_phone: null },
  { id: 'ch-jaboticabal', name: 'JABOTICABAL', city: 'Jaboticabal - SP', pastor_name: '', status: 'active', is_central: false, contact_email: null, contact_phone: null },
  { id: 'ch-taubate', name: 'TAUBATÉ', city: 'Taubaté - SP', pastor_name: '', status: 'active', is_central: false, contact_email: null, contact_phone: null },
  { id: 'ch-porto-alegre', name: 'PORTO ALEGRE', city: 'Porto Alegre - RS', pastor_name: '', status: 'active', is_central: false, contact_email: null, contact_phone: null },
  { id: 'ch-embu', name: 'EMBU', city: 'Embu das Artes - SP', pastor_name: '', status: 'active', is_central: false, contact_email: null, contact_phone: null },
  { id: 'ch-amparo', name: 'AMPARO', city: 'Amparo - SP', pastor_name: '', status: 'active', is_central: false, contact_email: null, contact_phone: null },
  { id: 'ch-novo-hamburgo', name: 'NOVO HAMBURGO', city: 'Novo Hamburgo - RS', pastor_name: '', status: 'active', is_central: false, contact_email: null, contact_phone: null },
  { id: 'ch-recife', name: 'RECIFE', city: 'Recife - PE', pastor_name: '', status: 'active', is_central: false, contact_email: null, contact_phone: null },
  { id: 'ch-sao-caetano', name: 'SÃO CAETANO', city: 'São Caetano do Sul - SP', pastor_name: '', status: 'active', is_central: false, contact_email: null, contact_phone: null },
  { id: 'ch-bauru', name: 'BAURU', city: 'Bauru - SP', pastor_name: '', status: 'active', is_central: false, contact_email: null, contact_phone: null },
  { id: 'ch-santo-angelo', name: 'SANTO ANGELO', city: 'Santo Ângelo - RS', pastor_name: '', status: 'active', is_central: false, contact_email: null, contact_phone: null },
  { id: 'ch-vargem-grande', name: 'VARGEM GRANDE', city: 'Vargem Grande - SP', pastor_name: '', status: 'active', is_central: false, contact_email: null, contact_phone: null },
];

export async function fetchChurchesAndReports(config: AutomationConfig): Promise<{
  churches: ChurchRow[];
  currentReports: ChurchReportRow[];
  previousReports: ChurchReportRow[];
  source: 'supabase' | 'dry-run-fallback';
}> {
  if (!config.supabaseUrl || !config.supabaseServiceRoleKey) {
    return {
      churches: FALLBACK_CHURCHES,
      currentReports: [],
      previousReports: [],
      source: 'dry-run-fallback',
    };
  }

  const headers = {
    apikey: config.supabaseServiceRoleKey,
    Authorization: `Bearer ${config.supabaseServiceRoleKey}`,
    Accept: 'application/json',
  };

  const [churchesRes, currentRes, prevRes] = await Promise.all([
    fetch(`${config.supabaseUrl}/rest/v1/churches?status=eq.active&order=name.asc`, {
      headers,
    }),
    fetch(
      `${config.supabaseUrl}/rest/v1/church_reports?period_type=eq.${config.periodType}&reference_date=eq.${config.referenceDate}&status=in.(submitted,reviewed)`,
      { headers }
    ),
    fetch(
      `${config.supabaseUrl}/rest/v1/church_reports?period_type=eq.${config.periodType}&reference_date=eq.${config.previousReferenceDate}&status=in.(submitted,reviewed)`,
      { headers }
    ),
  ]);

  if (!churchesRes.ok || !currentRes.ok || !prevRes.ok) {
    throw new Error(
      `Erro ao consultar Supabase REST API: churches=${churchesRes.status}, current=${currentRes.status}, prev=${prevRes.status}`
    );
  }

  return {
    churches: (await churchesRes.json()) as ChurchRow[],
    currentReports: (await currentRes.json()) as ChurchReportRow[],
    previousReports: (await prevRes.json()) as ChurchReportRow[],
    source: 'supabase',
  };
}
