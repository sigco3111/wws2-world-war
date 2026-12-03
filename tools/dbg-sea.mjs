import { build } from 'esbuild';
await build({ stdin: { contents: `
import * as S from './src/sim.js';
const G=S.newGame({scenario:'modern',player:S.BY_I2.DE,seed:'r1',diff:1});
const f=G.U.find(u=>u.o===S.BY_I2.DE&&u.t==='naval'); const p=S.seaPath(G,f,S.BY_I2.US,700); console.log(p&&p.length, JSON.stringify(p&&p.slice(0,6).map(w=>[w.x|0,w.y|0])));
let row=''; for(let dx=-30;dx<=30;dx+=5) row+=S.gridAt(f.x+dx,f.y)+' '; console.log(row);
let r2=''; for(let dy=-30;dy<=30;dy+=5) r2+=S.gridAt(f.x,f.y+dy)+' '; console.log(r2);
`, resolveDir: '.', loader: 'js' }, bundle: true, format: 'esm', platform: 'node', outfile: '/tmp/dbg-sea.mjs', logLevel: 'error' });
