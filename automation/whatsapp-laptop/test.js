// Runs the send loop against a fake sheet and a fake WhatsApp. `npm test`
const http = require('http');
const assert = require('assert');
const { processOnce, normalizePhone, buildMessage } = require('./lib');

const flags = { 2: 'Send', 3: 'Send', 4: 'Sent', 5: 'Send' };
const data = {
  2: { name: 'Asha', phone: '+91 95741-55499', message: '' },
  3: { name: '', phone: '9574155499', message: 'Custom for {name}' },
  4: { name: 'Old', phone: '911111111111', message: '' },
  5: { name: 'Bad', phone: '123', message: '' },
};
let failMark = true;
const server = http.createServer((req, res) => {
  const q = new URL(req.url, 'http://x').searchParams;
  const out = (o) => res.end(JSON.stringify(o));
  if (q.get('token') !== 't') return out({ error: 'bad token' });
  if (q.get('action') === 'mark') {
    if (failMark && q.get('row') === '2') { failMark = false; res.statusCode = 500; return res.end('<html>'); }
    flags[q.get('row')] = q.get('status');
    return out({ ok: true });
  }
  out({ rows: Object.keys(flags).filter((r) => flags[r] === 'Send').map((r) => ({ row: +r, ...data[r] })) });
});

server.listen(0, async () => {
  const config = { webAppUrl: `http://127.0.0.1:${server.address().port}/exec`, token: 't', defaultCountryCode: '91', messageTemplate: 'Hi {name}!', delayBetweenMessagesSeconds: 0 };
  const sent = [];
  const send = async (phone, text) => { sent.push([phone, text]); };
  const done = new Set();
  const log = () => {};

  await processOnce({ config, send, done, log });
  assert.deepStrictEqual(sent, [['919574155499', 'Hi Asha!'], ['919574155499', 'Custom for there']]);
  assert.strictEqual(flags[2], 'Send', 'write-back for row 2 failed on purpose');
  assert.strictEqual(flags[3], 'Sent');
  assert.strictEqual(flags[5], 'Failed');

  await processOnce({ config, send, done, log });
  assert.strictEqual(sent.length, 2, 'row 2 must not be sent twice');
  assert.strictEqual(flags[2], 'Sent');

  // A browser hiccup must not mark the row Failed; it is retried after restart.
  flags[6] = 'Send'; data[6] = { name: 'Later', phone: '9000000001', message: '' };
  const flaky = async () => { throw Object.assign(new Error('detached Frame'), { transient: true }); };
  await assert.rejects(processOnce({ config, send: flaky, done, log }), /detached Frame/);
  assert.strictEqual(flags[6], 'Send');
  await processOnce({ config, send, done, log });
  assert.strictEqual(flags[6], 'Sent');

  await assert.rejects(processOnce({ config: { ...config, token: 'x' }, send, done, log }), /bad token/);
  assert.strictEqual(normalizePhone('09574155499', '91'), '919574155499');
  assert.strictEqual(buildMessage({ name: 'A', message: ' ' }, 'Hi {Name}'), 'Hi A');
  console.log('all tests passed');
  server.close();
});
