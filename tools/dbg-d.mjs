import { build } from 'esbuild';
await build({ stdin: { contents: `
import * as S from './src/sim.js';
if(process.env.RM)Object.assign(S.ROUTEMOVE,JSON.parse(process.env.RM));const G=S.newGame({scenario:'modern',player:0,seed:process.env.SEED||'d',diff:0,challenge:true}); const ug=G.cs.findIndex(c=>c.name==='우간다'); G.player=ug; G.deleg='auto';G.stance='total';G.cs[ug].aggr=S.STANCE.total.aggr;
for(let d=0;d<365*12&&!G.over;d++){S.step(G);if(G.pend)S.resolveEvent(G,S.rejectPeace(G,G.pend)?'b':'a'); if(d%365==364||d==60||d==200){const us=G.U.filter(u=>u.o===ug); const terr=G.terr.filter(o=>o===ug).length; console.log('d',d,'units',us.length,'ord',us.filter(u=>u.ord).length,'arrived',us.filter(u=>u.arrived).length,'wars',G.W.filter(w=>w.A.includes(ug)||w.D.includes(ug)).length,'terr',terr,'cx',G._cx,'cp',G._cp, 'pos',us.slice(0,3).map(u=>[u.x|0,u.y|0,u.t,u.ord&&S.DATA[u.ord.tid].n]).join(';'));}}
`, resolveDir: '.', loader: 'js' }, bundle: true, format: 'esm', platform: 'node', outfile: '/tmp/dbg-d.mjs', logLevel: 'error' });
