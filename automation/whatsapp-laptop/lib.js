// Sheet polling + send loop, kept separate from WhatsApp so it can be tested.

function normalizePhone(raw, defaultCountryCode) {
  const d = String(raw ?? '').replace(/\D/g, '').replace(/^0+/, '');
  if (d.length === 10) return defaultCountryCode + d;
  return d;
}

function buildMessage(row, template) {
  const text = row.message && row.message.trim() ? row.message : template;
  return text.replace(/\{name\}/gi, (row.name || '').trim() || 'there');
}

async function callSheet(config, params) {
  const url = new URL(config.webAppUrl);
  url.searchParams.set('token', config.token);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, String(v));
  const res = await fetch(url, { redirect: 'follow' });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Sheet did not return JSON (HTTP ${res.status}). Check the web app URL and that access is "Anyone".`);
  }
  if (data.error) throw new Error('Sheet error: ' + data.error);
  return data;
}

/**
 * One pass: fetch flagged rows, send each, write the result back.
 * `send(phone, text)` must throw if the message could not be sent.
 * `done` remembers rows already sent so a failed write-back never causes a resend.
 */
async function processOnce({ config, send, done, log = console.log, sleep }) {
  const { rows = [] } = await callSheet(config, { action: 'list' });
  for (const row of rows) {
    if (done.has(row.row)) {
      await callSheet(config, { action: 'mark', row: row.row, status: 'Sent' }).catch(() => {});
      continue;
    }
    const phone = normalizePhone(row.phone, config.defaultCountryCode);
    let status = 'Sent';
    try {
      if (phone.length < 8) throw new Error('invalid phone number');
      await send(phone, buildMessage(row, config.messageTemplate));
      done.add(row.row);
      log(`Row ${row.row}: sent to ${phone}`);
    } catch (err) {
      // A browser hiccup is not the lead's fault: leave the row untouched so it
      // is retried, and let the caller restart WhatsApp.
      if (err.transient) throw err;
      status = 'Failed';
      log(`Row ${row.row}: FAILED (${err.message})`);
    }
    try {
      await callSheet(config, { action: 'mark', row: row.row, status });
    } catch (err) {
      log(`Row ${row.row}: could not update sheet (${err.message})`);
    }
    if (sleep) await sleep(config.delayBetweenMessagesSeconds * 1000);
  }
  return rows.length;
}

module.exports = { normalizePhone, buildMessage, callSheet, processOnce };
