// Tracking logic against a fake sheet and fake WhatsApp. Run by `npm test`.
const http = require('http');
const assert = require('assert');
const { processOnce, trackOnce, decideStatus } = require('./lib');

const H = 3600e3, M = 60e3;
const cfg = { ignoreAfterHours: 24, notReceivedAfterMinutes: 30, trackDays: 7 };
const at = (ack, ageMs, reply) => decideStatus({ ack, sentAtMs: 0, reply }, cfg, ageMs);
assert.strictEqual(at(1, 5 * M), 'Sent');
assert.strictEqual(at(1, 31 * M), 'Not received');
assert.strictEqual(at(0, 2 * H), 'Not received');
assert.strictEqual(at(2, 1 * H), 'Received');
assert.strictEqual(at(3, 1 * H), 'Read');
assert.strictEqual(at(2, 25 * H), 'Ignored');
assert.strictEqual(at(3, 25 * H), 'Ignored');
assert.strictEqual(at(3, 25 * H, { body: 'hi' }), 'Replied');
assert.strictEqual(at(1, 1 * M, { body: 'hi' }), 'Replied');

const sheet = { 2: { flag: 'Send', name: 'A', phone: '9000000001' } };
const server = http.createServer((req, res) => {
  const q = new URL(req.url, 'http://x').searchParams;
  const out = (o) => res.end(JSON.stringify(o));
  const a = q.get('action');
  if (a === 'list') return out({ rows: Object.keys(sheet).filter((r) => sheet[r].flag === 'Send').map((r) => ({ row: +r, ...sheet[r], message: '' })) });
  if (a === 'mark') { Object.assign(sheet[q.get('row')], { flag: q.get('status'), msgId: q.get('msgId'), delivery: 'Sent' }); return out({ ok: true }); }
  if (a === 'adopt') { Object.assign(sheet[q.get('row')], { msgId: q.get('msgId'), delivery: 'Sent' }); return out({ ok: true }); }
  if (a === 'track') return out({ untracked: Object.keys(sheet).filter((r) => sheet[r].flag === 'Sent' && !sheet[r].msgId).map((r) => ({ row: +r, phone: sheet[r].phone })), rows: Object.keys(sheet).filter((r) => sheet[r].msgId && sheet[r].delivery !== 'Replied').map((r) => ({ row: +r, msgId: sheet[r].msgId, delivery: sheet[r].delivery })) });
  if (a === 'update') { const r = Object.values(sheet).find((x) => x.msgId === q.get('msgId')); if (!r) return out({ error: 'message id not found' }); r.delivery = q.get('delivery'); if (q.get('reply')) r.reply = q.get('reply'); return out({ ok: true }); }
  out({ error: 'bad action' });
});

server.listen(0, async () => {
  const config = { ...cfg, webAppUrl: `http://127.0.0.1:${server.address().port}/exec`, token: 't', defaultCountryCode: '91', messageTemplate: 'Hi {name}', delayBetweenMessagesSeconds: 0 };
  const log = () => {};
  await processOnce({ config, send: async () => 'true_919000000001@c.us_ABC', done: new Set(), log });
  assert.strictEqual(sheet[2].msgId, 'true_919000000001@c.us_ABC');

  let wa = { ack: 1, sentAtMs: 0, reply: null };
  let calls = 0;
  const inspect = async () => { calls++; return wa; };
  const run = (nowMs) => trackOnce({ config, inspect, log, now: () => nowMs });

  assert.strictEqual(await run(1 * M), 0); assert.strictEqual(sheet[2].delivery, 'Sent');
  wa.ack = 2; assert.strictEqual(await run(2 * M), 1); assert.strictEqual(sheet[2].delivery, 'Received');
  wa.ack = 3; await run(3 * M); assert.strictEqual(sheet[2].delivery, 'Read');
  await run(25 * H); assert.strictEqual(sheet[2].delivery, 'Ignored');
  wa.reply = { body: 'Call me at 5pm' }; await run(26 * H);
  assert.strictEqual(sheet[2].delivery, 'Replied'); assert.strictEqual(sheet[2].reply, 'Call me at 5pm');
  const before = calls; await run(27 * H); assert.strictEqual(calls, before, 'replied rows are no longer checked');

  // Unanswered for longer than trackDays: left as it is.
  sheet[3] = { msgId: 'old', delivery: 'Ignored' }; wa = { ack: 2, sentAtMs: 0, reply: null };
  assert.strictEqual(await run(8 * 24 * H), 0);
  // WhatsApp no longer has the message, or a lookup error: row untouched, run continues.
  assert.strictEqual(await trackOnce({ config, inspect: async () => null, log }), 0);
  assert.strictEqual(await trackOnce({ config, inspect: async () => { throw new Error('x'); }, log }), 0);
  // Browser hiccup: bubbles up so the sender restarts.
  await assert.rejects(trackOnce({ config, inspect: async () => { throw Object.assign(new Error('detached Frame'), { transient: true }); }, log }), /detached/);

  // A row sent before tracking existed is found by phone and then tracked.
  const { matchesTemplate } = require('./lib');
  const T = 'Hello {name}, I am S. Call back.';
  assert.ok(matchesTemplate('Hello Asha, I am S. Call back.', T));
  assert.ok(matchesTemplate('Hello there, I am S. Call back.', T));
  assert.ok(!matchesTemplate('Hello, call me', T));
  assert.ok(!matchesTemplate('', T));
  for (const k of Object.keys(sheet)) delete sheet[k];
  sheet[5] = { flag: 'Sent', phone: '9000000005' };
  sheet[6] = { flag: 'Sent', phone: '9000000006' };
  const lookups = [];
  const findSent = async (phone) => { lookups.push(phone); return phone.endsWith('5') ? { msgId: 'old5', sentAtMs: 0 } : null; };
  const notFound = new Set();
  wa = { ack: 3, sentAtMs: 0, reply: null };
  await trackOnce({ config, inspect, findSent, notFound, log, now: () => 1 * H });
  assert.strictEqual(sheet[5].msgId, 'old5'); assert.strictEqual(sheet[5].delivery, 'Read');
  assert.strictEqual(sheet[6].msgId, undefined);
  await trackOnce({ config, inspect, findSent, notFound, log, now: () => 1 * H });
  assert.deepStrictEqual(lookups, ['919000000005', '919000000006'], 'a lead with no earlier message is looked up once');
  console.log('tracking tests passed');
  server.close();
});
