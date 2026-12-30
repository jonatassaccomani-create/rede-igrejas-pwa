import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  fetchChurchesAndReports,
  loadConfig,
  type ChurchReportRow,
} from './config.ts';

function pctChange(curr: number, prev: number): number | null {
  if (prev <= 0) return null;
  return ((curr - prev) / prev) * 100;
}

function fmtPct(value: number | null): string {
  if (value === null) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(1)}%`;
}

function sumField(rows: ChurchReportRow[], fn: (r: ChurchReportRow) => number): number {
  return rows.reduce((acc, r) => acc + fn(r), 0);
}

function detectRecurringPrayerThemes(reports: ChurchReportRow[]): Array<{ term: string; count: number }> {
  const stopWords = new Set([
    'para', 'como', 'mais', 'pela', 'pelo', 'pelas', 'pelos', 'com', 'sem',
    'sobre', 'que', 'dos', 'das', 'nos', 'nas', 'uma', 'uns', 'umas', 'por',
    'esta', 'este', 'essa', 'esse', 'igreja', 'deus', 'senhor', 'jesus', 'oracao',
    'oração', 'pedimos', 'orar', 'favor', 'muito', 'todos', 'todas',
  ]);

  const counts = new Map<string, number>();

  for (const r of reports) {
    if (!r.prayer_requests) continue;
    const words = r.prayer_requests
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !stopWords.has(w));

    const uniqueInReport = new Set(words);
    for (const w of uniqueInReport) {
      counts.set(w, (counts.get(w) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([term, count]) => ({ term, count }));
}

function buildHtmlSummary(markdown: string, title: string): string {
  const escaped = markdown
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  const lines = escaped.split('\n').map((line) => {
    if (line.startsWith('# ')) return `<h1 style="color:#0f4c5c;margin:0 0 12px">${line.slice(2)}</h1>`;
    if (line.startsWith('## ')) return `<h2 style="color:#0f4c5c;margin:20px 0 8px;font-size:16px">${line.slice(3)}</h2>`;
    if (line.startsWith('- ')) return `<li style="margin:4px 0">${line.slice(2)}</li>`;
    if (line.trim() === '') return '<br />';
    return `<p style="margin:4px 0">${line}</p>`;
  });

  return `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8" /><title>${title}</title></head>
