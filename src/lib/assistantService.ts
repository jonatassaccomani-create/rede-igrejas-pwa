import {
  computeNetworkTotals,
  evaluateChurchHealth,
  findPreviousPeriodReport,
} from './healthMetrics';
import type { Church, ChurchReport, ReportPeriod } from './types';

export type DocumentCategory = 'biblia' | 'estudo' | 'musica' | 'ata';

export type AssistantContext = 'all' | 'reports' | DocumentCategory;

export interface KnowledgeDoc {
  id: string;
  title: string;
  category: DocumentCategory;
  fileName: string;
  content: string;
  uploadedAt: string;
  sizeBytes: number;
}

export interface AssistantSource {
  type: 'report' | DocumentCategory;
  title: string;
  reference: string;
  excerpt?: string;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources: AssistantSource[];
  toolsUsed: string[];
  createdAt: string;
}

export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  biblia: 'Bíblia',
  estudo: 'Estudo',
  musica: 'Música / Cifra',
  ata: 'Ata',
};

export const ASSISTANT_CONTEXT_LABELS: Record<AssistantContext, string> = {
  all: 'Tudo',
  reports: 'Relatórios das Igrejas',
  biblia: 'Bíblia',
  estudo: 'Estudos',
  musica: 'Músicas/Cifras',
  ata: 'Atas',
};

const DOCS_STORAGE_KEY = 'rede_igrejas_knowledge_docs_v1';

export function getKnowledgeDocs(): KnowledgeDoc[] {
  const raw = localStorage.getItem(DOCS_STORAGE_KEY);
  if (!raw) return [];
  try {
    return JSON.parse(raw) as KnowledgeDoc[];
  } catch {
    return [];
  }
}

