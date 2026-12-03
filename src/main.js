import * as Sim from './sim.js';
import { W, H, sphere, grat, paths } from './geo.js';
import ICONS from './icons.json';
const { DATA, N, TYPES, TECH, SCEN, BLOC_KO, BY_I2 } = Sim;

// ---------- 상수·유틸 ----------
const BRASS = '#b8964f', INK = '#d7d2c4', OCEAN = '#06080a';
const FONT = '"Pretendard Variable",Pretendard,system-ui,sans-serif';
const ST = { own: '#7fb0d0', ally: '#86b896', hostile: '#d98a7c', neutral: '#a8a597' };
const SPEEDS = [0, 2, 6, 16, 40], SPLBL = ['', '1×', '3×', '8×', '20×'];
const CONT = { all: '전체', Asia: '아시아', Europe: '유럽', Africa: '아프리카', 'North America': '북아메리카', 'South America': '남아메리카', Oceania: '오세아니아' };
const DIFF = ['입문', '보통', '어려움', '극한'];
const KIND_KO = { econ: '경제 1위 달성', hegemony: '패권 달성', rank: '순위 목표 달성', conquest: '세계 정복', time: '기간 종료', defeat: '패배', collapse: '정부 붕괴', nuclear: '핵전쟁' };
const $ = s => document.querySelector(s);
const r2 = x => Math.round(x * 100) / 100;
const hashN = n => { let h = (n * 2654435761) >>> 0; return h % 1000; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmtPop = n => n >= 1e8 ? (n / 1e8).toFixed(1) + '억' : n >= 1e4 ? Math.round(n / 1e4).toLocaleString() + '만' : String(Math.round(n));
const fmtM = m => Math.abs(m) >= 1e6 ? (m / 1e6).toFixed(2) + '조 달러' : Math.abs(m) >= 100 ? Math.round(m / 100).toLocaleString() + '억 달러' : Math.round(m) + '백만 달러';
const fmtKm = k => k >= 1e4 ? Math.round(k / 1e4).toLocaleString() + '만 ㎢' : Math.round(k).toLocaleString() + ' ㎢';
const flag = (i, cls = '') => { const c = DATA[i].i2.toLowerCase(); return /^[a-z]{2}$/.test(c) ? `<img class="flag ${cls}" src="flags/${c}.svg" alt="" loading="lazy">` : `<span class="flag ph ${cls}">—</span>`; };
document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.classList.contains('flag')) { const s = document.createElement('span'); s.className = t.className + ' ph'; s.textContent = '—'; t.replaceWith(s); } }, true);
const diffOf = i => { const c = DATA[i]; const sc = c.gdp / 1e6 * 3 + c.mil / 1e5 + (c.nuc ? 1.5 : 0); return sc > 3 ? 0 : sc > 0.6 ? 1 : sc > 0.12 ? 2 : 3; };
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };

// ---------- 상태 ----------
const S = { screen: 'select', mobile: false, sel: BY_I2.KR, filter: 'all', q: '', scen: 'modern', diff: 1, mode: 'normal', seed: '', G: null, speed: 2, tab: null, lens: 'own', wq: '', wall: false, lv: null, unit: null, card: null, hover: null, spectate: false, toasts: [], lastEv: null, roamT: 0 };
const G = () => S.G;
const mine = () => S.G && S.G.player;
const cam = { x: W / 2, y: H / 2, k: 1 };
const cv = $('#map'), ctx = cv.getContext('2d'), ui = $('#ui');
let cw = 0, ch = 0, dpr = 1, fitK = 1, ins = { l: 0, r: 0, t: 0, b: 0 }, anim = null;
let prev = new Map(), acc = 0, wall = 0, UPOS = new Map(), CLUS = new Map(), prevHp = new Map(), flash = new Map();

// ---------- 카메라 ----------
const clampK = k => Math.max(fitK * 0.9, Math.min(fitK * 500, k));
function setInsets() {
  const m = S.mobile;
  if (S.screen === 'select') ins = m ? { l: 0, r: 0, t: 150, b: ch * 0.46 } : { l: 380, r: 0, t: 0, b: 0 };
  else ins = m ? { l: 0, r: 0, t: 78, b: S.tab ? Math.round(ch * 0.56) : 56 } : { l: 0, r: 0, t: 34, b: 36 };
  fitK = Math.min((cw - ins.l - ins.r) / W, (ch - ins.t - ins.b) / H) * 0.97;
}
const focusXY = (x, y, k) => [x - (ins.l - ins.r) / (2 * k), y - (ins.t - ins.b) / (2 * k)];
const s2w = (sx, sy) => [(sx - cw / 2) / cam.k + cam.x, (sy - ch / 2) / cam.k + cam.y];
const w2s = (x, y) => [(x - cam.x) * cam.k + cw / 2, (y - cam.y) * cam.k + ch / 2];
function clampCam() { cam.k = clampK(cam.k); cam.x = Math.max(0, Math.min(W, cam.x)); cam.y = Math.max(0, Math.min(H, cam.y)); }
function goView(x, y, k, dur = 0.9) {
  k = clampK(k); const [fx, fy] = focusXY(x, y, k);
  if (!dur) { anim = null; cam.x = fx; cam.y = fy; cam.k = k; clampCam(); return; }
  anim = { t0: null, dur: dur * 1000, x0: cam.x, y0: cam.y, k0: cam.k, x1: fx, y1: fy, k1: k };
}
const viewWorld = (d) => goView(W / 2, H / 2, fitK, d);
function viewTerr(t, d = 1) { const P = paths[t], b = P.b; const bw = Math.min(b[2] - b[0], P.size * 3.2), bh = Math.min(b[3] - b[1], P.size * 3.2); const k = Math.min((cw - ins.l - ins.r) / Math.max(30, bw * 1.6), (ch - ins.t - ins.b) / Math.max(30, bh * 1.6)); const big = (b[2] - b[0]) > P.size * 3.2; const cx = big ? DATA[t].ax : (b[0] + b[2]) / 2, cy = big ? DATA[t].ay : (b[1] + b[3]) / 2; goView(cx, cy, Math.min(k, fitK * 14), d); }
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2); cw = cv.clientWidth; ch = cv.clientHeight; cv.width = cw * dpr; cv.height = ch * dpr;
  const m = cw <= 760; const changed = m !== S.mobile; S.mobile = m; setInsets();
  if (changed || !cam._i) { cam._i = true; if (S.screen === 'select') viewTerr(S.sel, 0); else viewWorld(0); render(); }
}

// ---------- 유닛 아이콘 ----------
const ICON_CACHE = {};
function iconImg(t, col) {
  const k = t + col; if (ICON_CACHE[k]) return ICON_CACHE[k];
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ICONS.gi[t].replace(/%C%/g, col)); ICON_CACHE[k] = img; return img;
}
const iconURL = (t, col = '#d7d2c4') => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ICONS.gi[t].replace(/%C%/g, col));

// ---------- 관계·색 ----------
function statusOf(o) {
  const g = G(), p = mine(); if (!g || p == null) return 'neutral';
  if (o === p) return 'own'; if (Sim.atWar(g, p, o)) return 'hostile'; if (Sim.isAllied(g, p, o)) return 'ally'; return 'neutral';
}
const FILL = { own: 'hsl(200,30%,30%)', ally: 'hsl(150,18%,26%)', hostile: 'hsl(8,34%,30%)' };
function ownerFill(o) { const s = statusOf(o); if (s !== 'neutral') return FILL[s]; const h = hashN(o); return `hsl(${(h * 7) % 360},${11 + h % 7}%,${17 + h % 8}%)`; }
const matches = i => Sim.playable(i) && (S.filter === 'all' || DATA[i].ct === S.filter) && (!S.q || DATA[i].ko.includes(S.q) || DATA[i].n.toLowerCase().includes(S.q.toLowerCase()));

