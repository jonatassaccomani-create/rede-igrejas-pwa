import { INITIAL_CHURCHES, INITIAL_REPORTS } from './mockData';
import type { Church, ChurchReport, UserProfile } from './types';

const STORAGE_KEYS = {
  churches: 'rede_igrejas_churches_v1',
  reports: 'rede_igrejas_reports_v1',
  session: 'rede_igrejas_session_v1',
} as const;

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function getChurches(): Church[] {
  const stored = safeParse<Church[] | null>(
    localStorage.getItem(STORAGE_KEYS.churches),
    null
  );
  if (!stored || stored.length === 0) {
    return INITIAL_CHURCHES;
  }
  return stored;
}

export function updateChurchPastorName(churchId: string, pastorName: string): Church[] {
  const next = getChurches().map((c) =>
    c.id === churchId ? { ...c, pastorName: pastorName.trim() } : c
  );
  localStorage.setItem(STORAGE_KEYS.churches, JSON.stringify(next));
  return next;
}

export function getReports(): ChurchReport[] {
  return safeParse<ChurchReport[]>(
    localStorage.getItem(STORAGE_KEYS.reports),
    INITIAL_REPORTS
  );
}

export type SaveReportInput = Omit<
  ChurchReport,
  'id' | 'submittedAt' | 'updatedAt'
> & { id?: string };

export function saveReport(input: SaveReportInput): ChurchReport {
  const reports = getReports();
  const nowIso = new Date().toISOString();

  const existingIndex = reports.findIndex(
    (r) =>
      r.churchId === input.churchId &&
      r.periodType === input.periodType &&
      r.referenceDate === input.referenceDate
  );

  if (existingIndex >= 0) {
    const updated: ChurchReport = {
      ...reports[existingIndex],
      ...input,
      id: reports[existingIndex].id,
      submittedAt: reports[existingIndex].submittedAt || nowIso,
      updatedAt: nowIso,
    };
    reports[existingIndex] = updated;
    localStorage.setItem(STORAGE_KEYS.reports, JSON.stringify(reports));
    return updated;
  }

  const created: ChurchReport = {
    ...input,
    id: input.id || `rep-${crypto.randomUUID()}`,
    submittedAt: nowIso,
    updatedAt: nowIso,
  };
  const next = [created, ...reports];
  localStorage.setItem(STORAGE_KEYS.reports, JSON.stringify(next));
  return created;
}

export function resetAllReports(): void {
  localStorage.setItem(STORAGE_KEYS.reports, JSON.stringify([]));
}

export function getSession(): UserProfile | null {
  return safeParse<UserProfile | null>(
    localStorage.getItem(STORAGE_KEYS.session),
    null
  );
}

export function setSession(profile: UserProfile | null): void {
  if (!profile) {
    localStorage.removeItem(STORAGE_KEYS.session);
    return;
  }
  localStorage.setItem(STORAGE_KEYS.session, JSON.stringify(profile));
}

export function formatDateTimePtBr(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(date);
}
