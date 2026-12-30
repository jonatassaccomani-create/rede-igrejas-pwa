import * as XLSX from 'xlsx';
import { formatDateTimePtBr } from './dataService';
import {
  COURSE_STATUS_LABELS,
  ENCOUNTER_TYPE_LABELS,
  REPORT_COLUMNS_HEADERS,
  type ChurchHealthEvaluation,
  type ReportPeriod,
} from './types';

type SpreadsheetCell = string | number;

function buildRows(evaluations: ChurchHealthEvaluation[]): SpreadsheetCell[][] {
  return evaluations.map(({ church, report }) => {
    if (!report) {
      return [
        '',
        church.name,
        0,
        0,
        0,
        0,
        0,
        0,
        '',
        0,
        0,
        '',
        0,
        '',
        0,
        0,
        '',
        0,
        0,
        0,
        0,
        '',
        '',
      ];
    }

    return [
      formatDateTimePtBr(report.submittedAt),
      church.name,
      report.membersCount,
      report.regularAttendeesCount,
      report.adultCellsCount,
      report.youthCellsCount,
      report.childrenCount,
      report.membersLeftCount,
      ENCOUNTER_TYPE_LABELS[report.encounterType],
      report.encounterParticipantsCount,
      report.baptismsCount,
      COURSE_STATUS_LABELS[report.maturityStatus],
      report.maturityGraduatesCount,
      COURSE_STATUS_LABELS[report.ctlStatus],
      report.ctlGraduatesCount,
      report.goalCells,
      report.goalCellsNote,
      report.goalChildren,
      report.goalEncounters,
      report.goalMembers,
      report.goalBaptisms,
      report.prayerRequests,
      report.notes,
    ];
  });
}

function escapeCsvCell(value: SpreadsheetCell): string {
  const str = String(value ?? '');
  if (/[",;\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function safeFileSlug(label: string): string {
  return label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Gera CSV em UTF-8 com BOM (\uFEFF) para abrir acentos perfeitamente no Excel e Google Planilhas.
 */
export function exportToCsv(
  evaluations: ChurchHealthEvaluation[],
  period: ReportPeriod
): void {
  const header = [...REPORT_COLUMNS_HEADERS].map(escapeCsvCell).join(',');
  const rows = buildRows(evaluations).map((row) => row.map(escapeCsvCell).join(','));
  const csvContent = `\uFEFF${[header, ...rows].join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `relatorios-rede-${safeFileSlug(period.periodLabel)}.csv`);
}

/**
 * Gera XLSX compatível com Microsoft Excel e Google Planilhas, uma linha por igreja.
 */
export function exportToXlsx(
  evaluations: ChurchHealthEvaluation[],
  period: ReportPeriod
): void {
  const sheetData: SpreadsheetCell[][] = [
    [...REPORT_COLUMNS_HEADERS],
    ...buildRows(evaluations),
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
  worksheet['!cols'] = REPORT_COLUMNS_HEADERS.map((h) => ({
    wch: Math.min(Math.max(h.length + 2, 14), 38),
  }));

  const workbook = XLSX.utils.book_new();
  const sheetName = period.periodLabel.slice(0, 31);
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);

  XLSX.writeFile(
    workbook,
    `relatorios-rede-${safeFileSlug(period.periodLabel)}.xlsx`
  );
}
