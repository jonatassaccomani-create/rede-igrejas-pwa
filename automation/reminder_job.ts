import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  fetchChurchesAndReports,
  loadConfig,
  type AutomationConfig,
  type ChurchRow,
} from './config.ts';

interface ReminderPayload {
  churchId: string;
  churchName: string;
  pastorName: string;
  email: string | null;
  phone: string | null;
  subject: string;
  messageText: string;
  directLink: string;
  dispatchedVia: string[];
}

function buildReminderMessage(church: ChurchRow, config: AutomationConfig): {
  subject: string;
  messageText: string;
  directLink: string;
} {
  const directLink = `${config.appBaseUrl}/#/report`;
  const greeting = church.pastor_name
    ? `Paz do Senhor, ${church.pastor_name}!`
    : `Paz do Senhor, liderança da igreja ${church.name}!`;

  const subject = `Lembrete: Relatório (${config.periodLabel}) — ${church.name}`;
  const messageText = [
    greeting,
    '',
    `Identificamos que o relatório referente a *${config.periodLabel}* da congregação *${church.name}* ainda está pendente.`,
    '',
    'O preenchimento pelo celular leva menos de 2 minutos:',
    directLink,
    '',
    'Agradecemos pela dedicação e cuidado com as vidas!',
    'Igreja Central — Rede de Igrejas',
  ].join('\n');

  return { subject, messageText, directLink };
}

async function sendViaResend(
  config: AutomationConfig,
  to: string,
  subject: string,
  text: string
): Promise<boolean> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.resendApiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: config.emailFrom,
      to: [to],
      subject,
      text,
    }),
  });
  if (!res.ok) {
    console.error(`[Resend] Falha ao enviar para ${to}: HTTP ${res.status}`);
    return false;
  }
  return true;
}

async function sendViaWhatsApp(
  config: AutomationConfig,
  phone: string,
  message: string
): Promise<boolean> {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return false;

  if (config.whatsappProvider === 'evolution') {
    const url = `${config.whatsappApiUrl}/message/sendText/${config.whatsappInstance}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        apikey: config.whatsappApiToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        number: digits,
        text: message,
      }),
    });
    if (!res.ok) {
      console.error(`[Evolution API] Falha para ${digits}: HTTP ${res.status}`);
      return false;
    }
    return true;
  }

  if (config.whatsappProvider === 'zapi') {
    const url = `${config.whatsappApiUrl}/send-text`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Client-Token': config.whatsappApiToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        phone: digits,
        message,
      }),
    });
    if (!res.ok) {
      console.error(`[Z-API] Falha para ${digits}: HTTP ${res.status}`);
      return false;
    }
    return true;
  }

  return false;
}

async function run(): Promise<void> {
  const config = loadConfig();
  const { churches, currentReports, source } = await fetchChurchesAndReports(config);

  const submittedIds = new Set(currentReports.map((r) => r.church_id));
  const pendingChurches = churches.filter((c) => !submittedIds.has(c.id));

  console.log(
    `[reminder_job] Período: ${config.periodLabel} (${config.referenceDate}) | Fonte: ${source} | Modo: ${
      config.dryRun ? 'DRY-RUN' : 'PRODUÇÃO'
    }`
  );
  console.log(
    `[reminder_job] Enviados: ${submittedIds.size}/${churches.length} | Pendentes: ${pendingChurches.length}`
  );

  const payloads: ReminderPayload[] = [];

  for (const church of pendingChurches) {
    const { subject, messageText, directLink } = buildReminderMessage(church, config);
    const dispatchedVia: string[] = [];

    if (!config.dryRun) {
      if (config.resendApiKey && church.contact_email) {
        const ok = await sendViaResend(config, church.contact_email, subject, messageText);
        if (ok) dispatchedVia.push('email:resend');
      }
      if (config.whatsappProvider !== 'none' && church.contact_phone) {
        const ok = await sendViaWhatsApp(config, church.contact_phone, messageText);
        if (ok) dispatchedVia.push(`whatsapp:${config.whatsappProvider}`);
      }
    }

    payloads.push({
      churchId: church.id,
      churchName: church.name,
      pastorName: church.pastor_name,
      email: church.contact_email,
      phone: church.contact_phone,
      subject,
      messageText,
      directLink,
      dispatchedVia,
    });
  }

  const outDir = join(process.cwd(), 'automation', 'out');
  mkdirSync(outDir, { recursive: true });
  const outFile = join(outDir, `reminders-${config.referenceDate}.json`);
  writeFileSync(
    outFile,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        periodLabel: config.periodLabel,
        dryRun: config.dryRun,
        source,
        pendingCount: payloads.length,
        reminders: payloads,
      },
      null,
      2
    ),
    'utf-8'
  );

  console.log(`[reminder_job] Prévia salva em ${outFile}`);
}

run().catch((err) => {
  console.error('[reminder_job] Erro fatal:', err);
  process.exit(1);
});
