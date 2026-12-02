import { geoNaturalEarth1, geoPath, geoInterpolate, geoCentroid, geoArea, geoGraticule10 } from 'd3-geo';
import { feature } from 'topojson-client';
import topo from 'world-atlas/countries-50m.json';
import KO from './ko.json';
import fKR from 'flag-icons/flags/4x3/kr.svg'; import fJP from 'flag-icons/flags/4x3/jp.svg'; import fUS from 'flag-icons/flags/4x3/us.svg';
import fCN from 'flag-icons/flags/4x3/cn.svg'; import fBR from 'flag-icons/flags/4x3/br.svg'; import fAR from 'flag-icons/flags/4x3/ar.svg';
import fRU from 'flag-icons/flags/4x3/ru.svg'; import fFR from 'flag-icons/flags/4x3/fr.svg'; import fDE from 'flag-icons/flags/4x3/de.svg';
import fGB from 'flag-icons/flags/4x3/gb.svg'; import fAU from 'flag-icons/flags/4x3/au.svg'; import fCA from 'flag-icons/flags/4x3/ca.svg'; import fIN from 'flag-icons/flags/4x3/in.svg';
const FLAGS_RAW = { KR: fKR, JP: fJP, US: fUS, CN: fCN, BR: fBR, AR: fAR, RU: fRU, FR: fFR, DE: fDE, GB: fGB, AU: fAU, CA: fCA, IN: fIN };
const FLAGS = Object.fromEntries(Object.entries(FLAGS_RAW).map(([k, v]) => [k, 'data:image/svg+xml;base64,' + btoa(v)]));

const BRASS = '#b8964f', INK = '#d7d2c4', DIM = '#7d7a70', OCEAN = '#06080a';
const FONT = '"Pretendard Variable",Pretendard,system-ui,sans-serif';
const COL = { own: 'hsl(200,26%,31%)', ally: 'hsl(150,17%,27%)', hostile: 'hsl(8,30%,31%)' };
const NATOC = { own: 'hsl(200,38%,62%)', ally: 'hsl(150,28%,56%)', hostile: 'hsl(8,50%,62%)' };
const ALLY = ['Japan', 'United States of America', 'Australia', 'United Kingdom', 'France', 'Germany', 'Canada', 'Philippines', 'Fiji'];
const HOST = ['Brazil', 'Russia', 'China', 'India', 'Egypt'];
const CONT = { all: '전체', Asia: '아시아', Europe: '유럽', Africa: '아프리카', 'North America': '북아메리카', 'South America': '남아메리카', Oceania: '오세아니아' };
const DIFF = ['입문', '보통', '어려움', '극한'];
const CLEARED = ['South Korea', 'Japan', 'Germany'];

// ---------- geo ----------
const W = 2000;
const fc = feature(topo, topo.objects.countries);
const proj = geoNaturalEarth1(); proj.fitWidth(W, { type: 'Sphere' });
const gp = geoPath(proj);
const H = Math.ceil(gp.bounds({ type: 'Sphere' })[1][1]);
const sphere = new Path2D(gp({ type: 'Sphere' })), grat = new Path2D(gp(geoGraticule10()));
const hash = s => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
const countries = fc.features.map((f, i) => {
  const name = f.properties.name || ('Region ' + i), d = gp(f);
  let big = f, ba = -1;
  if (f.geometry.type === 'MultiPolygon') for (const c of f.geometry.coordinates) { const g = { type: 'Polygon', coordinates: c }, a = geoArea(g); if (a > ba) { ba = a; big = g; } }
  const k = KO[name] || [name, '', ''];
  const diff = name === 'South Korea' ? 1 : hash(name) % 4;
  return { name, ko: k[0], cont: k[1], iso: k[2], path: d ? new Path2D(d) : null, f, area: gp.area(f) || 0, anchor: proj(geoCentroid(big)), diff, cleared: CLEARED.includes(name), playable: !/Antarctica|Seven seas/.test(k[1]) };
}).filter(c => c.path);
const byName = Object.fromEntries(countries.map(c => [c.name, c]));

// ---------- state ----------
const S = { screen: 'select', mobile: false, player: null, sel: byName['South Korea'], filter: 'all', q: '', popup: null, open: { axes: true, chron: true }, speed: 1, delegate: true, unit: null, hover: null, simT: 0, banner: 0, cineIdx: 0, cineT: 0, prevScreen: 'select' };
const axes = [['politics', '정치', 62], ['economy', '경제', 71], ['military', '군사', 58], ['diplomacy', '외교', 49], ['science', '과학', 44], ['culture', '문화', 66]].map(([k, ko, v]) => ({ k, ko, v, v0: v }));
let funds = 1284;
const chron = [];
const PLAN = [[0.2, '제1함대가 동해 초계 임무를 시작했다.'], [2, '남미 국경에 적대군 제3기갑사단 집결이 관측됐다.'], [5, '제7비행대가 남중국해 방면 정찰 비행에 들어갔다.'], [9, '외교부가 동맹국과 긴급 협의를 요청했다.'], [14, '정책: 전시 경제 동원령 검토가 시작됐다.'], [20, '제3기갑사단이 아르헨티나 국경 방향으로 이동을 개시했다.']];
let planIdx = 0, frontEv = 0;
function pushEv(txt, key) { chron.unshift({ day: S.simT, txt, key }); if (chron.length > 40) chron.pop(); }

