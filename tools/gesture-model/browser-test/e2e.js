// Browser test of touch-free mode, driven by clips of real recorded hands (cut by ../eval/pick.ts).
//   node e2e.js [base url]      the site must be running, built with NEXT_PUBLIC_GESTURES=1 (see ../README.md)
const { chromium } = require('playwright');
const fs = require('fs');
const S = __dirname + '/';
const SHOTS = S + 'shots/';
fs.mkdirSync(SHOTS, { recursive: true });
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

  // ── the panel's moving pictures: three small canvases, each with a hand drawn in it ──
  await p.waitForTimeout(400);
  out.demos = await p.evaluate(() => [...document.querySelectorAll('canvas[aria-hidden]')].map((c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let inked = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] > 40) inked++;
    return { size: `${c.width}x${c.height}`, inked };
  }));
  await p.screenshot({ path: SHOTS + 'panel.png' });

  // ── scrolling ──
  out.flickUp = await p.evaluate(async (c) => {
    const n = G.fired.length, y0 = inner().scrollY;
    await play(c); await sleep(1500);
    return { fired: count(n), moved: Math.round(inner().scrollY - y0), expected: Math.round(innerHeight * 0.8) };
  }, clip('flick-up-1'));
  await p.evaluate(() => away());
  out.flickUpX4 = await p.evaluate(async (c) => {
    const n = G.fired.length, y0 = inner().scrollY;
    const track = []; const iv = setInterval(() => track.push(Math.round(inner().scrollY - y0)), 250);
    await play(c); await sleep(1500); clearInterval(iv);
    return { fired: count(n), moved: Math.round(inner().scrollY - y0), expected: Math.round(innerHeight * 0.8 * 4), every250ms: track.join(' '), limit: Math.round(inner().__lenis.limit) };
  }, clip('flick-up-x4-1'));
  await p.evaluate(() => away());
  out.flickDown = await p.evaluate(async (c) => {
    const n = G.fired.length, y0 = inner().scrollY;
    await play(c); await sleep(1500);
    return { fired: count(n), moved: Math.round(inner().scrollY - y0) };
  }, clip('flick-down-1'));
  await p.evaluate(() => away());
  out.flickDownX4 = await p.evaluate(async (c) => {
    const n = G.fired.length, y0 = inner().scrollY;
    await play(c); await sleep(1500);
    return { fired: count(n), moved: Math.round(inner().scrollY - y0), nowAt: Math.round(inner().scrollY) };
  }, clip('flick-down-x4-1'));
  await p.evaluate(() => away());

  // ── zoom: a zoom gesture magnifies the page, the next one puts it back ──
  const zoomWith = (name) => p.evaluate(async (c) => {
    const n = G.fired.length, z0 = +G.view.z.toFixed(2);
    await play(c); await sleep(900);
    return { from: z0, fired: count(n), zoom: +G.view.z.toFixed(2), css: document.querySelector('iframe').style.transform };
  }, clip(name));
  // someone asked to zoom in
  out.zoomIn = await zoomWith('zoom-in-1');
  await p.screenshot({ path: SHOTS + 'zoomed-in.png' });
  await p.evaluate(() => away());
  // someone asked to zoom out, on the magnified page
  out.zoomBack = await zoomWith('zoom-out-1');
  await p.evaluate(() => away());
  // a hand that spreads and closes again at once: both a zoom-in and a zoom-out are seen. The page must stay magnified.
  out.zoomInAndBack = await zoomWith('zoom-in-and-back-1');
  await p.evaluate(() => away());
  // a hand asked to pinch that opens first: again both are seen. The magnified page must go back to 1, once.
  out.zoomOutWithOpening = await zoomWith('zoom-out-with-opening-1');
  await p.evaluate(() => away());
  // the same spread twice: in, then back out
  out.spreadOnce = await zoomWith('zoom-in-2');
  await p.evaluate(() => away());
  out.spreadAgain = await zoomWith('zoom-in-2');
  await p.evaluate(() => away());
  // the panel's buttons step 1 > 1.5 > 2 > 3 and back
  out.zoomButtons = [];
  for (const [label, times] of [['Zoom in', 3], ['Zoom out', 3]]) {
    for (let k = 0; k < times; k++) {
      await p.getByRole('button', { name: label, exact: true }).click();
      await p.waitForTimeout(900);
      out.zoomButtons.push(await p.evaluate(() => +G.view.z.toFixed(2)));
    }
  }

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

  await open('/projects/');
  await p.evaluate(async () => { inner().__lenis.scrollTo(700, { immediate: true, force: true }); await sleep(800); });
  out.tapCard = await tapOn('tap-2', (w) => [...w.document.querySelectorAll('main a[href^="/project/"]')].find((a) => { const r = a.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; return x > 300 && y > 150 && y < w.innerHeight - 100 && w.document.elementFromPoint(x, y)?.closest('a') === a; }));
  await p.waitForTimeout(1500);

  // ── tap on a small control (pressed in its middle) ──
  await open('/');
  out.tapSmall = await tapOn('tap-1', (w) => [...w.document.querySelectorAll('a[href^="/"]')].find((a) => { const r = a.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; return r.width > 30 && r.width < 300 && r.height > 14 && r.height < 120 && x > 300 && y > 20 && y < w.innerHeight - 40 && a.getAttribute('href') !== '/' && w.document.elementFromPoint(x, y)?.closest('a') === a; }));
  await p.waitForTimeout(1500);

  // ── holding still presses: a small control soon, a big one later; not without bringing the pointer there ──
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
    G.setAspect(c.aspect);
    // the hand comes into view and rests a moment, as a hand does before it is moved to something
    for (let i = 0; i < 26; i++) { feed(); await sleep(33); }
    let steps = 0;
    if (!steer) {
      // the pointer was left on the button earlier; the hand went away and now comes back and just hangs there
      G.pointer.seat(tx, ty, innerWidth, innerHeight);
      for (let i = 0; i < 4; i++) { feed(); await sleep(33); }
      for (let i = 0; i < 22; i++) { G.feed(null, performance.now()); await sleep(33); }
      for (let i = 0; i < 6; i++) { feed(); await sleep(33); }
    }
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
    return { target: (target.getAttribute('href') || '').slice(0, 40), size: `${Math.round(r.width)}x${Math.round(r.height)}`, steps, pointerOff: off, lit: !!G.hot(), ringShown: ring > 0, drift: Math.round(drift), fired: count(n), afterMs: took, went: inner().location.pathname, from: before };
  }, { c: clip('tap-1'), pick, steer, ms });

  await open('/');
  {
    // photograph the pointer while its ring is filling
    const run = holdOn(SMALL_LINK);
    for (let k = 0; k < 200; k++) {
      const o = await p.evaluate(() => +getComputedStyle(document.querySelector('span[style*="conic-gradient"]')).opacity).catch(() => 0);
      if (o > 0) { await p.waitForTimeout(450); await p.screenshot({ path: SHOTS + 'ring-filling.png' }); break; }
      await p.waitForTimeout(100);
    }
    out.holdSmall = await run;
  }
  // the pointer is still on that spot; a hand that comes back and just hangs there must press nothing
  await p.evaluate(() => away());
  await open('/');
  out.lingerSmall = await holdOn(SMALL_LINK, { steer: false, ms: 3500 });
  await open('/projects/');
  await p.evaluate(async () => { inner().__lenis.scrollTo(700, { immediate: true, force: true }); await sleep(800); });
  out.holdBig = await holdOn(CARD, { ms: 4500 });
  await p.screenshot({ path: SHOTS + 'pointer-on-card.png' });
  await p.evaluate(() => away());

  // ── after a flick the hand comes back and rests: the card that has come under the pointer must not be pressed ──
  await open('/projects/');
  await p.evaluate(async () => { inner().__lenis.scrollTo(700, { immediate: true, force: true }); await sleep(800); });
  out.restAfterFlick = await p.evaluate(async ({ c, pick }) => {
    const w = inner();
    let target = null;
    for (let k = 0; k < 40 && !target; k++) { target = new Function('w', `return (${pick})(w)`)(w); if (!target) await sleep(250); }
    if (!target) return { err: 'no target in view' };
    const r = target.getBoundingClientRect();
    const n = G.fired.length, before = w.location.pathname, y0 = w.scrollY;
    // the hand is resting on a card when it flicks
    await play(c, { at: c.firesAt - 25, then: () => G.pointer.seat(r.left + r.width / 2, r.top + r.height / 2, innerWidth, innerHeight) });
    const afterClip = { x: Math.round(G.pointer.x), y: Math.round(G.pointer.y) };
    await hover(c, c.frames.length - 1, 4500);
    const hot = G.hot();
    const hr = hot ? hot.getBoundingClientRect() : null;
    return { fired: count(n), scrolled: Math.round(w.scrollY - y0), pointerMovedWithReturn: Math.round(Math.hypot(afterClip.x - (r.left + r.width / 2), afterClip.y - (r.top + r.height / 2))), under: hot ? (hot.getAttribute('href') || hot.tagName).slice(0, 40) : null, underSize: hr ? `${Math.round(hr.width)}x${Math.round(hr.height)}` : null, went: inner().location.pathname, from: before };
  }, { c: clip('flick-up-1'), pick: CARD });
  await p.evaluate(() => away());

  // ── the real camera path (Chromium's fake camera: no hand in it) ──
  await p.getByRole('button', { name: 'Start camera' }).click();
  await p.waitForFunction(() => /Show your hand|Hand in view/.test(document.body.innerText), null, { timeout: 60000 }).catch(() => {});
  await p.waitForTimeout(2500);
  out.camera = await p.evaluate(() => ({ panel: document.querySelector('.fixed.inset-0 > div:last-child').innerText.replace(/\n+/g, ' | ').slice(0, 900), preview: !!document.querySelector('video')?.srcObject, videoSize: `${document.querySelector('video')?.videoWidth}x${document.querySelector('video')?.videoHeight}` }));
  await p.screenshot({ path: SHOTS + 'camera-on.png' });
  out.errs = errs.slice(0, 10);
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
