import { geoNaturalEarth1 } from 'd3-geo';
import { feature } from 'topojson-client';
import fs from 'fs'; import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const topo = require('world-atlas/countries-50m.json'); const DATA = require('./../src/data/countries.json');
const fc = feature(topo, topo.objects.countries); const byName = {}; fc.features.forEach(f => { byName[f.properties.name] = f; });
const proj = geoNaturalEarth1(); proj.fitWidth(2000, { type: 'Sphere' });
const CS = 5, W = 400, H = 200;
const polys = DATA.map(d => { const f = byName[d.n]; if (!f) return []; const ps = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates; return ps.map(p => { const rings = p.map(r => r.map(c => proj(c)).filter(Boolean)); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const q of rings[0]) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } return { rings, b: [x0, y0, x1, y1] }; }); });
const inRing = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
const grid = new Int16Array(W * H).fill(-1);
for (let i = 0; i < DATA.length; i++) for (const p of polys[i]) { const [x0, y0, x1, y1] = p.b; for (let cy = Math.max(0, Math.floor(y0 / CS)); cy <= Math.min(H - 1, Math.floor(y1 / CS)); cy++) for (let cx = Math.max(0, Math.floor(x0 / CS)); cx <= Math.min(W - 1, Math.floor(x1 / CS)); cx++) { const x = cx * CS + CS / 2, y = cy * CS + CS / 2; let ins = false; for (const r of p.rings) if (inRing(r, x, y)) ins = !ins; if (ins) grid[cy * W + cx] = i; } }
let miss = 0; DATA.forEach((d, i) => { if (!grid.includes(i)) { miss++; const cx = Math.min(W - 1, Math.floor(d.ax / CS)), cy = Math.min(H - 1, Math.floor(d.ay / CS)); if (grid[cy * W + cx] < 0) grid[cy * W + cx] = i; } });
const rle = []; let prev = grid[0], n = 0; for (const v of grid) { if (v === prev) n++; else { rle.push(prev, n); prev = v; n = 1; } } rle.push(prev, n);
fs.writeFileSync('src/data/grid.json', JSON.stringify({ cs: CS, w: W, h: H, rle })); console.log('grid', rle.length / 2, 'miss', miss, fs.statSync('src/data/grid.json').size);