// ---------- canvas / camera ----------
const cv = document.getElementById('map'), ctx = cv.getContext('2d');
const ui = document.getElementById('ui');
let cw = 0, ch = 0, dpr = 1, fitK = 1, ins = { l: 0, r: 0, t: 0, b: 0 };
const cam = { x: W / 2, y: H / 2, k: 1 };
const clampK = k => Math.max(fitK * 0.9, Math.min(fitK * 500, k));
function setInsets() {
  const m = S.mobile;
  if (S.screen === 'select') ins = m ? { l: 0, r: 0, t: 175, b: ch * 0.46 } : { l: 380, r: 0, t: 0, b: 0 };
  else if (S.screen === 'play') ins = m ? { l: 0, r: 0, t: 74, b: 54 } : { l: 0, r: 0, t: 32, b: 34 };
  else ins = { l: 0, r: 0, t: 0, b: 0 };
  fitK = Math.min((cw - ins.l - ins.r) / W, (ch - ins.t - ins.b) / H) * 0.97;
}
const focusXY = (x, y, k) => [x - (ins.l - ins.r) / (2 * k), y - (ins.t - ins.b) / (2 * k)];
const clamp = () => { cam.k = clampK(cam.k); cam.x = Math.max(0, Math.min(W, cam.x)); cam.y = Math.max(0, Math.min(H, cam.y)); };
const s2w = (sx, sy) => [(sx - cw / 2) / cam.k + cam.x, (sy - ch / 2) / cam.k + cam.y];
const w2s = (x, y) => [(x - cam.x) * cam.k + cw / 2, (y - cam.y) * cam.k + ch / 2];
const ll = (lo, la) => proj([lo, la]);
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2); cw = cv.clientWidth; ch = cv.clientHeight; cv.width = cw * dpr; cv.height = ch * dpr;
  const m = cw <= 760; const changed = m !== S.mobile; S.mobile = m;
  setInsets(); if (changed || !cam._i) { cam._i = true; goView(...views.world(), 0); mount(); }
}
const views = {
  world: () => [W / 2, H / 2, fitK],
  eastasia: () => { const [x, y] = ll(128, 36); return [x, y, fitK * 7]; },
  front: () => [front.seed[0], front.seed[1] + 12, fitK * 6],
  country: c => { const [x0, y0, x1, y1] = bounds(c); const k = Math.min((cw - ins.l - ins.r) * 0.6 / Math.max(x1 - x0, 6), (ch - ins.t - ins.b) * 0.6 / Math.max(y1 - y0, 6)); return [(x0 + x1) / 2, (y0 + y1) / 2, Math.min(k, fitK * 40)]; },
};
const bcache = new Map();
function bounds(c) {
  if (bcache.has(c)) return bcache.get(c);
  let g = c.f; if (g.geometry.type === 'MultiPolygon') { let ba = -1; for (const p of g.geometry.coordinates) { const q = { type: 'Polygon', coordinates: p }, a = geoArea(q); if (a > ba) { ba = a; g = q; } } }
  const bb = gp.bounds(g); const r = [bb[0][0], bb[0][1], bb[1][0], bb[1][1]]; bcache.set(c, r); return r;
}
function goView(x, y, k, dur = 1.4) {
  const [fx, fy] = focusXY(x, y, k);
  if (!dur) { anim = null; cam.x = fx; cam.y = fy; cam.k = k; clamp(); return; }
  anim = { t0: null, dur, x0: cam.x, y0: cam.y, k0: cam.k, x1: fx, y1: fy, k1: clampK(k) };
}
let anim = null;
function tickAnim(t) {
  if (!anim) return; if (anim.t0 == null) anim.t0 = t;
  const u = Math.min(1, (t - anim.t0) / anim.dur), e = u * u * u * (u * (u * 6 - 15) + 10);
  const l0 = Math.log(anim.k0), l1 = Math.log(anim.k1), dist = Math.hypot(anim.x1 - anim.x0, anim.y1 - anim.y0);
  const dip = Math.min(1.5, dist / 400 * 1.3);
  cam.k = Math.exp(l0 + (l1 - l0) * e - dip * Math.sin(Math.PI * e));
  cam.x = anim.x0 + (anim.x1 - anim.x0) * e; cam.y = anim.y0 + (anim.y1 - anim.y0) * e;
  if (u >= 1) anim = null;
}

// ---------- NATO symbols ----------
const FR_F = 'M0 0H36V26H0Z', FR_H = 'M18 0L36 13L18 26L0 13Z';
const GLYPH = {
  inf: 'M5 3L31 23M31 3L5 23', armor: 'M9 13a9 5.5 0 1 0 18 0a9 5.5 0 1 0 -18 0',
  naval: 'M8 15H28L24.5 20H11.5Z M18 15V7L23 15', air: 'M6 18L18 8L30 18 M18 8V20',
};
const FRAME_P = { f: new Path2D(FR_F), h: new Path2D(FR_H) }, GLY_P = Object.fromEntries(Object.entries(GLYPH).map(([k, v]) => [k, new Path2D(v)]));
import ICONS from './icons.json';
const ISET = new URLSearchParams(location.search).get('icons') || 'nato';
const _img = {}; const imgOf = (src, cb) => { if (!_img[src]) { const i = new Image(); i.src = src; _img[src] = i; } return _img[src]; };
const tintGi = (u) => ICONS.gi[u.sym].replace(/%C%/g, NATOC[u.own]);
const svgUrl = (x) => 'data:image/svg+xml;utf8,' + encodeURIComponent(x);
const lineSvg = (u, w) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${w}" viewBox="0 0 40 40" fill="none" stroke="${NATOC[u.own]}" stroke-width="1.6" stroke-linejoin="miter" stroke-linecap="square">${ICONS.line[u.sym]}</svg>`;
const iconSrc = (u) => ISET === 'tiny' ? ICONS.tiny[u.own][u.sym] : ISET === 'bd' ? ICONS.bd[u.own][u.sym] : ISET === 'gi' ? svgUrl(tintGi(u)) : svgUrl(lineSvg(u, 64));
const natoSvg0 = (u, w = 36) => { const aff = u.own, hs = aff === 'hostile', c = NATOC[aff]; return `<svg width="${w}" height="${w * 26 / 36}" viewBox="-1 -1 38 28" fill="none" stroke="${c}" stroke-width="1.6" stroke-linejoin="round"><path d="${hs ? FR_H : FR_F}" fill="#07090b"/><path d="${GLYPH[u.sym]}"${u.sym === 'armor' ? ' fill="none"' : ''}/></svg>`; };
const natoSvg = (u, w = 36) => { if (ISET === 'nato') return natoSvg0(u, w); const px = ISET === 'tiny' ? 'image-rendering:pixelated;' : ''; const sw = Math.round(w * 0.85); return `<span style="display:inline-flex;width:${w}px;height:${sw}px;align-items:center;justify-content:center;flex:none"><img src="${iconSrc(u)}" style="${px}width:${sw}px;height:${sw}px;object-fit:contain"></span>`; };
function drawNato(g, u, w) {
  if (ISET !== 'nato') { const im = imgOf(iconSrc(u)); if (im.complete && im.naturalWidth) { const sz = w * 0.9; g.save(); g.fillStyle = 'rgba(7,9,11,.75)'; g.beginPath(); g.arc(0, 0, sz * 0.58, 0, 7); g.fill(); g.strokeStyle = NATOC[u.own]; g.lineWidth = 1; g.stroke(); g.imageSmoothingEnabled = ISET !== 'tiny'; g.drawImage(im, -sz / 2, -sz / 2, sz, sz); g.restore(); } return; }
  const s = w / 36; g.save(); g.scale(s, s); g.translate(-18, -13); g.lineWidth = 1.8; g.lineJoin = 'round';
  const f = u.own === 'hostile' ? FRAME_P.h : FRAME_P.f; g.fillStyle = '#07090b'; g.fill(f); g.strokeStyle = NATOC[u.own]; g.stroke(f); g.stroke(GLY_P[u.sym]); g.restore();
}

