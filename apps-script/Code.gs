/** @OnlyCurrentDoc */

const SHEET_NAME = 'Leads';
const SOURCE_URL = 'https://cloud.everestdigital.com.br/';

function doPost(e) {
  try {
    const request = JSON.parse(e.postData.contents || '{}');
    const secret = PropertiesService.getScriptProperties().getProperty('EVEREST_INGEST_SECRET');
    if (!secret || request.secret !== secret) return json_({ ok: false });
    if (!['Em andamento', 'Concluído'].includes(request.status) ||
        !Number.isInteger(request.etapa) || request.etapa < 1 || request.etapa > 5 ||
        !Number.isInteger(request.revision) || request.revision < 1 || request.revision > 100000) {
      return json_({ ok: false });
    }

    const lead = request.lead || {};
    const id = clean_(lead.id, 36);
    if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id)) {
      return json_({ ok: false });
    }
    const value = (key, max) => safeCell_(clean_(lead[key] || '', max));
    const list = (key) => {
      if (!Array.isArray(lead[key]) || lead[key].length > 7) throw new Error('Invalid list');
      return safeCell_(lead[key].map(item => clean_(item, 90)).join(' | '));
    };
    const fields = [value('nome', 120), value('empresa', 180), value('email', 254),
      value('telefone', 32), list('frente'), list('ambiente'), list('motivo'),
      value('cargo', 120), value('faturamento', 90), value('cenario', 2000)];

    const lock = LockService.getDocumentLock() || LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
      if (!sheet) throw new Error('Sheet missing');
      const found = sheet.getRange('C:C').createTextFinder(id).matchEntireCell(true).findNext();
      const row = found ? found.getRow() : sheet.getLastRow() + 1;
      const previous = found ? sheet.getRange(row, 1, 1, 17).getValues()[0] : null;
      if (previous && (Number(previous[16]) >= request.revision || previous[3] === 'Concluído')) {
        return json_({ ok: true, id });
      }
      const now = new Date();
      const values = [previous ? previous[0] : now, now, id, request.status,
        ...fields, SOURCE_URL, request.etapa, request.revision];
      sheet.getRange(row, 1, 1, 17).setValues([values]);
      SpreadsheetApp.flush();
      return json_({ ok: true, id });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    console.error(error);
    return json_({ ok: false });
  }
}

function clean_(value, max) {
  if (typeof value !== 'string' || value.length > max) throw new Error('Invalid field');
  return value.trim().replace(/[\x00-\x1F]/g, ' ');
}

function safeCell_(value) {
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}