export function addKnowledgeDoc(doc: Omit<KnowledgeDoc, 'id' | 'uploadedAt'>): KnowledgeDoc[] {
  const created: KnowledgeDoc = {
    ...doc,
    id: `doc-${crypto.randomUUID()}`,
    uploadedAt: new Date().toISOString(),
  };
  const next = [created, ...getKnowledgeDocs()];
  localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function removeKnowledgeDoc(id: string): KnowledgeDoc[] {
  const next = getKnowledgeDocs().filter((d) => d.id !== id);
  localStorage.setItem(DOCS_STORAGE_KEY, JSON.stringify(next));
  return next;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function searchDocs(
  docs: KnowledgeDoc[],
  question: string,
  context: AssistantContext
): Array<{ doc: KnowledgeDoc; excerpt: string; score: number }> {
  const scoped =
    context === 'all' ? docs : docs.filter((d) => d.category === context);
  if (scoped.length === 0) return [];

  const terms = normalize(question)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 3);

  return scoped
    .map((doc) => {
      const hay = normalize(`${doc.title} ${doc.content}`);
      let score = 0;
      let firstMatch = -1;
      for (const term of terms) {
        const idx = hay.indexOf(term);
        if (idx >= 0) {
          score += 1;
          if (firstMatch === -1) firstMatch = idx;
        }
      }
      const start = Math.max(0, firstMatch - 40);
      const excerpt = doc.content
        ? doc.content.slice(start, start + 180).trim()
        : `Arquivo anexado: ${doc.fileName}`;
      return { doc, excerpt, score };
    })
    .filter((r) => r.score > 0 || scoped.length <= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);
}

/**
 * Executa resposta RAG híbrida local (modo demo):
 *  - Números sempre vêm das funções determinísticas (computeNetworkTotals / evaluateChurchHealth).
 *  - Trechos de documentos vêm da biblioteca local indexada.
 */
export function askLocalAssistant(params: {
  question: string;
  context: AssistantContext;
  period: ReportPeriod;
  churches: Church[];
  reports: ChurchReport[];
  docs: KnowledgeDoc[];
}): Omit<AssistantMessage, 'id' | 'role' | 'createdAt'> {
  const { question, context, period, churches, reports, docs } = params;
  const q = normalize(question);
  const sources: AssistantSource[] = [];
  const toolsUsed: string[] = [];
  const sections: string[] = [];

  const includeReports = context === 'all' || context === 'reports';
  const includeDocs = context !== 'reports';

  if (includeReports) {
    const evaluations = churches.map((church) => {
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

    const totals = computeNetworkTotals(evaluations);
    const pending = evaluations.filter((e) => !e.report).map((e) => e.church.name);
    const critical = evaluations.filter((e) => e.report && e.level === 'red');
    const attention = evaluations.filter((e) => e.report && e.level === 'yellow');

    const wantsMissing = /pendent|falta|atras|nao envi/.test(q);
    const wantsHealth = /saude|critic|atenc|alerta|deslig|queda|semaforo/.test(q);
    const wantsGoals = /alvo|meta|proxim/.test(q);

    if (wantsMissing) {
      toolsUsed.push('list_missing_reports');
      sections.push(
        pending.length > 0
          ? `Igrejas pendentes em ${period.periodLabel} (${pending.length}/${totals.totalChurches}):\n• ${pending.join('\n• ')}`
          : `Todas as ${totals.totalChurches} igrejas já enviaram o relatório de ${period.periodLabel}.`
      );
    }

    if (wantsHealth) {
      toolsUsed.push('compare_church_health');
      const lines: string[] = [];
      if (critical.length > 0) {
        lines.push(
          `Crítico (${critical.length}):\n` +
            critical.map((e) => `• ${e.church.name}: ${e.summary}`).join('\n')
        );
      }
      if (attention.length > 0) {
        lines.push(
          `Atenção (${attention.length}):\n` +
            attention.map((e) => `• ${e.church.name}: ${e.summary}`).join('\n')
        );
      }
      if (lines.length === 0) {
        lines.push(
          totals.submittedCount === 0
            ? `Ainda não há relatórios enviados em ${period.periodLabel} para avaliar alertas de saúde.`
            : `Nenhuma igreja enviada está em estado crítico ou de atenção em ${period.periodLabel}.`
        );
      }
      sections.push(lines.join('\n\n'));
    }

    if (wantsGoals) {
      toolsUsed.push('get_period_summary');
      sections.push(
        [
          `Soma de alvos para ${period.targetPeriodLabel}:`,
          `• Células: ${totals.goalCellsTotal}`,
          `• Crianças: ${totals.goalChildrenTotal}`,
          `• Encontristas: ${totals.goalEncountersTotal}`,
          `• Membros (meta projetada): ${totals.goalMembersTotal}`,
          `• Batismos: ${totals.goalBaptismsTotal}`,
        ].join('\n')
      );
    }

    if (!wantsMissing && !wantsHealth && !wantsGoals) {
      toolsUsed.push('get_period_summary');
      sections.push(
        [
          `Resumo determinístico (${period.periodLabel}):`,
          `• Relatórios enviados: ${totals.submittedCount} / ${totals.totalChurches} (${totals.pendingCount} pendente(s))`,
          `• Membros: ${totals.membersTotal} | FA's: ${totals.fasTotal}`,
          `• Células: ${totals.totalCells} (${totals.adultCellsTotal} adultos + ${totals.youthCellsTotal} jovens)`,
          `• Crianças: ${totals.childrenTotal} | Desligados: ${totals.membersLeftTotal}`,
          `• Encontristas: ${totals.encounterParticipantsTotal} | Batizandos: ${totals.baptismsTotal}`,
          `• Formados: Maturidade = ${totals.maturityGraduatesTotal} | CTL = ${totals.ctlGraduatesTotal}`,
        ].join('\n')
      );
    }

    sources.push({
      type: 'report',
      title: `Relatórios da Rede — ${period.periodLabel}`,
      reference: `Cálculo determinístico (${totals.submittedCount}/${totals.totalChurches} igrejas enviadas)`,
    });
  }

  if (includeDocs) {
    const matches = searchDocs(docs, question, context);
    if (matches.length > 0) {
      sections.push(
        'Trechos encontrados na biblioteca:\n' +
          matches
            .map(
              (m) =>
                `• ${m.doc.title} (${DOCUMENT_CATEGORY_LABELS[m.doc.category]}): "${m.excerpt}"`
            )
            .join('\n')
      );
      for (const m of matches) {
        sources.push({
          type: m.doc.category,
          title: m.doc.title,
          reference: m.doc.fileName,
          excerpt: m.excerpt,
        });
      }
    } else if (context !== 'all') {
      sections.push(
        `Nenhum documento encontrado na categoria "${ASSISTANT_CONTEXT_LABELS[context]}". Use o botão "Biblioteca / Upload" para adicionar arquivos (.txt, .md ou .pdf).`
      );
    }
  }

  return {
    text:
      sections.join('\n\n') ||
      'Não encontrei informações suficientes para essa pergunta no contexto selecionado.',
    sources,
    toolsUsed: Array.from(new Set(toolsUsed)),
  };
}