// ---------- units / paths ----------
function densify(pts) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) { const it = geoInterpolate(pts[i], pts[i + 1]); for (let j = 0; j < 24; j++) out.push(ll(...it(j / 24))); }
  out.push(ll(...pts[pts.length - 1]));
  const sm = out.map((p, i) => { let sx = 0, sy = 0; for (let j = -6; j <= 6; j++) { const q = out[Math.max(0, Math.min(out.length - 1, i + j))]; sx += q[0]; sy += q[1]; } return [sx / 13, sy / 13]; });
  sm[0] = out[0]; sm[sm.length - 1] = out[out.length - 1];
  const cum = [0]; for (let i = 1; i < sm.length; i++) cum.push(cum[i - 1] + Math.hypot(sm[i][0] - sm[i - 1][0], sm[i][1] - sm[i - 1][1]));
  return { pts: sm, cum, len: cum[cum.length - 1] };
}
const units = [
  { id: 'u1', type: 'ground', sym: 'armor', own: 'hostile', name: '제3기갑사단', tn: '기갑', speed: 0.045, p: 0.15, dir: 1, mode: 'auto', hp: 82, mor: 71, sup: 64, path: densify([[-47.9, -15.8], [-51.5, -22], [-54.4, -25.4]]) },
  { id: 'u2', type: 'naval', sym: 'naval', own: 'own', name: '제1함대', tn: '해군', speed: 0.05, p: 0.3, dir: 1, mode: 'auto', hp: 94, mor: 88, sup: 77, path: densify([[129.3, 35.0], [129.6, 33.6], [132.5, 32.0], [136.5, 32.3], [140.6, 34.0], [145, 36.8]]) },
  { id: 'u3', type: 'air', sym: 'air', own: 'ally', name: '제7비행대', tn: '공군', speed: 0.06, p: 0.1, dir: 1, mode: 'auto', hp: 76, mor: 80, sup: 59, path: densify([[126.9, 37.5], [122.5, 29], [121.4, 20], [121, 14.6]]) },
  { id: 'u4', type: 'naval', sym: 'naval', own: 'hostile', name: '제2함대', tn: '해군', speed: 0.04, p: 0.2, dir: 1, mode: 'auto', hp: 69, mor: 63, sup: 52, path: densify([[-43.2, -23.1], [-38, -28], [-33, -35], [-50, -45]]) },
  { id: 'u5', type: 'ground', sym: 'inf', own: 'own', name: '제5보병사단', tn: '보병', speed: 0.03, p: 0.5, dir: 1, mode: 'auto', hp: 90, mor: 84, sup: 81, path: densify([[127.0, 38.1], [127.6, 37.2], [128.4, 36.0]]) },
];
function at(path, u) { const d = u * path.len; let i = 1; while (i < path.cum.length - 1 && path.cum[i] < d) i++; const a = path.pts[i - 1], b = path.pts[i], t = (d - path.cum[i - 1]) / ((path.cum[i] - path.cum[i - 1]) || 1); return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, ang: Math.atan2(b[1] - a[1], b[0] - a[0]) }; }
function stepUnits(dt) {
  for (const u of units) {
    const moves = u.own === 'hostile' || (S.delegate && u.mode === 'auto'); u.moving = moves && S.speed > 0;
    if (!u.moving) continue;
    u.p += dt * S.speed * u.speed * u.dir; if (u.p > 1) { u.p = 1; u.dir = -1; } if (u.p < 0) { u.p = 0; u.dir = 1; }
  }
}

// ---------- front ----------
const front = { atk: byName['Brazil'], def: byName['Argentina'], seed: ll(-54.55, -25.6), r: 0, prog: 0, flipped: false, rmax: 62 };
const noise = a => 1 + 0.12 * Math.sin(a * 5 + 1) + 0.08 * Math.sin(a * 11 + 2) + 0.05 * Math.sin(a * 23);
function frontShape(g, r) { g.beginPath(); for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 2, rr = r * noise(a); const x = front.seed[0] + Math.cos(a) * rr, y = front.seed[1] + Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.closePath(); }
function updFront() {
  if (window.__frontProg != null) front.prog = window.__frontProg; else front.prog = Math.min(1, ((S.simT * 1.0) % 40) / 32);
  front.flipped = front.prog >= 1; front.r = front.prog * front.rmax;
}

// ---------- status colors ----------
function statusOf(c) { if (S.screen === 'select') return 'neutral'; if (c === S.player) return 'own'; if (ALLY.includes(c.name)) return 'ally'; if (HOST.includes(c.name)) return 'hostile'; return 'neutral'; }
const LBL = { own: '자국', ally: '동맹', hostile: '적대', neutral: '중립' };
function colorFor(c) {
  if (S.screen === 'select') return c === S.sel ? 'hsl(40,30%,30%)' : `hsl(210,6%,${13 + hash(c.name) % 7}%)`;
  const s = statusOf(c); return s === 'neutral' ? `hsl(210,6%,${13 + hash(c.name) % 7}%)` : COL[s];
}
const matches = c => c.playable && (S.filter === 'all' || c.cont === S.filter) && (!S.q || c.ko.includes(S.q) || c.name.toLowerCase().includes(S.q.toLowerCase()));

