import { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Search,
  Sparkles,
  Target,
  Users,
  CheckCircle2,
  X,
} from 'lucide-react';
import { HealthBadge } from '../components/HealthBadge';
import { formatDateTimePtBr } from '../lib/dataService';
import { exportToCsv, exportToXlsx } from '../lib/exportSpreadsheet';
import {
  computeNetworkTotals,
  evaluateChurchHealth,
  findPreviousPeriodReport,
} from '../lib/healthMetrics';
import { AVAILABLE_PERIODS, DEFAULT_PERIOD } from '../lib/mockData';
import {
  COURSE_STATUS_LABELS,
  ENCOUNTER_TYPE_LABELS,
  type Church,
  type ChurchHealthEvaluation,
  type ChurchReport,
  type HealthLevel,
  type ReportPeriod,
} from '../lib/types';

interface AdminDashboardPageProps {
  churches: Church[];
  reports: ChurchReport[];
  onResetReports: () => void;
  onNavigateToReport: () => void;
}

export function AdminDashboardPage({
  churches,
  reports,
  onResetReports,
  onNavigateToReport,
}: AdminDashboardPageProps) {
  const [period, setPeriod] = useState<ReportPeriod>(DEFAULT_PERIOD);
  const [filterLevel, setFilterLevel] = useState<'all' | HealthLevel>('all');
  const [search, setSearch] = useState('');
  const [exportOpen, setExportOpen] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<ChurchHealthEvaluation | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const evaluations = useMemo<ChurchHealthEvaluation[]>(() => {
    return churches.map((church) => {
      const report =
        reports.find(
          (r) =>
            r.churchId === church.id &&
            r.periodType === period.periodType &&
            r.referenceDate === period.referenceDate
        ) ?? null;
      const previous = findPreviousPeriodReport(reports, church.id, period);
      return evaluateChurchHealth(church, report, previous);
    });
  }, [churches, reports, period]);

  const totals = useMemo(() => computeNetworkTotals(evaluations), [evaluations]);

  const filteredEvaluations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return evaluations.filter((ev) => {
      if (filterLevel !== 'all' && ev.level !== filterLevel) return false;
      if (q && !ev.church.name.toLowerCase().includes(q) && !ev.church.city.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [evaluations, filterLevel, search]);

  const submissionPct =
    totals.totalChurches > 0
      ? Math.round((totals.submittedCount / totals.totalChurches) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Cabeçalho e Ações */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-700">
            Painel da Igreja Central
          </p>
          <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
            Saúde da Rede — {period.periodLabel}
          </h1>
          <p className="text-sm text-slate-500">
            Acompanhamento consolidado das {totals.totalChurches} igrejas cadastradas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-brand-700" />
            <select
              aria-label="Selecionar período"
              value={period.referenceDate}
              onChange={(e) => {
                const found = AVAILABLE_PERIODS.find(
                  (p) => p.referenceDate === e.target.value
                );
                if (found) setPeriod(found);
              }}
              className="input-field min-w-48 pl-9 pr-8 text-sm font-medium"
            >
              {AVAILABLE_PERIODS.map((p) => (
                <option key={p.referenceDate} value={p.referenceDate}>
                  {p.periodLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setExportOpen((o) => !o)}
              className="btn-primary relative z-20"
            >
              <Download className="h-4 w-4" />
              Exportar Planilha
              <ChevronDown className="h-4 w-4 opacity-80" />
            </button>

            {exportOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setExportOpen(false)}
                />
                <div className="absolute right-0 z-20 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl">
                  <button
                    type="button"
                    onClick={() => {
                      exportToXlsx(evaluations, period);
                      setExportOpen(false);
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
                    <div>
                      <p className="font-semibold">Excel / Planilhas (.xlsx)</p>
                      <p className="text-xs text-slate-500">1 linha por igreja</p>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      exportToCsv(evaluations, period);
                      setExportOpen(false);
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
                  >
                    <Download className="h-4 w-4 text-brand-700" />
                    <div>
                      <p className="font-semibold">CSV (UTF-8 com BOM)</p>
                      <p className="text-xs text-slate-500">Google Planilhas / Excel</p>
                    </div>
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Cards de resumo (KPIs principais) */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Resumo da rede">
        <div className="surface-card col-span-2 p-4 sm:p-5 lg:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Relatórios enviados
            </span>
            <CheckCircle2 className="h-4 w-4 text-brand-700" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
            {totals.submittedCount}{' '}
            <span className="text-base font-medium text-slate-400">
              / {totals.totalChurches}
            </span>
          </p>
          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-brand-700 transition-all duration-300"
              style={{ width: `${submissionPct}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {totals.pendingCount} pendente(s) • {submissionPct}% concluído
          </p>
        </div>

        <div className="surface-card p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Membros / FA&apos;s
            </span>
            <Users className="h-4 w-4 text-brand-700" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
            {totals.membersTotal}
          </p>
          <p className="tabular-nums mt-1.5 text-xs text-slate-500">
            {totals.fasTotal} FA&apos;s • {totals.membersLeftTotal} desligados
          </p>
        </div>

        <div className="surface-card p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Células / Crianças
            </span>
            <Target className="h-4 w-4 text-brand-700" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
            {totals.totalCells}
          </p>
          <p className="tabular-nums mt-1.5 text-xs text-slate-500">
            {totals.adultCellsTotal} ad. + {totals.youthCellsTotal} jov. • {totals.childrenTotal} crianças
          </p>
        </div>

        <div className="surface-card p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">
              Encontros / Batismos
            </span>
            <Sparkles className="h-4 w-4 text-brand-700" />
          </div>
          <p className="tabular-nums mt-2 text-2xl font-bold text-slate-900">
            {totals.encounterParticipantsTotal}{' '}
            <span className="text-base font-medium text-slate-400">
              / {totals.baptismsTotal}
            </span>
          </p>
          <p className="tabular-nums mt-1.5 text-xs text-slate-500">
            Mat.: {totals.maturityGraduatesTotal} • CTL: {totals.ctlGraduatesTotal} formados
          </p>
        </div>
      </section>

      {/* Consolidado de Alvos para o próximo período */}
      <section className="surface-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Soma de alvos para {period.targetPeriodLabel}
            </h2>
            <p className="text-xs text-slate-500">
              Calculado automaticamente conforme os pastores enviam os relatórios.
            </p>
          </div>
          <div className="grid grid-cols-5 gap-2 text-center sm:gap-4">
            {[
              { label: 'Células', value: totals.goalCellsTotal },
              { label: 'Crianças', value: totals.goalChildrenTotal },
              { label: 'Encontristas', value: totals.goalEncountersTotal },
              { label: 'Membros', value: totals.goalMembersTotal },
              { label: 'Batismos', value: totals.goalBaptismsTotal },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-slate-50 px-2 py-2 sm:px-3">
                <p className="tabular-nums text-base font-bold text-slate-900 sm:text-lg">
                  {item.value}
                </p>
                <p className="truncate text-[10px] font-medium text-slate-500 sm:text-xs">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Filtros e Semáforo */}
      <section className="surface-card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por saúde">
            {[
              { id: 'all' as const, label: `Todas (${totals.totalChurches})` },
              { id: 'green' as const, label: `Saudável (${totals.greenCount})` },
              { id: 'yellow' as const, label: `Atenção (${totals.yellowCount})` },
              { id: 'red' as const, label: `Crítico/Pend. (${totals.redCount})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setFilterLevel(pill.id)}
                className={`min-h-9 rounded-full px-3 text-xs font-semibold transition-colors ${
                  filterLevel === pill.id
                    ? 'bg-brand-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              placeholder="Buscar igreja ou cidade..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field min-h-10 py-2 pl-9 text-sm"
            />
          </div>
        </div>

        {/* Estado inicial quando nenhum relatório foi enviado */}
        {totals.submittedCount === 0 && (
          <div className="flex flex-col items-start justify-between gap-3 border-b border-slate-100 bg-brand-50/50 px-5 py-3.5 text-sm text-brand-900 sm:flex-row sm:items-center">
            <p>
              <strong>Coleta zerada:</strong> os títulos das colunas estão prontos e as 12 igrejas aguardam o primeiro envio de {period.periodLabel}.
            </p>
            <button
              type="button"
              onClick={onNavigateToReport}
              className="shrink-0 text-xs font-semibold text-brand-700 underline underline-offset-2 hover:text-brand-900"
            >
              Preencher um relatório teste
            </button>
          </div>
        )}

        {/* Tabela Desktop */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Igreja</th>
                <th className="px-3 py-3">Saúde</th>
                <th className="px-3 py-3 text-right">Membros</th>
                <th className="px-3 py-3 text-right">FA&apos;s</th>
                <th className="px-3 py-3 text-right">Células</th>
                <th className="px-3 py-3 text-right">Crianças</th>
                <th className="px-3 py-3 text-right">Deslig.</th>
                <th className="px-3 py-3 text-right">Encontr.</th>
                <th className="px-3 py-3 text-right">Batismos</th>
                <th className="px-3 py-3 text-right">Mat. / CTL</th>
                <th className="px-5 py-3">Status / Detalhe</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEvaluations.map((ev) => {
                const r = ev.report;
                return (
                  <tr
                    key={ev.church.id}
                    onClick={() => setSelectedDetail(ev)}
                    className="cursor-pointer transition-colors hover:bg-slate-50"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">
                        {ev.church.name}
                      </p>
                      <p className="text-xs text-slate-500">{ev.church.city}</p>
                    </td>
                    <td className="px-3 py-3.5">
                      <HealthBadge level={ev.level} label={ev.label} />
                    </td>
                    <td className="tabular-nums px-3 py-3.5 text-right font-medium text-slate-800">
                      {r ? r.membersCount : 0}
                    </td>
                    <td className="tabular-nums px-3 py-3.5 text-right text-slate-600">
                      {r ? r.regularAttendeesCount : 0}
                    </td>
                    <td className="tabular-nums px-3 py-3.5 text-right text-slate-600">
                      {r ? r.adultCellsCount + r.youthCellsCount : 0}
                    </td>
                    <td className="tabular-nums px-3 py-3.5 text-right text-slate-600">
                      {r ? r.childrenCount : 0}
                    </td>
                    <td className="tabular-nums px-3 py-3.5 text-right text-slate-600">
                      {r ? r.membersLeftCount : 0}
                    </td>
                    <td className="tabular-nums px-3 py-3.5 text-right text-slate-600">
                      {r ? r.encounterParticipantsCount : 0}
                    </td>
                    <td className="tabular-nums px-3 py-3.5 text-right text-slate-600">
                      {r ? r.baptismsCount : 0}
                    </td>
                    <td className="tabular-nums px-3 py-3.5 text-right text-slate-600">
                      {r ? `${r.maturityGraduatesCount} / ${r.ctlGraduatesCount}` : '0 / 0'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {ev.summary}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Cards empilhados Mobile */}
        <ul className="divide-y divide-slate-100 md:hidden">
          {filteredEvaluations.map((ev) => {
            const r = ev.report;
            return (
              <li key={ev.church.id}>
                <button
                  type="button"
                  onClick={() => setSelectedDetail(ev)}
                  className="flex w-full flex-col gap-2.5 px-4 py-4 text-left transition-colors active:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {ev.church.name}
                      </p>
                      <p className="text-xs text-slate-500">{ev.church.city}</p>
                    </div>
                    <HealthBadge level={ev.level} label={ev.label} />
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="rounded-lg bg-slate-50 py-1.5">
                      <p className="tabular-nums text-sm font-bold text-slate-900">
                        {r ? r.membersCount : 0}
                      </p>
                      <p className="text-[10px] text-slate-500">Membros</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 py-1.5">
                      <p className="tabular-nums text-sm font-bold text-slate-900">
                        {r ? r.regularAttendeesCount : 0}
                      </p>
                      <p className="text-[10px] text-slate-500">FA&apos;s</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 py-1.5">
                      <p className="tabular-nums text-sm font-bold text-slate-900">
                        {r ? r.adultCellsCount + r.youthCellsCount : 0}
                      </p>
                      <p className="text-[10px] text-slate-500">Células</p>
                    </div>
                    <div className="rounded-lg bg-slate-50 py-1.5">
                      <p className="tabular-nums text-sm font-bold text-slate-900">
                        {r ? r.baptismsCount : 0}
                      </p>
                      <p className="text-[10px] text-slate-500">Batismos</p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500">{ev.summary}</p>
                </button>
              </li>
            );
          })}
        </ul>

        {filteredEvaluations.length === 0 && (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            Nenhuma igreja encontrada para o filtro atual.
          </div>
        )}
      </section>

      {/* Ação discreta para zerar envios de teste */}
      {reports.length > 0 && (
        <div className="flex justify-end">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Zerar dados locais de teste
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs">
              <span className="font-medium text-rose-800">
                Apagar todos os envios salvos neste navegador?
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetReports();
                  setConfirmReset(false);
                }}
                className="rounded-lg bg-rose-600 px-2.5 py-1 font-semibold text-white hover:bg-rose-700"
              >
                Confirmar
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="rounded-lg px-2 py-1 font-medium text-slate-600 hover:bg-white"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      )}

      {/* Modal de detalhe da igreja */}
      {selectedDetail && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 backdrop-blur-[1px] sm:items-center sm:p-4"
          onClick={() => setSelectedDetail(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-title"
            className="w-full max-w-lg rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="detail-title" className="text-lg font-bold text-slate-900">
                  {selectedDetail.church.name}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedDetail.church.city} • {period.periodLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                aria-label="Fechar"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <HealthBadge level={selectedDetail.level} label={selectedDetail.label} size="md" />
              {selectedDetail.report && (
                <span className="text-xs text-slate-500">
                  Enviado em {formatDateTimePtBr(selectedDetail.report.submittedAt)}
                </span>
              )}
            </div>

            <ul className="mt-3 space-y-1 text-xs text-slate-600">
              {selectedDetail.reasons.map((reason) => (
                <li key={reason}>• {reason}</li>
              ))}
            </ul>

            {selectedDetail.report ? (
              <div className="mt-5 space-y-4 text-sm">
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                  {[
                    ['Membros', selectedDetail.report.membersCount],
                    ["FA's", selectedDetail.report.regularAttendeesCount],
                    ['Células adultos', selectedDetail.report.adultCellsCount],
                    ['Células jovens', selectedDetail.report.youthCellsCount],
                    ['Crianças', selectedDetail.report.childrenCount],
                    ['Desligados', selectedDetail.report.membersLeftCount],
                    ['Encontristas', selectedDetail.report.encounterParticipantsCount],
                    ['Batizandos', selectedDetail.report.baptismsCount],
                    ['Formados Maturidade', selectedDetail.report.maturityGraduatesCount],
                    ['Formados CTL', selectedDetail.report.ctlGraduatesCount],
                    ['Alvo células', selectedDetail.report.goalCells],
                    ['Alvo crianças', selectedDetail.report.goalChildren],
                    ['Alvo encontristas', selectedDetail.report.goalEncounters],
                    ['Alvo membros', selectedDetail.report.goalMembers],
                    ['Alvo batismo', selectedDetail.report.goalBaptisms],
                  ].map(([lbl, val]) => (
                    <div key={String(lbl)} className="rounded-xl bg-slate-50 p-2.5">
                      <p className="text-[11px] text-slate-500">{lbl}</p>
                      <p className="tabular-nums font-semibold text-slate-900">{val}</p>
                    </div>
                  ))}
                </div>

                <div className="space-y-1 rounded-xl border border-slate-100 p-3 text-xs text-slate-600">
                  <p>
                    <strong>Encontro:</strong>{' '}
                    {ENCOUNTER_TYPE_LABELS[selectedDetail.report.encounterType]}
                  </p>
                  <p>
                    <strong>Maturidade no Espírito:</strong>{' '}
                    {COURSE_STATUS_LABELS[selectedDetail.report.maturityStatus]}
                  </p>
                  <p>
                    <strong>CTL:</strong>{' '}
                    {COURSE_STATUS_LABELS[selectedDetail.report.ctlStatus]}
                  </p>
                  {selectedDetail.report.goalCellsNote && (
                    <p>
                      <strong>Obs. alvo de células:</strong>{' '}
                      {selectedDetail.report.goalCellsNote}
                    </p>
                  )}
                  {selectedDetail.report.prayerRequests && (
                    <p>
                      <strong>Pedidos de oração:</strong>{' '}
                      {selectedDetail.report.prayerRequests}
                    </p>
                  )}
                  {selectedDetail.report.notes && (
                    <p>
                      <strong>Observações:</strong> {selectedDetail.report.notes}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-xl bg-slate-50 p-4 text-center text-sm text-slate-600">
                Esta igreja ainda não enviou os números de {period.periodLabel}.
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="btn-secondary"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
