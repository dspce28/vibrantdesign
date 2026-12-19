/**
 * Google Sheet side of the laptop WhatsApp sender.
 *
 * A row is messaged when its Status is "No Response" and its
 * "WhatsApp Status" cell is empty. The result (Sent / Failed) is written to
 * "WhatsApp Status", so the Status column itself is never changed.
 *
 * After sending, the laptop keeps checking each message and writes what
 * happened to it in "WhatsApp Delivery": Sent, Not received, Received, Read,
 * Replied or Ignored. The lead's reply text goes in "WhatsApp Reply".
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
const SENT_AT_COLUMN = 'WhatsApp Sent At';
const DELIVERY_COLUMN = 'WhatsApp Delivery';
const REPLY_COLUMN = 'WhatsApp Reply';
const MSG_ID_COLUMN = 'WhatsApp Msg ID'; // used to find the row again; do not edit
const TRACKING_COLUMNS = [SENT_AT_COLUMN, DELIVERY_COLUMN, REPLY_COLUMN, MSG_ID_COLUMN];
const DELIVERY_VALUES = ['Sent', 'Not received', 'Received', 'Read', 'Replied', 'Ignored'];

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
 * - Adds the "WhatsApp Status" and tracking columns if they are missing.
 *   (Safe to run again after updating this script.)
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
  [RESULT_COLUMN].concat(TRACKING_COLUMNS).forEach(function (h) {
    if (key_(h) in t.col) return;
    const c = t.values[0].length + 1;
    if (c > sheet.getMaxColumns()) sheet.insertColumnsAfter(sheet.getMaxColumns(), c - sheet.getMaxColumns());
    sheet.getRange(HEADER_ROW, c).setValue(h).setFontWeight('bold');
    t = readTable_(sheet);
  });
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
    const sent = p.status === 'Sent';
    setCell_(sheet, t, row, RESULT_COLUMN, sent ? 'Sent' : 'Failed');
    if (sent && p.msgId) {
      setCell_(sheet, t, row, SENT_AT_COLUMN, new Date());
      setCell_(sheet, t, row, DELIVERY_COLUMN, 'Sent');
      setCell_(sheet, t, row, MSG_ID_COLUMN, p.msgId);
    }
    return json_({ ok: true });
  }

  // Messages the laptop should keep checking: sent, and not yet replied to.
  if (p.action === 'track') {
    const out = [];
    if (key_(MSG_ID_COLUMN) in t.col && key_(DELIVERY_COLUMN) in t.col) {
      for (let r = 1; r < t.values.length; r++) {
        const msgId = String(t.values[r][t.col[key_(MSG_ID_COLUMN)]] || '').trim();
        const delivery = String(t.values[r][t.col[key_(DELIVERY_COLUMN)]] || '').trim();
        if (msgId && delivery !== 'Replied') out.push({ row: HEADER_ROW + r, msgId: msgId, delivery: delivery });
      }
    }
    // Messages sent before tracking existed: the laptop looks them up by phone.
    const untracked = [];
    if (key_(MSG_ID_COLUMN) in t.col) {
      for (let r = 1; r < t.values.length; r++) {
        if (String(t.values[r][t.col[key_(RESULT_COLUMN)]] || '').trim() !== 'Sent') continue;
        if (String(t.values[r][t.col[key_(MSG_ID_COLUMN)]] || '').trim() !== '') continue;
        untracked.push({ row: HEADER_ROW + r, phone: t.values[r][t.col[key_(PHONE_COLUMN)]] });
      }
    }
    return json_({ rows: out, untracked: untracked });
  }

  // Attach a message found in WhatsApp to a row that was sent before tracking.
  if (p.action === 'adopt') {
    const row = Number(p.row);
    const r = row - HEADER_ROW;
    if (!(key_(MSG_ID_COLUMN) in t.col)) return json_({ error: 'run setup() again to add the tracking columns' });
    if (!(r >= 1 && r < t.values.length)) return json_({ error: 'bad row' });
    // Rows may have moved since the list was read: the phone number must still match.
    const digits = function (v) { return String(v || '').replace(/\D/g, '').slice(-10); };
    if (!p.msgId || digits(t.values[r][t.col[key_(PHONE_COLUMN)]]) !== digits(p.phone)) return json_({ error: 'row changed' });
    if (String(t.values[r][t.col[key_(MSG_ID_COLUMN)]] || '').trim() !== '') return json_({ ok: true });
    setCell_(sheet, t, row, MSG_ID_COLUMN, p.msgId);
    setCell_(sheet, t, row, DELIVERY_COLUMN, 'Sent');
    if (Number(p.sentAt) > 0) setCell_(sheet, t, row, SENT_AT_COLUMN, new Date(Number(p.sentAt)));
    return json_({ ok: true });
  }

  // Finds the row by message id, so sorting or inserting rows cannot misplace it.
  if (p.action === 'update') {
    if (!(key_(MSG_ID_COLUMN) in t.col)) return json_({ error: 'run setup() again to add the tracking columns' });
    if (DELIVERY_VALUES.indexOf(p.delivery) < 0) return json_({ error: 'bad delivery value' });
    for (let r = 1; r < t.values.length; r++) {
      if (String(t.values[r][t.col[key_(MSG_ID_COLUMN)]] || '').trim() !== p.msgId) continue;
      setCell_(sheet, t, HEADER_ROW + r, DELIVERY_COLUMN, p.delivery);
      if (p.reply) setCell_(sheet, t, HEADER_ROW + r, REPLY_COLUMN, "'" + p.reply);
      return json_({ ok: true });
    }
    return json_({ error: 'message id not found' });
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

// Writes one cell by header name; does nothing if that column is absent.
function setCell_(sheet, t, row, header, value) {
  if (!(key_(header) in t.col)) return;
  sheet.getRange(row, t.col[key_(header)] + 1).setValue(value);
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
