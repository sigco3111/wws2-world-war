import { build } from 'esbuild';
const r = await build({ stdin: { contents: `
import * as S from './src/sim.js';
const [sc,a,d]=[process.argv[2],process.argv[3],process.argv[4]]; const ai=S.BY_I2[a], di=S.BY_I2[d];
const G=S.newGame({scenario:sc,player:ai,seed:'q',diff:1}); G.deleg=true; S.declareWar(G,ai,di);
console.log('terr A',S.empireOf(G,ai).length,'D',S.empireOf(G,di).length,'units A',S.unitsOf(G,ai).length,'D',S.unitsOf(G,di).length,'pow',S.power(G,ai).toFixed(1),S.power(G,di).toFixed(1), 'wars', G.W.length);
for(let t=0;t<40;t++)S.step(G);
{const kp=G.F.find(f=>S.DATA[f.tid].ko.includes('조선'));const w=G.W.find(x=>x.id===kp.w); console.log('war',w.A.map(x=>S.DATA[x].ko).join(','),'vs',w.D.map(x=>S.DATA[x].ko).join(','));
 const ta=S.DATA[kp.tid]; for(const u of G.U){const sd=w.A.includes(u.o)?'A':w.D.includes(u.o)?'D':null; if(!sd)continue; const d=Math.hypot(u.x-ta.ax,u.y-ta.ay); if(d<600) console.log(sd,S.DATA[u.o].ko,u.t,u.sz.toFixed(1),u.hp.toFixed(0),d.toFixed(0),JSON.stringify(u.ord));}}
for(let t=0;t<0;t++){S.step(G); if(t%40==39){ console.log(G.day,'F',JSON.stringify(G.F.map(f=>[S.DATA[f.tid].ko,+f.prog.toFixed(2),+(f.A||0).toFixed(1),+(f.D||0).toFixed(1)])),'pw',S.power(G,ai).toFixed(1),S.power(G,di).toFixed(1),'wars',G.W.length, 'alive', G.cs[ai].alive, G.cs[di].alive); } if(G.over){console.log('over',JSON.stringify(G.over));break;}}
console.log(G.log.slice(0,12).reverse().map(l=>S.dateStr(G,l.day)+' '+l.txt).join('\\n'));
`, resolveDir: process.cwd(), loader: 'js' }, bundle: true, platform: 'node', format: 'esm', write: false, loader: { '.json': 'json' } });
import fs from 'fs'; fs.writeFileSync('/tmp/dbg.mjs', r.outputFiles[0].text);
