/**
 * Google Sheet side of the laptop WhatsApp sender.
 * Paste into Extensions > Apps Script, set TOKEN, then
 * Deploy > New deployment > Web app (Execute as: Me, Access: Anyone).
 *
 * Sheet header row must contain: Name, Phone, Flag  (Message is optional).
 */
const TOKEN = 'CHANGE_ME_TO_A_LONG_RANDOM_STRING';
const SHEET_NAME = 'Sheet1';
const FLAG_VALUE = 'Send';

function doGet(e) {
  const p = e.parameter;
  if (p.token !== TOKEN) return json({ error: 'bad token' });

  const sheet = SpreadsheetApp.getActive().getSheetByName(SHEET_NAME);
  const values = sheet.getDataRange().getDisplayValues();
  const col = {};
  values[0].forEach((h, i) => (col[h.trim().toLowerCase()] = i));
  for (const h of ['name', 'phone', 'flag']) {
    if (!(h in col)) return json({ error: 'missing column: ' + h });
  }

  if (p.action === 'mark') {
    const row = Number(p.row);
    if (!(row >= 2 && row <= values.length)) return json({ error: 'bad row' });
    sheet.getRange(row, col.flag + 1).setValue(p.status === 'Sent' ? 'Sent' : 'Failed');
    return json({ ok: true });
  }

  const rows = [];
  for (let r = 1; r < values.length; r++) {
    if (values[r][col.flag].trim().toLowerCase() !== FLAG_VALUE.toLowerCase()) continue;
    rows.push({
      row: r + 1,
      name: values[r][col.name],
      phone: values[r][col.phone],
      message: 'message' in col ? values[r][col.message] : '',
    });
  }
  return json({ rows });
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
