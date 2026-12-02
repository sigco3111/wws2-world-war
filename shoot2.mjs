import puppeteer from 'puppeteer-core';
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--allow-file-access-from-files'] });
const wait = ms => new Promise(r => setTimeout(r, ms));
async function open(vp) { const p = await b.newPage(); await p.setViewport(vp); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => console.log('LOG', m.text())); p.on('requestfailed', r => console.log('REQFAIL', r.url().slice(-60))); await p.goto('file:///downloads/wws2-map/dist/index.html'); await wait(1500); return p; }
const p = await open({ width: 1280, height: 720 });
const ev = (f, a) => p.evaluate(f, a); const shot = async (n, pg = p) => { await wait(400); await pg.screenshot({ path: `shots2/${n}.png` }); };
console.log('fonts', await ev(() => [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family + f.weight).slice(0, 6)));
await ev(() => __app.selectCountry(__app.byName['South Korea'], true)); await wait(2200); await shot('1_select');
// click via list: search 브라
await p.type('#q', '일본'); await wait(300); await shot('1b_select_search');
await p.click('#q', { clickCount: 3 }); await p.keyboard.press('Backspace'); await p.click('[data-v="Europe"]'); await wait(300);
await ev(() => { __app.selectCountry(__app.byName['France'], true); }); await wait(2200); await shot('1c_select_europe');
// play
await ev(() => { __app.selectCountry(__app.byName['South Korea'], false); __app.startGame(); window.__sim = 24; }); await wait(2500);
await ev(() => { const [x, y, k] = __app.views.eastasia(); __app.goView(x, y, k, 0); }); await wait(500); await shot('2_play');
await p.click('[data-v="military"]'); await wait(300); await shot('2b_play_military');
await p.click('[data-v="diplomacy"]'); await wait(300); await shot('2c_play_diplomacy');
await p.click('[data-act="popclose"]');
// unit card
const pos = await ev(() => { const u = __app.units[1]; const q = __app.units[1].path; return null; });
await ev(() => { __app.S.unit = __app.units[1]; __app.S.popup = null; __app.renderDyn(true); }); await wait(400); await shot('2d_play_unit');
await p.click('[data-act="estop"]'); await wait(400); await shot('2e_estop');
// front
await ev(() => { __sim = null; window.__sim = 30; __app.S.unit = __app.units[0]; const [x, y, k] = __app.views.front(); __app.goView(x, y, k, 0); __app.S.speed = 1; __app.renderDyn(true); }); await wait(500); await shot('2f_front');
// cine
await ev(() => { __app.S.unit = null; __app.startCine(); }); await wait(5500); await shot('3_cine');
await ev(() => __app.endCine());
// mobile
const m = await b.newPage(); await m.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
m.on('pageerror', e => console.log('ERR', e.message)); await m.goto('file:///downloads/wws2-map/dist/index.html'); await wait(1500);
await m.evaluate(() => { __app.selectCountry(__app.byName['South Korea'], true); }); await wait(2000); await shot('4a_mobile_select', m);
await m.evaluate(() => { __app.startGame(); window.__sim = 24; }); await wait(1500);
await m.evaluate(() => { const [x, y, k] = __app.views.eastasia(); __app.goView(x, y, k * 0.9, 0); }); await wait(400); await shot('4b_mobile_play', m);
await m.tap('[data-v="military"]'); await wait(400); await shot('4c_mobile_military', m);
await m.evaluate(() => { __app.S.popup = null; __app.S.unit = __app.units[1]; __app.renderDyn(true); }); await wait(400); await shot('4d_mobile_unit', m);
await b.close();
