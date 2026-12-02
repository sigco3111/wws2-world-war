import { build } from 'esbuild';
const r = await build({ stdin: { contents: `
import * as S from './src/sim.js';
const sc = process.argv[2]||'modern', pl = process.argv[3]||'KR', yrs = +(process.argv[4]||3);
const G = S.newGame({scenario: sc, player: S.BY_I2[pl], seed: 'test1', diff: 1});
if (process.argv[5]==='win'){ let a=0; for(let t=0;t<S.N;t++){ if(!S.playable(t)) continue; if(S.areaShare(G,G.player)>=0.51) break; G.terr[t]=G.player; } }
if (process.argv[5]==='mv'){ const u=G.U.find(u=>u.o===G.player&&S.TYPES[u.t].ground); const t=S.BY_I2[process.argv[6]||'KP']; console.log('order', S.order(G,u,'move',t)); const x0=u.x,y0=u.y; for(let d=0;d<30;d++){S.step(G); if(d%10==9) console.log(d, (u.x-x0).toFixed(1),(u.y-y0).toFixed(1), JSON.stringify(u.ord));} console.log('target',S.DATA[t].ax,S.DATA[t].ay,'u',u.x,u.y); process.exit(); }
const t0 = Date.now(); let maxW = 0;
for (let d = 0; d < yrs*365; d++) { S.step(G); maxW = Math.max(maxW, G.W.length); if (G.over) break; }
console.log('days', G.day, 'ms', Date.now()-t0, 'over', JSON.stringify(G.over), 'wars now', G.W.length, 'max', maxW, 'units', G.U.length, 'fronts', G.F.length);
console.log('alive', G.cs.filter(c=>c.alive).length, 'captured', G.stats.captured, 'kills', G.stats.kills);
console.log(G.log.filter(l=>['war','capture','fall','peace','nuke'].includes(l.kind)).slice(0,25).reverse().map(l=>S.dateStr(G,l.day)+' '+l.txt).join('\\n'));
const top = S.ranking(G).slice(0,6).map(([i,s])=>S.DATA[i].ko+':'+s+' '+(S.areaShare(G,i)*100).toFixed(1)+'%'); console.log(top.join(' | '));
const p = G.cs[S.BY_I2[pl]]; console.log('player', p.name, 'pts', p.pts.toFixed(1), 'gdp', Math.round(p.gdp), 'treasury', Math.round(p.treasury), 'stab', p.stab.toFixed(0), 'tech', p.tech);
`, resolveDir: process.cwd(), loader: 'js' }, bundle: true, platform: 'node', format: 'esm', write: false, loader: { '.json': 'json' } });
import fs from 'fs'; fs.writeFileSync('/tmp/test-sim.mjs', r.outputFiles[0].text);