// ---------- draw ----------
let wall = 0;
function draw(t) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#030405'; ctx.fillRect(0, 0, cw, ch);
  const k = cam.k, px = 1 / k;
  ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (cw / 2 - cam.x * k), dpr * (ch / 2 - cam.y * k));
  ctx.fillStyle = OCEAN; ctx.fill(sphere); ctx.lineWidth = px; ctx.strokeStyle = '#0d1114'; ctx.stroke(grat);
  const sel = S.screen === 'select';
  for (const c of countries) {
    let col = colorFor(c); if (S.screen !== 'select' && front.flipped && c === front.def) col = COL.hostile;
    ctx.fillStyle = col; ctx.fill(c.path);
    if (sel && !matches(c) && c !== S.sel) { ctx.fillStyle = 'rgba(3,4,5,.7)'; ctx.fill(c.path); }
  }
  if (!sel && front.r > 0 && !front.flipped) {
    ctx.save(); ctx.clip(front.def.path); frontShape(ctx, front.r); ctx.fillStyle = COL.hostile; ctx.fill(); ctx.lineWidth = 7 * px; ctx.strokeStyle = 'hsla(8,38%,48%,.35)'; ctx.stroke();
    frontShape(ctx, front.r); ctx.lineWidth = 1.6 * px; ctx.strokeStyle = BRASS; ctx.setLineDash([5 * px, 3 * px]); ctx.lineDashOffset = -wall * 6 * px; ctx.stroke(); ctx.restore(); ctx.setLineDash([]);
  }
  ctx.lineWidth = px * 0.9; ctx.strokeStyle = '#020304'; for (const c of countries) ctx.stroke(c.path);
  ctx.lineWidth = px; ctx.strokeStyle = '#242a30'; ctx.stroke(sphere);
  for (const [c, w, col] of [[S.hover, 1, '#8d8a7e'], [S.sel, 1.6, BRASS], [S.screen === 'play' ? S.player : null, 1.4, 'hsl(200,38%,62%)']]) if (c) { ctx.lineWidth = w * px; ctx.strokeStyle = col; ctx.stroke(c.path); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (const c of countries) { // tiny markers
    if (Math.sqrt(c.area) * k >= 3) continue; if (sel && !matches(c) && c !== S.sel) continue;
    const [sx, sy] = w2s(...c.anchor); if (sx < -10 || sy < -10 || sx > cw + 10 || sy > ch + 10) continue;
    const st = statusOf(c); ctx.fillStyle = c === S.sel && sel ? BRASS : st === 'neutral' ? '#2c333a' : COL[st]; ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
    if (c === S.sel || c === S.hover) { ctx.lineWidth = 1; ctx.strokeStyle = c === S.sel ? BRASS : INK; ctx.strokeRect(sx - 4.5, sy - 4.5, 9, 9); }
  }
  if (S.screen !== 'select') for (const u of units) drawUnit(u);
  if (k > fitK * 5 && S.screen !== 'cine') {
    ctx.font = `11px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const c of countries) { if (Math.sqrt(c.area) * k < 54 || c === S.hover) continue; const [sx, sy] = w2s(...c.anchor); if (S.screen !== 'select' && units.some(u => { const p = unitPos(u), [ux, uy] = w2s(p.x, p.y); return Math.hypot(ux - sx, uy - sy) < 60; })) continue; if (sx < 0 || sy < 0 || sx > cw || sy > ch) continue; ctx.fillStyle = 'rgba(215,210,196,.55)'; ctx.fillText(c.ko, sx, sy); }
  }
  if (S.hover && S.screen !== 'cine' && !S.mobile) tip(S.hover);
}
const mouse = [0, 0];
function tip(c) {
  const txt = c.ko + (S.screen === 'play' ? '  ·  ' + LBL[statusOf(c)] : ''), [sx, sy] = mouse;
  ctx.font = `12px ${FONT}`; const w = ctx.measureText(txt).width + 16, x = Math.min(cw - w - 4, sx + 14), y = Math.max(S.screen === 'play' ? 40 : 6, sy - 30);
  ctx.fillStyle = 'rgba(5,6,8,.95)'; ctx.fillRect(x, y, w, 22); ctx.strokeStyle = BRASS; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, w - 1, 21);
  ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x + 8, y + 11.5);
}
function unitPos(u) { return at(u.path, u.p); }
function drawUnit(u) {
  const p = unitPos(u);
  ctx.save(); ctx.setTransform(dpr * cam.k, 0, 0, dpr * cam.k, dpr * (cw / 2 - cam.x * cam.k), dpr * (ch / 2 - cam.y * cam.k));
  ctx.lineWidth = 1 / cam.k; ctx.strokeStyle = 'rgba(184,150,79,.5)'; ctx.setLineDash([3 / cam.k, 4 / cam.k]); ctx.beginPath(); ctx.moveTo(...u.path.pts[0]); for (const q of u.path.pts) ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.restore();
  const [sx, sy] = w2s(p.x, p.y); if (sx < -20 || sy < -20 || sx > cw + 20 || sy > ch + 20) return;
  ctx.save(); ctx.translate(sx, sy); const w = S.mobile ? 28 : 24;
  if (S.unit === u) { ctx.strokeStyle = BRASS; ctx.lineWidth = 1; ctx.strokeRect(-w / 2 - 4, -w * 0.36 - 4, w + 8, w * 0.72 + 8); }
  drawNato(ctx, u, w); ctx.restore();
  if (cam.k > fitK * 2.5 || S.unit === u) { ctx.font = `10px ${FONT}`; ctx.fillStyle = '#8f8c80'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(u.name, sx + w / 2 + 6, sy); }
}

// ---------- input ----------
function pickUnit(sx, sy) { let b = null, bd = S.mobile ? 24 : 18; for (const u of units) { const pp = unitPos(u), [x, y] = w2s(pp.x, pp.y); const d = Math.hypot(x - sx, y - sy); if (d < bd) { bd = d; b = u; } } return b; }
function pick(sx, sy) {
  const [wx, wy] = s2w(sx, sy); let best = null, bd = 1e9;
  for (const c of countries) { if (Math.sqrt(c.area) * cam.k < 8) { const [ax, ay] = w2s(...c.anchor), d = Math.hypot(ax - sx, ay - sy); if (d < (S.mobile ? 16 : 12) && d < bd) { bd = d; best = c; } } }
  if (best) return best;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (const c of countries) if (ctx.isPointInPath(c.path, wx, wy)) return c;
  ctx.lineWidth = 6 / cam.k; for (const c of countries) if (ctx.isPointInStroke(c.path, wx, wy)) return c;
  return null;
}
const ptrs = new Map(); let drag = null, moved = 0;
cv.addEventListener('pointerdown', e => { if (S.screen === 'cine') return; cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.offsetX, e.offsetY]); moved = 0; anim = null; drag = ptrs.size === 1 ? true : null; });
cv.addEventListener('pointermove', e => {
  mouse[0] = e.offsetX; mouse[1] = e.offsetY;
  if (!ptrs.has(e.pointerId)) { if (e.pointerType === 'mouse' && S.screen !== 'cine') S.hover = pick(e.offsetX, e.offsetY); return; }
  const prev = ptrs.get(e.pointerId), cur = [e.offsetX, e.offsetY];
  if (ptrs.size === 1 && drag) { const dx = cur[0] - prev[0], dy = cur[1] - prev[1]; moved += Math.abs(dx) + Math.abs(dy); cam.x -= dx / cam.k; cam.y -= dy / cam.k; }
  else if (ptrs.size === 2) {
    const o = [...ptrs.entries()].find(([id]) => id !== e.pointerId)[1], d0 = Math.hypot(prev[0] - o[0], prev[1] - o[1]), d1 = Math.hypot(cur[0] - o[0], cur[1] - o[1]);
    const m0 = [(prev[0] + o[0]) / 2, (prev[1] + o[1]) / 2], m1 = [(cur[0] + o[0]) / 2, (cur[1] + o[1]) / 2], [wx, wy] = s2w(...m0);
    cam.k = clampK(cam.k * (d1 / (d0 || 1))); cam.x = wx - (m1[0] - cw / 2) / cam.k; cam.y = wy - (m1[1] - ch / 2) / cam.k; moved += 10;
  }
  ptrs.set(e.pointerId, cur);
});
const up = e => {
  if (ptrs.size === 1 && moved < 5 && e.type === 'pointerup') mapTap(e.offsetX, e.offsetY, e.pointerType);
  ptrs.delete(e.pointerId); drag = null;
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('pointerleave', () => { if (!ptrs.size) S.hover = null; });
cv.addEventListener('wheel', e => { e.preventDefault(); if (S.screen === 'cine') return; anim = null; const [wx, wy] = s2w(e.offsetX, e.offsetY); cam.k = clampK(cam.k * Math.exp(-e.deltaY * 0.0015)); cam.x = wx - (e.offsetX - cw / 2) / cam.k; cam.y = wy - (e.offsetY - ch / 2) / cam.k; }, { passive: false });
function mapTap(sx, sy, type) {
  if (S.screen === 'select') { const c = pick(sx, sy); if (c && c.playable) selectCountry(c, true); return; }
  const u = pickUnit(sx, sy);
  if (u) { S.unit = u; S.popup = null; renderDyn(true); return; }
  const c = pick(sx, sy); S.unit = null; if (S.screen === 'play') { S.hover = type === 'mouse' ? c : null; if (c) { S.sel = c; toast(c); } }
  renderDyn(true);
}
function toast() { }

// ---------- icons / html helpers ----------
const ic = n => `<span class="ic" style="--i:var(--i-${n})"></span>`;
const flagH = (c, cls = '') => FLAGS[c.iso] ? `<img class="flag ${cls}" src="${FLAGS[c.iso]}" alt="">` : `<span class="flag ph ${cls}">${c.iso && c.iso !== '-99' ? c.iso : '—'}</span>`;
const dots = n => `<span class="dots">${[0, 1, 2, 3].map(i => `<i class="${i <= n ? 'f' : ''}"></i>`).join('')}</span>`;
const fmtDate = d => { const t = new Date(Date.UTC(2026, 0, 1) + Math.floor(d) * 864e5); return `${t.getUTCFullYear()}.${String(t.getUTCMonth() + 1).padStart(2, '0')}.${String(t.getUTCDate()).padStart(2, '0')}`; };
const fmtShort = d => { const t = new Date(Date.UTC(2026, 0, 1) + Math.floor(d) * 864e5); return `${String(t.getUTCMonth() + 1).padStart(2, '0')}.${String(t.getUTCDate()).padStart(2, '0')}`; };
const $ = s => ui.querySelector(s);

// ---------- screens ----------
function mount() {
  if (S.screen === 'select') ui.innerHTML = selectHTML(); else if (S.screen === 'play') ui.innerHTML = playHTML(); else ui.innerHTML = cineHTML();
  setInsets(); renderDyn(true);
}
function selectHTML() {
  return `<div id="sel-left" class="pe"><div id="sel-head"><div class="lbl br">WWS II · 시작</div><h1 class="ser">국가 선택</h1>
  <input type="search" id="q" placeholder="국가 검색 (한글/영문)" value="${S.q}"><div class="chips" id="chips">${Object.entries(CONT).map(([k, v]) => `<button data-act="filter" data-v="${k}" class="${S.filter === k ? 'on' : ''}">${v}</button>`).join('')}</div></div>
  <div id="sel-count" class="lbl"><span id="cnt"></span><span class="demo">DEMO · 난이도 가짜</span></div><div id="sel-list"></div></div>
  <div id="sel-card" class="panel pe"></div>${S.mobile ? '' : '<div id="sel-hint" class="lbl">지도를 클릭해도 선택됩니다</div>'}`;
}
function listHTML() {
  const l = countries.filter(matches).sort((a, b) => a.ko.localeCompare(b.ko, 'ko'));
  return l.map(c => `<div class="row ${c === S.sel ? 'on' : ''}" data-act="pick" data-n="${c.name}">${flagH(c)}<div class="n"><b>${c.ko}</b><small>${c.name}</small></div>${dots(c.diff)}<span class="stamp ${c.cleared ? 'ok' : ''}">${c.cleared ? '클리어' : ''}</span></div>`).join('') || '<div class="row dim">결과 없음</div>';
}
function cardHTML() {
  const c = S.sel; if (!c) return '<div class="dim">국가를 선택하세요</div>';
  return `${flagH(c, 'lg')}<div class="ttl"><h2 class="ser">${c.ko}</h2><div class="dim" style="font-size:12px">${c.name} · ${CONT[c.cont] || ''}</div></div>
  <div class="rest"><div class="kv"><span class="dim">난이도</span><span>${dots(c.diff)} &nbsp;${DIFF[c.diff]}</span></div>
  <div class="kv"><span class="dim">클리어 도장</span><span class="${c.cleared ? 'br' : 'dim'}">${c.cleared ? '획득 (데모)' : '미획득'}</span></div>
  <div class="btns"><button class="pri" data-act="start">이 나라로 시작</button><button data-act="cine" title="시네마틱 관전">${ic('video')} 관전</button></div></div>`;
}
function selectCountry(c, fly) {
  S.sel = c; $('#sel-card') && ($('#sel-card').innerHTML = cardHTML());
  const lst = $('#sel-list'); if (lst) { lst.querySelectorAll('.row').forEach(r => r.classList.toggle('on', r.dataset.n === c.name)); const r = lst.querySelector('.row.on'); if (r) r.scrollIntoView({ block: 'center' }); }
  if (fly) goView(...views.country(c), 1.6);
}
function playHTML() {
  const m = S.mobile, pc = S.player;
  return `<div id="top">${flagH(pc)}<b class="ser" style="font-size:14px">${pc.ko}</b><span class="vsep hide-m"></span>
  <div class="kv"><span class="l hide-m">날짜</span><b id="date"></b></div><div class="kv"><span class="l hide-m">자금</span><b id="funds"></b></div><span class="demo hide-m">DEMO · 모든 수치는 가짜</span><span class="grow"></span>
  <div class="sp" id="sp"><button data-act="speed" data-v="0">${ic('pause')}</button><button data-act="speed" data-v="1" class="hide-m">${ic('right')}</button><button data-act="speed" data-v="2" class="hide-m">${ic('fastForward')}</button><button data-act="speed" data-v="4" class="hide-m">${ic('fastForward')}${ic('fastForward')}</button>${m ? '<button data-act="speedcycle" id="spc"></button>' : ''}</div>
  <span class="vsep hide-m"></span><button data-act="delegate" id="dlg" class="hide-m"></button><button class="danger" data-act="estop">${ic('stop')} <span class="hide-m">긴급 중지</span></button>
  <span class="vsep hide-m"></span><button data-act="cine" class="hide-m">${ic('video')} 관전</button><button data-act="menu" class="hide-m">${ic('home')} 국가 선택</button></div>
  <div id="axes" class="panel"></div>${m ? '' : '<div id="chron" class="panel d"></div>'}
  <div id="pop" class="panel" hidden></div><div id="unit" class="panel" hidden></div>
  ${m ? '' : `<div id="legend" class="panel"><span><i style="background:${COL.own}"></i>자국</span><span><i style="background:${COL.ally}"></i>동맹</span><span><i style="background:${COL.hostile}"></i>적대</span><span><i style="background:#2a2f34"></i>중립</span></div>`}
  <div id="tabs">${TABS.filter(t => !(t[0] === 'chronicle' && !m)).map(([k, ko, i]) => `<button data-act="tab" data-v="${k}">${m ? ic(i) : ''}<span>${ko}</span></button>`).join('')}</div><div id="banner" hidden></div>`;
}
const TABS = [['policy', '정책', 'wrench'], ['diplomacy', '외교', 'multiplayer'], ['economy', '경제', 'leaderboardsSimple'], ['military', '군사', 'target'], ['research', '연구', 'zoom'], ['chronicle', '연대기', 'menuList']];
function cineHTML() { return `<div class="lb" style="top:0"></div><div class="lb" style="bottom:0"></div><div id="cine-stamp">WWS II · 관전 모드 · DEMO</div><div id="cine-hint">ESC 또는 화면 탭: 종료</div><div id="cap"><div class="rule"></div><h2 class="ser" id="cap-h"></h2><p id="cap-p"></p></div>`; }

const CINE = [
  ['front', '제3기갑사단, 국경을 넘다', '아르헨티나 북동부 방어선이 무너지고 전선이 남서쪽으로 밀린다'],
  ['eastasia', '제1함대, 동해를 지키다', '대한해협을 따라 초계 항로를 유지하며 동맹국 항공대와 합류한다'],
  ['world', '세계는 숨을 죽였다', '전선은 하나가 아니었다. 이제 모든 대륙이 지켜보고 있다'],
];
function startCine() { S.prevScreen = S.screen === 'cine' ? S.prevScreen : S.screen; S.screen = 'cine'; S.cineIdx = 0; S.cineT = wall - 99; S.popup = null; S.unit = null; mount(); }
function endCine() { S.screen = S.prevScreen; mount(); goView(...(S.screen === 'select' ? views.world() : views.world()), 1.2); }
function tickCine() {
  if (S.screen !== 'cine') return;
  if (wall - S.cineT > 7.5) {
    const [v, h, p] = CINE[S.cineIdx++ % CINE.length]; S.cineT = wall; goView(...views[v](), 3.8);
    const cap = $('#cap'); if (cap) { cap.style.opacity = 0; setTimeout(() => { const a = $('#cap-h'); if (!a) return; a.textContent = h; $('#cap-p').textContent = p; cap.style.opacity = 1; }, 700); }
  }
}

// dynamic updates
function renderDyn(full) {
  if (S.screen === 'select') {
    if (full) { const l = $('#sel-list'); if (l) l.innerHTML = listHTML(); const cd = $('#sel-card'); if (cd) cd.innerHTML = cardHTML(); const n = countries.filter(matches).length; $('#cnt').textContent = n + '개국'; }
    return;
  }
  if (S.screen !== 'play') return;
  $('#date').textContent = S.mobile ? fmtShort(S.simT) : fmtDate(S.simT); $('#funds').textContent = Math.round(funds).toLocaleString('ko-KR') + '억';
  $('#sp').querySelectorAll('[data-v]').forEach(b => b.classList.toggle('on', +b.dataset.v === S.speed));
  const spc = $('#spc'); if (spc) spc.textContent = S.speed === 0 ? '정지' : S.speed + '×';
  const d = $('#dlg'); d.innerHTML = `자동 위임 ${S.delegate ? 'ON' : 'OFF'}`; d.classList.toggle('on', S.delegate);
  // axes
  const ax = $('#axes'); const body = axes.map(a => { const dl = Math.round((a.v - a.v0) * 10) / 10; return `<div class="ax"><div class="t"><span>${a.ko}</span><span><b>${Math.round(a.v)}</b> <small class="${dl >= 0 ? 'up' : 'dn'}">${dl >= 0 ? '+' : ''}${dl.toFixed(1)}</small></span></div><div class="bar"><i style="width:${a.v}%"></i></div></div>`; }).join('');
  ax.innerHTML = S.mobile ? body : `<div class="ph"><span class="lbl br">6축 국력 <span class="demo">DEMO</span></span><button data-act="tog" data-v="axes">${S.open.axes ? '접기' : '펼치기'}</button></div>${S.open.axes ? body : ''}`;
  // chronicle
  const cr = $('#chron'); if (cr) cr.innerHTML = `<div class="ph"><span class="lbl br">연대기</span><button data-act="tog" data-v="chron">${S.open.chron ? '접기' : '펼치기'}</button></div>${S.open.chron ? `<div class="list">${evHTML(8)}</div>` : ''}`;
  $('#tabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === S.popup));
  const pop = $('#pop'); if (S.popup) { if (pop.dataset.k !== S.popup || full) { pop.hidden = false; pop.innerHTML = popHTML(S.popup); pop.dataset.k = S.popup; } else if (S.popup === 'chronicle') pop.querySelector('.body').innerHTML = evHTML(20); } else { pop.hidden = true; pop.dataset.k = ''; }
  const un = $('#unit'); if (S.unit) { un.hidden = false; un.innerHTML = unitHTML(S.unit); } else un.hidden = true;
  const bn = $('#banner'); bn.hidden = !(S.banner > wall); 
}
const evHTML = n => chron.slice(0, n).map(e => `<div class="ev ${e.key ? 'k' : ''}"><time>${fmtShort(e.day)}</time><p>${e.txt}</p></div>`).join('') || '<div class="ev dim">기록 없음</div>';
function unitHTML(u) {
  const r = (l, v) => `<span class="dim">${l}</span><div class="bar"><i style="width:${v}%"></i></div><b>${v}</b>`;
  const aff = { own: '자국', ally: '동맹', hostile: '적대' }[u.own];
  const ctrl = u.own === 'hostile' ? `<div class="dim" style="font-size:12px">적 부대 · 직접 조종 불가</div>` : `<div class="seg"><button data-act="umode" data-v="manual" class="${u.mode === 'manual' ? 'on' : ''}">직접 조종</button><button data-act="umode" data-v="auto" class="${u.mode === 'auto' ? 'on' : ''}">위임</button></div><div class="dim" style="font-size:11px;margin-top:7px">${u.mode === 'manual' ? '대기 중. 지도를 눌러 목표를 지정 (샘플에서는 미구현)' : S.delegate ? '위임됨. 부대가 자동으로 이동합니다' : '자동 위임 OFF. 부대는 명령을 기다립니다'}</div>`;
  return `<div class="h">${natoSvg(u, 56)}<div style="flex:1"><div class="ser" style="font-size:15px">${u.name}</div><div class="dim" style="font-size:12px">${aff} · ${u.tn} · ${u.moving ? '이동 중' : '대기'}</div></div><button data-act="uclose" style="height:22px;padding:0 7px">${ic('cross')}</button></div><div class="m">${r('병력', u.hp)}${r('사기', u.mor)}${r('보급', u.sup)}</div>${ctrl}`;
}
function popHTML(k) {
  const T = ko => `<div class="ph"><span class="ser" style="font-size:15px">${ko}</span><span class="demo">DEMO · 가짜 수치</span><button data-act="popclose" style="height:22px;padding:0 7px">${ic('cross')}</button></div>`;
  const sw = on => `<span class="sw ${on ? 'on' : ''}" data-act="sw"></span>`, bar = v => `<div class="bar w60"><i style="width:${v}%"></i></div>`;
  if (k === 'policy') return T('정책') + `<div class="body">${[['징병제 확대', '군사 +3 · 경제 −2', 1], ['전시 경제 동원령', '경제 −4 · 군사 +5', 0], ['국경 요새화', '군사 +2 · 외교 −1', 1], ['언론 통제', '정치 +3 · 문화 −3', 0], ['연구 장려금', '과학 +4 · 자금 −12억/월', 1]].map(([n, e, o]) => `<div class="pr"><div class="g"><b style="font-weight:500">${n}</b><small>${e}</small></div>${sw(o)}</div>`).join('')}</div>`;
  if (k === 'diplomacy') return T('외교') + `<div class="body">${[['Japan', 82, '동맹'], ['United States of America', 76, '동맹'], ['Germany', 61, '우호'], ['Russia', 22, '적대'], ['China', 31, '긴장'], ['Brazil', 9, '교전']].map(([n, v, s]) => `<div class="pr">${flagH(byName[n])}<div class="g"><b style="font-weight:500">${byName[n].ko}</b><small>${s}</small></div>${bar(v)}<button style="height:22px">${s === '교전' ? '휴전 제안' : '교섭'}</button></div>`).join('')}</div>`;
  if (k === 'economy') return T('경제') + `<div class="body">${[['세입', 74, '+31억/월'], ['군비', 58, '−22억/월'], ['연구비', 36, '−12억/월'], ['복지', 47, '−9억/월']].map(([n, v, e]) => `<div class="pr"><div class="g"><b style="font-weight:500">${n}</b><small>${e}</small></div>${bar(v)}</div>`).join('')}<div class="pr"><div class="g dim">순수입</div><b class="up">−12억/월</b></div></div>`;
  if (k === 'military') return T('군사') + `<div class="body">${units.filter(u => u.own !== 'hostile').map(u => `<div class="pr" data-act="unit" data-v="${u.id}" style="cursor:pointer">${natoSvg(u, 36)}<div class="g"><b style="font-weight:500">${u.name}</b><small>${u.tn} · 병력 ${u.hp}%</small></div>${bar(u.hp)}</div>`).join('')}<div class="pr"><div class="g"><b style="font-weight:500">자동 위임</b><small>켜면 부대가 스스로 이동합니다</small></div><span class="sw ${S.delegate ? 'on' : ''}" data-act="delegate"></span></div></div>`;
  if (k === 'research') return T('연구') + `<div class="body">${[['기계화 보병', 72], ['항공 우세', 45], ['해상 보급망', 31], ['암호 해독', 12]].map(([n, v]) => `<div class="pr"><div class="g"><b style="font-weight:500">${n}</b><small>${v}% 진행</small></div>${bar(v)}</div>`).join('')}</div>`;
  return T('연대기') + `<div class="body">${evHTML(20)}</div>`;
}

// ---------- events ----------
ui.addEventListener('input', e => { if (e.target.id === 'q') { S.q = e.target.value.trim(); renderDyn(true); } });
ui.addEventListener('click', e => {
  const t = e.target.closest('[data-act]'); if (!t) { if (S.screen === 'cine') endCine(); return; }
  const a = t.dataset.act, v = t.dataset.v;
  if (a === 'filter') { S.filter = v; ui.querySelectorAll('#chips button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); renderDyn(true); }
  else if (a === 'pick') selectCountry(byName[t.dataset.n], true);
  else if (a === 'start') startGame();
  else if (a === 'cine') startCine();
  else if (a === 'menu') { S.screen = 'select'; S.sel = S.player; mount(); goView(...views.world(), 1.2); }
  else if (a === 'speed') { S.speed = +v; renderDyn(); }
  else if (a === 'speedcycle') { S.speed = S.speed === 0 ? 1 : S.speed === 1 ? 2 : S.speed === 2 ? 4 : 0; renderDyn(); }
  else if (a === 'delegate') { S.delegate = !S.delegate; renderDyn(true); }
  else if (a === 'estop') { S.speed = 0; S.delegate = false; S.banner = wall + 4; pushEv('긴급 중지: 시간이 정지되고 모든 위임이 해제되었다.', 1); const b = $('#banner'); b.textContent = '긴급 중지 · 시간 정지, 자동 위임 해제'; renderDyn(true); }
  else if (a === 'tog') { S.open[v] = !S.open[v]; renderDyn(true); }
  else if (a === 'tab') { S.popup = S.popup === v ? null : v; S.unit = null; renderDyn(true); }
  else if (a === 'popclose') { S.popup = null; renderDyn(true); }
  else if (a === 'sw') t.classList.toggle('on');
  else if (a === 'unit') { S.unit = units.find(u => u.id === v); S.popup = null; const p = unitPos(S.unit); goView(p.x, p.y, Math.max(cam.k, fitK * 4), 1.4); renderDyn(true); }
  else if (a === 'uclose') { S.unit = null; renderDyn(true); }
  else if (a === 'umode') { S.unit.mode = v; renderDyn(true); }
});
addEventListener('keydown', e => { if (e.key === 'Escape' && S.screen === 'cine') endCine(); });
function startGame() {
  if (!S.sel) return; S.player = S.sel; S.screen = 'play'; S.simT = 0; S.speed = 1; S.delegate = true; planIdx = 0; frontEv = 0; chron.length = 0; S.popup = null; S.unit = null;
  pushEv(`${S.player.ko}의 새 정부가 출범했다. 연대기를 시작한다.`, 1); mount(); goView(...views.world(), 1.2);
}

// ---------- loop ----------
let last = null;
function loop() {
  const now = window.__wt != null ? window.__wt : performance.now() / 1000; wall = now; const dt = last == null ? 0 : Math.min(0.1, now - last); last = now;
  tickAnim(wall); tickCine();
  if (S.screen !== 'select') { if (S.speed > 0) S.simT += dt * S.speed; stepUnits(dt); }
  if (window.__sim != null) S.simT = window.__sim;
  if (S.screen !== 'select') updFront();
  if (S.screen === 'play') {
    while (planIdx < PLAN.length && S.simT >= PLAN[planIdx][0]) pushEv(PLAN[planIdx++][1]);
    if (front.prog > 0.5 && frontEv < 1) { frontEv = 1; pushEv('전선: 아르헨티나 북동부 방어선이 돌파됐다.', 1); }
    if (front.flipped && frontEv < 2) { frontEv = 2; pushEv('전선: 아르헨티나 전역이 점령되었다.', 1); }
    if (!front.flipped && frontEv === 2) frontEv = 0;
    if (dt > 0 && S.speed > 0) { axes.forEach((a, i) => { a.v = Math.max(5, Math.min(98, a.v + Math.sin(S.simT * 0.3 + i * 2) * dt * S.speed * 0.4)); }); funds += dt * S.speed * (-0.4); }
    if (Math.floor(wall * 4) !== loop._q) { loop._q = Math.floor(wall * 4); renderDyn(false); }
  }
  clamp(); draw(wall); requestAnimationFrame(loop);
}
document.fonts.load(`12px "Pretendard Variable"`).catch(() => { });
addEventListener('resize', resize); resize(); loop();

window.__app = {
  S, cam, units, front, views, goView, mount, startGame, startCine, endCine, selectCountry, byName, w2s, ll, fitK: () => fitK,
  pickAt: (x, y) => { const c = pick(x, y); return c && c.name; }, renderDyn, pushEv, ins: () => ins,
};
