// Runs on the laptop: watches the Google Sheet and sends WhatsApp messages
// from the account linked in the WhatsApp window this program opens.
const fs = require('fs');
const path = require('path');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const { processOnce, trackOnce, matchesTemplate } = require('./lib');

const configPath = path.join(__dirname, 'config.json');
if (!fs.existsSync(configPath)) {
  console.error('config.json not found. Copy config.example.json to config.json and fill it in.');
  process.exit(1);
}
const config = {
  defaultCountryCode: '91',
  pollSeconds: 30,
  delayBetweenMessagesSeconds: 5,
  trackSeconds: 120, // how often delivery / reply status is re-checked
  notReceivedAfterMinutes: 30, // one tick for this long = "Not received"
  ignoreAfterHours: 24, // delivered but no reply for this long = "Ignored"
  trackDays: 7, // stop checking unanswered messages after this many days
  messageTemplate:
    "Hello {name}, I am Shreya from Vibrant Design. We tried to connect with you regarding your inquiry for interior design of your space. Let me know a good time to call back.",
  ...JSON.parse(fs.readFileSync(configPath, 'utf8')),
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const done = new Set();

// Use the Chrome or Edge already installed on the laptop, so nothing has to be
// downloaded. Set "browserPath" in config.json to force a specific browser.
function findBrowser() {
  if (config.browserPath) return config.browserPath;
  const env = process.env;
  const roots = [env.PROGRAMFILES, env['PROGRAMFILES(X86)'], env.LOCALAPPDATA].filter(Boolean);
  const apps = ['Google\\Chrome\\Application\\chrome.exe', 'Microsoft\\Edge\\Application\\msedge.exe'];
  for (const app of apps) {
    for (const root of roots) {
      const p = path.join(root, app);
      if (fs.existsSync(p)) return p;
    }
  }
  return undefined; // fall back to the browser puppeteer downloads
}

const browserPath = findBrowser();
if (browserPath && !fs.existsSync(browserPath)) {
  console.error('Browser not found at: ' + browserPath);
  process.exit(1);
}
console.log('Browser: ' + (browserPath || 'bundled Chrome'));

const client = new Client({
  authStrategy: new LocalAuth({ dataPath: path.join(__dirname, '.wwebjs_auth') }),
  puppeteer: { headless: false, executablePath: browserPath },
});

client.on('qr', (qr) => {
  console.log('\nScan this with WhatsApp on your phone (Settings > Linked devices > Link a device):\n');
  qrcode.generate(qr, { small: true });
});
client.on('authenticated', () => console.log('WhatsApp linked.'));
client.on('auth_failure', (m) => console.error('WhatsApp login failed:', m));
client.on('disconnected', (reason) => {
  console.error('WhatsApp disconnected:', reason);
  // Logged out from the phone: stop. Anything else: start.bat restarts us.
  process.exit(String(reason).toUpperCase().includes('LOGOUT') ? 1 : RESTART);
});

// Exit code that tells start.bat to start the sender again.
const RESTART = 2;

// Errors that mean the WhatsApp Web page reloaded or the browser went away,
// not that the number is bad.
const BROWSER_ERROR = /detached frame|execution context|target closed|session closed|protocol error|navigation|page crashed|browser has disconnected/i;

async function browserCall(fn) {
  try {
    return await fn();
  } catch (err) {
    if (BROWSER_ERROR.test(err.message)) err.transient = true;
    throw err;
  }
}

// Returns the WhatsApp id of the sent message, used later to track it.
function send(phone, text) {
  return browserCall(async () => {
    const id = await client.getNumberId(phone);
    if (!id) throw new Error('number is not on WhatsApp');
    const msg = await client.sendMessage(id._serialized, text);
    return msg && msg.id ? msg.id._serialized : '';
  });
}

// Looks a sent message up again: its tick level, and the lead's first reply after it.
function inspect(msgId) {
  return browserCall(async () => {
    const msg = await client.getMessageById(msgId);
    if (!msg) return null;
    const chat = await msg.getChat();
    const recent = await chat.fetchMessages({ limit: 30 });
    const reply = recent.find((m) => !m.fromMe && m.timestamp >= msg.timestamp);
    return {
      ack: msg.ack,
      sentAtMs: msg.timestamp * 1000,
      reply: reply ? { body: reply.body } : null,
    };
  });
}

// For a lead messaged before tracking existed: the latest message we sent them
// that matches our template.
function findSent(phone) {
  return browserCall(async () => {
    const id = await client.getNumberId(phone);
    if (!id) return null;
    const chat = await client.getChatById(id._serialized);
    const recent = await chat.fetchMessages({ limit: 50 });
    const mine = recent.reverse().find((m) => m.fromMe && matchesTemplate(m.body, config.messageTemplate));
    return mine ? { msgId: mine.id._serialized, sentAtMs: mine.timestamp * 1000 } : null;
  });
}
const notFound = new Set();

let started = false;
client.on('ready', async () => {
  if (started) return; // "ready" fires again when WhatsApp Web reloads itself
  started = true;
  console.log(`Ready. Checking the sheet every ${config.pollSeconds}s. Leave this window open.`);
  let lastTrack = 0;
  for (;;) {
    try {
      await processOnce({ config, send, done, sleep });
      if (Date.now() - lastTrack >= config.trackSeconds * 1000) {
        lastTrack = Date.now();
        await trackOnce({ config, inspect, findSent, notFound });
      }
    } catch (err) {
      if (err.transient) {
        console.error(`WhatsApp window needs a restart (${err.message}). Restarting...`);
        await client.destroy().catch(() => {});
        process.exit(RESTART);
      }
      console.error(err.message);
    }
    await sleep(config.pollSeconds * 1000);
  }
});

client.initialize();
