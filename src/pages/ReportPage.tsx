import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Send,
  Sparkles,
  Target,
  Users,
  GraduationCap,
} from 'lucide-react';
import { NumberStepper } from '../components/NumberStepper';
import { formatDateTimePtBr } from '../lib/dataService';
import { AVAILABLE_PERIODS, DEFAULT_PERIOD } from '../lib/mockData';
import {
  COURSE_STATUS_LABELS,
  ENCOUNTER_TYPE_LABELS,
  type Church,
  type ChurchReport,
  type CourseStatus,
  type EncounterType,
  type ReportPeriod,
  type UserProfile,
} from '../lib/types';

interface ReportPageProps {
  profile: UserProfile;
  churches: Church[];
  reports: ChurchReport[];
  onSaveReport: (
    data: Omit<ChurchReport, 'id' | 'submittedAt' | 'updatedAt'> & { id?: string }
  ) => ChurchReport;
  onUpdatePastorName: (churchId: string, pastorName: string) => void;
}

interface ReportFormState {
  membersCount: number;
  regularAttendeesCount: number;
  adultCellsCount: number;
  youthCellsCount: number;
  childrenCount: number;
  membersLeftCount: number;
  encounterType: EncounterType;
  encounterParticipantsCount: number;
  baptismsCount: number;
  maturityStatus: CourseStatus;
  maturityGraduatesCount: number;
  ctlStatus: CourseStatus;
  ctlGraduatesCount: number;
  goalCells: number;
  goalCellsNote: string;
  goalChildren: number;
  goalEncounters: number;
  goalMembers: number;
  goalBaptisms: number;
  prayerRequests: string;
  notes: string;
}

const EMPTY_FORM: ReportFormState = {
  membersCount: 0,
  regularAttendeesCount: 0,
  adultCellsCount: 0,
  youthCellsCount: 0,
  childrenCount: 0,
  membersLeftCount: 0,
  encounterType: 'none',
  encounterParticipantsCount: 0,
  baptismsCount: 0,
  maturityStatus: 'not_held',
  maturityGraduatesCount: 0,
  ctlStatus: 'not_held',
  ctlGraduatesCount: 0,
  goalCells: 0,
  goalCellsNote: '',
  goalChildren: 0,
  goalEncounters: 0,
  goalMembers: 0,
  goalBaptisms: 0,
  prayerRequests: '',
  notes: '',
};

const STEPS = [
  { id: 1, title: 'Membresia', icon: Users },
  { id: 2, title: 'Encontros', icon: Sparkles },
  { id: 3, title: 'Capacitação', icon: GraduationCap },
  { id: 4, title: 'Alvos', icon: Target },
] as const;

function reportToForm(report: ChurchReport | undefined): ReportFormState {
  if (!report) return { ...EMPTY_FORM };
  return {
    membersCount: report.membersCount,
    regularAttendeesCount: report.regularAttendeesCount,
    adultCellsCount: report.adultCellsCount,
    youthCellsCount: report.youthCellsCount,
    childrenCount: report.childrenCount,
    membersLeftCount: report.membersLeftCount,
    encounterType: report.encounterType,
    encounterParticipantsCount: report.encounterParticipantsCount,
    baptismsCount: report.baptismsCount,
    maturityStatus: report.maturityStatus,
    maturityGraduatesCount: report.maturityGraduatesCount,
    ctlStatus: report.ctlStatus,
    ctlGraduatesCount: report.ctlGraduatesCount,
    goalCells: report.goalCells,
    goalCellsNote: report.goalCellsNote,
    goalChildren: report.goalChildren,
    goalEncounters: report.goalEncounters,
    goalMembers: report.goalMembers,
    goalBaptisms: report.goalBaptisms,
    prayerRequests: report.prayerRequests,
    notes: report.notes,
  };
}

