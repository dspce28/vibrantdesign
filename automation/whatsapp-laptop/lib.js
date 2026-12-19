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
    let msgId = '';
    try {
      if (phone.length < 8) throw new Error('invalid phone number');
      msgId = (await send(phone, buildMessage(row, config.messageTemplate))) || '';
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
      await callSheet(config, { action: 'mark', row: row.row, status, msgId });
    } catch (err) {
      log(`Row ${row.row}: could not update sheet (${err.message})`);
    }
    if (sleep) await sleep(config.delayBetweenMessagesSeconds * 1000);
  }
  return rows.length;
}

/**
 * What happened to a sent message.
 *   ack: WhatsApp tick level (1 = one grey tick, 2 = two grey ticks, 3+ = blue ticks)
 *   reply: the lead's first message after ours, or null
 * Replied      - the lead wrote back
 * Ignored      - delivered (or read) but no reply after `ignoreAfterHours`
 * Read         - blue ticks, still inside the waiting period
 * Received     - two grey ticks, still inside the waiting period
 * Not received - still one tick after `notReceivedAfterMinutes`
 * Sent         - one tick, too early to tell
 */
function decideStatus({ ack, sentAtMs, reply }, config, nowMs = Date.now()) {
  if (reply) return 'Replied';
  const ageMs = nowMs - sentAtMs;
  if (ack >= 2) {
    if (ageMs > config.ignoreAfterHours * 3600 * 1000) return 'Ignored';
    return ack >= 3 ? 'Read' : 'Received';
  }
  return ageMs > config.notReceivedAfterMinutes * 60 * 1000 ? 'Not received' : 'Sent';
}

/**
 * One pass over sent messages that have no reply yet: look each one up in
 * WhatsApp and write any change to the sheet.
 * `inspect(msgId)` returns { ack, sentAtMs, reply: { body } | null }, or null
 * if WhatsApp no longer has the message.
 */
async function trackOnce({ config, inspect, findSent, notFound = new Set(), log = console.log, now = Date.now }) {
  const { rows = [], untracked = [] } = await callSheet(config, { action: 'track' });
  let changed = 0;

  // Messages sent before tracking existed: find them in the chat and attach them.
  for (const row of findSent ? untracked : []) {
    const phone = normalizePhone(row.phone, config.defaultCountryCode);
    const key = row.row + ':' + phone;
    if (notFound.has(key)) continue;
    let found;
    try {
      found = await findSent(phone);
    } catch (err) {
      if (err.transient) throw err;
      found = null;
    }
    if (!found) {
      notFound.add(key); // not looked up again until the sender restarts
      continue;
    }
    try {
      await callSheet(config, { action: 'adopt', row: row.row, phone, msgId: found.msgId, sentAt: found.sentAtMs });
      rows.push({ row: row.row, msgId: found.msgId, delivery: 'Sent' });
      log(`Row ${row.row}: found the earlier message, now tracking it`);
    } catch (err) {
      log(`Row ${row.row}: could not attach earlier message (${err.message})`);
    }
  }
  for (const row of rows) {
    let info;
    try {
      info = await inspect(row.msgId);
    } catch (err) {
      if (err.transient) throw err;
      log(`Row ${row.row}: could not check message (${err.message})`);
      continue;
    }
    if (!info) continue;
    if (now() - info.sentAtMs > config.trackDays * 86400 * 1000 && !info.reply) continue;
    const delivery = decideStatus(info, config, now());
    if (delivery === row.delivery) continue;
    const reply = info.reply ? String(info.reply.body || '[media]').slice(0, 300) : '';
    try {
      await callSheet(config, { action: 'update', msgId: row.msgId, delivery, reply });
      log(`Row ${row.row}: ${delivery}`);
      changed++;
    } catch (err) {
      log(`Row ${row.row}: could not update sheet (${err.message})`);
    }
  }
  return changed;
}

// True if `body` is our message: the template with any name filled in.
function matchesTemplate(body, template) {
  const parts = String(template).split(/\{name\}/i);
  const text = String(body || '');
  return text.startsWith(parts[0]) && text.endsWith(parts[parts.length - 1]) && text.length >= parts.join('').length;
}

module.exports = {
  matchesTemplate,
  decideStatus,
  trackOnce, normalizePhone, buildMessage, callSheet, processOnce };
