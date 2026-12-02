import puppeteer from 'puppeteer-core'; import fs from 'fs';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
await p.goto('file:///downloads/wws2-map/dist/index.html'); await new Promise(r => setTimeout(r, 1200));
fs.rmSync('frames', { recursive: true, force: true }); fs.mkdirSync('frames');
const fps = 20, T0 = 6, T1 = 23; let n = 0; const fired = new Set();
for (let i = 0; i <= (T1 - T0) * fps; i++) {
  const vt = T0 + i / fps;
  await p.evaluate(([vt, fire]) => { window.__vt = vt; if (fire) __app.cinematic(); }, [vt, [6.5, 12, 17.5].find(x => !fired.has(x) && vt >= x) && (fired.add([6.5, 12, 17.5].find(x => !fired.has(x) && vt >= x)), true)]);
  await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  await p.screenshot({ path: `frames/f${String(n++).padStart(4, '0')}.jpg`, type: 'jpeg', quality: 85 });
}
await b.close(); console.log('frames', n);
