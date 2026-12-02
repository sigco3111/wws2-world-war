import fs from 'fs'; import { geoArea } from 'd3-geo'; import { feature } from 'topojson-client';
import topo from 'world-atlas/countries-50m.json' with { type: 'json' };
const KO = JSON.parse(fs.readFileSync('src/ko.json', 'utf8'));
const rd = f => JSON.parse(fs.readFileSync('data_raw/' + f + '.json', 'utf8'));
const wbc = rd('wbc')[1]; const iso2to3 = {}; for (const c of wbc) if (c.region.id !== 'NA') iso2to3[c.iso2Code] = c.id;
const latest = id => { const m = {}; for (const r of rd(id)[1]) { if (r.value == null) continue; const k = r.countryiso3code; if (!m[k] || r.date > m[k].date) m[k] = { v: r.value, date: r.date }; } return m; };
const POP = latest('SP.POP.TOTL'), GDP = latest('NY.GDP.MKTP.CD'), MIL = latest('MS.MIL.XPND.CD'), TRP = latest('MS.MIL.TOTL.P1');
// 공식 통계가 없는 곳의 대략치 (추정 표시)
const MAN = { TW: { pop: 23.4e6, gdp: 790e9, mil: 16.5e9 }, KP: { pop: 26.2e6, gdp: 18e9, mil: 4e9 }, CU: { pop: 11e6, gdp: 110e9, mil: 1.1e9 }, VE: { pop: 28e6, gdp: 100e9, mil: 1.5e9 }, SY: { pop: 23e6, gdp: 9e9, mil: 1.2e9 }, ER: { pop: 3.6e6, gdp: 2.5e9, mil: 0.3e9 }, XK: { pop: 1.8e6, gdp: 10e9, mil: 0.1e9 }, SO: { pop: 18e6, gdp: 12e9, mil: 0.2e9 }, YE: { pop: 34e6, gdp: 20e9, mil: 1.5e9 }, SS: { pop: 11e6, gdp: 5e9, mil: 0.3e9 } };
const NUC = ['US', 'RU', 'GB', 'FR', 'CN', 'IN', 'PK', 'IL', 'KP'];
const KM2 = 5.1e8 / (4 * Math.PI);
const fc = feature(topo, topo.objects.countries); const out = [];
import { geoCentroid, geoNaturalEarth1 as gne } from 'd3-geo';
const PJ = gne(); PJ.fitWidth(2000, { type: 'Sphere' });
const anchorOf = f => { let big = f, ba = -1; if (f.geometry.type === 'MultiPolygon') for (const c of f.geometry.coordinates) { const g = { type: 'Polygon', coordinates: c }, a = geoArea(g); if (a > ba) { ba = a; big = g; } } const p = PJ(geoCentroid(big)); return [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]; };
for (const f of fc.features) {
  const name = f.properties.name, k = KO[name]; if (!k) { console.log('no ko', name); continue; }
  const iso2 = k[2], iso3 = iso2to3[iso2]; const km2 = geoArea(f) * KM2; const est = [];
  const man = MAN[iso2] || {};
  let pop = POP[iso3]?.v ?? man.pop; if (pop == null) { pop = Math.max(1500, Math.round(km2 * 12)); est.push('pop'); }
  let gdp = GDP[iso3]?.v ?? man.gdp; if (gdp == null) { gdp = pop * 6000; est.push('gdp'); }
  let mil = MIL[iso3]?.v ?? man.mil; if (mil == null) { mil = gdp * 0.015; est.push('mil'); }
  if (man.pop && !POP[iso3]) est.push('pop'); if (man.gdp && !GDP[iso3]) est.push('gdp'); if (man.mil && !MIL[iso3]) est.push('mil');
  const [ax, ay] = anchorOf(f); out.push({ ax, ay, n: name, ko: k[0], ct: k[1], i2: iso2, pop: Math.round(pop), gdp: Math.round(gdp / 1e6), mil: Math.round(mil / 1e6), km2: Math.round(km2), nuc: NUC.includes(iso2) ? 1 : 0, est: [...new Set(est)] });
}
fs.mkdirSync('src/data', { recursive: true }); fs.writeFileSync('src/data/countries.json', JSON.stringify(out));
console.log(out.length, 'est:', out.filter(o => o.est.length).length);
console.log(out.filter(o => ['KR', 'US', 'CN', 'TW', 'KP', 'VA'].includes(o.i2)).map(o => [o.ko, o.pop, o.gdp, o.mil, o.est.join('')].join(' ')).join('\n'));

// ---- 인접(육지)·해상 연결 ----
import { neighbors as topoNb } from 'topojson-client'; import { geoNaturalEarth1, geoPath } from 'd3-geo';
const proj = geoNaturalEarth1(); proj.fitWidth(2000, { type: 'Sphere' });
const geoms = topo.objects.countries.geometries; const nb = topoNb(geoms);
const pts = fc.features.map(f => { const polys = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]; const P = []; for (const poly of polys) { const ring = poly[0]; const step = Math.max(1, Math.floor(ring.length / 60)); for (let i = 0; i < ring.length; i += step) { const q = proj(ring[i]); if (q) P.push(q); } } return P; });
const bb = pts.map(P => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; });
const TH = 17; const sea = pts.map(() => []);
for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
  const a = bb[i], b = bb[j]; if (a[0] > b[2] + TH || b[0] > a[2] + TH || a[1] > b[3] + TH || b[1] > a[3] + TH) continue;
  if (nb[i].includes(j)) continue; let md = 1e9; for (const p of pts[i]) for (const q of pts[j]) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < md) md = d; }
  if (md < TH) { sea[i].push(j); sea[j].push(i); }
}
fs.writeFileSync('src/data/links.json', JSON.stringify({ nb, sea }));
console.log('nb edges', nb.reduce((s, a) => s + a.length, 0) / 2, 'sea edges', sea.reduce((s, a) => s + a.length, 0) / 2);
const idx = n => out.findIndex(o => o.n === n); for (const n of ['South Korea', 'Taiwan', 'Japan', 'United Kingdom', 'Cuba']) console.log(n, sea[idx(n)].map(j => out[j].n).join(','));
