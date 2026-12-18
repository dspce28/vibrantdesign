/**
 * Google Sheet side of the laptop WhatsApp sender.
 *
 * A row is messaged when its Status is "No Response" and its
 * "WhatsApp Status" cell is empty. The result (Sent / Failed) is written to
 * "WhatsApp Status", so the Status column itself is never changed.
 *
 * Install: Extensions > Apps Script, paste this file, set TOKEN and
 * SHEET_NAME, run setup() once (it also writes the header row on an empty tab), then Deploy > New deployment > Web app
 * (Execute as: Me, Who has access: Anyone).
 */
const TOKEN = 'CHANGE_ME_TO_A_LONG_RANDOM_STRING';
const SHEET_NAME = 'Sheet1';
const HEADER_ROW = 1;

const NAME_COLUMN = 'Name';
const PHONE_COLUMN = 'Contact Number';
const STATUS_COLUMN = 'Status';
const STATUS_VALUE = 'No Response';
const RESULT_COLUMN = 'WhatsApp Status';

// Written to row 1 by setup() when the tab is still empty.
const HEADERS = [
  'Timestamp', 'Name', 'Contact Number', 'Email ID', 'Property Type', 'Company Name',
  'Site Detail', 'Carpet Area', 'Location', 'Address', 'Budget', 'Lead From', 'Comment',
  'Type of Lead', '80/20', 'Planned Date', 'Actual', 'Delay', 'Client Remark', 'Status',
  'Reject Reason', 'Next Submission Task', 'Inquiry Code',
];

/**
 * Run once from the Apps Script editor before deploying.
 * - On an empty tab: writes the header row.
 * - Adds the "WhatsApp Status" column if it is missing.
 * - Marks every row that is ALREADY "No Response" as Skipped, so old leads
 *   are not all messaged at once. To message one anyway, clear its
 *   WhatsApp Status cell.
 */
function setup() {
  const sheet = getSheet_();
  if (!sheet) throw new Error('Sheet tab not found: ' + SHEET_NAME);
  if (sheet.getLastRow() === 0) {
    const head = sheet.getRange(HEADER_ROW, 1, 1, HEADERS.length);
    head.setNumberFormat('@'); // keeps "80/20" as text, not a date
    head.setValues([HEADERS]);
    head.setFontWeight('bold');
    sheet.setFrozenRows(HEADER_ROW);
    // Phone numbers stay exactly as typed (leading zeros, +91, etc.).
    const phoneCol = HEADERS.indexOf(PHONE_COLUMN) + 1;
    sheet.getRange(HEADER_ROW + 1, phoneCol, sheet.getMaxRows() - HEADER_ROW, 1).setNumberFormat('@');
  }
  let t = readTable_(sheet);
  if (!(key_(RESULT_COLUMN) in t.col)) {
    sheet.getRange(HEADER_ROW, t.values[0].length + 1).setValue(RESULT_COLUMN).setFontWeight('bold');
    t = readTable_(sheet);
  }
  let skipped = 0;
  for (let r = 1; r < t.values.length; r++) {
    if (isPending_(t, r)) {
      sheet.getRange(HEADER_ROW + r, t.col[key_(RESULT_COLUMN)] + 1).setValue('Skipped');
      skipped++;
    }
  }
  Logger.log('Setup done. Existing "' + STATUS_VALUE + '" rows marked Skipped: ' + skipped);
}

function doGet(e) {
  const p = e.parameter;
  if (p.token !== TOKEN) return json_({ error: 'bad token' });

  const sheet = getSheet_();
  if (!sheet) return json_({ error: 'sheet tab not found: ' + SHEET_NAME });
  const t = readTable_(sheet);
  for (const h of [NAME_COLUMN, PHONE_COLUMN, STATUS_COLUMN]) {
    if (!(key_(h) in t.col)) return json_({ error: 'missing column: ' + h });
  }
  if (!(key_(RESULT_COLUMN) in t.col)) {
    return json_({ error: 'column "' + RESULT_COLUMN + '" not found - run setup() in Apps Script first' });
  }

  if (p.action === 'mark') {
    const row = Number(p.row);
    const r = row - HEADER_ROW;
    if (!(r >= 1 && r < t.values.length)) return json_({ error: 'bad row' });
    sheet.getRange(row, t.col[key_(RESULT_COLUMN)] + 1).setValue(p.status === 'Sent' ? 'Sent' : 'Failed');
    return json_({ ok: true });
  }

  const rows = [];
  for (let r = 1; r < t.values.length; r++) {
    if (!isPending_(t, r)) continue;
    rows.push({
      row: HEADER_ROW + r,
      name: t.values[r][t.col[key_(NAME_COLUMN)]],
      phone: t.values[r][t.col[key_(PHONE_COLUMN)]],
      message: '',
    });
  }
  return json_({ rows: rows });
}

function isPending_(t, r) {
  return (
    key_(t.values[r][t.col[key_(STATUS_COLUMN)]]) === key_(STATUS_VALUE) &&
    String(t.values[r][t.col[key_(RESULT_COLUMN)]] || '').trim() === ''
  );
}

function getSheet_() {
  return SpreadsheetApp.getActive().getSheetByName(SHEET_NAME);
}

// values[0] is the header row; col maps normalised header -> column index.
function readTable_(sheet) {
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  const values = sheet.getRange(HEADER_ROW, 1, Math.max(lastRow - HEADER_ROW + 1, 1), lastCol).getDisplayValues();
  const col = {};
  values[0].forEach(function (h, i) {
    const k = key_(h);
    if (k && !(k in col)) col[k] = i;
  });
  return { values: values, col: col };
}

// Case-insensitive, and treats line breaks / repeated spaces in headers as one space.
function key_(s) {
  return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().toLowerCase();
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
