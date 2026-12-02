import puppeteer from 'puppeteer-core'; import fs from 'fs';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
await p.goto('file:///downloads/wws2-map/dist/index.html'); await new Promise(r => setTimeout(r, 1500));
fs.rmSync('frames2', { recursive: true, force: true }); fs.mkdirSync('frames2');
const fps = 20, T = 26; const sched = [
  [1, () => __app.selectCountry(__app.byName['Japan'], true)],
  [4, () => __app.selectCountry(__app.byName['France'], true)],
  [7, () => { __app.selectCountry(__app.byName['South Korea'], true); }],
  [10, () => __app.startGame()],
  [13, () => { __app.goView(...__app.views.eastasia(), 2.5); }],
  [15, () => { __app.S.popup = 'military'; __app.renderDyn(true); }],
  [18, () => { __app.S.popup = null; __app.S.speed = 4; __app.renderDyn(true); }],
  [19.5, () => { __app.S.speed = 1; __app.startCine(); }],
];
let n = 0, fi = 0;
for (let i = 0; i <= T * fps; i++) {
  const t = 100 + i / fps; const rel = i / fps;
  while (fi < sched.length && rel >= sched[fi][0]) { const f = sched[fi++][1]; await p.evaluate(f); }
  await p.evaluate(t => { window.__wt = t; }, t);
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  await p.screenshot({ path: `frames2/f${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 82 });
}
await b.close(); console.log('frames', n);
