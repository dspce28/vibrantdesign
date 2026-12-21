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
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera', 'clipboard-read', 'clipboard-write'] });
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
      // A flick whose hand then comes back to where it was resting: at once, or after a look at the page.
      // The recordings do not show that (the people in them went straight on to the next thing), so the way
      // back is made up: the recorded hand is moved and reshaped evenly from where the flick threw it to
      // where it rested before. Only the pointer is judged on this, not the gesture reader.
      window.flickAndBack = async (c, seat, { pause = 0, back = 600, rest = 2600, stay = false } = {}) => {
        const kn = (f) => { let x = 0, y = 0; for (const k of [5, 9, 13, 17]) { x += f[2 * k] * c.aspect; y += f[2 * k + 1]; } return [x / 4, y / 4]; };
        const h = c.firesAt - 4;
        const home = c.frames[h];
        const far = (i) => (c.frames[i] ? Math.hypot(kn(c.frames[i])[0] - kn(home)[0], kn(c.frames[i])[1] - kn(home)[1]) : -1);
        let apex = c.firesAt;
        for (let i = c.firesAt; i <= Math.min(c.frames.length - 1, c.firesAt + 12); i++) if (far(i) > far(apex)) apex = i;
        const palm = Math.max(Math.hypot((home[0] - home[18]) * c.aspect, home[1] - home[19]), 1.3 * Math.hypot((home[10] - home[34]) * c.aspect, home[11] - home[35]));
        G.setAspect(c.aspect);
        await hover(c, h, 900);
        seat();
        await hover(c, h, 300);
        await play({ ...c, frames: c.frames.slice(h, apex + 1) });
        const top = c.frames[apex];
        // or it does not come back: the hand stays where the flick threw it
        if (stay) { await hover(c, apex, rest); return { thrown: +(far(apex) / palm).toFixed(2), then: { x: G.pointer.x, y: G.pointer.y }, home: top }; }
        if (pause) await hover(c, apex, pause);
        const n = Math.max(2, Math.round(back / 33));
        for (let i = 1; i <= n; i++) {
          const u = i / n, e = u * u * (3 - 2 * u);
          G.feed(unpack(top.map((v, k) => v + (home[k] - v) * e)), performance.now());
          await sleep(33);
        }
        const then = { x: G.pointer.x, y: G.pointer.y };
        await hover(c, h, rest);
        return { thrown: +(far(apex) / palm).toFixed(2), then, home };
      };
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

  // ── a flick, and the hand comes back (or stays where it was thrown): the pointer must end where it was, the card that has
  //    scrolled under it is not pressed, and afterwards the pointer still follows the hand ──
  out.flickAndBack = {};
  for (const [name, o, which = 'flick-up-1', from = 700] of [
    ['atOnce', { pause: 0, back: 500 }],
    ['afterALook', { pause: 700, back: 700 }],
    ['afterALongLook', { pause: 1800, back: 700 }],
    ['staysThere', { stay: true, rest: 3200 }],
    ['downAfterALook', { pause: 700, back: 700 }, 'flick-down-1', 1500],
  ]) {
    await open('/projects/');
    await p.evaluate(async (y) => { inner().__lenis.scrollTo(y, { immediate: true, force: true }); await sleep(800); }, from);
    out.flickAndBack[name] = await p.evaluate(async ({ c, pick, o }) => {
      const w = inner();
      let target = null;
      for (let k = 0; k < 40 && !target; k++) { target = new Function('w', `return (${pick})(w)`)(w); if (!target) await sleep(250); }
      if (!target) return { err: 'no target in view' };
      const r = target.getBoundingClientRect();
      const tx = r.left + r.width / 2, ty = r.top + r.height / 2;
      const n = G.fired.length, before = w.location.pathname, y0 = w.scrollY;
      const res = await flickAndBack(c, () => G.pointer.seat(tx, ty, innerWidth, innerHeight), o);
      const off = (q) => Math.round(Math.hypot(q.x - tx, q.y - ty));
      const atRest = off(G.pointer);
      const fired = count(n), went = inner().location.pathname;
      // then the hand moves a little to its side: the pointer goes with it
      const x0 = G.pointer.x;
      for (let i = 1; i <= 12; i++) {
        G.feed(res.home.reduce((a, v, k) => (k % 2 ? a : [...a, { x: v - 0.005 * i, y: res.home[k + 1], z: 0 }]), []), performance.now());
        await sleep(33);
      }
      return { fired, scrolled: Math.round(w.scrollY - y0), thrownPalmSizes: res.thrown, pointerOffWhenBack: off(res.then), pointerOffAtRest: atRest, thenFollowsBy: Math.round(G.pointer.x - x0), went, from: before };
    }, { c: clip(which), pick: CARD, o });
    await p.evaluate(() => away());
  }

  // ── the report for when something does not respond: counts of what was recognised on this page ──
  out.report = await p.evaluate(() => G.report().split('\n'));

  // ── the real camera path (Chromium's fake camera: no hand in it) ──
  await p.getByRole('button', { name: 'Start camera' }).click();
  await p.waitForFunction(() => /Show your hand|Hand in view/.test(document.body.innerText), null, { timeout: 60000 }).catch(() => {});
  // the pictures have to reach the hand tracker and come back: the panel says how often, once that has been measured
  const camT0 = Date.now();
  const tracking = await p.waitForFunction(() => (document.body.innerText.match(/Tracking \d+ times a second[^.]*/) || [null])[0], null, { timeout: 60000 }).then((h) => h.jsonValue()).catch(() => null);
  const trackingAfterMs = Date.now() - camT0;
  out.camera = await p.evaluate(() => ({ panel: document.querySelector('.fixed.inset-0 > div:last-child').innerText.replace(/\n+/g, ' | ').slice(0, 900), preview: !!document.querySelector('video')?.srcObject, videoSize: `${document.querySelector('video')?.videoWidth}x${document.querySelector('video')?.videoHeight}` }));
  out.camera.tracking = tracking ?? 'no picture analysed within 60 s';
  out.camera.trackingAfterMs = trackingAfterMs;
  await p.screenshot({ path: SHOTS + 'camera-on.png' });
  await p.getByRole('button', { name: 'Not responding? Copy a report' }).click();
  await p.waitForTimeout(400);
  out.reportCopied = await p.evaluate(async () => ({ label: [...document.querySelectorAll('button')].map((b) => b.textContent).find((t) => /report/i.test(t)), clipboard: (await navigator.clipboard.readText().catch((e) => 'ERR ' + e.message)).split('\n') }));
  out.errs = errs.slice(0, 10);
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})();
