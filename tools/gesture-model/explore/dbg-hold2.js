const { chromium } = require('playwright');
const fs = require('fs');
const S = __dirname + '/../browser-test/';
(async () => {
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const logs = []; p.on('console', (m) => logs.push(m.text().slice(0, 200)));
  await p.goto('http://localhost:3210/gesture/?p=%2F', { waitUntil: 'load' });
  await p.waitForFunction(() => { const f = document.querySelector('iframe'); try { return f.contentDocument.readyState === 'complete' && f.contentWindow.__lenis; } catch { return false; } }, null, { timeout: 30000 });
  await p.waitForTimeout(6000);
  await p.goto('http://localhost:3210/gesture/?p=%2F', { waitUntil: 'load' });
  await p.waitForFunction(() => { const f = document.querySelector('iframe'); try { return f.contentDocument.readyState === 'complete' && f.contentWindow.__lenis; } catch { return false; } }, null, { timeout: 30000 });
  await p.waitForTimeout(2500);
  const c = JSON.parse(fs.readFileSync(S + 'clips/tap-1.json', 'utf8'));
  const r = await p.evaluate(async (c) => {
    await window.__vdGestures.ready;
    const G = window.__vdGestures, w = document.querySelector('iframe').contentWindow, sleep = (ms) => new Promise((r) => setTimeout(r, ms));
    let a = null; for (let k = 0; k < 60 && !a; k++) { a = pickA(); if (!a) await sleep(250); }
    function pickA() { return [...w.document.querySelectorAll('a[href^="/"]')].find((a) => { const r = a.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; return r.width > 30 && r.width < 300 && r.height > 14 && r.height < 120 && x > 300 && y > 20 && y < w.innerHeight - 40 && a.getAttribute('href') !== '/' && w.document.elementFromPoint(x, y)?.closest('a') === a; }); }
    const seen = [];
    for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) w.document.addEventListener(type, (e) => seen.push(`${type}:${e.target.tagName}.${(e.target.textContent || '').trim().slice(0, 12)}:${e.target.closest('a')?.getAttribute('href')}`), true);
    w.document.addEventListener('click', (e) => setTimeout(() => seen.push(`click prevented=${e.defaultPrevented}`), 0), false);
    const r = a.getBoundingClientRect(), tx = r.left + r.width / 2, ty = r.top + r.height / 2;
    const base = Array.from({ length: 21 }, (_, k) => ({ x: c.frames[5][2 * k], y: c.frames[5][2 * k + 1], z: 0 }));
    let ox = 0, oy = 0;
    const feed = () => G.feed(base.map((q) => ({ x: q.x + ox + (Math.random() - 0.5) * 0.0012, y: q.y + oy + (Math.random() - 0.5) * 0.0012, z: 0 })), performance.now());
    for (let i = 0; i < 12; i++) { feed(); await sleep(33); }
    for (let s = 0; s < 240; s++) { const ex = tx - G.pointer.x, ey = ty - G.pointer.y; if (Math.hypot(ex, ey) < 10) break; ox -= Math.max(-0.008, Math.min(0.008, 0.5 * ex / 4600)); oy += Math.max(-0.008, Math.min(0.008, 0.5 * ey / 3460)); feed(); await sleep(33); }
    const n = G.fired.length; const t0 = performance.now(); const path = [];
    let hotAtFire = null;
    while (performance.now() - t0 < 6000) { feed(); await sleep(33); if (G.fired.length > n && hotAtFire === null) hotAtFire = `${Math.round(performance.now() - t0)}ms hot=${G.hot()?.tagName}:${G.hot()?.getAttribute?.('href')}`; const here = document.querySelector('iframe').contentWindow.location.pathname; if (path[path.length - 2] !== here) path.push(here, Math.round(performance.now() - t0)); }
    return { connected: a.isConnected, sameDoc: a.ownerDocument === document.querySelector('iframe').contentWindow.document, href: a.getAttribute('href'), text: a.textContent.trim(), fired: G.fired.slice(n).map((f) => f.gesture), hotAtFire, seen, path, final: document.querySelector('iframe').contentWindow.location.pathname };
  }, c);
  console.log(JSON.stringify(r, null, 1)); console.log(logs.slice(-5));
  await b.close();
})();
