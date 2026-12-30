/**
 * Alternativa leve para Google Apps Script (executar direto do Google Planilhas).
 * Como usar:
 * 1. Abra a planilha da rede → Extensões → Apps Script.
 * 2. Cole este código e ajuste APP_BASE_URL e PERIOD_LABEL.
 * 3. Em "Acionadores" (relógio), agende enviarLembretesIgrejasPendentes mensalmente.
 */

var APP_BASE_URL = 'https://seu-usuario.github.io/rede-igrejas/#/report';
var PERIOD_LABEL = '2º Semestre 2026';

function enviarLembretesIgrejasPendentes() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Igrejas');
  if (!sheet) {
    Logger.log('Crie uma aba chamada "Igrejas" com colunas: IGREJA | EMAIL | STATUS_ENVIO');
    return;
  }

  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    var churchName = String(rows[i][0] || '').trim();
    var email = String(rows[i][1] || '').trim();
    var status = String(rows[i][2] || '').trim().toLowerCase();

    if (!churchName || !email || status === 'enviado') continue;

    var subject = 'Lembrete: Relatório (' + PERIOD_LABEL + ') — ' + churchName;
    var body =
      'Paz do Senhor, liderança da igreja ' + churchName + '!\n\n' +
      'Identificamos que o relatório referente a ' + PERIOD_LABEL + ' ainda está pendente.\n' +
      'Preencha rapidamente pelo celular em:\n' + APP_BASE_URL + '\n\n' +
      'Igreja Central — Rede de Igrejas';

    MailApp.sendEmail(email, subject, body);
    Logger.log('Lembrete enviado para ' + churchName + ' (' + email + ')');
  }
}
