export type ChurchStatus = 'active' | 'inactive' | 'planting';

export type UserRole = 'admin' | 'pastor';

export type ReportPeriodType = 'semestral' | 'mensal';

export type ReportStatus = 'draft' | 'submitted' | 'reviewed';

export type EncounterType =
  | 'none'
  | 'casa_de_milagres'
  | 'encontro_com_deus'
  | 'outro';

export type CourseStatus = 'completed' | 'in_progress' | 'not_held';

export type HealthLevel = 'green' | 'yellow' | 'red';

export interface Church {
  id: string;
  name: string;
  city: string;
  pastorName: string;
  status: ChurchStatus;
  isCentral: boolean;
  contactEmail?: string;
  contactPhone?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  churchId: string | null;
}

export interface ReportPeriod {
  periodType: ReportPeriodType;
  referenceDate: string; // YYYY-MM-01
  periodLabel: string;
  targetPeriodLabel: string;
}

export interface ChurchReport {
  id: string;
  churchId: string;
  periodType: ReportPeriodType;
  referenceDate: string; // YYYY-MM-01
  periodLabel: string;
  targetPeriodLabel: string;

  // Bloco 1: Membresia, FA's, Células e Crianças
  membersCount: number;
  regularAttendeesCount: number;
  adultCellsCount: number;
  youthCellsCount: number;
  childrenCount: number;
  membersLeftCount: number;

  // Bloco 2: Encontros e Batismos
  encounterType: EncounterType;
  encounterParticipantsCount: number;
  baptismsCount: number;

  // Bloco 3: Capacitação
  maturityStatus: CourseStatus;
  maturityGraduatesCount: number;
  ctlStatus: CourseStatus;
  ctlGraduatesCount: number;

  // Bloco 4: Alvos para o próximo período
  goalCells: number;
  goalCellsNote: string;
  goalChildren: number;
  goalEncounters: number;
  goalMembers: number;
  goalBaptisms: number;

  // Bloco 5: Cuidado pastoral e notas (opcional)
  prayerRequests: string;
  notes: string;

  status: ReportStatus;
  submittedAt: string; // ISO
  createdBy: string;
  updatedAt: string; // ISO
}

export interface ChurchHealthEvaluation {
  church: Church;
  report: ChurchReport | null;
  previousReport: ChurchReport | null;
  level: HealthLevel;
  label: string;
  summary: string;
  reasons: string[];
  churnRate: number | null; // % de desligamentos sobre o rol de membros
  membersDeltaPct: number | null;
}

export const ENCOUNTER_TYPE_LABELS: Record<EncounterType, string> = {
  none: 'Não realizamos neste período',
  casa_de_milagres: 'Casa de Milagres (Encontro no Prédio)',
  encontro_com_deus: 'Encontro com Deus (Encontro no Sítio)',
  outro: 'Outro encontro ou retiro',
};

export const COURSE_STATUS_LABELS: Record<CourseStatus, string> = {
  not_held: 'Não realizado',
  in_progress: 'Em andamento',
  completed: 'Concluído',
};

export const REPORT_COLUMNS_HEADERS = [
  'Carimbo de data/hora',
  'IGREJA',
  'Total de membros (adultos e jovens)',
  "Total FA's (Frequentadores Assíduos)",
  'Total de células de adultos',
  'Total de células de jovens',
  'Total de crianças',
  'Total de pessoas que se desligaram do rol de membros (perdidos)',
  'Esse período foi realizada alguma dessas atividades?',
  'Qual a quantidade de Encontristas que participaram desses eventos?',
  'Número de batizandos no período',
  'Status — Maturidade no Espírito',
  'Número de alunos formados pelo Maturidade no Espírito?',
  'Status — Curso de Treinamento de Líderes (CTL)',
  'Números de alunos formados pelo Curso de Treinamento de Líderes?',
  'Alvos de células para próximo período',
  'Observação — Alvo de células',
  'Alvos de crianças a serem alcançadas no próximo período',
  'Alvos de encontros (encontristas) para próximo período',
  'Alvos de membros (total projetado) para próximo período',
  'Alvos de batismo para próximo período',
  'Pedidos de oração',
  'Observações',
] as const;