export function ReportPage({
  profile,
  churches,
  reports,
  onSaveReport,
  onUpdatePastorName,
}: ReportPageProps) {
  const isAdmin = profile.role === 'admin';
  const [selectedChurchId, setSelectedChurchId] = useState(
    profile.churchId ?? churches[0]?.id ?? ''
  );
  const [period, setPeriod] = useState<ReportPeriod>(DEFAULT_PERIOD);
  const [step, setStep] = useState<number>(1);
  const [submittedBanner, setSubmittedBanner] = useState<ChurchReport | null>(null);

  const selectedChurch = useMemo(
    () => churches.find((c) => c.id === selectedChurchId) ?? churches[0],
    [churches, selectedChurchId]
  );

  const [pastorNameInput, setPastorNameInput] = useState(selectedChurch?.pastorName ?? '');

  const existingReport = useMemo(
    () =>
      reports.find(
        (r) =>
          r.churchId === selectedChurch?.id &&
          r.periodType === period.periodType &&
          r.referenceDate === period.referenceDate
      ),
    [reports, selectedChurch?.id, period]
  );

  const [form, setForm] = useState<ReportFormState>(() => reportToForm(existingReport));

  useEffect(() => {
    const found = reports.find(
      (r) =>
        r.churchId === selectedChurch?.id &&
        r.periodType === period.periodType &&
        r.referenceDate === period.referenceDate
    );
    setForm(reportToForm(found));
    setStep(1);
    setSubmittedBanner(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedChurch?.id, period.periodType, period.referenceDate]);

  useEffect(() => {
    setPastorNameInput(selectedChurch?.pastorName ?? '');
  }, [selectedChurch?.id, selectedChurch?.pastorName]);

  const updateField = <K extends keyof ReportFormState>(
    key: K,
    value: ReportFormState[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleEncounterChange = (encounterType: EncounterType) => {
    setForm((prev) => ({
      ...prev,
      encounterType,
      encounterParticipantsCount:
        encounterType === 'none' ? 0 : prev.encounterParticipantsCount,
    }));
  };

  const handleCourseStatusChange = (
    field: 'maturity' | 'ctl',
    status: CourseStatus
  ) => {
    if (field === 'maturity') {
      setForm((prev) => ({
        ...prev,
        maturityStatus: status,
        maturityGraduatesCount:
          status === 'completed' ? prev.maturityGraduatesCount : 0,
      }));
      return;
    }
    setForm((prev) => ({
      ...prev,
      ctlStatus: status,
      ctlGraduatesCount: status === 'completed' ? prev.ctlGraduatesCount : 0,
    }));
  };

  const churnPct =
    form.membersCount > 0
      ? (form.membersLeftCount / form.membersCount) * 100
      : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step !== STEPS.length) {
      setStep((s) => Math.min(STEPS.length, s + 1));
      return;
    }
    if (!selectedChurch) return;

    if (pastorNameInput.trim() !== selectedChurch.pastorName) {
      onUpdatePastorName(selectedChurch.id, pastorNameInput);
    }

    const saved = onSaveReport({
      id: existingReport?.id,
      churchId: selectedChurch.id,
      periodType: period.periodType,
      referenceDate: period.referenceDate,
      periodLabel: period.periodLabel,
      targetPeriodLabel: period.targetPeriodLabel,
      membersCount: form.membersCount,
      regularAttendeesCount: form.regularAttendeesCount,
      adultCellsCount: form.adultCellsCount,
      youthCellsCount: form.youthCellsCount,
      childrenCount: form.childrenCount,
      membersLeftCount: form.membersLeftCount,
      encounterType: form.encounterType,
      encounterParticipantsCount:
        form.encounterType === 'none' ? 0 : form.encounterParticipantsCount,
      baptismsCount: form.baptismsCount,
      maturityStatus: form.maturityStatus,
      maturityGraduatesCount:
        form.maturityStatus === 'completed' ? form.maturityGraduatesCount : 0,
      ctlStatus: form.ctlStatus,
      ctlGraduatesCount:
        form.ctlStatus === 'completed' ? form.ctlGraduatesCount : 0,
      goalCells: form.goalCells,
      goalCellsNote: form.goalCellsNote.trim(),
      goalChildren: form.goalChildren,
      goalEncounters: form.goalEncounters,
      goalMembers: form.goalMembers,
      goalBaptisms: form.goalBaptisms,
      prayerRequests: form.prayerRequests.trim(),
      notes: form.notes.trim(),
      status: 'submitted',
      createdBy: profile.id,
    });

    setSubmittedBanner(saved);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const churchHistory = useMemo(() => {
    if (!selectedChurch) return [];
    return AVAILABLE_PERIODS.map((p) => {
      const report = reports.find(
        (r) =>
          r.churchId === selectedChurch.id &&
          r.periodType === p.periodType &&
          r.referenceDate === p.referenceDate
      );
      return { period: p, report: report ?? null };
    });
  }, [reports, selectedChurch]);

  if (!selectedChurch) return null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Cabeçalho do Portal */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
              Portal do Pastor Local
            </p>
            <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
              {selectedChurch.name}
            </h1>
            <p className="text-sm text-slate-500">
              {selectedChurch.city} • Preenchimento rápido em 4 passos
            </p>
          </div>

          {existingReport ? (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Enviado
            </span>
          ) : (
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
              <Clock className="h-3.5 w-3.5" />
              Pendente
            </span>
          )}
        </div>

        {/* Seletores de Igreja (Admin) e Período */}
        <div className="surface-card grid gap-3 p-4 sm:grid-cols-2">
          {isAdmin ? (
            <div>
              <label htmlFor="report-church" className="mb-1 block text-xs font-medium text-slate-600">
                Igreja (visão Central)
              </label>
              <select
                id="report-church"
                value={selectedChurch.id}
                onChange={(e) => setSelectedChurchId(e.target.value)}
                className="input-field text-sm font-medium"
              >
                {churches.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div>
              <label htmlFor="pastor-name" className="mb-1 block text-xs font-medium text-slate-600">
                Pastor responsável (opcional)
              </label>
              <input
                id="pastor-name"
                type="text"
                placeholder="Ex.: Pr. João Silva"
                value={pastorNameInput}
                onChange={(e) => setPastorNameInput(e.target.value)}
                className="input-field text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="report-period" className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <CalendarDays className="h-3.5 w-3.5 text-brand-700" />
              Período de referência
            </label>
            <select
              id="report-period"
              value={period.referenceDate}
              onChange={(e) => {
                const found = AVAILABLE_PERIODS.find(
                  (p) => p.referenceDate === e.target.value
                );
                if (found) setPeriod(found);
              }}
              className="input-field text-sm font-medium"
            >
              {AVAILABLE_PERIODS.map((p) => (
                <option key={p.referenceDate} value={p.referenceDate}>
                  {p.periodLabel}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Confirmação de envio */}
      {submittedBanner && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-900"
        >
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div className="space-y-1 text-sm">
            <p className="font-semibold">
              Relatório de {submittedBanner.periodLabel} salvo com sucesso!
            </p>
            <p className="text-emerald-800">
              Registrado em {formatDateTimePtBr(submittedBanner.updatedAt)}. Os totais do painel da central já foram atualizados.
            </p>
          </div>
        </div>
      )}

      {/* Indicador de passos */}
      <nav aria-label="Passos do relatório" className="grid grid-cols-4 gap-2">
        {STEPS.map((s) => {
          const Icon = s.icon;
          const active = step === s.id;
          const done = step > s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setStep(s.id)}
              className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-center transition-all ${
                active
                  ? 'border-brand-700 bg-brand-700 text-white shadow-soft'
                  : done
                    ? 'border-brand-200 bg-brand-50 text-brand-800'
                    : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="text-[11px] font-semibold leading-tight sm:text-xs">
                {s.id}. {s.title}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Formulário Wizard */}
      <form onSubmit={handleSubmit} className="surface-card space-y-6 p-5 sm:p-6">
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Membresia, FA&apos;s e Células
              </h2>
              <p className="text-sm text-slate-500">
                Informe os números atuais de {period.periodLabel}.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <NumberStepper
                id="membersCount"
                label="Total de membros (adultos e jovens)"
                value={form.membersCount}
                onChange={(v) => updateField('membersCount', v)}
              />
              <NumberStepper
                id="regularAttendeesCount"
                label="Total FA's (Frequentadores Assíduos)"
                value={form.regularAttendeesCount}
                onChange={(v) => updateField('regularAttendeesCount', v)}
              />
              <NumberStepper
                id="adultCellsCount"
                label="Total de células de adultos"
                value={form.adultCellsCount}
                onChange={(v) => updateField('adultCellsCount', v)}
              />
              <NumberStepper
                id="youthCellsCount"
                label="Total de células de jovens"
                value={form.youthCellsCount}
                onChange={(v) => updateField('youthCellsCount', v)}
              />
              <NumberStepper
                id="childrenCount"
                label="Total de crianças"
                value={form.childrenCount}
                onChange={(v) => updateField('childrenCount', v)}
              />
              <NumberStepper
                id="membersLeftCount"
                label="Pessoas que se desligaram do rol (perdidos)"
                value={form.membersLeftCount}
                onChange={(v) => updateField('membersLeftCount', v)}
                helper={
                  churnPct !== null && form.membersLeftCount > 0
                    ? `Corresponde a ${churnPct.toFixed(1)}% do rol informado.`
                    : 'Use 0 caso não tenha havido desligamentos.'
                }
              />
            </div>

            <div className="rounded-xl bg-slate-50 px-4 py-3 text-xs text-slate-600">
              Total de células calculado automaticamente:{' '}
              <strong className="tabular-nums text-slate-900">
                {form.adultCellsCount + form.youthCellsCount}
              </strong>{' '}
              ({form.adultCellsCount} adultos + {form.youthCellsCount} jovens)
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Encontros e Batismos
              </h2>
              <p className="text-sm text-slate-500">
                Selecione a atividade realizada em {period.periodLabel}.
              </p>
            </div>

            <fieldset className="space-y-2.5">
              <legend className="text-sm font-medium text-slate-800">
                Esse período foi realizada alguma dessas atividades?
              </legend>
              {(Object.keys(ENCOUNTER_TYPE_LABELS) as EncounterType[]).map((key) => {
                const selected = form.encounterType === key;
                return (
                  <label
                    key={key}
                    className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium transition-colors ${
                      selected
                        ? 'border-brand-700 bg-brand-50 text-brand-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="encounterType"
                      value={key}
                      checked={selected}
                      onChange={() => handleEncounterChange(key)}
                      className="h-4 w-4 accent-brand-700"
                    />
                    <span>{ENCOUNTER_TYPE_LABELS[key]}</span>
                  </label>
                );
              })}
            </fieldset>

            <div className="grid gap-5 sm:grid-cols-2">
              <NumberStepper
                id="encounterParticipantsCount"
                label="Quantidade de Encontristas"
                value={form.encounterParticipantsCount}
                onChange={(v) => updateField('encounterParticipantsCount', v)}
                disabled={form.encounterType === 'none'}
                helper={
                  form.encounterType === 'none'
                    ? 'Definido automaticamente como 0 (nenhum encontro).'
                    : 'Total de pessoas que participaram.'
                }
              />
              <NumberStepper
                id="baptismsCount"
                label={`Número de batizandos (${period.periodLabel})`}
                value={form.baptismsCount}
                onChange={(v) => updateField('baptismsCount', v)}
              />
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Capacitação e Liderança
              </h2>
              <p className="text-sm text-slate-500">
                Informe primeiro o status do curso e depois o número de formados.
              </p>
            </div>

            {/* Maturidade no Espírito */}
            <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
              <p className="text-sm font-semibold text-slate-900">
                Maturidade no Espírito
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(['not_held', 'in_progress', 'completed'] as CourseStatus[]).map(
                  (status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => handleCourseStatusChange('maturity', status)}
                      className={`min-h-11 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors ${
                        form.maturityStatus === status
                          ? 'border-brand-700 bg-brand-700 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {COURSE_STATUS_LABELS[status]}
                    </button>
                  )
                )}
              </div>
              <NumberStepper
                id="maturityGraduatesCount"
                label="Número de alunos formados"
                value={form.maturityGraduatesCount}
                onChange={(v) => updateField('maturityGraduatesCount', v)}
                disabled={form.maturityStatus !== 'completed'}
                helper={
                  form.maturityStatus === 'completed'
                    ? 'Informe apenas a quantidade de concluintes.'
                    : 'Campo bloqueado como 0 enquanto o curso não estiver concluído.'
                }
              />
            </div>

            {/* Curso de Treinamento de Líderes */}
            <div className="space-y-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-4">
              <p className="text-sm font-semibold text-slate-900">
                Curso de Treinamento de Líderes (CTL)
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(['not_held', 'in_progress', 'completed'] as CourseStatus[]).map(
                  (status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => handleCourseStatusChange('ctl', status)}
                      className={`min-h-11 rounded-xl border px-2 py-2 text-xs font-semibold transition-colors ${
                        form.ctlStatus === status
                          ? 'border-brand-700 bg-brand-700 text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {COURSE_STATUS_LABELS[status]}
                    </button>
                  )
                )}
              </div>
              <NumberStepper
                id="ctlGraduatesCount"
                label="Número de alunos formados"
                value={form.ctlGraduatesCount}
                onChange={(v) => updateField('ctlGraduatesCount', v)}
                disabled={form.ctlStatus !== 'completed'}
                helper={
                  form.ctlStatus === 'completed'
                    ? 'Informe apenas a quantidade de concluintes.'
                    : 'Campo bloqueado como 0 enquanto o curso não estiver concluído.'
                }
              />
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Alvos para {period.targetPeriodLabel}
              </h2>
              <p className="text-sm text-slate-500">
                Defina as metas padronizadas para o próximo semestre.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <NumberStepper
                id="goalCells"
                label={`Alvo de células (${period.targetPeriodLabel})`}
                value={form.goalCells}
                onChange={(v) => updateField('goalCells', v)}
                helper="Use 0 se não houver multiplicação prevista."
              />
              <NumberStepper
                id="goalChildren"
                label={`Alvo de crianças (${period.targetPeriodLabel})`}
                value={form.goalChildren}
                onChange={(v) => updateField('goalChildren', v)}
                helper="Total de crianças a serem alcançadas."
              />
              <NumberStepper
                id="goalEncounters"
                label={`Alvo de encontristas (${period.targetPeriodLabel})`}
                value={form.goalEncounters}
                onChange={(v) => updateField('goalEncounters', v)}
                helper="Quantidade de pessoas (encontristas) projetada."
              />
              <NumberStepper
                id="goalMembers"
                label={`Alvo de membros (${period.targetPeriodLabel})`}
                value={form.goalMembers}
                onChange={(v) => updateField('goalMembers', v)}
                helper="Meta final projetada para o rol de membros."
              />
              <NumberStepper
                id="goalBaptisms"
                label={`Alvo de batismo (${period.targetPeriodLabel})`}
                value={form.goalBaptisms}
                onChange={(v) => updateField('goalBaptisms', v)}
              />
            </div>

            <div>
              <label htmlFor="goalCellsNote" className="mb-1 block text-sm font-medium text-slate-800">
                Observação sobre alvo de células (opcional)
              </label>
              <input
                id="goalCellsNote"
                type="text"
                placeholder="Ex.: Sem multiplicação neste semestre"
                value={form.goalCellsNote}
                onChange={(e) => updateField('goalCellsNote', e.target.value)}
                className="input-field text-sm"
              />
            </div>

            <div className="grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prayerRequests" className="mb-1 block text-sm font-medium text-slate-800">
                  Pedidos de oração (opcional)
                </label>
                <textarea
                  id="prayerRequests"
                  rows={2}
                  placeholder="Motivos de oração da congregação..."
                  value={form.prayerRequests}
                  onChange={(e) => updateField('prayerRequests', e.target.value)}
                  className="input-field resize-none text-sm"
                />
              </div>
              <div>
                <label htmlFor="notes" className="mb-1 block text-sm font-medium text-slate-800">
                  Observações gerais (opcional)
                </label>
                <textarea
                  id="notes"
                  rows={2}
                  placeholder="Destaques, desafios ou avisos..."
                  value={form.notes}
                  onChange={(e) => updateField('notes', e.target.value)}
                  className="input-field resize-none text-sm"
                />
              </div>
            </div>
          </div>
        )}

        {/* Controles do Wizard */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1}
            className="btn-secondary"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </button>

          {step < STEPS.length ? (
            <button
              key="next-step-btn"
              type="button"
              onClick={() => setStep((s) => Math.min(STEPS.length, s + 1))}
              className="btn-primary min-w-36"
            >
              Próximo
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              key="submit-report-btn"
              type="submit"
              className="btn-primary min-w-44"
            >
              <Send className="h-4 w-4" />
              {existingReport ? 'Atualizar Relatório' : 'Enviar Relatório'}
            </button>
          )}
        </div>
      </form>

      {/* Histórico da própria igreja */}
      <section className="surface-card overflow-hidden">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Histórico de envios — {selectedChurch.name}
          </h2>
          <p className="text-xs text-slate-500">
            Toque em um período para preencher ou editar os números.
          </p>
        </div>

        <ul className="divide-y divide-slate-100">
          {churchHistory.map(({ period: p, report }) => {
            const isCurrent = p.referenceDate === period.referenceDate;
            return (
              <li
                key={p.referenceDate}
                className={`flex items-center justify-between gap-3 px-5 py-3.5 ${
                  isCurrent ? 'bg-brand-50/50' : ''
                }`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">
                    {p.periodLabel}
                  </p>
                  <p className="text-xs text-slate-500">
                    {report
                      ? `Membros: ${report.membersCount} • FA's: ${report.regularAttendeesCount} • Células: ${report.adultCellsCount + report.youthCellsCount} • Batismos: ${report.baptismsCount}`
                      : 'Nenhum envio registrado ainda'}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {report ? (
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800">
                      Enviado
                    </span>
                  ) : (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">
                      Pendente
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setPeriod(p);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
                  >
                    {report ? 'Editar' : 'Preencher'}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
