import { geoNaturalEarth1 } from 'd3-geo';
import { feature } from 'topojson-client';
import fs from 'fs'; import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const topo = require('world-atlas/countries-50m.json'); const DATA = require('./../src/data/countries.json'); const LINKS = require('./../src/data/links.json');
const fc = feature(topo, topo.objects.countries); const byName = {}; fc.features.forEach(f => { byName[f.properties.name] = f; });
const proj = geoNaturalEarth1(); proj.fitWidth(2000, { type: 'Sphere' });
const verts = DATA.map(d => { const f = byName[d.n]; if (!f) return []; const pts = []; const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates; for (const p of polys) for (const ring of p) for (const c of ring) { const q = proj(c); if (q) pts.push(q); } const step = Math.max(1, Math.floor(pts.length / 1200)); return pts.filter((_, i) => i % step === 0); });
const out = {}; let n = 0;
const near = (a, b) => { let best = 1e18, pa = null, pb = null; for (const p of verts[a]) for (const q of verts[b]) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < best) { best = d; pa = p; pb = q; } } return [pa, pb]; };
for (let a = 0; a < DATA.length; a++) for (const [list, sea] of [[LINKS.nb[a], 0], [LINKS.sea[a], 1]]) for (const b of list) { if (b < a || !verts[a].length || !verts[b].length) continue; const [pa, pb] = near(a, b); if (!pa) continue; out[a + ',' + b + (sea ? 's' : '')] = [+pa[0].toFixed(1), +pa[1].toFixed(1), +pb[0].toFixed(1), +pb[1].toFixed(1)]; n++; }
fs.writeFileSync('src/data/borders.json', JSON.stringify(out)); console.log('borders', n, fs.statSync('src/data/borders.json').size);
