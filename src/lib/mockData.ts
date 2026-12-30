import type { Church, ChurchReport, ReportPeriod, UserProfile } from './types';

export const AVAILABLE_PERIODS: ReportPeriod[] = [
  {
    periodType: 'semestral',
    referenceDate: '2026-07-01',
    periodLabel: '2º Semestre 2026',
    targetPeriodLabel: '1º Semestre 2027',
  },
  {
    periodType: 'semestral',
    referenceDate: '2026-01-01',
    periodLabel: '1º Semestre 2026',
    targetPeriodLabel: '2º Semestre 2026',
  },
  {
    periodType: 'semestral',
    referenceDate: '2027-01-01',
    periodLabel: '1º Semestre 2027',
    targetPeriodLabel: '2º Semestre 2027',
  },
];

export const DEFAULT_PERIOD: ReportPeriod = AVAILABLE_PERIODS[0];

/**
 * Cadastro inicial apenas com os nomes das igrejas da rede.
 * Conforme solicitado, todos os indicadores e alvos iniciam ZERADOS,
 * aguardando o novo preenchimento pelos pastores locais.
 */
export const INITIAL_CHURCHES: Church[] = [
  {
    id: 'ch-adoracao-e-fe',
    name: 'ADORAÇÃO E FÉ',
    city: 'Igreja Central',
    pastorName: '',
    status: 'active',
    isCentral: true,
  },
  {
    id: 'ch-jaboticabal',
    name: 'JABOTICABAL',
    city: 'Jaboticabal - SP',
    pastorName: '',
    status: 'active',
    isCentral: false,
  },
  {
    id: 'ch-taubate',
    name: 'TAUBATÉ',
    city: 'Taubaté - SP',
    pastorName: '',
    status: 'active',
    isCentral: false,
  },
  {
    id: 'ch-porto-alegre',
    name: 'PORTO ALEGRE',
    city: 'Porto Alegre - RS',
    pastorName: '',
    status: 'active',
    isCentral: false,
  },
  {
    id: 'ch-embu',
    name: 'EMBU',
    city: 'Embu das Artes - SP',
    pastorName: '',
    status: 'active',
    isCentral: false,
  },
  {
    id: 'ch-amparo',
    name: 'AMPARO',
    city: 'Amparo - SP',
    pastorName: '',
    status: 'active',
    isCentral: false,
  },
  {
    id: 'ch-novo-hamburgo',
    name: 'NOVO HAMBURGO',
    city: 'Novo Hamburgo - RS',
    pastorName: '',
    status: 'active',
    isCentral: false,
  },
  {
    id: 'ch-recife',
    name: 'RECIFE',
    city: 'Recife - PE',
    pastorName: '',
    status: 'active',
    isCentral: false,
  },
  {
    id: 'ch-sao-caetano',
    name: 'SÃO CAETANO',
    city: 'São Caetano do Sul - SP',
    pastorName: '',
    status: 'active',
    isCentral: false,
  },
  {
    id: 'ch-bauru',
    name: 'BAURU',
    city: 'Bauru - SP',
    pastorName: '',
    status: 'active',
    isCentral: false,
  },
  {
    id: 'ch-santo-angelo',
    name: 'SANTO ANGELO',
    city: 'Santo Ângelo - RS',
    pastorName: '',
    status: 'active',
    isCentral: false,
  },
  {
    id: 'ch-vargem-grande',
    name: 'VARGEM GRANDE',
    city: 'Vargem Grande - SP',
    pastorName: '',
    status: 'active',
    isCentral: false,
  },
];

/**
 * Nenhum relatório pré-preenchido: a coleta começa zerada.
 */
export const INITIAL_REPORTS: ChurchReport[] = [];

export const DEMO_ADMIN_PROFILE: UserProfile = {
  id: 'demo-admin',
  email: 'central@redeigrejas.org.br',
  fullName: 'Pastor Principal (Central)',
  role: 'admin',
  churchId: 'ch-adoracao-e-fe',
};

export function buildDemoPastorProfile(churchId: string, churchName: string): UserProfile {
  return {
    id: `demo-pastor-${churchId}`,
    email: `pastor.${churchId.replace('ch-', '')}@redeigrejas.org.br`,
    fullName: `Pastor Local — ${churchName}`,
    role: 'pastor',
    churchId,
  };
}