// ---------- 그리기 ----------
function unitPos(u) { const p = prev.get(u.id); if (!p) return [u.x, u.y]; const f = Math.min(1, acc); return [p[0] + (u.x - p[0]) * f, p[1] + (u.y - p[1]) * f]; }
function draw(t) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#030405'; ctx.fillRect(0, 0, cw, ch);
  const k = cam.k, px = 1 / k, g = G(), sel = S.screen === 'select';
  ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (cw / 2 - cam.x * k), dpr * (ch / 2 - cam.y * k));
  ctx.fillStyle = OCEAN; ctx.fill(sphere); ctx.lineWidth = px; ctx.strokeStyle = '#0d1114'; ctx.stroke(grat);
  const vx0 = cam.x - cw / 2 / k, vx1 = cam.x + cw / 2 / k, vy0 = cam.y - ch / 2 / k, vy1 = cam.y + ch / 2 / k;
  const vis = i => { const b = paths[i].b; return b[2] >= vx0 && b[0] <= vx1 && b[3] >= vy0 && b[1] <= vy1; };
  const fills = {};
  for (let i = 0; i < N; i++) {
    const P = paths[i]; if (!P.p || !vis(i)) continue;
    if (sel || !g) { ctx.fillStyle = i === S.sel && sel ? 'hsl(40,30%,30%)' : `hsl(210,6%,${13 + hashN(i) % 7}%)`; }
    else { const o = g.terr[i]; ctx.fillStyle = fills[o] || (fills[o] = S.lens !== 'own' ? lensFill(g, o) : ownerFill(o)); }
    ctx.fill(P.p);
    if (sel && !matches(i) && i !== S.sel) { ctx.fillStyle = 'rgba(3,4,5,.7)'; ctx.fill(P.p); }
  }
  if (g && !sel) {
    // 전선
    for (const f of g.F) {
      const P = paths[f.tid]; if (!P.p || !vis(f.tid)) continue; const b = P.b, w = b[2] - b[0], h = b[3] - b[1], cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
      const dx = Math.cos(f.ang), dy = Math.sin(f.ang), half = Math.abs(dx) * w / 2 + Math.abs(dy) * h / 2 + 1, pos = -half + 2 * half * f.prog, L = Math.max(w, h) + 40;
      const hostile = statusOf(f.by) === 'hostile' || statusOf(g.terr[f.tid]) === 'own'; const col = f.by === mine() ? 'hsl(200,38%,40%)' : hostile ? 'hsl(8,42%,40%)' : ownerFill(f.by);
      ctx.save(); ctx.clip(P.p); ctx.translate(cx, cy); ctx.rotate(f.ang); ctx.fillStyle = col; ctx.fillRect(-L, -L, pos + L, 2 * L);
      ctx.beginPath(); ctx.moveTo(pos, -L); ctx.lineTo(pos, L); ctx.lineWidth = 7 * px; ctx.strokeStyle = 'hsla(8,38%,48%,.3)'; ctx.stroke();
      ctx.lineWidth = 1.6 * px; ctx.strokeStyle = BRASS; ctx.setLineDash([5 * px, 3 * px]); ctx.lineDashOffset = -wall * 6 * px; ctx.stroke(); ctx.restore(); ctx.setLineDash([]);
    }
  }
  ctx.lineWidth = px * 0.9; ctx.strokeStyle = '#020304'; for (let i = 0; i < N; i++) if (paths[i].p && vis(i)) ctx.stroke(paths[i].p);
  if (g && !sel) { // 점령지 소유자 윤곽
    ctx.lineWidth = px * 1.1; for (let i = 0; i < N; i++) { if (!paths[i].p || !vis(i) || g.terr[i] === i) continue; ctx.strokeStyle = ST[statusOf(g.terr[i])] + '55'; ctx.stroke(paths[i].p); }
  }
  ctx.lineWidth = px; ctx.strokeStyle = '#242a30'; ctx.stroke(sphere);
  const hi = [[S.hover, 1, '#8d8a7e'], [sel ? S.sel : (S.card && S.card.t), 1.6, BRASS]]; for (const [i, w, col] of hi) if (i != null && paths[i].p) { ctx.lineWidth = w * px; ctx.strokeStyle = col; ctx.stroke(paths[i].p); }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  for (let i = 0; i < N; i++) { // 작은 영토 표식
    if (paths[i].size * k >= 3.2 || !Sim.playable(i)) continue; if (sel && !matches(i) && i !== S.sel) continue;
    const [sx, sy] = w2s(DATA[i].ax, DATA[i].ay); if (sx < -10 || sy < -10 || sx > cw + 10 || sy > ch + 10) continue;
    const st = g && !sel ? statusOf(g.terr[i]) : 'neutral'; ctx.fillStyle = i === S.sel && sel ? BRASS : st === 'neutral' ? '#3a424a' : ST[st]; ctx.fillRect(sx - 1.5, sy - 1.5, 3, 3);
    if (i === S.sel || i === S.hover) { ctx.lineWidth = 1; ctx.strokeStyle = i === S.sel ? BRASS : INK; ctx.strokeRect(sx - 4.5, sy - 4.5, 9, 9); }
  }
  if (g && !sel) drawUnits();
  if (k > fitK * 5) { // 이름
    ctx.font = `11px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(215,210,196,.5)';
    for (let i = 0; i < N; i++) { if (paths[i].size * k < 54 || i === S.hover) continue; const [sx, sy] = w2s(DATA[i].ax, DATA[i].ay); if (sx < 0 || sy < 0 || sx > cw || sy > ch) continue; ctx.fillText(g && !sel && g.terr[i] !== i ? `${DATA[i].ko} (${g.cs[g.terr[i]].name})` : DATA[i].ko, sx, sy); }
  }
  if (S.hover != null && !S.mobile && S.screen !== 'end') tip(S.hover);
}
const mouse = [0, 0];
function tip(i) {
  const g = G(); let txt = DATA[i].ko; if (g && S.screen === 'play') { const o = g.terr[i]; if (o !== i) txt += ' · ' + g.cs[o].name + ' 점령'; const s = statusOf(o); txt += '  ·  ' + { own: '아군', ally: '동맹', hostile: '교전', neutral: '중립' }[s]; }
  const [sx, sy] = mouse; ctx.font = `12px ${FONT}`; const w = ctx.measureText(txt).width + 16, x = Math.min(cw - w - 4, sx + 14), y = Math.max(40, sy - 30);
  ctx.fillStyle = 'rgba(5,6,8,.95)'; ctx.fillRect(x, y, w, 22); ctx.strokeStyle = BRASS; ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, w - 1, 21);
  ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x + 8, y + 11.5);
}
function drawUnits() {
  const g = G(), p = mine(), k = cam.k, px = 1 / k, zoomed = k > fitK * 5, sz = S.mobile ? 26 : 22;
  // 공격 명령선
  ctx.save(); ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (cw / 2 - cam.x * k), dpr * (ch / 2 - cam.y * k)); ctx.lineWidth = 1 / k; ctx.setLineDash([3 / k, 4 / k]);
  for (const u of g.U) { if (!u.ord || u.ord.k !== 'attack') continue; const st = statusOf(u.o); if (st !== 'own' && st !== 'hostile' && S.unit !== u.id) continue; const [x, y] = unitPos(u); ctx.strokeStyle = st === 'own' ? 'rgba(127,176,208,' + (S.unit === u.id ? '.95' : '.55') + ')' : 'rgba(217,138,124,.55)'; ctx.lineWidth = (S.unit === u.id ? 2.2 : 1.2) * px; ctx.beginPath(); ctx.moveTo(x, y); for (const w of (u.path || [])) ctx.lineTo(w.x, w.y); ctx.lineTo(DATA[u.ord.tid].ax, DATA[u.ord.tid].ay); ctx.stroke(); }
  const su = S.unit && g.U.find(u => u.id === S.unit); if (su && su.ord && su.ord.k === 'move') { const [x, y] = unitPos(su); ctx.strokeStyle = 'rgba(184,150,79,.9)'; ctx.lineWidth = 2 * px; ctx.beginPath(); ctx.moveTo(x, y); for (const w of (su.path || [])) ctx.lineTo(w.x, w.y); ctx.lineTo(DATA[su.ord.tid].ax, DATA[su.ord.tid].ay); ctx.stroke(); }
  ctx.restore();
  const vis = []; for (const u of g.U) {
    const st = statusOf(u.o); const show = zoomed || S.unit === u.id || st === 'own' || (st === 'hostile' && u.ord) || (u.ord && u.ord.k === 'attack' && (statusOf(g.terr[u.ord.tid]) === 'own')); if (!show) continue;
    const [wx, wy] = unitPos(u); const [sx, sy] = w2s(wx, wy); if (sx < -40 || sy < -40 || sx > cw + 40 || sy > ch + 40) continue; vis.push({ u, st, sx, sy });
  }
  const cl = []; for (const v of vis) { if (v.u.id === S.unit) continue; let c = cl.find(c => Math.hypot(c.x - v.sx, c.y - v.sy) < sz * 1.1); if (!c) cl.push(c = { x: v.sx, y: v.sy, m: [] }); c.m.push(v); }
  if (flash.size > 400) flash.clear();
  UPOS = new Map(); CLUS = new Map(); const merged = new Set(); const badges = [];
  const mergeAt = k < fitK * 9;
  for (const c of cl) { const n = c.m.length; if (n < 2) continue;
    if (mergeAt && n >= 3) { const sts = c.m.map(v => v.st); const st = sts.includes('own') ? 'own' : sts.includes('hostile') ? 'hostile' : sts.includes('ally') ? 'ally' : 'neutral'; badges.push({ x: c.x, y: c.y, n, st }); for (const v of c.m) { merged.add(v.u.id); UPOS.set(v.u.id, [c.x, c.y]); CLUS.set(v.u.id, c); } continue; }
    const R = sz * (n <= 3 ? 0.85 : n <= 7 ? 1.25 : 1.9); c.m.forEach((v, i) => { const a = -Math.PI / 2 + 2 * Math.PI * i / n; v.sx = c.x + Math.cos(a) * R; v.sy = c.y + Math.sin(a) * R; }); }
  for (const b of badges) { const r = sz * 0.62; ctx.beginPath(); ctx.arc(b.x, b.y, r + 2, 0, 7); ctx.fillStyle = 'rgba(5,6,8,.9)'; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = ST[b.st]; ctx.stroke(); ctx.font = `600 ${Math.round(sz * 0.55)}px ${FONT}`; ctx.fillStyle = ST[b.st]; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(b.n, b.x, b.y + 1); }
  for (const v of vis) if (!merged.has(v.u.id)) UPOS.set(v.u.id, [v.sx, v.sy]);
  vis.sort((a, b) => (S.unit === a.u.id) - (S.unit === b.u.id));
  for (const { u, st, sx, sy } of vis) {
    if (merged.has(u.id)) continue;
    const r = sz / 2 * (0.7 + Math.min(0.5, u.sz * 0.25)); const col = ST[st];
    ctx.beginPath(); ctx.arc(sx, sy, r + 2, 0, 7); ctx.fillStyle = 'rgba(5,6,8,.88)'; ctx.fill(); ctx.lineWidth = S.unit === u.id ? 2 : 1.2; ctx.strokeStyle = S.unit === u.id ? BRASS : col; ctx.stroke();
    const fl = flash.get(u.id); if (fl != null && wall - fl < 0.9) { const q = (wall - fl) / 0.9; ctx.beginPath(); ctx.arc(sx, sy, r + 3 + q * 12, 0, 7); ctx.lineWidth = 2; ctx.strokeStyle = `rgba(217,138,124,${0.9 * (1 - q)})`; ctx.stroke(); }
    const im = iconImg(u.t, col); if (im.complete && im.naturalWidth) ctx.drawImage(im, sx - r * 0.82, sy - r * 0.82, r * 1.64, r * 1.64);
    ctx.fillStyle = '#1a1f23'; ctx.fillRect(sx - r, sy + r + 3, r * 2, 2.5); ctx.fillStyle = u.hp > 50 ? col : '#d98a7c'; ctx.fillRect(sx - r, sy + r + 3, r * 2 * Math.max(0, u.hp) / 100, 2.5);
    if (S.unit === u.id) { ctx.font = `10px ${FONT}`; ctx.fillStyle = '#9a978b'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(Sim.unitName(u), sx + r + 6, sy); }
  }
}

// ---------- 입력 ----------
function pickUnit(sx, sy) { const g = G(); let b = null, bd = S.mobile ? 24 : 16; for (const u of g.U) { const st = statusOf(u.o); if (!(cam.k > fitK * 5 || st === 'own' || S.unit === u.id || (st === 'hostile' && u.ord))) continue; const q = UPOS.get(u.id); if (!q) continue; const d = Math.hypot(q[0] - sx, q[1] - sy); if (d < bd) { bd = d; b = u; } } return b; }
function pick(sx, sy) {
  const [wx, wy] = s2w(sx, sy); let best = null, bd = 1e9;
  for (let i = 0; i < N; i++) { if (paths[i].size * cam.k < 8 && Sim.playable(i)) { const [ax, ay] = w2s(DATA[i].ax, DATA[i].ay), d = Math.hypot(ax - sx, ay - sy); if (d < (S.mobile ? 16 : 12) && d < bd) { bd = d; best = i; } } }
  if (best != null) return best;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < N; i++) { const b = paths[i].b; if (wx < b[0] || wx > b[2] || wy < b[1] || wy > b[3] || !paths[i].p) continue; if (ctx.isPointInPath(paths[i].p, wx, wy)) return i; }
  ctx.lineWidth = 6 / cam.k; for (let i = 0; i < N; i++) if (paths[i].p && ctx.isPointInStroke(paths[i].p, wx, wy)) return i;
  return null;
}
const ptrs = new Map(); let drag = null, moved = 0;
cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.offsetX, e.offsetY]); drag = ptrs.size === 1; moved = 0; anim = null; });
cv.addEventListener('pointermove', e => {
  mouse[0] = e.offsetX; mouse[1] = e.offsetY; const pr = ptrs.get(e.pointerId), cur = [e.offsetX, e.offsetY];
  if (!pr) { if (e.pointerType === 'mouse') S.hover = pick(...cur); return; }
  if (ptrs.size === 1 && drag) { moved += Math.abs(cur[0] - pr[0]) + Math.abs(cur[1] - pr[1]); cam.x -= (cur[0] - pr[0]) / cam.k; cam.y -= (cur[1] - pr[1]) / cam.k; clampCam(); }
  else if (ptrs.size === 2) { const o = [...ptrs.entries()].find(([id]) => id !== e.pointerId)[1]; const d0 = Math.hypot(pr[0] - o[0], pr[1] - o[1]), d1 = Math.hypot(cur[0] - o[0], cur[1] - o[1]); const m = [(cur[0] + o[0]) / 2, (cur[1] + o[1]) / 2]; const [wx, wy] = s2w(...m); cam.k = clampK(cam.k * (d1 / (d0 || 1))); cam.x = wx - (m[0] - cw / 2) / cam.k; cam.y = wy - (m[1] - ch / 2) / cam.k; moved += 10; clampCam(); }
  ptrs.set(e.pointerId, cur);
});
const up = e => { const had = ptrs.has(e.pointerId); ptrs.delete(e.pointerId); if (had && ptrs.size === 0 && moved < 6 && e.type === 'pointerup') click(e.offsetX, e.offsetY); drag = ptrs.size === 1; };
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') S.hover = null; });
cv.addEventListener('wheel', e => { e.preventDefault(); anim = null; const [wx, wy] = s2w(e.offsetX, e.offsetY); cam.k = clampK(cam.k * Math.exp(-e.deltaY * 0.0015)); cam.x = wx - (e.offsetX - cw / 2) / cam.k; cam.y = wy - (e.offsetY - ch / 2) / cam.k; clampCam(); }, { passive: false });
function click(sx, sy) {
  if (S.screen === 'select') { const i = pick(sx, sy); if (i != null && Sim.playable(i)) { S.sel = i; renderSelect(); scrollSel(); } return; }
  if (S.screen !== 'play') return; const g = G();
  const u = pickUnit(sx, sy);
  if (u && CLUS.has(u.id) && !(S.unit && u.o !== mine())) { const c = CLUS.get(u.id); const [wx, wy] = s2w(c.x, c.y); goView(wx, wy, cam.k * 3.2, 0.7); return; }
  if (u) { if (u.o === mine()) { S.unit = u.id; S.card = null; } else if (S.unit) { const tt = pick(sx, sy); orderTo(tt != null ? tt : u.h); return; } else { S.unit = null; S.card = { o: u.o, t: u.h }; } renderCard(); return; }
  const t = pick(sx, sy); if (t == null) { S.unit = null; S.card = null; renderCard(); return; }
  if (S.unit != null && mine() != null) { orderTo(t); return; }
  S.card = { o: g.terr[t], t }; renderCard();
}
function orderTo(t) {
  const g = G(), u = g.U.find(x => x.id === S.unit); if (!u) return; const o = g.terr[t];
  const hostile = Sim.atWar(g, u.o, o); const msg = Sim.order(g, u, hostile ? 'attack' : 'move', t);
  if (msg) toast(msg, 'bad'); else toast(`${Sim.unitName(u)}: ${hostile ? DATA[t].ko + ' 공격 개시' : DATA[t].ko + '(으)로 이동'}`, 'ok'); renderCard();
}
document.addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA/.test(document.activeElement.tagName) && e.key !== 'Escape') return;
  if (S.screen === 'play') { if (e.key === ' ') { e.preventDefault(); setSpeed(S.speed ? 0 : 2); } else if (/^[1-4]$/.test(e.key)) setSpeed(+e.key); else if (e.key === 'Escape') { S.unit = null; S.card = null; S.tab = null; render(); } }
  if (e.key === 'Escape') closeModal();
});

// ---------- 토스트 ----------
function toast(txt, kind = '') { S.toasts.push({ txt, kind, t: performance.now() }); while (S.toasts.length > (S.mobile ? 3 : 5)) S.toasts.shift(); renderToasts(); }
function renderToasts() { const el = $('#toasts'); if (!el) return; const now = performance.now(); S.toasts = S.toasts.filter(t => now - t.t < 7000); el.innerHTML = S.toasts.map(t => `<div class="toast ${t.kind}">${esc(t.txt)}</div>`).join(''); }

// ---------- 모달 ----------
function modal(html, opt = {}) { closeModal(); const m = document.createElement('div'); m.id = 'modal'; m.innerHTML = `<div class="mbox panel pe ${opt.cls || ''}">${html}</div>`; m.addEventListener('pointerdown', e => { if (e.target === m && !opt.sticky) closeModal(); }); ui.appendChild(m); }
function closeModal() { const m = $('#modal'); if (m) m.remove(); }

// ---------- 화면: 선택 ----------
function renderSelect() {
  if (S.screen !== 'select') return; let root = $('#sel-root');
  const cleared = store.get('wws2.cleared', {});
  if (!root) {
    ui.innerHTML = `<div id="sel-root"><div id="sel-left" class="pe"><div id="sel-head"><div class="lbl">WORLD WAR SIMULATOR 2</div><h1 class="ser">국가 선택</h1><input id="q" type="search" placeholder="국가 검색 (한글·영문)" autocomplete="off"><div class="chips" id="chips"></div></div><div id="sel-count" class="dim"></div><div id="sel-list"></div></div><div id="sel-card" class="panel pe"></div><div id="sel-hint" class="dim">드래그로 이동 · 휠/핀치로 확대 · 지도를 눌러 국가를 고를 수 있습니다</div></div><div id="toasts"></div>`;
    $('#q').addEventListener('input', e => { S.q = e.target.value.trim(); renderSelect(); });
    $('#chips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { S.filter = b.dataset.f; renderSelect(); } });
    $('#sel-list').addEventListener('click', e => { const r = e.target.closest('.row'); if (r) { S.sel = +r.dataset.i; renderSelect(); viewTerr(S.sel); } });
    $('#sel-card').addEventListener('click', e => { const b = e.target.closest('button'); if (b) act(b.dataset.a, b.dataset.v); });
  }
  $('#chips').innerHTML = Object.entries(CONT).map(([k, v]) => `<button data-f="${k}" class="${S.filter === k ? 'on' : ''}">${v}</button>`).join('');
  const list = []; for (let i = 0; i < N; i++) if (matches(i)) list.push(i); list.sort((a, b) => DATA[a].ko.localeCompare(DATA[b].ko, 'ko'));
  $('#sel-count').innerHTML = `<span>${list.length}개 지역</span><span class="dim">클리어 ${Object.keys(cleared).length}</span>`; $('#sel-count').style.display = 'flex';
  $('#sel-list').innerHTML = list.map(i => `<div class="row ${i === S.sel ? 'on' : ''}" data-i="${i}">${flag(i)}<div class="n"><b>${esc(DATA[i].ko)}</b><small>${CONT[DATA[i].ct] || DATA[i].ct}</small></div><span class="dots">${[0, 1, 2, 3].map(d => `<i class="${d <= diffOf(i) ? 'f' : ''}"></i>`).join('')}</span><span class="stamp ${cleared[DATA[i].i2] ? 'ok' : ''}">${cleared[DATA[i].i2] ? '클리어' : '미클리어'}</span></div>`).join('');
  const c = DATA[S.sel], d = diffOf(S.sel);
  $('#sel-card').innerHTML = `${flag(S.sel, 'lg')}<h2 class="ser">${esc(c.ko)}</h2><div class="dim">${CONT[c.ct] || c.ct} · 난이도 <span class="br">${DIFF[d]}</span>${cleared[c.i2] ? ' · <span class="br">클리어</span>' : ''}</div><div class="rest"><div class="kv"><span class="dim">인구</span><b>${fmtPop(c.pop)}</b></div><div class="kv"><span class="dim">GDP</span><b>${fmtM(c.gdp)}</b></div><div class="kv"><span class="dim">국방비</span><b>${fmtM(c.mil)}</b></div><div class="kv"><span class="dim">면적</span><b>${fmtKm(c.km2)}</b></div><div class="kv"><span class="dim">핵무기</span><b>${c.nuc ? '보유' : '없음'}</b></div>${c.est.length ? '<div class="demo">일부 수치는 추정치</div>' : ''}<div class="btns"><button class="pri" data-a="setup">설정 · 시작</button><button data-a="watch">관전</button><button data-a="menu">메뉴</button></div></div>`;
}
function scrollSel() { const r = $('#sel-list .row.on'); if (r) r.scrollIntoView({ block: 'nearest' }); }
const seedNew = () => Math.random().toString(36).slice(2, 7);
function setupModal(spectate) {
  if (!S.seed) S.seed = seedNew(); const c = DATA[S.sel], sc = SCEN[S.scen];
  modal(`<div class="ph"><span class="ser">${spectate ? '관전 설정' : esc(c.ko) + ' · 게임 설정'}</span><button data-a="close">닫기</button></div><div class="mbody">
  <div class="lbl">시나리오</div><div class="seg" id="s-sc">${Object.values(SCEN).map(s => `<button data-a="scen" data-v="${s.id}" class="${S.scen === s.id ? 'on' : ''}">${s.ko}</button>`).join('')}</div><p class="dim sm">${esc(sc.desc)}</p>
  ${spectate ? '' : `<div class="lbl">난이도</div><div class="seg">${DIFF.map((d, i) => `<button data-a="diff" data-v="${i}" class="${S.diff === i ? 'on' : ''}">${d}</button>`).join('')}</div>
  ${S.diff === 0 ? `<p class="dim sm"><b class="br">입문 추천</b> 처음 몇 년은 선전포고를 미루세요. 예산에서 군비를 올리고 국고를 부대 모집에 쓰면 순위가 오릅니다. 안정도가 45 아래면 복지를 올리세요. 도전 모드 목표는 세계 영토 50%입니다.</p>` : ''}<div class="lbl">모드</div><div class="seg"><button data-a="mode" data-v="normal" class="${S.mode === 'normal' ? 'on' : ''}">일반 (80년, 영토 25% 또는 순위 목표)</button><button data-a="mode" data-v="challenge" class="${S.mode === 'challenge' ? 'on' : ''}">도전 (세계 영토 50% 이상)</button><button data-a="mode" data-v="long" class="${S.mode === 'long' ? 'on' : ''}">장기 (경제 1위, 최대 80년)</button><button data-a="mode" data-v="endless" class="${S.mode === 'endless' ? 'on' : ''}">종료 없이 계속 (모든 나라 점령)</button></div>`}
  <div class="lbl">시드 <span class="dim">같은 시드는 같은 전개로 시작합니다</span></div><div class="seedrow"><input id="seed" type="search" value="${esc(S.seed)}" maxlength="24"><button data-a="reseed">새 시드</button></div>
  <div class="btns2"><button class="pri" data-a="${spectate ? 'startwatch' : 'start'}">${spectate ? '관전 시작' : '시작'}</button><button data-a="copylink">시드 링크 복사</button></div></div>`);
  $('#seed').addEventListener('input', e => { S.seed = e.target.value.trim() || S.seed; });
}
function menuModal() {
  const slots = [1, 2, 3].map(n => { const s = store.get('wws2.save.' + n + '.meta', null); return `<div class="pr"><div class="g"><b>슬롯 ${n}</b><small>${s ? esc(s.txt) : '비어 있음'}</small></div><button data-a="load" data-v="${n}" ${s ? '' : 'disabled'}>불러오기</button></div>`; }).join('');
  modal(`<div class="ph"><span class="ser">메뉴</span><button data-a="close">닫기</button></div><div class="mbody">${slots}<div class="pr"><div class="g"><b>기록실</b><small>지난 플레이와 업적</small></div><button data-a="records">열기</button></div><div class="pr"><div class="g"><b>크레딧</b><small>사용한 자료와 라이선스</small></div><button data-a="credits">열기</button></div><div class="pr"><div class="g"><b>시드 링크</b><small>지금 설정을 링크로 공유</small></div><button data-a="copylink">복사</button></div></div>`);
}
function recordsModal() {
  const runs = store.get('wws2.runs', []), ach = store.get('wws2.ach', {});
  modal(`<div class="ph"><span class="ser">기록실</span><button data-a="close">닫기</button></div><div class="mbody"><div class="lbl">업적 ${Object.keys(ach).length}/${ACH.length}</div>${ACH.map(a => `<div class="pr ${ach[a.id] ? '' : 'lock'}"><div class="g"><b>${ach[a.id] ? '' : '🔒 '.replace('🔒 ', '')}${a.ko}</b><small>${a.desc}</small></div><span class="${ach[a.id] ? 'br' : 'dim'}">${ach[a.id] ? '달성' : '잠김'}</span></div>`).join('')}<div class="lbl" style="margin-top:12px">지난 플레이 (최근 ${runs.length}회)</div>${runs.length ? runs.map(r => `<div class="pr"><div class="g"><b>${esc(r.c)} · ${esc(r.sc)}</b><small>${esc(r.kind)} · 점수 ${r.score} · ${esc(r.date)}</small></div></div>`).join('') : '<div class="pr dim">아직 기록이 없습니다.</div>'}</div>`);
}
function creditsModal() {
  modal(`<div class="ph"><span class="ser">크레딧</span><button data-a="close">닫기</button></div><div class="mbody sm cr">
  <p><b>WWS2 · World War Simulator 2</b><br>자체 제작 코드는 MIT 라이선스입니다.</p>
  <p><b>유닛 아이콘</b> · Game-icons.net, CC BY 3.0. 작가: Lorc (탱크·대포·로켓·닌자 마스크), Delapouite (전투기), Skoll (헬멧), Cathelineau (전함). https://game-icons.net</p>
  <p><b>UI 아이콘</b> · Kenney Game Icons, CC0 (kenney.nl)</p>
  <p><b>국기</b> · flag-icons, MIT (github.com/lipis/flag-icons)</p>
  <p><b>지도 데이터</b> · Natural Earth (퍼블릭 도메인), world-atlas, topojson, d3-geo (ISC / BSD)</p>
  <p><b>국가 통계</b> · World Bank Open Data, CC BY 4.0 (인구, GDP, 국방비). 일부 지역은 추정치입니다.</p>
  <p><b>글꼴</b> · Pretendard (SIL OFL 1.1), Noto Serif KR (SIL OFL 1.1)</p>
  <p class="dim">역사 시나리오의 국경은 현대 지도를 기준으로 근사한 것이며, 수치는 게임 균형을 위해 조정되었습니다.</p></div>`);
}
function copyLink() {
  const p = new URLSearchParams({ c: DATA[S.sel].i2, s: S.scen, d: S.diff, m: S.mode, seed: S.seed || seedNew() }); const url = location.origin + location.pathname + '#' + p;
  (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast('시드 링크를 복사했습니다.', 'ok'), () => { modal(`<div class="ph"><span class="ser">시드 링크</span><button data-a="close">닫기</button></div><div class="mbody"><input type="search" value="${esc(url)}" style="user-select:text"></div>`); });
}
function readHash() {
  if (!location.hash) return; try { const p = new URLSearchParams(location.hash.slice(1)); const i = BY_I2[p.get('c')]; if (i != null) S.sel = i; if (SCEN[p.get('s')]) S.scen = p.get('s'); if (p.get('d') != null) S.diff = Math.max(0, Math.min(3, +p.get('d') || 0)); if (p.get('m')) S.mode = ['challenge', 'long', 'endless'].includes(p.get('m')) ? p.get('m') : 'normal'; if (p.get('seed')) S.seed = p.get('seed'); } catch (e) { }
}

// ---------- 게임 시작·종료 ----------
function startGame(spectate) {
  closeModal(); if (!S.seed) S.seed = seedNew();
  const opt = { scenario: S.scen, seed: S.seed, diff: S.diff, player: spectate ? null : S.sel, goal: S.mode === 'challenge' ? 'conquest' : 'hegemony', challenge: S.mode === 'challenge', long: S.mode === 'long', endless: S.mode === 'endless' };
  S.G = Sim.newGame(opt); if (spectate) S.G.deleg = 'full'; else S.G.deleg = false; afterLoad(spectate);
}
function afterLoad(spectate) {
  S.spectate = !!spectate || S.G.player == null; S.screen = 'play'; S.unit = null; S.card = null; S.tab = null; S.speed = S.spectate ? 3 : 2; S.lastEv = null; S.tgtLv = null; prev = new Map(); acc = 0; S.toasts = [];
  setInsets(); const p = S.G.player; if (p != null) viewTerr(p, 0.01); else viewWorld(0.01); render();
  toast(S.spectate ? '관전 모드: 세계가 스스로 흘러갑니다. 지도를 눌러 개입할 수 있습니다.' : `${DATA[p].ko}의 지휘를 시작합니다.`, 'ok');
}
function takeover(o) { const g = G(), prevP = g.player, was = prevP != null; if (was && prevP === o) return; g.player = o; g.cs[o].aggr = 0; if (!was) g.deleg = false; S.spectate = false; if (!was) S.speed = 2; S.card = null;
  g.switched = (g.switched || 0) + 1; g.rank0 = Sim.rankOf(g, o); g.area0 = Sim.areaShare(g, o); // 전환: 목표 기준을 새 나라의 현재 상태로 다시 잡는다
  render(); toast(`${DATA[o].ko}${was ? '(으)로 전환' : '에 개입'}했습니다. ${was ? DATA[prevP].ko + '은(는) AI가 맡습니다. ' : ''}현재 ${g.rank0}위 · ${Sim.goalText(g)}`, 'ok'); }
function toSelect() { S.screen = 'select'; S.G = null; S.unit = null; S.card = null; closeModal(); setInsets(); viewTerr(S.sel, 0.01); ui.innerHTML = ''; render(); }
const ACH = [
  { id: 'win', ko: '첫 승리', desc: '어떤 나라로든 승리한다.' }, { id: 'hegemony', ko: '패권', desc: '목표 영토(일반 25%, 도전 50%)를 달성한다.' }, { id: 'conquest', ko: '세계 정복', desc: '도전 모드를 클리어한다.' },
  { id: 'small', ko: '약소국의 반란', desc: 'GDP가 작은 나라(1000억 달러 미만)로 승리한다.' }, { id: 'survivor', ko: '버텨낸 자', desc: '기간 종료까지 살아남는다.' },
  { id: 'cold', ko: '냉전의 승자', desc: '냉전 시나리오에서 승리한다.' }, { id: 'ww2', ko: '대전의 승자', desc: '2차대전 시나리오에서 승리한다.' }, { id: 'ww1', ko: '유럽의 불꽃', desc: '1차대전 시나리오에서 승리한다.' },
  { id: 'nuclear', ko: '인류의 겨울', desc: '핵전쟁으로 문명이 끝난다. (달성하지 않는 편이 좋습니다)' }, { id: 'warlord', ko: '전쟁광', desc: '한 판에서 10개 이상의 영토를 점령한다.' },
];
function finishRun() {
  const g = G(), o = g.over, p = g.player; if (p == null || g.logged) return; g.logged = 1; const win = ['hegemony', 'conquest', 'rank', 'econ'].includes(o.kind);
  const runs = store.get('wws2.runs', []); runs.unshift({ c: DATA[p].ko, sc: SCEN[g.scenario].ko, kind: KIND_KO[o.kind], score: o.score, date: new Date().toLocaleDateString('ko-KR') }); store.set('wws2.runs', runs.slice(0, 40));
  const ach = store.get('wws2.ach', {}), got = []; const give = id => { if (!ach[id]) { ach[id] = Date.now(); got.push(ACH.find(a => a.id === id).ko); } };
  if (win && !g.switched) { give('win'); const cl = store.get('wws2.cleared', {}); cl[DATA[p].i2] = 1; store.set('wws2.cleared', cl); if (o.kind === 'hegemony') give('hegemony'); if (o.kind === 'conquest' || g.challenge) give('conquest'); if (DATA[p].gdp < 1e5) give('small'); if (['cold', 'ww2', 'ww1'].includes(g.scenario)) give(g.scenario); }
  if (o.kind === 'time' && g.cs[p].alive) give('survivor'); if (o.kind === 'nuclear') give('nuclear'); if ((g.cs[p].capt || 0) >= 10) give('warlord');
  store.set('wws2.ach', ach); g._got = got;
}
function endModal() {
  const g = G(), o = g.over; finishRun(); const win = ['hegemony', 'conquest', 'rank', 'econ'].includes(o.kind), p = g.player;
  const rk = Sim.ranking(g).slice(0, 8);
  modal(`<div class="ph"><span class="ser ${win ? 'br' : ''}">${win ? '승리' : o.kind === 'time' ? '시나리오 종료' : '패배'} · ${KIND_KO[o.kind]}</span></div><div class="mbody">
  ${p != null ? `<div class="kv"><span class="dim">점수</span><b>${o.score}</b></div><div class="kv"><span class="dim">보유 영토</span><b>${(o.area * 100).toFixed(1)}%</b></div><div class="kv"><span class="dim">경과</span><b>${Sim.dateStr(g, 0)} → ${Sim.dateStr(g, o.day)}</b></div><div class="kv"><span class="dim">점령한 영토</span><b>${g.cs[p].capt || 0}</b></div>` : ''}
  ${g._got && g._got.length ? `<div class="lbl" style="margin-top:10px">새 업적</div>${g._got.map(x => `<div class="br">${esc(x)}</div>`).join('')}` : ''}
  <div class="lbl" style="margin-top:10px">최종 순위</div>${rk.map(([i, s], n) => `<div class="kv"><span>${n + 1}. ${esc(g.cs[i].name)}${i === p ? ' (나)' : ''}</span><b>${s}</b></div>`).join('')}
  <div class="btns2"><button class="pri" data-a="toselect">국가 선택으로</button><button data-a="keep">지도 계속 보기</button></div></div>`, { sticky: true });
}

// ---------- 화면: 플레이 ----------
const TABS = [['state', '국정'], ['mil', '군사'], ['dip', '외교'], ['res', '연구'], ['world', '세계'], ['rec', '기록']];
function renderPlay() {
  if (!$('#top')) {
    ui.innerHTML = `<div id="top" class="pe"></div><div id="axes" class="panel pe"></div><div id="chron" class="panel pe"></div><div id="toasts"></div><div id="card" class="panel pe" style="display:none"></div><div id="pop" class="panel pe" style="display:none"></div><div id="tabs" class="pe"></div>`;
  }
  renderTop(); renderSide(); renderTabs(); renderPop(); renderCard();
}
function checkTiming() {
  const g = G(); if (!g || g.player == null || g.tgt == null || !g.cs[g.tgt] || !g.cs[g.tgt].alive) return;
  const t = Sim.timing(g, g.player, g.tgt), was = S.tgtLv; S.tgtLv = t.level;
  if (was && was !== 'good' && t.level === 'good') { toast(`${g.cs[g.tgt].name} 침공 적기입니다. (전력비 ${t.ratio.toFixed(1)}배)`, 'ok'); if (S.tgtPause !== false && g.deleg !== 'auto' && S.speed > 0) { S.speed = 0; toast('적기 알림: 일시정지했습니다.', 'ok'); } }
}
function renderTop() {
  const g = G(), p = g.player, c = p != null ? g.cs[p] : null; const sp = [0, 1, 2, 3, 4].map(i => `<button data-a="speed" data-v="${i}" class="${S.speed === i ? 'on' : ''}">${i ? SPLBL[i] : '<i class="ic" style="--i:var(--i-pause)"></i>'}</button>`).join('');
  $('#top').innerHTML = `${p != null ? flag(p) : '<span class="br">관전</span>'}<b class="ser">${p != null ? esc(DATA[p].ko) : esc(SCEN[g.scenario].ko)}</b><span class="vsep"></span><span class="kv"><span class="l">날짜</span><b>${Sim.dateStr(g, g.day)}</b></span>${c ? `<span class="kv hide-m"><span class="l">국고</span><b>${fmtM(c.treasury)}</b></span><span class="kv hide-m"><span class="l">GDP</span><b>${fmtM(c.gdp)}</b></span><span class="kv"><span class="l">안정</span><b class="${c.stab < 30 ? 'dn' : ''}">${Math.round(c.stab)}</b></span><span class="kv"><span class="l">영토</span><b>${(Sim.areaShare(g, p) * 100).toFixed(1)}%</b></span>${g.tgt != null && g.cs[g.tgt] && g.cs[g.tgt].alive ? (() => { const t = Sim.timing(g, p, g.tgt); return `<span class="kv tg" title="전력비 ${t.ratio.toFixed(1)}배"><span class="l">공략<span class="hide-m"> ${esc(g.cs[g.tgt].name.slice(0, 4))}</span></span><b class="${t.level === 'good' ? 'br' : t.level === 'risk' ? 'dn' : ''}">${Sim.TIMING_KO[t.level]}</b></span>`; })() : ''}${g.challenge ? '' : `<span class="kv"><span class="l">순위</span><b class="${Sim.rankOf(g, p) <= Sim.goalRank(g) ? 'br' : ''}">${Sim.rankOf(g, p)}/${Sim.goalRank(g)}위</b></span>`}` : `<span class="kv"><span class="l">생존국</span><b>${g.cs.filter(x => x.alive).length}</b></span><span class="kv"><span class="l">교전</span><b>${g.W.length}</b></span>`}<span class="grow"></span><span class="sp">${sp}</span><button data-a="menu2" class="hide-m">메뉴</button>`;
}
function renderSide() {
  const g = G(), p = g.player; if (p == null) { $('#axes').innerHTML = `<div class="ph"><span class="lbl">관전 모드</span></div><div class="ax"><div class="dim sm">지도에서 나라를 눌러 정보를 보고, '개입'으로 직접 지휘할 수 있습니다.</div></div>`; }
  else { const c = g.cs[p], rk = Sim.ranking(g), my = rk.findIndex(x => x[0] === p) + 1, top = rk[0] ? rk[0][1] : 1; const pw = Sim.power(g, p), wars = Sim.warsOf(g, p).length;
    const M = [['안정도', c.stab / 100, Math.round(c.stab)], ['전력', Math.min(1, pw / Math.max(1, Math.max(...Sim.ranking(g).slice(0, 3).map(x => Sim.power(g, x[0]))))), pw.toFixed(1)], ['영토', Math.min(1, Sim.areaShare(g, p) / 0.5), (Sim.areaShare(g, p) * 100).toFixed(1) + '%'], ['세계 순위', 1 - (my - 1) / Math.max(1, rk.length), my + '위 / ' + rk.length]];
    $('#axes').innerHTML = `<div class="ph"><span class="lbl">국정 지표</span><span class="${wars ? 'dn' : 'dim'}">${wars ? '교전 ' + wars : '평시'}</span></div>` + M.map(([k, v, t]) => `<div class="ax"><div class="t"><span>${k}</span><b>${t}</b></div><div class="bar"><i style="width:${Math.max(2, Math.min(100, v * 100))}%"></i></div></div>`).join(''); }
  const mineRe = p != null ? new RegExp('(^|[^가-힣])(' + [p, ...Object.keys(g.vas || {}).filter(v => g.vas[v] === p)].map(k => g.cs[k].name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')(?![가-힣]|$)|(^|[^가-힣])(' + g.cs[p].name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')$|' + '(^|[^가-힣])(' + g.cs[p].name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(은|는|이|가|을|를|와|과|의|에|도|만|로|으로|에서)') : null;
  const mineOnly = S.myLog && p != null; const logs = g.log.filter(l => mineOnly ? (mineRe.test(l.txt) || (l.tid != null && g.terr[l.tid] === p)) : (l.kind !== 'dipl' || (p != null && l.txt.includes(g.cs[p].name))));
  $('#chron').innerHTML = `<div class="ph"><span class="lbl">연대기</span>${p != null ? `<button data-a="mylog" class="${S.myLog ? 'on' : ''}" title="내 나라와 관련된 소식만 보기" style="margin-left:auto">${S.myLog ? '내 로그만 (켜짐)' : '내 로그만'}</button>` : ''}</div><div class="list">${logs.slice(0, mineOnly ? 40 : 18).map(l => `<div class="ev ${['war', 'nuke', 'fall', 'capture'].includes(l.kind) ? 'k' : ''}" ${l.tid != null ? `data-a="goto" data-v="${l.tid}" style="cursor:pointer"` : ''}><time>${Sim.dateStr(g, l.day).slice(2)}</time><p>${esc(l.txt)}</p></div>`).join('')}</div>`;
}
function renderTabs() { $('#tabs').innerHTML = TABS.map(([k, v]) => `<button data-a="tab" data-v="${k}" class="${S.tab === k ? 'on' : ''}">${v}</button>`).join(''); }
const bar = (v, max = 1) => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, v / max * 100))}%"></i></div>`;

// ---------- 세계 현황 ----------
const LENS = [['own', '소유'], ['score', '국력 점수'], ['area', '영토'], ['gdp', 'GDP'], ['pow', '군사력'], ['stab', '안정도'], ['war', '전쟁']];
const lensRaw = (g, o, k) => { const c = g.cs[o]; return k === 'score' ? Sim.score(g, o) : k === 'area' ? Sim.areaShare(g, o) * 100 : k === 'gdp' ? c.gdp : k === 'pow' ? Sim.power(g, o) : k === 'stab' ? c.stab : 0; };
const lensFmt = (k, v) => k === 'area' ? v.toFixed(2) + '%' : k === 'gdp' ? fmtM(v) : k === 'stab' ? Math.round(v) : k === 'pow' ? v.toFixed(1) : Math.round(v);
function lensCalc() {
  const g = G(), k = S.lens; if (!g || k === 'own' || k === 'war') { S.lv = null; return; }
  const raw = new Float64Array(N), tv = new Float64Array(N); let mn = 1e18, mx = -1e18, rmn = 1e18, rmx = -1e18;
  for (let i = 0; i < N; i++) { if (!g.cs[i].alive) continue; const v = lensRaw(g, i, k); raw[i] = v; const x = k === 'stab' ? v : Math.log10(1 + Math.max(0, v) * (k === 'area' ? 100 : 1)); tv[i] = x; mn = Math.min(mn, x); mx = Math.max(mx, x); rmn = Math.min(rmn, v); rmx = Math.max(rmx, v); }
  S.lv = { tv, mn, mx, rmn, rmx, k };
}
function lensFill(g, o) {
  if (!g.cs[o].alive) return '#0b0e10';
  if (S.lens === 'war') return Sim.warsOf(g, o).length ? 'hsl(8,46%,30%)' : o === g.player ? FILL.own : 'hsl(210,7%,14%)';
  if (!S.lv) lensCalc(); const L = S.lv; if (!L) return ownerFill(o); const x = (L.tv[o] - L.mn) / ((L.mx - L.mn) || 1);
  return `hsl(${S.lens === 'stab' ? 8 + x * 130 : 40},${18 + x * 42}%,${9 + x * 45}%)`;
}
function spark(vals, w, h, col) {
  if (vals.length < 2) return `<div class="dim sm">기록이 쌓이는 중</div>`; const mn = Math.min(...vals), mx = Math.max(...vals), r = (mx - mn) || 1;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1) * w).toFixed(1)},${(h - 2 - (v - mn) / r * (h - 4)).toFixed(1)}`).join(' ');
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="${h}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
}
function worldHTML(g, p) {
  const alive = []; for (let i = 0; i < N; i++) if (g.cs[i].alive) alive.push(i);
  const atw = alive.filter(i => Sim.warsOf(g, i).length).length;
  const kpi = [['생존국', alive.length], ['교전국', atw], ['진행 중 전쟁', g.W.length], ['핵 사용', g.nukes]].map(([a, b]) => `<div class="kp"><b>${b}</b><span>${a}</span></div>`).join('');
  const chips = LENS.map(([k, t]) => `<button data-a="lens" data-v="${k}" class="${S.lens === k ? 'on' : ''}">${t}</button>`).join('');
  if (!S.lv && S.lens !== 'own' && S.lens !== 'war') lensCalc();
  let legend = ''; if (S.lens === 'own') legend = '<small class="dim">파랑 내 나라 · 초록 동맹 · 붉은색 교전 중 · 회색 중립</small>'; else if (S.lens === 'war') legend = '<small class="dim">붉은색 교전 중인 나라 · 어두운 색 평시</small>'; else if (S.lv) legend = `<div class="lg"><i class="${S.lens === 'stab' ? 'st' : ''}"></i></div><div class="lgl"><small>${lensFmt(S.lens, S.lv.rmn)}</small><small class="dim">${S.lens === 'stab' ? '낮음 → 높음' : '로그 눈금'}</small><small>${lensFmt(S.lens, S.lv.rmx)}</small></div>`;
  const ar = alive.map(i => [i, Sim.areaShare(g, i)]).sort((a, b) => b[1] - a[1]); const top = ar.slice(0, 8); const rest = 1 - top.reduce((s, x) => s + x[1], 0);
  const cols = ['#b8964f', '#7fb0d0', '#8aa68a', '#c98a7c', '#a58fc0', '#c9b27a', '#6f8f9a', '#9a7a5a'];
  const stack = `<div class="stk">${top.map(([i, a], n) => `<i style="width:${a * 100}%;background:${cols[n]}" title="${esc(g.cs[i].name)}"></i>`).join('')}<i style="width:${rest * 100}%;background:#2a3036"></i></div><div class="stl">${top.map(([i, a], n) => `<span data-a="goto" data-v="${i}"><i style="background:${cols[n]}"></i>${esc(g.cs[i].name)} ${(a * 100).toFixed(1)}%</span>`).join('')}<span><i style="background:#2a3036"></i>기타 ${(rest * 100).toFixed(1)}%</span></div>`;
  const H = g.hist; const sp = (k, t, col, f) => `<div class="sp"><div class="t"><span>${t}</span><b>${H.length ? f(H[H.length - 1][k]) : ''}</b></div>${spark(H.map(r => r[k]), 200, 34, col)}</div>`;
  const mine = p != null ? `<div class="pr"><div class="g"><b>내 나라 추이</b></div></div><div class="spg">${sp('g', 'GDP', '#b8964f', fmtM)}${sp('m', '전력', '#7fb0d0', v => v.toFixed(1))}${sp('a', '영토', '#8aa68a', v => (v * 100).toFixed(2) + '%')}${sp('s', '안정도', '#c98a7c', v => Math.round(v))}</div>` : '';
  const world = `<div class="pr"><div class="g"><b>세계 추이</b></div></div><div class="spg">${sp('w', '진행 중 전쟁', '#c98a7c', v => v)}${sp('n', '생존국', '#b8964f', v => v)}</div>`;
  const key = S.lens === 'own' || S.lens === 'war' ? 'score' : S.lens; const q = S.wq.trim().toLowerCase();
  let rows = alive.map(i => [i, lensRaw(g, i, key)]).sort((a, b) => b[1] - a[1]); const rankOf = new Map(rows.map((r, n) => [r[0], n + 1]));
  if (q) rows = rows.filter(([i]) => g.cs[i].name.toLowerCase().includes(q) || DATA[i].n.toLowerCase().includes(q) || DATA[i].ko.includes(S.wq.trim()));
  const mx = rows.length ? Math.max(1e-9, rows[0][1]) : 1; const lim = S.wall || q ? rows.length : 30; const kName = LENS.find(l => l[0] === key)?.[1] || '국력 점수';
  const list = rows.slice(0, lim).map(([i, v]) => `<div class="pr" data-a="goto" data-v="${i}" style="cursor:pointer"><span class="w30">${rankOf.get(i)}</span>${flag(i)}<div class="g"><b>${esc(g.cs[i].name)}${i === p ? ' (나)' : ''}</b><div class="bar"><i style="width:${Math.max(1, v / mx * 100)}%"></i></div></div><b class="w60r">${lensFmt(key, v)}</b></div>`).join('');
  return `<div class="ph"><span class="ser">세계 현황</span><button data-a="tab" data-v="world">닫기</button></div><div class="body"><div class="kps">${kpi}</div><div class="pr" style="display:block"><div class="g" style="margin-bottom:6px"><b>지도 색칠</b><small>고르면 뒤의 지도가 바로 바뀝니다</small></div><div class="chips">${chips}</div><div style="margin-top:8px">${legend}</div></div><div class="pr" style="display:block"><div class="g" style="margin-bottom:6px"><b>영토 점유</b></div>${stack}</div>${mine}${world}<div class="pr"><div class="g"><b>전 세계 순위 · ${kName}</b><small>${rows.length}개국</small></div><input id="wq" placeholder="나라 검색" value="${esc(S.wq)}" style="width:120px"></div>${list}${!q && rows.length > 30 ? `<div class="pr"><button data-a="wmore" style="width:100%">${S.wall ? '상위 30개만 보기' : `전체 ${rows.length}개국 보기`}</button></div>` : ''}</div>`;
}

function relModal(o) {
  const g = G(), p = g.player; const c = g.cs[o]; const r = Sim.rel(g, p, o);
  const rows = Object.entries(Sim.IMPROVE).map(([k, I]) => { const inf = Sim.improveInfo(g, p, o, k); return `<div class="pr"><div class="g"><b>${I.ko}</b><small>${I.desc} 효과 관계 +${I.rel}, 비용 ${fmtM(inf.cost)}, 쿨다운 ${I.cd}일${inf.why ? ' · <span class="dn">' + inf.why + '</span>' : ''}</small></div><button data-a="imp" data-v="${k}:${o}" ${inf.why ? 'disabled' : ''}>실행</button></div>`; }).join('');
  modal(`<div class="ph"><span class="ser">${esc(c.name)} · 관계 개선</span><button data-a="close">닫기</button></div><div class="mbody"><div class="pr"><div class="g"><b>현재 관계 ${r}</b><small>관계가 높을수록 동맹·불가침·무역 제안을 잘 받아 줍니다. 시간이 지나면 조금씩 0으로 돌아갑니다.</small></div></div>${rows}</div>`, { cls: 'relm' });
}
function covModal(o) {
  const g = G(), p = g.player; const c = g.cs[o];
  const rows = Object.entries(Sim.COVERT).map(([k, C]) => { const inf = Sim.covertInfo(g, p, o, k); return `<div class="pr"><div class="g"><b>${C.ko}</b><small>${C.desc} 성공 확률 약 ${Math.round(inf.chance * 100)}%, 비용 ${fmtM(inf.cost)}, 쿨다운 ${C.cd}일. 실패하면 발각되어 관계가 나빠질 수 있다.${inf.why ? ' · <span class="dn">' + inf.why + '</span>' : ''}</small></div><button data-a="cov" data-v="${k}:${o}" ${inf.why ? 'disabled' : ''}>실행</button></div>`; }).join('');
  const al = c.al.filter(x => g.cs[x].alive).map(x => g.cs[x].name).join(', ');
  modal(`<div class="ph"><span class="ser">${esc(c.name)} · 첩보 공작</span><button data-a="close">닫기</button></div><div class="mbody"><div class="pr"><div class="g"><b>안정도 ${Math.round(c.stab)} · 동맹 ${al ? esc(al) : '없음'}</b><small>동맹국 전력이 커서 공략이 막힐 땐 동맹 이간이 열쇠입니다.</small></div></div>${rows}</div>`, { cls: 'relm' });
}
function renderPop() {
  const el = $('#pop'); if (!el) return; if (!S.tab) { el.style.display = 'none'; return; } el.style.display = 'flex'; el.classList.toggle('wd', S.tab === 'world'); const g = G(), p = g.player; const c = p != null ? g.cs[p] : null; let h = '';
  const head = t => `<div class="ph"><span class="ser">${t}</span><button data-a="tab" data-v="${S.tab}">닫기</button></div><div class="body">`;
  if (S.tab === 'state') {
    if (!c) h = head('국정') + '<div class="pr dim">관전 중에는 국정을 운영하지 않습니다.</div></div>';
    else h = head('국정 · 예산과 세율') + `<div class="pr"><div class="g"><b>군비</b><small>전력 증강과 유지</small></div><input type="range" min="0" max="70" value="${Math.round(c.bud.mil * 100)}" data-b="mil" class="w60"><b id="bv-mil" class="w40">${Math.round(c.bud.mil * 100)}%</b></div>
    <div class="pr"><div class="g"><b>연구</b><small>선택한 연구 분야에 투자</small></div><input type="range" min="0" max="30" value="${Math.round(c.bud.rd * 100)}" data-b="rd" class="w60"><b id="bv-rd" class="w40">${Math.round(c.bud.rd * 100)}%</b></div>
    ${Sim.RES.on ? `<div class="pr"><div class="g"><b>자원 수급</b><small>무역 협정·동맹으로 산유국·곡창국과 이어지면 안정적입니다. 제재나 교전 중이면 끊깁니다.</small></div><span class="w60"></span><b class="w40" style="width:auto">석유 ${Math.round(Sim.resSupply(g, p, 'oil') * 100)}% · 식량 ${Math.round(Sim.resSupply(g, p, 'food') * 100)}%</b></div>` : ''}<div class="pr"><div class="g"><b>복지·안정</b><small>나머지 자동 배분. 높을수록 안정도가 오릅니다</small></div><span class="w60"></span><b id="bv-soc" class="w40">${Math.round(c.bud.soc * 100)}%</b></div>
    <div class="pr"><div class="g"><b>투자</b><small>인프라·교육·산업. 국고에서 나가고 6~24개월 뒤 성장률로 돌아옵니다. 가난한 나라일수록 효과가 큽니다</small></div><input type="range" min="0" max="45" value="${Math.round(c.inv * 100)}" data-b="inv" class="w60"><b id="bv-inv" class="w40">${Math.round(c.inv * 100)}%</b></div>
    <div class="pr"><div class="g"><b>금리</b><small>낮으면 성장이 빨라지지만 인플레가 오릅니다 (현재 인플레 ${(c.infl * 100).toFixed(1)}%)</small></div><input type="range" min="1" max="15" value="${Math.round(c.rate * 100)}" data-b="rate" class="w60"><b id="bv-rate" class="w40">${Math.round(c.rate * 100)}%</b></div>
    <div class="pr"><div class="g"><b>부채 ${(c.debt / Math.max(1, c.gdp) * 100).toFixed(0)}%</b><small>국채로 국고를 채워 선투자. 이자가 나가고 GDP의 90%를 넘으면 위기</small></div><button data-a="borrow">국채 발행</button><button data-a="repay">상환</button></div>
    <div class="pr"><div class="g"><b>세율</b><small>높을수록 수입이 늘지만 안정도가 떨어집니다</small></div><input type="range" min="10" max="45" value="${Math.round(c.tax * 100)}" data-b="tax" class="w60"><b id="bv-tax" class="w40">${Math.round(c.tax * 100)}%</b></div>
    <div class="pr" style="display:block"><div class="g" style="margin-bottom:6px"><b>운영 방식</b></div><div class="seg" style="width:100%">${[[false, '직접'], [true, '군사 위임'], ['full', '약한 전권'], ['auto', '강한 전권']].map(([v, t]) => `<button data-a="deleg" data-v="${v}" class="${g.deleg === v ? 'on' : ''}" style="flex:1">${t}</button>`).join('')}</div>
    <small style="display:block;margin-top:6px;line-height:1.5">${{ false: '모든 것을 직접 지휘합니다.', true: '군사 위임: 부대 이동·공격만 AI가 맡습니다. 예산·외교·이벤트는 직접.', full: '약한 전권: 군사에 더해 예산, 이벤트 선택, 휴전 수락, 연구, 부대 편성까지. 세율, 외교, 선전포고, 핵은 직접.', auto: '강한 전권: 세율·예산·외교(동맹·불가침·무역·관계 개선)·선전포고·휴전·부대·연구·이벤트·핵 사용까지 전부 AI가 결정합니다. 구경만 해도 끝까지 진행됩니다. 일시정지나 Space로 멈추고 "직접"을 누르면 언제든 되돌립니다.' }[g.deleg]}</small></div>
    <div class="pr" style="display:block"><div class="g" style="margin-bottom:6px"><b>AI 성향</b></div><div class="seg" style="width:100%">${[['peace', '평화'], ['bal', '균형'], ['war', '호전'], ['total', '총력전']].map(([v, t]) => `<button data-a="stance" data-v="${v}" class="${(g.stance || 'bal') === v ? 'on' : ''}" style="flex:1">${t}</button>`).join('')}</div>
    <small style="display:block;margin-top:6px;line-height:1.5">${{"peace": "평화: 선전포고를 하지 않고 방어·경제·외교(동맹 제안 늘림) 중심. 평시 군비 낮음, 전쟁 중엔 군비 증가. 핵 사용 안 함.", "bal": "균형: 전력이 상대의 1.8배 이상이고 안정도·국고가 충분할 때만 선전포고. 기본값.", "war": "호전: 전력이 약 1.2배만 돼도 선전포고. 군비 비율이 높고 핵을 더 자주 씁니다.", "total": "총력전: 거의 상시 전쟁을 벌이고, 전력이 0.9배여도 선전포고. 휴전 제안은 거절. 군비 최대, 핵을 적극 사용."}[g.stance || 'bal']} 성향은 AI가 맡는 군비 비율·휴전·핵에 적용되고, 선전포고는 강한 전권에서만 AI가 합니다. 군사 위임은 부대 이동 방식은 그대로입니다.</small></div></div>`;
  } else if (S.tab === 'mil') {
    if (!c) h = head('군사') + '<div class="pr dim">관전 중입니다.</div></div>';
    else { const us = Sim.unitsOf(g, p); h = head(`군사 · 전력 ${Sim.power(g, p).toFixed(1)}`) + `<div class="pr"><div class="g"><b>부대 편성</b><small>국고에서 즉시 차감, 수도에 창설</small></div></div><div class="pr" style="flex-wrap:wrap;gap:6px">${Object.entries(TYPES).filter(([k]) => !(SCEN[g.scenario].noType || []).includes(k)).map(([k, t]) => { const cost = Math.round(1 * t.cost * 120 * (1 - c.tech[0] * 0.03)); return `<button data-a="recruit" data-v="${k}" ${c.treasury < cost ? 'disabled' : ''}><img class="ti" src="${iconURL(k)}"> ${t.ko} ${fmtM(cost)}</button>`; }).join('')}</div>
      <div class="pr"><div class="g"><b>보유 부대 ${us.length}</b><small>눌러서 선택한 뒤 지도에서 목표를 누르면 이동·공격 명령</small></div></div>${us.map(u => `<div class="pr" data-a="unit" data-v="${u.id}" style="cursor:pointer"><img class="ti" src="${iconURL(u.t, '#7fb0d0')}"><div class="g"><b>${esc(Sim.unitName(u))}</b><small>${u.ord ? (u.ord.k === 'attack' ? DATA[u.ord.tid].ko + ' 공격 중' : DATA[u.ord.tid].ko + ' 이동 중') : '대기'} · 병력 ${Math.round(u.hp)}%</small></div></div>`).join('')}</div>`;
    }
  } else if (S.tab === 'dip') {
    h = head('외교') + `<div class="pr"><div class="g"><b>진행 중인 전쟁 ${g.W.length}</b></div></div>${g.W.slice(0, 12).map(w => { const inv = p != null && (w.A.includes(p) || w.D.includes(p)); const foe = inv ? (w.A.includes(p) ? w.D[0] : w.A[0]) : null; return `<div class="pr"><div class="g"><b>${esc(g.cs[w.A[0]].name)} ↔ ${esc(g.cs[w.D[0]].name)}</b><small>${w.A.length + w.D.length > 2 ? '참전 ' + (w.A.length + w.D.length) + '개국 · ' : ''}${Math.floor((g.day - w.start) / 30)}개월째</small></div>${inv ? `<button data-a="ceasefire" data-v="${w.id}">휴전 제안</button>` : ''}</div>`; }).join('')}<div class="pr"><div class="g"><b>국가 목록</b></div><input id="dq" type="search" placeholder="검색" class="w60" style="width:150px"></div><div id="dlist">${dipList('')}</div></div>`;
  } else if (S.tab === 'res') {
    if (!c) h = head('연구') + '<div class="pr dim">관전 중입니다.</div></div>';
    else h = head('연구') + TECH.map(([k, ko], i) => { const cost = c.R0 * 1.2 * ((c.tech[i]||0) + 1) * 1.5; return `<div class="pr ${c.rsel === i ? 'sel' : ''}" data-a="rsel" data-v="${i}" style="cursor:pointer"><div class="g"><b>${ko} ${c.tech[i]}단계 ${c.rsel === i ? '· 연구 중' : ''}</b><small>${[ '지상 병력 비용 절감과 전투력', '해군 전투력', '공군 전투력', '경제 성장', '병종 상성 효과 강화(유리한 상성은 더 크게, 불리한 상성은 덜)' ][i]}</small>${c.tech[i] < 5 ? bar(c.rp[i], cost) : '<small class="br">최대</small>'}</div></div>`; }).join('') + '</div>';
  } else if (S.tab === 'world') {
    h = worldHTML(g, p);
  } else if (S.tab === 'rec') {
    const rk = Sim.ranking(g).slice(0, 10); h = head('기록') + `<div class="pr"><div class="g"><b>승리 조건</b><small>${g.tgt != null ? '공략국: ' + esc(g.cs[g.tgt].name) + ' · ' : ''}${Sim.goalText(g)}${p != null ? (g.challenge ? ' · 현재 ' + (Sim.areaShare(g, p) * 100).toFixed(2) + '%' : ' · 현재 ' + Sim.rankOf(g, p) + '위') : ''}</small></div></div><div class="pr"><div class="g"><b>세계 순위 (상위 10)</b></div></div>${rk.map(([i, s], n) => `<div class="pr" data-a="goto" data-v="${i}" style="cursor:pointer"><span class="w30">${n + 1}</span>${flag(i)}<div class="g"><b>${esc(g.cs[i].name)}${i === p ? ' (나)' : ''}</b><small>영토 ${(Sim.areaShare(g, i) * 100).toFixed(1)}%</small></div><b>${s}</b></div>`).join('')}
    <div class="pr"><div class="g"><b>저장</b><small>이 브라우저에 저장됩니다</small></div></div>${[1, 2, 3].map(n => { const m = store.get('wws2.save.' + n + '.meta', null); return `<div class="pr"><div class="g"><b>슬롯 ${n}</b><small>${m ? esc(m.txt) : '비어 있음'}</small></div><button data-a="save" data-v="${n}">저장</button><button data-a="load" data-v="${n}" ${m ? '' : 'disabled'}>불러오기</button></div>`; }).join('')}
    <div class="pr"><div class="g"><b>나가기</b><small>저장하지 않은 진행은 사라집니다</small></div><button class="danger" data-a="toselect">국가 선택으로</button></div></div>`;
  }
  const keep = el.querySelector('.body'), st = keep ? keep.scrollTop : 0; el.innerHTML = h; const nb = el.querySelector('.body'); if (nb) nb.scrollTop = st;
}
function dipList(q) {
  const g = G(), p = g.player; const rows = []; for (let i = 0; i < N; i++) if (g.cs[i].alive && i !== p && (!q || g.cs[i].name.includes(q) || DATA[i].n.toLowerCase().includes(q.toLowerCase()))) rows.push(i);
  rows.sort((a, b) => Sim.power(g, b) - Sim.power(g, a)); return rows.slice(0, 40).map(i => { const s = statusOf(i), r = p != null ? Sim.rel(g, p, i) : 0; return `<div class="pr" data-a="ctry" data-v="${i}" style="cursor:pointer">${flag(i)}<div class="g"><b>${esc(g.cs[i].name)}</b><small>${g.cs[i].bloc ? (BLOC_KO[g.cs[i].bloc] || '') + ' · ' : ''}전력 ${Sim.power(g, i).toFixed(1)}</small></div><span class="${s === 'hostile' ? 'dn' : s === 'ally' ? 'up' : 'dim'}">${{ own: '', ally: '동맹', hostile: '교전', neutral: p != null ? (r > 0 ? '+' : '') + Math.round(r) : '' }[s]}</span></div>`; }).join('');
}
function renderCard() {
  const el = $('#card'); if (!el) return; const g = G(), p = g.player; const su = S.unit && g.U.find(u => u.id === S.unit);
  if (S.unit && !su) S.unit = null;
  if (su) { el.style.display = 'block'; const T = TYPES[su.t]; el.innerHTML = `<div class="h"><img class="ti lg" src="${iconURL(su.t, '#7fb0d0')}"><div><b class="ser">${esc(Sim.unitName(su))}</b><div class="dim">${T.ko} · 규모 ${su.sz.toFixed(1)}</div></div></div><div class="m"><span class="dim">병력</span>${bar(su.hp, 100)}<span>${Math.round(su.hp)}</span><span class="dim">경험</span>${bar(su.xp || 0, 10)}<span>${Math.round(su.xp || 0)}</span></div><div class="dim sm">${su.ord ? (su.ord.k === 'attack' ? `<span class="dn">${DATA[su.ord.tid].ko} 공격 중</span>` : DATA[su.ord.tid].ko + ' 이동 중') : '대기 중'}</div>${Sim.MATCH.on ? `<div class="dim sm">상성 유리: ${Object.keys(Sim.MX[su.t] || {}).filter(k => Sim.MX[su.t][k] > 0).map(k => TYPES[k].ko).join('·') || '-'} / 불리: ${Object.keys(Sim.MX).filter(k => (Sim.MX[k][su.t] || 0) > 0).map(k => TYPES[k].ko).join('·') || '-'}</div>` : ''}<div class="dim sm" style="margin:6px 0">지도에서 영토를 누르면 명령합니다. 교전 중인 상대는 공격, 그 외는 이동입니다.</div><div class="btns2"><button data-a="focus" data-v="${su.id}">위치 보기</button><button data-a="desel">해제</button></div>`; return; }
  if (!S.card) { el.style.display = 'none'; return; }
  el.style.display = 'block'; const { o, t } = S.card; const c = g.cs[o]; const st = statusOf(o); const stTxt = { own: '내 나라', ally: '동맹', hostile: '교전 중', neutral: '중립' }[st];
  let btns = '';
  if (p == null) btns = `<button class="pri" data-a="takeover" data-v="${o}">이 나라로 개입</button>`;
  else if (o !== p) {
    var swBtn = `<button data-a="takeover" data-v="${o}" title="이 나라를 직접 지휘합니다. 지금 나라는 AI가 맡습니다. 도전 모드 클리어 기록은 인정되지 않습니다.">이 나라로 전환</button>`;
    const v = k => Sim.verdict(Sim.acceptScore(g, k, p, o)); const cd = Sim.canDeclare(g, p, o);
    btns = `${st === 'hostile' ? `<button data-a="peace1" data-v="${o}">휴전 제안</button>` : `<button class="danger" data-a="declare" data-v="${o}" ${cd ? 'disabled title="' + cd + '"' : ''}>선전포고</button>`}${st !== 'hostile' && st !== 'ally' ? `<button data-a="prop" data-v="alliance:${o}">동맹 (${v('alliance')})</button>` : ''}${st !== 'hostile' ? `<button data-a="prop" data-v="nap:${o}">불가침 (${v('nap')})</button><button data-a="prop" data-v="trade:${o}">무역 (${v('trade')})</button><button data-a="relmenu" data-v="${o}">관계 개선</button><button data-a="covmenu" data-v="${o}">첩보 공작</button><button data-a="protect" data-v="${o}" ${Sim.protectInfo(g, p, o).why ? 'disabled title="' + Sim.protectInfo(g, p, o).why + '"' : ''}>${g.vas && g.vas[o] === p ? '내 보호령' : '보호령 편입'}</button>` : ''}${g.tgt === o ? `<button data-a="tgtpause">적기 알림 정지: ${S.tgtPause === false ? '끔' : '켬'}</button>` : ''}<button data-a="settgt" data-v="${o}" class="${g.tgt === o ? 'on' : ''}">${g.tgt === o ? '공략국 해제' : '공략국 지정'}</button><button data-a="sanc" data-v="${o}">${g.sanc.some(s => s[0] === p && s[1] === o) ? '제재 해제' : '제재'}</button>${st === 'hostile' && g.cs[p].nuc > 0 ? `<button class="danger" data-a="nuke" data-v="${t}">핵 공격 (${g.cs[p].nuc})</button>` : ''}`;
    btns += swBtn;
  }
  el.innerHTML = `<div class="h">${flag(o, 'lg')}<div><b class="ser">${esc(c.name)}</b><div class="${st === 'hostile' ? 'dn' : st === 'ally' ? 'up' : 'dim'}">${stTxt}${c.bloc ? ' · ' + (BLOC_KO[c.bloc] || '') : ''}</div></div></div>${t !== o ? `<div class="dim sm">선택한 영토: ${esc(DATA[t].ko)} (${esc(c.name)} 점령 중)</div>` : ''}<div class="kv"><span class="dim">인구</span><b>${fmtPop(c.pop)}</b></div><div class="kv"><span class="dim">GDP</span><b>${fmtM(c.gdp)}</b></div><div class="kv"><span class="dim">전력</span><b>${Sim.power(g, o).toFixed(1)}</b></div>${Sim.RES.on && (Sim.resProd(o, 'oil') || Sim.resProd(o, 'food')) ? `<div class="kv"><span class="dim">수출 자원</span><b>${[Sim.resProd(o, 'oil') ? '석유' : '', Sim.resProd(o, 'food') ? '식량' : ''].filter(Boolean).join('·')}</b></div>` : ''}${Sim.AIGOAL.on && o !== p && Sim.goalOf(g, o) ? `<div class="kv"><span class="dim">국가 목표</span><b>${Sim.GOALS[Sim.goalOf(g, o)]}</b></div>` : ''}<div class="kv"><span class="dim">성향</span><b>${Sim.persOf(g, o).ko}</b></div>${c.rk0 != null && c.rk0 > Sim.EVO.minRk0 ? `<div class="kv"><span class="dim">발전 단계</span><b>${Sim.EVO.ko[c.stage || 0]}</b></div>` : ""}<div class="kv"><span class="dim">영토</span><b>${(Sim.areaShare(g, o) * 100).toFixed(1)}%</b></div>${p != null && o !== p && Sim.ROUTE.on ? (() => { const r = Sim.routeText(g, p, o); return r ? `<div class="route"><span class="dim">공략 경로</span> <b class="${r.direct ? 'up' : ''}">${esc(r.line)}</b><div class="dim sm">${esc(r.why || '')}</div></div>` : ''; })() : ''}${p != null && o !== p ? `<div class="kv"><span class="dim">관계</span><b>${Math.round(Sim.rel(g, p, o))}</b></div>` : ''}<div class="btns3">${btns}<button data-a="desel">닫기</button></div>`;
}

// ---------- 행동 ----------
function setSpeed(v) { S.speed = v; if (S.screen === 'play') renderTop(); }
function uiInput(e) {
  const t = e.target; if (t.id === 'wq') { S.wq = t.value; const pos = t.selectionStart; renderPop(); const n = $('#wq'); if (n) { n.focus(); n.setSelectionRange(pos, pos); } return; }
  if (t.id === 'dq') { $('#dlist').innerHTML = dipList(t.value.trim()); return; }
  if (!t.dataset.b) return; const c = G().cs[G().player], k = t.dataset.b, v = +t.value / 100;
  if (k === 'tax') c.tax = v; else if (k === 'inv') c.inv = v; else if (k === 'rate') c.rate = Math.max(0.01, v); else { c.bud[k] = v; if (c.bud.mil + c.bud.rd > 1) { if (k === 'mil') c.bud.rd = r2(1 - c.bud.mil); else c.bud.mil = r2(1 - c.bud.rd); } c.bud.soc = r2(1 - c.bud.mil - c.bud.rd); }
  for (const x of ['mil', 'rd', 'soc', 'tax', 'inv', 'rate']) { const el = $('#bv-' + x); if (el) el.textContent = Math.round((x === 'tax' ? c.tax : x === 'inv' ? c.inv : x === 'rate' ? c.rate : c.bud[x]) * 100) + '%'; }
}
function uiClick(e) { const b = e.target.closest('[data-a]'); if (!b || b.closest('#sel-root')) return; act(b.dataset.a, b.dataset.v); }
ui.addEventListener('click', uiClick); ui.addEventListener('input', uiInput);
function act(a, v) {
  const g = G(), p = g && g.player;
  switch (a) {
    case 'close': closeModal(); break;
    case 'setup': setupModal(false); break; case 'watch': setupModal(true); break; case 'menu': case 'menu2': menuModal(); break;
    case 'scen': S.scen = v; setupModal(S.spectate || !!document.querySelector('[data-a=startwatch]')); break;
    case 'diff': S.diff = +v; setupModal(false); break; case 'mode': S.mode = v; setupModal(false); break;
    case 'reseed': S.seed = seedNew(); setupModal(!!document.querySelector('[data-a=startwatch]')); break;
    case 'start': startGame(false); break; case 'startwatch': startGame(true); break;
    case 'copylink': copyLink(); break; case 'records': recordsModal(); break; case 'credits': creditsModal(); break;
    case 'toselect': toSelect(); break; case 'keep': closeModal(); break;
    case 'speed': setSpeed(+v); break;
    case 'tab': { const k0 = cam.k, tx = cam.x + (ins.l - ins.r) / (2 * k0), ty = cam.y + (ins.t - ins.b) / (2 * k0); S.tab = S.tab === v ? null : v; renderTabs(); renderPop(); setInsets(); goView(tx, ty, k0, 0.35); break; }
    case 'stance': g.stance = v; setAggr(g); renderPop(); toast(`AI 성향: ${Sim.STANCE[v].ko}`, 'ok'); break;
    case 'tgtpause': S.tgtPause = S.tgtPause === false; toast(S.tgtPause === false ? '적기 자동 일시정지를 껐다.' : '적기가 되면 알림과 함께 자동 일시정지한다.', 'ok'); renderCard(); break;
    case 'settgt': { const o = +v; g.tgt = g.tgt === o ? null : o; g.tgtSince = g.day; S.tgtLv = null; toast(g.tgt != null ? `${g.cs[o].name}을 공략국으로 지정했다. ` + (() => { const t = Sim.timing(g, p, o); return t.level === 'risk' && t.allies > 0 ? `동맹국 ${t.allies}곳 전력까지 합쳐 아직 위험하다(전력비 ${t.ratio.toFixed(1)}). 첩보 공작의 동맹 이간으로 막힘을 풀 수 있다.` : t.level === 'war' ? '' : `현재 전력비 ${t.ratio.toFixed(1)}배.`; })() :  '공략국 지정을 해제했다.', 'ok'); renderCard(); break; }
    case 'borrow': { const r = Sim.borrow(g, p); toast(r.msg, r.ok ? 'ok' : 'bad'); renderPop(); renderTop(); break; }
    case 'repay': { const r = Sim.repay(g, p); toast(r.msg, r.ok ? 'ok' : 'bad'); renderPop(); renderTop(); break; }
    case 'covmenu': covModal(+v); break;
    case 'cov': { const [k, o] = v.split(':'); const r = Sim.covert(g, p, +o, k); toast(r.msg, r.ok ? 'ok' : 'bad'); covModal(+o); renderTop(); renderCard(); break; }
    case 'relmenu': relModal(+v); break;
    case 'imp': { const [k, o] = v.split(':'); const r = Sim.improve(g, p, +o, k); toast(r.msg, r.ok ? 'ok' : 'bad'); relModal(+o); renderTop(); renderCard(); break; }
    case 'lens': S.lens = v; S.lv = null; renderPop(); break;
    case 'wmore': S.wall = !S.wall; renderPop(); break;
    case 'deleg': g.deleg = v === 'false' ? false : v === 'true' ? true : v; if (g.player != null) setAggr(g); renderPop(); toast(g.deleg === 'auto' ? '강한 전권 위임: 구경만 해도 진행됩니다.' : g.deleg ? '위임: 인공지능이 대신 지휘합니다.' : '직접 지휘합니다.', 'ok'); break;
    case 'recruit': { const r = Sim.recruit(g, p, v, 1); if (r.ok) toast(`${TYPES[v].ko} 부대를 편성했다. (${fmtM(r.cost)})`, 'ok'); else toast(r.msg || '국고가 부족하다.', 'bad'); renderPop(); renderTop(); break; }
    case 'unit': { S.unit = +v; S.card = null; const u = g.U.find(x => x.id === S.unit); if (u) goView(...unitPos(u), Math.max(cam.k, fitK * 4), 1); if (S.mobile) { S.tab = null; renderPop(); } renderCard(); break; }
    case 'focus': { const u = g.U.find(x => x.id === +v); if (u) goView(...unitPos(u), Math.max(cam.k, fitK * 5), 0.8); break; }
    case 'desel': S.unit = null; S.card = null; renderCard(); break;
    case 'ctry': S.unit = null; S.card = { o: +v, t: +v }; renderCard(); if (S.mobile) { S.tab = null; renderPop(); } viewTerr(+v); break;
    case 'goto': { const t = +v; if (S.tab === 'rec') { S.card = { o: g.terr[t], t }; renderCard(); } viewTerr(t); break; }
    case 'rsel': Sim.researchSel(g, p, +v); renderPop(); break;
    case 'mylog': S.myLog = !S.myLog; render(); break;
    case 'takeover': takeover(+v); break;
    case 'declare': { const o = +v; if (confirm((() => { const w = Sim.warPreview(g, p, o); const nm = l => l.map(x => g.cs[x].name).join(', '); return `${g.cs[o].name}에 선전포고하시겠습니까?\n\n상대 전력 ${w.foe.toFixed(0)} / 내 전력 ${w.mine.toFixed(0)}\n` + (w.allies.length ? `상대 동맹 ${w.allies.length}개국(${nm(w.allies)})이 높은 확률로 함께 참전합니다. 합계 전력 ${w.allyPow.toFixed(0)}, 상대 총합 ${(w.foe + w.allyPow).toFixed(0)}\n` : '참전할 상대 동맹국은 없습니다.\n') + (w.neu.length ? `우호·불가침라 참전 확률이 낮은 상대 동맹: ${nm(w.neu)} (약 20%)\n` : '') + (() => { const t = Sim.timing(g, p, o); return `침공 타이밍: ${Sim.TIMING_KO[t.level]} (전력비 ${t.ratio.toFixed(1)}배${t.why.length ? ', ' + t.why.join(', ') : ''})\n`; })() + (w.myAllies.length ? `내 동맹 ${nm(w.myAllies)}은 일부만 참전합니다.` : ''); })())) { Sim.declareWar(g, p, o); toast(`${g.cs[o].name}에 선전포고했다.`, 'bad'); renderCard(); renderSide(); } break; }
    case 'prop': { const [k, o] = v.split(':'); const r = Sim.propose(g, k, p, +o); toast(r.msg, r.ok ? 'ok' : 'bad'); renderCard(); break; }
    case 'aid': { const o = +v, amt = Math.max(100, Math.round(g.cs[p].treasury * 0.05)); if (Sim.aid(g, p, o, amt)) toast(`${g.cs[o].name}에 ${fmtM(amt)}를 지원했다.`, 'ok'); else toast('국고가 부족하다.', 'bad'); renderCard(); renderTop(); break; }
    case 'protect': { const r = Sim.protect(g, p, +v); toast(r.msg); renderCard(); renderTop(); break; }
    case 'sanc': { const o = +v; if (g.sanc.some(s => s[0] === p && s[1] === o)) Sim.liftSanction(g, p, o); else Sim.sanction(g, p, o); renderCard(); break; }
    case 'peace1': case 'ceasefire': { const w = a === 'ceasefire' ? g.W.find(x => x.id === +v) : g.W.find(x => (x.A.includes(p) && x.D.includes(+v)) || (x.D.includes(p) && x.A.includes(+v))); if (!w) break; const foe = (a === 'peace1' && (w.A.includes(+v) || w.D.includes(+v))) ? +v : (w.A.includes(p) ? w.D[0] : w.A[0]); const s = Sim.ceasefireVerdict(g, w, foe); if (s > 0.3 || w.ex > 0.4) { const full = Sim.peaceWith(g, w, p, foe); toast(full ? '휴전이 성립했다.' : '참전국과 휴전했다. 주 전쟁은 계속된다.', 'ok'); } else toast(`${Sim.iga(g.cs[foe].name)} 휴전을 거부했다. (가능성 ${Sim.verdict(s)})`, 'bad'); renderPop(); renderCard(); renderSide(); break; }
    case 'nuke': { if (confirm('핵 공격은 되돌릴 수 없고 세계의 관계를 크게 해칩니다. 실행하시겠습니까?')) { const m = Sim.nuke(g, p, +v); if (m) toast(m, 'bad'); renderCard(); } break; }
    case 'save': { const meta = { txt: `${Sim.dateStr(g, g.day)} · ${g.player != null ? DATA[g.player].ko : '관전'} · ${SCEN[g.scenario].ko}` }; if (store.set('wws2.save.' + v, g) && store.set('wws2.save.' + v + '.meta', meta)) toast('저장했습니다.', 'ok'); else toast('저장 공간이 부족합니다.', 'bad'); renderPop(); break; }
    case 'load': { const d = store.get('wws2.save.' + v, null); if (!d) { toast('저장된 데이터가 없습니다.', 'bad'); break; } closeModal(); S.G = Sim.migrate(d); ui.innerHTML = ''; afterLoad(d.player == null); toast('불러왔습니다.', 'ok'); break; }
  }
}

// ---------- 이벤트 팝업 ----------
function checkPend() {
  const g = G(); if (!g || S.screen !== 'play' || $('#modal')) return;
  if (g.over) { S.screen = 'end'; endModal(); return; }
  if (!g.pend) return; const pd = g.pend;
  if (pd.k === 'event') { const ev = Sim.RANDOM_EVENTS.find(e => e.id === pd.id); modal(`<div class="ph"><span class="ser">${esc(ev.ko)}</span></div><div class="mbody"><p>${esc(ev.txt)}</p><div class="btns3 col"><button class="pri" data-a="ev" data-v="a">${esc(ev.a.ko)}</button>${ev.b ? `<button data-a="ev" data-v="b">${esc(ev.b.ko)}</button>` : ''}</div></div>`, { sticky: true }); }
  else if (pd.k === 'peace') modal(`<div class="ph"><span class="ser">휴전 제안</span></div><div class="mbody"><p>${Sim.iga(g.cs[pd.from].name)} 휴전을 제안했다. 받아들이겠는가?</p><div class="btns3"><button class="pri" data-a="ev" data-v="a">수락</button><button data-a="ev" data-v="b">거부</button></div></div>`, { sticky: true });
}
const _act = act; act = function (a, v) { if (a === 'ev') { Sim.resolveEvent(G(), v); closeModal(); renderPlay(); } else _act(a, v); };

// ---------- 루프 ----------
function render() { if (S.screen === 'select') renderSelect(); else if (S.screen === 'play') renderPlay(); }
let last = 0, lastUI = 0, lastEvScan = 0;
function loop(ts) {
  const dt = Math.min(0.1, (ts - last) / 1000 || 0); last = ts; wall += dt;
  if (anim) { if (anim.t0 == null) anim.t0 = ts; const p = Math.min(1, (ts - anim.t0) / anim.dur), e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2; const l0 = Math.log(anim.k0), l1 = Math.log(anim.k1); cam.k = Math.exp(l0 + (l1 - l0) * e); cam.x = anim.x0 + (anim.x1 - anim.x0) * e; cam.y = anim.y0 + (anim.y1 - anim.y0) * e; if (p >= 1) anim = null; }
  const g = G();
  if (g && S.screen === 'play' && !g.over && !g.pend && !$('#modal') && S.speed > 0) {
    acc += dt * SPEEDS[S.speed]; let n = 0;
    while (acc >= 1 && n < 10 && !g.over && !g.pend) { for (const u of g.U) { prev.set(u.id, [u.x, u.y]); prevHp.set(u.id, u.hp); } Sim.step(g); for (const u of g.U) { const h = prevHp.get(u.id); if (h != null && u.hp < h - 0.4) flash.set(u.id, wall); } acc -= 1; n++; }
    if (acc > 1.5) acc = 1.5; if (n) { scanEvents(); fullAuto(g); }
  }
  if (g && S.screen === 'play' && ts - lastUI > 700) { lastUI = ts; if (S.lens !== 'own') S.lv = null; renderTop(); renderSide(); renderToasts(); checkTiming(); if (S.tab && !document.querySelector('#pop input:focus') && !(ptrDownRange())) renderPop(); if (S.card || S.unit) renderCard(); checkPend(); }
  if (S.screen === 'play' && g && g.over && !$('#modal')) checkPend();
  draw(ts); requestAnimationFrame(loop);
}
function setAggr(g) { if (g.player != null) g.cs[g.player].aggr = g.deleg === 'auto' ? Sim.stOf(g).aggr : 0; }
function fullAuto(g) {
  if ((g.deleg !== 'full' && g.deleg !== 'auto') || g.player == null) return; const strong = g.deleg === 'auto'; const p = g.player, c = g.cs[p];
  if (g.pend) { const pd = g.pend; const rej = (g.deleg === 'auto' || (g.deleg === 'full' && Sim.PEACEREJ.on)) && Sim.rejectPeace(g, pd); Sim.resolveEvent(g, rej ? 'b' : 'a'); toast(pd.k === 'peace' ? (rej ? '위임: 전력이 우세해 휴전 제안을 거절했다.' : '위임: 휴전 제안을 수락했다.') : '위임: 이벤트에 첫 번째 선택지를 골랐다.', ''); }
  if (g.day % 30 === 0) { let bi = 0; for (let i = 1; i < 4; i++) if ((c.tech[i]||0) < c.tech[bi]) bi = i; if (c.tech[c.rsel] >= 5 || c.tech[bi] + 1 < c.tech[c.rsel]) Sim.researchSel(g, p, bi); }
  if (g.day % 20 === 0 && (g.W.some(w => w.A.includes(p) || w.D.includes(p)) ? c.treasury > c.R0 * 10 : strong && c.treasury > c.R0 * 16)) { const r = Sim.recruit(g, p, 'inf', 1); if (r.ok) toast('위임: 보병 부대를 편성했다.', 'ok'); }
}
const ptrDownRange = () => document.querySelector('#pop input[type=range]:active');
function scanEvents() {
  const g = G(); let i = S.lastEv ? g.ev.indexOf(S.lastEv) : -1; const fresh = i >= 0 ? g.ev.slice(i + 1) : (S.lastEv ? g.ev.slice(-3) : []); if (g.ev.length) S.lastEv = g.ev[g.ev.length - 1];
  let focus = null; for (const e of fresh) { if (['dipl', 'sys', 'tech'].includes(e.kind)) continue; if (e.kind === 'peace' && false) continue; toast(e.txt.replace(/ \(참전.*\)/, ''), ['war', 'nuke', 'fall'].includes(e.kind) ? 'bad' : ''); if (e.tid != null && ['war', 'capture', 'fall', 'nuke'].includes(e.kind)) focus = e.tid; }
  if (S.spectate && focus != null && performance.now() - S.roamT > 5000) { S.roamT = performance.now(); viewTerr(focus, 1.6); }
}
window.addEventListener('resize', resize);
window.__W2 = { get UPOS() { return UPOS; }, S, Sim, cam, act: (a, v) => act(a, v), startGame, toSelect, goView, viewTerr, get G() { return S.G; }, paths, renderCard: () => renderCard() };
readHash(); resize(); renderSelect(); requestAnimationFrame(loop);
