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

// ---- 속주 분할 + 인접(육지)·해상 연결 ----
import { geoContains } from 'd3-geo'; import { neighbors as topoNb } from 'topojson-client';
const proj = PJ; //gne(); proj.fitWidth(2000, { type: 'Sphere' });
const geoms = topo.objects.countries.geometries; const nbC = topoNb(geoms);
const kFor = km2 => 1;
const ringPts = f => { const polys = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]; const P = []; for (const poly of polys) for (const ring of poly) { for (let i = 0; i < ring.length; i++) { const q = proj(ring[i]); if (q) P.push(q); } } return P; };
function seedRand(n) { let t = n; return () => { t = (t + 0x6D2B79F5) | 0; let r = Math.imul(t ^ (t >>> 15), t | 1); r ^= r + Math.imul(r ^ (r >>> 7), r | 61); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
const NAME8 = (dx, dy, r) => { if (r < 0.18) return '중부'; const a = Math.atan2(dy, dx) * 180 / Math.PI; const dirs = ['동부', '남동부', '남부', '남서부', '서부', '북서부', '북부', '북동부']; return dirs[((Math.round(a / 45) % 8) + 8) % 8]; };
const PV = []; // 속주 목록: 앞 N개는 각 나라의 수도 속주
const ctProv = [];
for (let i = 0; i < out.length; i++) PV.push(null);
const extra = [];
for (let i = 0; i < out.length; i++) {
  const f = fc.features[i], c = out[i]; const k = kFor(c.km2);
  if (k === 1) { PV[i] = { c: i, ax: c.ax, ay: c.ay, w: 1, a: 1, sf: '' }; ctProv.push([i]); continue; }
  // 내부 격자 표본
  const P = ringPts(f); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const step = Math.max(1.5, Math.sqrt((x1 - x0) * (y1 - y0) / 1800)); const G = [];
  for (let x = x0; x <= x1; x += step) for (let y = y0; y <= y1; y += step) { const ll = proj.invert([x, y]); if (ll && geoContains(f, ll)) G.push([x, y]); }
  if (G.length < k * 3) { PV[i] = { c: i, ax: c.ax, ay: c.ay, w: 1, a: 1, sf: '' }; ctProv.push([i]); continue; }
  const R = seedRand(i * 977 + 13); let cen = []; const idxs = [...G.keys()]; for (let j = 0; j < k; j++) cen.push(G[idxs[Math.floor(R() * idxs.length)]].slice());
  for (let it = 0; it < 14; it++) { const sum = cen.map(() => [0, 0, 0]); for (const [x, y] of G) { let b = 0, bd = 1e18; for (let j = 0; j < k; j++) { const d = (x - cen[j][0]) ** 2 + (y - cen[j][1]) ** 2; if (d < bd) { bd = d; b = j; } } sum[b][0] += x; sum[b][1] += y; sum[b][2]++; } cen = cen.map((p, j) => sum[j][2] ? [sum[j][0] / sum[j][2], sum[j][1] / sum[j][2]] : p); }
  // 군집 -> 격자점 중 군집 중심에 가장 가까운 점(내부 보장)
  const cnt = cen.map(() => 0); const anch = cen.map(p => { let b = null, bd = 1e18; for (const q of G) { const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d < bd) { bd = d; b = q; } } return b; });
  for (const [x, y] of G) { let b = 0, bd = 1e18; for (let j = 0; j < k; j++) { const d = (x - anch[j][0]) ** 2 + (y - anch[j][1]) ** 2; if (d < bd) { bd = d; b = j; } } cnt[b]++; }
  // 수도 속주 = 원래 앵커에 가장 가까운 군집
  let capJ = 0, cd = 1e18; for (let j = 0; j < k; j++) { const d = (anch[j][0] - c.ax) ** 2 + (anch[j][1] - c.ay) ** 2; if (d < cd) { cd = d; capJ = j; } }
  const ccx = (x0 + x1) / 2, ccy = (y0 + y1) / 2, sx = (x1 - x0) / 2 || 1, sy = (y1 - y0) / 2 || 1; const ids = []; const tot = cnt.reduce((a, b) => a + b, 0);
  const names = new Set();
  for (let j = 0; j < k; j++) {
    const dx = (anch[j][0] - ccx) / sx, dy = (anch[j][1] - ccy) / sy; let sf = j === capJ ? '수도권' : NAME8(dx, dy, Math.hypot(dx, dy)); let base = sf, n = 2; while (names.has(sf)) sf = base + (n++); names.add(sf);
    const rec = { c: i, ax: Math.round(anch[j][0] * 10) / 10, ay: Math.round(anch[j][1] * 10) / 10, a: cnt[j] / tot, w: 0, sf };
    if (j === capJ) { PV[i] = rec; ids.unshift(i); } else { extra.push(rec); ids.push(PV.length + extra.length - 1); }
  }
  // 인구 가중: 수도권 35%, 나머지는 면적비
  ctProv.push(ids);
}
for (const e of extra) PV.push(e);
// 속주 id 재계산: extra 는 PV.length 기준 -> 위에서 ids 에 임시로 (PV.length+extra.length-1) 로 넣었음 (PV 는 N 개로 채워져 있어 올바름)
const T = PV.length;
for (let i = 0; i < out.length; i++) { const ids = ctProv[i]; const capArea = PV[i].a; if (ids.length === 1) { PV[i].w = 1; continue; } const rest = ids.slice(1).reduce((s, t) => s + PV[t].a, 0); PV[i].w = 0.35; for (const t of ids.slice(1)) PV[t].w = 0.65 * PV[t].a / rest; }
// Voronoi 셀(국가별, 반평면 절단)
const clipHalf = (poly, a, b) => { const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, nx = b[0] - a[0], ny = b[1] - a[1]; const side = p => (p[0] - mx) * nx + (p[1] - my) * ny; const res = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; const sp = side(p), sq = side(q); if (sp <= 0) res.push(p); if ((sp < 0 && sq > 0) || (sp > 0 && sq < 0)) { const t = sp / (sp - sq); res.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } return res; };
for (let i = 0; i < out.length; i++) { const ids = ctProv[i]; if (ids.length === 1) continue; for (const t of ids) { let poly = [[-50, -50], [2050, -50], [2050, 1100], [-50, 1100]]; for (const u of ids) if (u !== t) poly = clipHalf(poly, [PV[t].ax, PV[t].ay], [PV[u].ax, PV[u].ay]); PV[t].cell = poly.map(p => [Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10]); } }
// 인접 그래프
const nearestProv = (c, p) => { let b = ctProv[c][0], bd = 1e18; for (const t of ctProv[c]) { const d = (PV[t].ax - p[0]) ** 2 + (PV[t].ay - p[1]) ** 2; if (d < bd) { bd = d; b = t; } } return b; };
const nb = Array.from({ length: T }, () => new Set()), sea = Array.from({ length: T }, () => new Set());
const link = (S, a, b) => { if (a !== b) { S[a].add(b); S[b].add(a); } };
for (let i = 0; i < out.length; i++) { const ids = ctProv[i]; for (const a of ids) for (const b of ids) if (a < b) link(nb, a, b); }
const pts = fc.features.map(f => ringPts(f)); const bb = pts.map(P => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of P) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; });
for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) {
  const isNb = nbC[i].includes(j); const TH = isNb ? 1.2 : 17; const a = bb[i], b = bb[j]; if (a[0] > b[2] + TH || b[0] > a[2] + TH || a[1] > b[3] + TH || b[1] > a[3] + TH) continue;
  const A = pts[i].filter(p => p[0] > b[0] - TH && p[0] < b[2] + TH && p[1] > b[1] - TH && p[1] < b[3] + TH), B = pts[j].filter(p => p[0] > a[0] - TH && p[0] < a[2] + TH && p[1] > a[1] - TH && p[1] < a[3] + TH); let md = 1e9; const pairs = [];
  for (const p of A) for (const q of B) { const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < md) md = d; if (d < TH) pairs.push([p, q]); }
  if (!pairs.length) continue; const seen = new Set();
  for (const [p, q] of pairs) { const pa = nearestProv(i, p), pb = nearestProv(j, q); const key = pa * 1000 + pb; if (seen.has(key)) continue; seen.add(key); link(isNb ? nb : sea, pa, pb); }
  if (!isNb && md >= TH) continue;
}
// 육지 인접이 있으면 해상 연결에서 제외
for (let t = 0; t < T; t++) for (const u of nb[t]) sea[t].delete(u);
const prov = { pv: PV.map(p => ({ c: p.c, ax: p.ax, ay: p.ay, w: +p.w.toFixed(3), a: +p.a.toFixed(3), sf: p.sf, cell: p.cell })), nb: nb.map(s => [...s]), sea: sea.map(s => [...s]), ct: ctProv };
//
console.log('T', T, 'nb', prov.nb.reduce((s, a) => s + a.length, 0) / 2, 'sea', prov.sea.reduce((s, a) => s + a.length, 0) / 2);
const nm = t => out[PV[t].c].ko + ' ' + PV[t].sf; for (const n of ['Russia', 'United States of America', 'China']) { const i = out.findIndex(o => o.n === n); console.log(n, ctProv[i].map(t => nm(t) + '(' + PV[t].w + ')').join(', ')); console.log(' cap nb:', prov.nb[i].map(nm).join(', ')); }
const ki = out.findIndex(o => o.n === 'South Korea'); console.log('KR nb', prov.nb[ki].map(nm), 'sea', prov.sea[ki].map(nm));
fs.writeFileSync('src/data/links.json', JSON.stringify({ nb: prov.nb, sea: prov.sea }));
