import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => console.log('LOG', m.text()));
await p.goto('file:///downloads/wws2-map/dist/index.html'); await new Promise(r => setTimeout(r, 1500));
const ev = (f, a) => p.evaluate(f, a); const wait = ms => new Promise(r => setTimeout(r, ms));
const shot = async n => { await wait(250); await p.screenshot({ path: `shots/${n}.png` }); };
console.log('regions', await ev(() => __app.countries.length), 'W,H', await ev(() => [__app.W, __app.H]));
await ev(() => { __vt = 8; __frontProg = 0.0; }); await shot('a_world');
// b east asia
await ev(() => { const [x, y, k] = __app.views.eastasia(); __app.view(x, y, k); __app.select('South Korea'); __vt = 12; __frontProg = 0.1; }); await shot('b_eastasia');
// c tiny: Singapore
const sg = await ev(() => { const [x, y] = __app.lonlat(103.82, 1.35); __app.view(x, y, __app.fitK() * 60); __app.select(null); return __app.w2s(x, y); });
await p.mouse.move(sg[0] + 4, sg[1] + 3); await wait(200);
console.log('hover near Singapore ->', await ev(() => __app.pickAt(...__app.w2s(...__app.lonlat(103.82, 1.35)))));
await p.mouse.click(sg[0] + 4, sg[1] + 3); await shot('c_tiny_singapore');
// vatican & monaco @ high zoom click tests
for (const [n, lo, la] of [['Vatican', 12.45, 41.9], ['Monaco', 7.42, 43.74], ['Maldives', 73.5, 3.2], ['Fiji', 178, -17.8], ['Tuvalu', 179.2, -8.5], ['Nauru', 166.93, -0.52], ['Liechtenstein', 9.55, 47.16]]) {
  const r = await ev(([lo, la]) => { const [x, y] = __app.lonlat(lo, la); __app.view(x, y, __app.fitK() * 8); const s = __app.w2s(x, y); return [s, __app.pickAt(s[0] + 3, s[1] + 2)]; }, [lo, la]);
  console.log('pick', n, '->', r[1]);
}
// world-zoom pick (fitK) for small ones
await ev(() => { const [x, y, k] = __app.views.world(); __app.view(x, y, k); });
for (const [n, lo, la] of [['Singapore', 103.82, 1.35], ['Fiji', 178, -17.8], ['Malta', 14.4, 35.9]]) {
  const r = await ev(([lo, la]) => { const s = __app.w2s(...__app.lonlat(lo, la)); return __app.pickAt(s[0] + 4, s[1] + 3); }, [lo, la]); console.log('world-zoom pick', n, '->', r);
}
// d front
await ev(() => { const [x, y, k] = __app.views.front(); __app.view(x, y, k); __app.select(null); __frontProg = 0.55; __vt = 20; }); await shot('d_front');
// e units
await ev(() => { const [x, y] = __app.lonlat(133, 33); __app.view(x, y, __app.fitK() * 9); __vt = 16; __frontProg = 0.6; }); await shot('e_units');
// dateline
await ev(() => { const [x, y] = __app.lonlat(180, 55); __app.view(x, y, __app.fitK() * 3); __vt = 5; }); await shot('f_dateline_russia');
await ev(() => { const [x, y] = __app.lonlat(180, -17); __app.view(x, y, __app.fitK() * 14); }); await shot('g_dateline_fiji');
// perf at world + zoomed, real time
await ev(() => { __vt = null; const [x, y, k] = __app.views.world(); __app.view(x, y, k); }); await wait(2500);
console.log('frame ms world', await ev(() => document.getElementById('hud-fps').textContent));
await ev(() => { const [x, y] = __app.lonlat(128, 36); __app.view(x, y, __app.fitK() * 40); }); await wait(2500);
console.log('frame ms z40', await ev(() => document.getElementById('hud-fps').textContent));
// pinch via CDP touch
await ev(() => { const [x, y, k] = __app.views.world(); __app.view(x, y, k); });
const c = await p.createCDPSession();
const k0 = await ev(() => __app.cam.k);
const t = (type, pts) => c.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
await t('touchStart', [[600, 360], [680, 360]]);
for (let i = 1; i <= 10; i++) await t('touchMove', [[600 - i * 15, 360], [680 + i * 15, 360]]);
await t('touchEnd', []); await wait(300);
console.log('pinch zoom factor', (await ev(() => __app.cam.k)) / k0);
await b.close();
