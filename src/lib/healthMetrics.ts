import type {
  Church,
  ChurchHealthEvaluation,
  ChurchReport,
  ReportPeriod,
} from './types';

function pctChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

export function findPreviousPeriodReport(
  reports: ChurchReport[],
  churchId: string,
  currentPeriod: ReportPeriod
): ChurchReport | null {
  const candidates = reports
    .filter(
      (r) =>
        r.churchId === churchId &&
        r.periodType === currentPeriod.periodType &&
        r.referenceDate < currentPeriod.referenceDate
    )
    .sort((a, b) => b.referenceDate.localeCompare(a.referenceDate));

  return candidates[0] ?? null;
}

/**
 * Avalia de forma determinística o semáforo de saúde de uma igreja no período.
 * Segue estritamente as regras de AGENTS.md.
 */
export function evaluateChurchHealth(
  church: Church,
  report: ChurchReport | null,
  previousReport: ChurchReport | null
): ChurchHealthEvaluation {
  if (!report) {
    return {
      church,
      report: null,
      previousReport,
      level: 'red',
      label: 'Pendente',
      summary: 'Aguardando envio',
      reasons: ['Relatório do período ainda não foi enviado.'],
      churnRate: null,
      membersDeltaPct: null,
    };
  }

  const churnRate =
    report.membersCount > 0
      ? (report.membersLeftCount / report.membersCount) * 100
      : report.membersLeftCount > 0
        ? 100
        : 0;

  const membersDeltaPct = previousReport
    ? pctChange(report.membersCount, previousReport.membersCount)
    : null;
  const fasDeltaPct = previousReport
    ? pctChange(report.regularAttendeesCount, previousReport.regularAttendeesCount)
    : null;

  const criticalReasons: string[] = [];
  const attentionReasons: string[] = [];

  if (churnRate > 15) {
    criticalReasons.push(
      `Taxa de desligamento elevada (${churnRate.toFixed(1)}% do rol de membros).`
    );
  } else if (churnRate > 8) {
    attentionReasons.push(
      `Taxa de desligamento em atenção (${churnRate.toFixed(1)}% do rol).`
    );
  }

  if (membersDeltaPct !== null && membersDeltaPct < -15) {
    criticalReasons.push(
      `Queda de ${Math.abs(membersDeltaPct).toFixed(1)}% em membros vs. período anterior.`
    );
  } else if (membersDeltaPct !== null && membersDeltaPct < 0) {
    attentionReasons.push(
      `Leve redução de ${Math.abs(membersDeltaPct).toFixed(1)}% em membros.`
    );
  }

  if (fasDeltaPct !== null && fasDeltaPct < -15) {
    criticalReasons.push(
      `Queda de ${Math.abs(fasDeltaPct).toFixed(1)}% em FA's vs. período anterior.`
    );
  }

  if (report.encounterType === 'none' && report.baptismsCount === 0) {
    attentionReasons.push('Sem encontro e sem batismo registrados no período.');
  }

  if (report.maturityStatus === 'in_progress' || report.ctlStatus === 'in_progress') {
    attentionReasons.push('Curso de capacitação em andamento.');
  }

  if (criticalReasons.length > 0) {
    return {
      church,
      report,
      previousReport,
      level: 'red',
      label: 'Crítico',
      summary: criticalReasons[0],
      reasons: [...criticalReasons, ...attentionReasons],
      churnRate,
      membersDeltaPct,
    };
  }

  if (attentionReasons.length > 0) {
    return {
      church,
      report,
      previousReport,
      level: 'yellow',
      label: 'Atenção',
      summary: attentionReasons[0],
      reasons: attentionReasons,
      churnRate,
      membersDeltaPct,
    };
  }

  return {
    church,
    report,
    previousReport,
    level: 'green',
    label: 'Saudável',
    summary: 'Enviado no prazo e indicadores estáveis.',
    reasons: ['Relatório entregue com indicadores dentro da meta esperada.'],
    churnRate,
    membersDeltaPct,
  };
}

export interface NetworkTotals {
  totalChurches: number;
  submittedCount: number;
  pendingCount: number;
  greenCount: number;
  yellowCount: number;
  redCount: number;
  membersTotal: number;
  fasTotal: number;
  adultCellsTotal: number;
  youthCellsTotal: number;
  totalCells: number;
  childrenTotal: number;
  membersLeftTotal: number;
  encountersConductedCount: number;
  encounterParticipantsTotal: number;
  baptismsTotal: number;
  maturityGraduatesTotal: number;
  ctlGraduatesTotal: number;
  goalCellsTotal: number;
  goalChildrenTotal: number;
  goalEncountersTotal: number;
  goalMembersTotal: number;
  goalBaptismsTotal: number;
}

export function computeNetworkTotals(
  evaluations: ChurchHealthEvaluation[]
): NetworkTotals {
  const totals: NetworkTotals = {
    totalChurches: evaluations.length,
    submittedCount: 0,
    pendingCount: 0,
    greenCount: 0,
    yellowCount: 0,
    redCount: 0,
    membersTotal: 0,
    fasTotal: 0,
    adultCellsTotal: 0,
    youthCellsTotal: 0,
    totalCells: 0,
    childrenTotal: 0,
    membersLeftTotal: 0,
    encountersConductedCount: 0,
    encounterParticipantsTotal: 0,
    baptismsTotal: 0,
    maturityGraduatesTotal: 0,
    ctlGraduatesTotal: 0,
    goalCellsTotal: 0,
    goalChildrenTotal: 0,
    goalEncountersTotal: 0,
    goalMembersTotal: 0,
    goalBaptismsTotal: 0,
  };

  for (const ev of evaluations) {
    if (ev.level === 'green') totals.greenCount += 1;
    else if (ev.level === 'yellow') totals.yellowCount += 1;
    else totals.redCount += 1;

    if (!ev.report) {
      totals.pendingCount += 1;
      continue;
    }

    const r = ev.report;
    totals.submittedCount += 1;
    totals.membersTotal += r.membersCount;
    totals.fasTotal += r.regularAttendeesCount;
    totals.adultCellsTotal += r.adultCellsCount;
    totals.youthCellsTotal += r.youthCellsCount;
    totals.totalCells += r.adultCellsCount + r.youthCellsCount;
    totals.childrenTotal += r.childrenCount;
    totals.membersLeftTotal += r.membersLeftCount;
    if (r.encounterType !== 'none') totals.encountersConductedCount += 1;
    totals.encounterParticipantsTotal += r.encounterParticipantsCount;
    totals.baptismsTotal += r.baptismsCount;
    totals.maturityGraduatesTotal += r.maturityGraduatesCount;
    totals.ctlGraduatesTotal += r.ctlGraduatesCount;
    totals.goalCellsTotal += r.goalCells;
    totals.goalChildrenTotal += r.goalChildren;
    totals.goalEncountersTotal += r.goalEncounters;
    totals.goalMembersTotal += r.goalMembers;
    totals.goalBaptismsTotal += r.goalBaptisms;
  }

  return totals;
}
