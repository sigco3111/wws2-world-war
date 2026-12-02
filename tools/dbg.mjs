import { build } from 'esbuild';
const r = await build({ stdin: { contents: `
import * as S from './src/sim.js';
const [sc,a,d]=[process.argv[2],process.argv[3],process.argv[4]]; const ai=S.BY_I2[a], di=S.BY_I2[d];
const G=S.newGame({scenario:sc,player:ai,seed:'q',diff:1}); G.deleg=true; S.declareWar(G,ai,di);
console.log('terr A',S.empireOf(G,ai).length,'D',S.empireOf(G,di).length,'units A',S.unitsOf(G,ai).length,'D',S.unitsOf(G,di).length,'pow',S.power(G,ai).toFixed(1),S.power(G,di).toFixed(1), 'wars', G.W.length);
for(let t=0;t<300;t++){S.step(G); if(t%30==29){ const mine=S.unitsOf(G,ai); console.log(G.day,'F',JSON.stringify(G.F.filter(f=>G.W.find(w=>w.id===f.w&&(w.A.includes(ai)||w.D.includes(ai)))).map(f=>[S.DATA[f.tid].ko,+f.prog.toFixed(2),+(f.A||0).toFixed(1),+(f.D||0).toFixed(1)])),'units',mine.length,'hp',mine.map(u=>u.hp.toFixed(0)).join(','),'ord',mine.map(u=>u.ord?u.ord.k[0]:'-').join(''),'pw',S.power(G,ai).toFixed(1),S.power(G,di).toFixed(1));}}
`, resolveDir: process.cwd(), loader: 'js' }, bundle: true, platform: 'node', format: 'esm', write: false, loader: { '.json': 'json' } });
import fs from 'fs'; fs.writeFileSync('/tmp/dbg.mjs', r.outputFiles[0].text);
