import { build } from 'esbuild';
const r = await build({ stdin: { contents: `
import * as S from './src/sim.js';
const G=S.newGame({scenario:'modern',player:S.BY_I2.US,seed:'a',diff:1});
const rk=S.ranking(G); const ug=G.cs.findIndex(c=>c.name==='우간다'); 
const gd=i=>G.cs[i].gdp;
console.log('US',gd(S.BY_I2.US),'CN',gd(S.BY_I2.CN),'Uganda',ug,gd(ug),'ratio US/UG',gd(S.BY_I2.US)/gd(ug));
const sorted=G.cs.map((c,i)=>[i,c.gdp]).filter(x=>G.cs[x[0]].alive).sort((a,b)=>b[1]-a[1]); console.log('gdp rank1',G.cs[sorted[0][0]].name,sorted[0][1],'rank2',G.cs[sorted[1][0]].name,sorted[1][1]);
for(const g of [0.06,0.10,0.15,0.20,0.25]){ const yrs=Math.log(sorted[0][1]/gd(ug))/Math.log((1+g)/1.025); console.log('growth',g,'years vs US 2.5%/y',yrs.toFixed(0)); }
`, resolveDir: process.cwd(), loader: 'js' }, bundle: true, platform: 'node', format: 'esm', write: false, loader: { '.json': 'json' } });
import fs from 'fs'; fs.writeFileSync('/tmp/g.mjs', r.outputFiles[0].text);
