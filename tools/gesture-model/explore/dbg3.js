// Browser test of touch-free mode, driven by clips of real recorded hands (see ipn/eval/pick.ts).
//   node e2e4.js [base url]
const { chromium } = require('playwright');
const fs = require('fs');
const S = __dirname + '/../browser-test/';
const BASE = process.argv[2] || 'http://localhost:3210';
const clip = (n) => JSON.parse(fs.readFileSync(`${S}clips/${n}.json`, 'utf8'));

(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera'] });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGEERR ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 300)); });

  const open = async (path) => {
    await p.goto(`${BASE}/gesture/?p=${encodeURIComponent(path)}`, { waitUntil: 'load' });
    await p.waitForFunction((want) => { const f = document.querySelector('iframe'); try { return f.contentDocument.readyState === 'complete' && f.contentWindow.__lenis && f.contentWindow.location.pathname === want; } catch { return false; } }, path, { timeout: 30000 });
    await p.waitForTimeout(2500);
    await p.evaluate(async () => {
      await window.__vdGestures.ready;
      window.G = window.__vdGestures;
      window.inner = () => document.querySelector('iframe').contentWindow;
      window.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const unpack = (f) => (f ? Array.from({ length: 21 }, (_, k) => ({ x: f[2 * k], y: f[2 * k + 1], z: 0 })) : null);
      // real time, 30 frames a second, as the camera would deliver them
      window.play = async (c, { at = -1, then = null } = {}) => {
        G.setAspect(c.aspect);
        const t0 = performance.now();
        for (let i = 0; i < c.frames.length; i++) {
          const due = t0 + (i * 1000) / c.fps;
          const wait = due - performance.now();
          if (wait > 0) await sleep(wait);
          G.feed(unpack(c.frames[i]), performance.now());
          if (i === at && then) then();
        }
      };
      window.away = async () => { for (let i = 0; i < 20; i++) { G.feed(null, performance.now()); await sleep(33); } await sleep(1700); };
      // a hand held still: one recorded frame over and over, with the tracker's usual tremble
      window.hover = async (c, i, ms) => {
        const base = unpack(c.frames[i]);
        const t0 = performance.now();
        while (performance.now() - t0 < ms) {
          G.feed(base.map((q) => ({ x: q.x + (Math.random() - 0.5) * 0.002, y: q.y + (Math.random() - 0.5) * 0.002, z: 0 })), performance.now());
          await sleep(33);
        }
      };
      window.count = (from) => G.fired.slice(from).map((f) => f.gesture);
    });
  };

  const out = {};
  await open('/projects/');

  // ── tap on a project card (a big control: pressed where the pointer is) ──
  const tapOn = async (name, pickTarget) => p.evaluate(async ({ c, pick }) => {
    const w = inner();
    let target = null;
    for (let k = 0; k < 40 && !target; k++) { target = new Function('w', `return (${pick})(w)`)(w); if (!target) await sleep(250); }
    if (!target) return { err: 'no target in view', path: w.location.pathname, y: Math.round(w.scrollY) };
    const r = target.getBoundingClientRect();
    const tx = r.left + r.width / 2, ty = r.top + r.height / 2;
    const n = G.fired.length, before = w.location.pathname;
    let lit = null;
    // the hand comes to rest on the target just before the recorded tap begins
    await play(c, { at: c.seatAt, then: () => G.pointer.seat(tx, ty, innerWidth, innerHeight) });
    lit = G.hot() === target || (G.hot() && target.contains(G.hot())) || (G.hot() && G.hot().contains(target));
    await sleep(1800);
    const f = G.fired.slice(n);
    return { target: (target.getAttribute('href') || target.textContent || '').trim().slice(0, 40), size: `${Math.round(r.width)}x${Math.round(r.height)}`, fired: f.map((x) => x.gesture), landedOff: f[0] ? Math.round(Math.hypot(f[0].x - tx, f[0].y - ty)) : null, went: inner().location.pathname, from: before };
  }, { c: clip(name), pick: pickTarget.toString() });

  // ── tap on a small control (pressed in its middle) ──
  await open('/');
  out.tapSmall = await tapOn('tap-1', (w) => [...w.document.querySelectorAll('a[href^="/"]')].find((a) => { const r = a.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; return r.width > 30 && r.width < 300 && r.height > 14 && r.height < 120 && x > 300 && y > 20 && y < w.innerHeight - 40 && a.getAttribute('href') !== '/' && w.document.elementFromPoint(x, y)?.closest('a') === a; }));
  await p.waitForTimeout(1500);

  // ── holding still on a small control presses it; on a big one, or without bringing the pointer there, it does not ──
  const SMALL_LINK = `(w) => [...w.document.querySelectorAll('a[href^="/"]')].find((a) => { const r = a.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; return r.width > 30 && r.width < 300 && r.height > 14 && r.height < 120 && x > 300 && y > 20 && y < w.innerHeight - 40 && a.getAttribute('href') !== '/' && w.document.elementFromPoint(x, y)?.closest('a') === a; })`;
  const CARD = `(w) => [...w.document.querySelectorAll('main a[href^="/project/"]')].find((a) => { const r = a.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; return x > 300 && y > 150 && y < w.innerHeight - 100 && w.document.elementFromPoint(x, y)?.closest('a') === a; })`;
  const holdOn = (pick, { steer = true, ms = 2600 } = {}) => p.evaluate(async ({ c, pick, steer, ms }) => {
    const w = inner();
    let target = null;
    for (let k = 0; k < 40 && !target; k++) { target = new Function('w', `return (${pick})(w)`)(w); if (!target) await sleep(250); }
    if (!target) return { err: 'no target in view' };
    const r = target.getBoundingClientRect();
    const tx = r.left + r.width / 2, ty = r.top + r.height / 2;
    const base = Array.from({ length: 21 }, (_, k) => ({ x: c.frames[5][2 * k], y: c.frames[5][2 * k + 1], z: 0 }));
    let ox = 0, oy = 0;
    const feed = () => G.feed(base.map((q) => ({ x: q.x + ox + (Math.random() - 0.5) * 0.0012, y: q.y + oy + (Math.random() - 0.5) * 0.0012, z: 0 })), performance.now());
    const n = G.fired.length, before = w.location.pathname;
    const seen = [];
    for (const type of ['pointerdown', 'click']) w.document.addEventListener(type, (e) => { seen.push(`${type}:${e.target.tagName}.${(e.target.textContent || '').trim().slice(0, 12)}:${e.target.closest('a')?.getAttribute('href')}:trusted=${e.isTrusted}`); setTimeout(() => seen.push(`${type} prevented=${e.defaultPrevented} path=${inner().location.pathname}`), 0); }, true);
    G.setAspect(c.aspect);
    for (let i = 0; i < 12; i++) { feed(); await sleep(33); }
    let steps = 0;
    if (steer) {
      // steer as a person does: move the hand until the pointer is on the target
      for (; steps < 240; steps++) {
        const ex = tx - G.pointer.x, ey = ty - G.pointer.y;
        if (Math.hypot(ex, ey) < 10) break;
        ox -= Math.max(-0.008, Math.min(0.008, (0.5 * ex) / 4600));
        oy += Math.max(-0.008, Math.min(0.008, (0.5 * ey) / 3460));
        feed(); await sleep(33);
      }
    }
    const off = Math.round(Math.hypot(tx - G.pointer.x, ty - G.pointer.y));
    const t0 = performance.now();
    let ring = 0, drift = 0;
    const px = G.pointer.x, py = G.pointer.y;
    while (performance.now() - t0 < ms) {
      feed(); await sleep(33);
      ring = Math.max(ring, +getComputedStyle(document.querySelector('span[style*="conic-gradient"]')).opacity);
      drift = Math.max(drift, Math.hypot(G.pointer.x - px, G.pointer.y - py));
      if (G.fired.length > n) break;
    }
    const took = Math.round(performance.now() - t0);
    // a press on a link takes a moment to become a new page
    const t1 = performance.now();
    while (performance.now() - t1 < 4000 && G.fired.length > n && inner().location.pathname === before) await sleep(100);
    await sleep(400);
    return { seen, pathNow: document.querySelector('iframe').contentWindow.location.pathname, sameWin: w === inner(), target: (target.getAttribute('href') || '').slice(0, 40), size: `${Math.round(r.width)}x${Math.round(r.height)}`, steps, pointerOff: off, lit: !!G.hot(), ringShown: ring > 0, drift: Math.round(drift), fired: count(n), afterMs: took, went: inner().location.pathname, from: before };
  }, { c: clip('tap-1'), pick, steer, ms });

  await open('/');
  {
    // photograph the pointer while its ring is filling
    const run = holdOn(SMALL_LINK);
    for (let k = 0; k < 200; k++) {
      const o = await p.evaluate(() => +getComputedStyle(document.querySelector('span[style*="conic-gradient"]')).opacity).catch(() => 0);
      if (o > 0) { await p.waitForTimeout(450); await p.screenshot({ path: S + 'v4-ring-filling.png' }); break; }
      await p.waitForTimeout(100);
    }
    out.holdSmall = await run;
  }
  out.errs = errs.slice(0, 10);
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