<body style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#1e293b;max-width:680px;margin:24px auto;padding:0 16px;line-height:1.5">
${lines.join('\n')}
</body>
</html>`;
}

async function run(): Promise<void> {
  const config = loadConfig();
  const { churches, currentReports, previousReports, source } =
    await fetchChurchesAndReports(config);

  const currentByChurch = new Map(currentReports.map((r) => [r.church_id, r]));
  const prevByChurch = new Map(previousReports.map((r) => [r.church_id, r]));

  const pending = churches.filter((c) => !currentByChurch.has(c.id));

  // Totais determinísticos (nunca delegados ao LLM)
  const currMembers = sumField(currentReports, (r) => r.members_count);
  const prevMembers = sumField(previousReports, (r) => r.members_count);
  const currFas = sumField(currentReports, (r) => r.regular_attendees_count);
  const prevFas = sumField(previousReports, (r) => r.regular_attendees_count);
  const currCells = sumField(currentReports, (r) => r.adult_cells_count + r.youth_cells_count);
  const currChildren = sumField(currentReports, (r) => r.children_count);
  const currLeft = sumField(currentReports, (r) => r.members_left_count);
  const currEncounterParticipants = sumField(currentReports, (r) => r.encounter_participants_count);
  const currBaptisms = sumField(currentReports, (r) => r.baptisms_count);
  const currMaturity = sumField(currentReports, (r) => r.maturity_graduates_count);
  const currCtl = sumField(currentReports, (r) => r.ctl_graduates_count);

  const dropAlerts: string[] = [];
  const churnAlerts: string[] = [];
  const attentionAlerts: string[] = [];

  for (const church of churches) {
    const curr = currentByChurch.get(church.id);
    const prev = prevByChurch.get(church.id);
    if (!curr) continue;

    if (prev) {
      const mDelta = pctChange(curr.members_count, prev.members_count);
      const fDelta = pctChange(curr.regular_attendees_count, prev.regular_attendees_count);
      if (mDelta !== null && mDelta < -15) {
        dropAlerts.push(
          `${church.name}: queda de ${Math.abs(mDelta).toFixed(1)}% em membros (${prev.members_count} → ${curr.members_count}).`
        );
      }
      if (fDelta !== null && fDelta < -15) {
        dropAlerts.push(
          `${church.name}: queda de ${Math.abs(fDelta).toFixed(1)}% em FA's (${prev.regular_attendees_count} → ${curr.regular_attendees_count}).`
        );
      }
    }

    const churnRate =
      curr.members_count > 0 ? (curr.members_left_count / curr.members_count) * 100 : 0;
    if (churnRate > 15) {
      churnAlerts.push(
        `${church.name}: desligamentos em ${churnRate.toFixed(1)}% do rol (${curr.members_left_count} de ${curr.members_count}).`
      );
    }

    if (curr.encounter_type === 'none' && curr.baptisms_count === 0) {
      attentionAlerts.push(`${church.name}: sem encontro e sem batismo no período.`);
    }
    if (curr.maturity_status === 'in_progress' || curr.ctl_status === 'in_progress') {
      attentionAlerts.push(`${church.name}: curso de capacitação ainda em andamento.`);
    }
  }

  const prayerThemes = detectRecurringPrayerThemes(currentReports);

  const mdLines = [
    `# Resumo Executivo de Saúde da Rede — ${config.periodLabel}`,
    `Comparativo com: ${config.previousPeriodLabel} | Fonte: ${source}`,
    '',
    '## 1. Adesão e Consolidado Numérico',
    `- Relatórios enviados: ${currentReports.length} de ${churches.length} igrejas (${pending.length} pendente(s))`,
    `- Total de membros: ${currMembers} (variação vs. anterior: ${fmtPct(pctChange(currMembers, prevMembers))})`,
    `- Total de FA's (Frequentadores Assíduos): ${currFas} (variação vs. anterior: ${fmtPct(pctChange(currFas, prevFas))})`,
    `- Total de células: ${currCells}`,
    `- Total de crianças: ${currChildren}`,
    `- Desligamentos do rol (perdidos): ${currLeft}`,
    `- Encontristas: ${currEncounterParticipants} | Batizandos: ${currBaptisms}`,
    `- Formados: Maturidade no Espírito = ${currMaturity} | CTL = ${currCtl}`,
    '',
    '## 2. Igrejas com Relatório Pendente',
    ...(pending.length > 0
      ? pending.map((c) => `- ${c.name} (${c.city})`)
      : ['- Nenhuma igreja pendente. Parabéns à rede!']),
    '',
    '## 3. Alertas Críticos (Queda > 15% ou Desligamento > 15%)',
    ...(dropAlerts.length > 0 || churnAlerts.length > 0
      ? [...dropAlerts, ...churnAlerts].map((a) => `- ${a}`)
      : ['- Nenhum alerta crítico detectado no período.']),
    '',
    '## 4. Pontos de Atenção',
    ...(attentionAlerts.length > 0
      ? attentionAlerts.map((a) => `- ${a}`)
      : ['- Nenhum ponto de atenção adicional.']),
    '',
    '## 5. Temas Recorrentes em Pedidos de Oração',
    ...(prayerThemes.length > 0
      ? prayerThemes.map((t) => `- ${t.term} (citado em ${t.count} igrejas)`)
      : ['- Nenhum tema recorrente identificado ainda.']),
  ];

  const markdown = mdLines.join('\n');
  const html = buildHtmlSummary(markdown, `Resumo de Saúde — ${config.periodLabel}`);

  const outDir = join(process.cwd(), 'automation', 'out');
  mkdirSync(outDir, { recursive: true });
  const mdPath = join(outDir, `health-summary-${config.referenceDate}.md`);
  const htmlPath = join(outDir, `health-summary-${config.referenceDate}.html`);
  writeFileSync(mdPath, markdown, 'utf-8');
  writeFileSync(htmlPath, html, 'utf-8');

  if (!config.dryRun && config.resendApiKey && config.adminSummaryEmail) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: config.emailFrom,
        to: [config.adminSummaryEmail],
        subject: `Resumo de Saúde da Rede — ${config.periodLabel}`,
        html,
        text: markdown,
      }),
    });
    if (!res.ok) {
      console.error(`[health_summary_job] Falha ao enviar e-mail Resend: HTTP ${res.status}`);
    } else {
      console.log(`[health_summary_job] Resumo enviado para ${config.adminSummaryEmail}`);
    }
  }

  console.log(`[health_summary_job] Markdown salvo em ${mdPath}`);
  console.log(`[health_summary_job] HTML salvo em ${htmlPath}`);
}

run().catch((err) => {
  console.error('[health_summary_job] Erro fatal:', err);
  process.exit(1);
});
