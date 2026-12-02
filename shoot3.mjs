import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const wait = ms => new Promise(r => setTimeout(r, ms));
for (const k of ['line']) {
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 }); p.on('pageerror', e => console.log('ERR', k, e.message));
  await p.goto('file:///downloads/wws2-map/dist/index.html?icons=' + k); await wait(1500);
  await p.evaluate(() => { __app.selectCountry(__app.byName['South Korea'], false); __app.startGame(); window.__sim = 24; }); await wait(2500);
  await p.evaluate(() => { const [x, y, k] = __app.views.eastasia(); __app.goView(x, y, k, 0); }); await wait(600);
  await p.evaluate(() => { __app.S.unit = __app.units[1]; __app.S.popup = null; __app.renderDyn(true); }); await wait(600);
  await p.screenshot({ path: `shots3/${k}_card.png` });
  await p.click('[data-v="military"]'); await wait(400); await p.screenshot({ path: `shots3/${k}_list.png` });
  await p.close();
}
await b.close();
