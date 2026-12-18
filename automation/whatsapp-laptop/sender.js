// Runs on the laptop: watches the Google Sheet and sends WhatsApp messages
// from the account linked in the WhatsApp window this program opens.
const fs = require('fs');
const path = require('path');
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const { processOnce } = require('./lib');

const configPath = path.join(__dirname, 'config.json');
if (!fs.existsSync(configPath)) {
  console.error('config.json not found. Copy config.example.json to config.json and fill it in.');
  process.exit(1);
}
const config = {
  defaultCountryCode: '91',
  pollSeconds: 30,
  delayBetweenMessagesSeconds: 5,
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
  process.exit(1);
});

async function send(phone, text) {
  const id = await client.getNumberId(phone);
  if (!id) throw new Error('number is not on WhatsApp');
  await client.sendMessage(id._serialized, text);
}

client.on('ready', async () => {
  console.log(`Ready. Checking the sheet every ${config.pollSeconds}s. Leave this window open.`);
  for (;;) {
    try {
      await processOnce({ config, send, done, sleep });
    } catch (err) {
      console.error(err.message);
    }
    await sleep(config.pollSeconds * 1000);
  }
});

client.initialize();
