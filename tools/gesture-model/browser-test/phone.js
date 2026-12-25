// Touch-free mode at phone sizes: the panel, scrolling, reaching and pressing controls, the camera.
//   node phone.js [base url]      the site must be running, built with NEXT_PUBLIC_GESTURES=1 (see ../README.md)
// Chromium pretending to be a phone, with recorded hands and a fake camera. It is not Safari, a real phone or a real hand.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const S = __dirname + '/';
fs.mkdirSync(S + 'shots', { recursive: true });
const BASE = process.argv[2] || 'http://localhost:3210';
const clip = (n) => JSON.parse(fs.readFileSync(`${S}clips/${n}.json`, 'utf8'));
let bad = 0;
const check = (name, ok, detail) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, detail === undefined ? '' : JSON.stringify(detail)); };

(async () => {
  const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--enable-unsafe-swiftshader'] });
  for (const [name, device] of [['iphone', 'iPhone 13'], ['android', 'Pixel 7'], ['landscape', 'Pixel 7 landscape']]) {
    const ctx = await b.newContext({ ...devices[device], permissions: ['camera', 'screen-wake-lock'] });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message.slice(0, 200)));
    await p.addInitScript(() => {
      window.__locks = 0;
      const wl = navigator.wakeLock;
      if (wl) { const real = wl.request.bind(wl); wl.request = async (k) => { const r = await real(k); window.__locks++; return r; }; }
    });
    const open = async (path) => {
      await p.goto(`${BASE}/gesture/?p=${encodeURIComponent(path)}`, { waitUntil: 'load' });
      await p.waitForFunction((want) => { try { const w = document.querySelector('iframe').contentWindow; return w.document.readyState === 'complete' && w.__lenis && w.location.pathname === want; } catch { return false; } }, path, { timeout: 30000 });
      await p.waitForTimeout(1500);
      await p.evaluate(async () => {
        window.G = window.__vdGestures;
        await G.ready;
        window.inner = () => document.querySelector('iframe').contentWindow;
        window.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      });
    };
    const box = () => p.evaluate(() => { const r = document.querySelector('[data-gesture-panel]').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), share: +((r.width * r.height) / (innerWidth * innerHeight)).toFixed(3), vw: innerWidth, vh: innerHeight }; });

    await open('/projects/');
    const sheet = await box();
    const start = await p.getByRole('button', { name: 'Start camera' }).boundingBox();
    check(`${name}: sheet fits the screen, Start camera in view`, sheet.x >= 0 && sheet.y >= 0 && sheet.x + sheet.w <= sheet.vw && sheet.y + sheet.h <= sheet.vh && start.y + start.height <= sheet.vh, sheet);
    await p.screenshot({ path: `${S}shots/phone-${name}-sheet.png` });

    const flick = await p.evaluate(async (c) => {
      G.setAspect(c.aspect);
      const y0 = inner().scrollY, n = G.fired.length, t0 = performance.now();
      for (let i = 0; i < c.frames.length; i++) {
        const wait = t0 + (i * 1000) / c.fps - performance.now();
        if (wait > 0) await sleep(wait);
        const f = c.frames[i];
        G.feed(f ? Array.from({ length: 21 }, (_, k) => ({ x: f[2 * k], y: f[2 * k + 1], z: 0 })) : null, performance.now());
      }
      await sleep(1500);
      return { fired: G.fired.slice(n).map((f) => f.gesture), moved: Math.round(inner().scrollY - y0), expected: Math.round(innerHeight * 0.8) };
    }, clip('flick-up-1'));
    check(`${name}: a flick scrolls once`, flick.fired.join() === 'flick-up' && Math.abs(flick.moved - flick.expected) < 12, flick);

    // the camera
    await p.getByRole('button', { name: 'Start camera' }).click();
    await p.waitForFunction(() => /Show hand|Slow|Hand seen/.test(document.querySelector('[data-gesture-panel]').innerText), null, { timeout: 60000 }).catch(() => {});
    await p.waitForTimeout(1500);
    const small = await box();
    const cam = await p.evaluate(() => { const v = document.querySelector('[data-gesture-panel] video'); const r = v.getBoundingClientRect(); return { size: `${v.videoWidth}x${v.videoHeight}`, playing: !v.paused, shape: +(r.width / r.height).toFixed(2), real: +(v.videoWidth / v.videoHeight).toFixed(2), locks: window.__locks }; });
    check(`${name}: with the camera on the panel is small`, small.share < 0.05, small);
    check(`${name}: preview plays in its own shape, screen kept awake`, cam.playing && Math.abs(cam.shape - cam.real) < 0.05 && cam.locks > 0, cam);
    await p.screenshot({ path: `${S}shots/phone-${name}-camera.png` });
    const analysed = await p.waitForFunction(() => /tracking \d+ a second/.test(G.report()) && G.report().split('\n')[1], null, { timeout: 45000 }).then((h) => h.jsonValue()).catch(() => null);
    check(`${name}: camera pictures reach the tracker`, !!analysed, analysed);
    await p.getByRole('button', { name: 'Open gesture controls' }).click();
    check(`${name}: the picture opens the controls`, await p.getByRole('button', { name: 'Turn off' }).isVisible());
    // the phone takes the camera away
    await p.evaluate(() => document.querySelector('[data-gesture-panel] video').srcObject.getVideoTracks()[0].dispatchEvent(new Event('ended')));
    check(`${name}: a camera cut off is said, and can be started again`, await p.getByText('switched off by this device').isVisible() && await p.getByRole('button', { name: 'Start camera' }).isVisible());

    // reach the menu button in the top corner without the hand leaving the picture, and press it by holding still
    await p.getByRole('button', { name: /^Gestures/i }).click();
    const reach = await p.evaluate(async ({ c, upright }) => {
      const f = c.frames[5], A = upright ? 0.75 : 4 / 3;
      const pts = Array.from({ length: 21 }, (_, k) => [f[2 * k] * c.aspect, f[2 * k + 1]]);
      const mx = (Math.min(...pts.map((q) => q[0])) + Math.max(...pts.map((q) => q[0]))) / 2;
      const my = (Math.min(...pts.map((q) => q[1])) + Math.max(...pts.map((q) => q[1]))) / 2;
      const rel = pts.map(([x, y]) => [x - mx, y - my]);
      const lim = (k, top) => [-Math.min(...rel.map((q) => q[k])), top - Math.max(...rel.map((q) => q[k]))];
      const [x0, x1] = lim(0, A), [y0, y1] = lim(1, 1);
      let cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const feed = () => G.feed(rel.map(([x, y]) => ({ x: (cx + x) / A, y: cy + y, z: 0 })), performance.now());
      G.setAspect(A);
      inner().__lenis.scrollTo(0, { immediate: true, force: true });
      await sleep(800);
      const menu = [...inner().document.querySelectorAll('header button')].find((q) => q.getBoundingClientRect().width > 20);
      const r = menu.getBoundingClientRect(), tx = r.left + r.width / 2, ty = r.top + r.height / 2;
      for (let i = 0; i < 26; i++) { feed(); await sleep(33); }
      const before = menu.getAttribute('aria-expanded'), n = G.fired.length;
      for (let i = 0; i < 200 && Math.hypot(tx - G.pointer.x, ty - G.pointer.y) > 14; i++) {
        const lim2 = (v) => Math.max(-0.012, Math.min(0.012, v));
        // the hand never leaves the picture
        cx = Math.min(x1, Math.max(x0, cx - lim2((tx - G.pointer.x) / 3000)));
        cy = Math.min(y1, Math.max(y0, cy + lim2((ty - G.pointer.y) / 3000)));
        feed(); await sleep(33);
      }
      // the page looks for what the pointer is on every 80 ms
      for (let i = 0; i < 6; i++) { feed(); await sleep(33); }
      const off = Math.round(Math.hypot(tx - G.pointer.x, ty - G.pointer.y));
      const lit = G.hot() === menu;
      for (let i = 0; i < 90 && G.fired.length === n; i++) { feed(); await sleep(33); }
      await sleep(500);
      return { pointerOff: off, lit, fired: G.fired.slice(n).map((q) => q.gesture), before, after: menu.getAttribute('aria-expanded') };
    }, { c: clip('tap-1'), upright: name !== 'landscape' });
    check(`${name}: the top corner menu can be reached and pressed`, reach.lit && reach.fired.join() === 'hold' && reach.before !== reach.after, reach);
    await p.screenshot({ path: `${S}shots/phone-${name}-menu.png` });
    check(`${name}: no page errors`, errs.length === 0, errs);
    await ctx.close();
  }
  await b.close();
  console.log(bad ? `${bad} failed` : 'all passed');
  process.exit(bad ? 1 : 0);
})();
