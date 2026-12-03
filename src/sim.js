// WWS2 시뮬레이션 코어 (DOM 없음, JSON 직렬화 가능)
import DATA from './data/countries.json';
import LINKS from './data/links.json';
import BORDERS from './data/borders.json';
import GRIDJ from './data/grid.json';
import { SCEN, BLOC_KO } from './scenarios.js';

export const N = DATA.length;
const bt = w => { const c = w.charCodeAt(w.length - 1); return c >= 0xAC00 && c <= 0xD7A3 ? (c - 0xAC00) % 28 !== 0 : false; };
export const iga = w => w + (bt(w) ? '이' : '가'), eul = w => w + (bt(w) ? '을' : '를'), gwa = w => w + (bt(w) ? '과' : '와'), eun = w => w + (bt(w) ? '은' : '는');
export const TYPES = {
  inf: { ko: '보병', suf: '보병사단', att: 1.0, def: 1.25, spd: 3.2, cost: 3, ground: 1 },
  armor: { ko: '기갑', suf: '기갑여단', att: 1.7, def: 1.0, spd: 4.2, cost: 5, ground: 1 },
  art: { ko: '포병', suf: '포병여단', att: 1.4, def: 0.8, spd: 2.6, cost: 4, ground: 1 },
  air: { ko: '공군', suf: '항공단', att: 1.7, def: 1.1, spd: 14, cost: 6, range: 520 },
  naval: { ko: '해군', suf: '함대', att: 1.5, def: 1.0, spd: 5.5, cost: 6, range: 700, sea: 1 },
  missile: { ko: '미사일', suf: '미사일여단', att: 2.2, def: 0.2, spd: 8, cost: 8, range: 300 },
  sf: { ko: '특수전', suf: '특수전여단', att: 0.9, def: 0.8, spd: 4.5, cost: 4, ground: 1 },
};
export const STANCE = { peace: { ko: '평화', aggr: 0, th: 1e9, mil: [0.8, 1.3], nuke: 0 }, bal: { ko: '균형', aggr: 0.3, th: 1.8, mil: [1, 1], nuke: 1 }, war: { ko: '호전', aggr: 0.7, th: 1.2, mil: [1.4, 1.4], nuke: 2 }, total: { ko: '총력전', aggr: 1.2, th: 0.9, mil: [1.8, 1.8], nuke: 6 } };
export const DIFF_MUL = [0.7, 1, 1.15, 1.3];
export const stOf = G => STANCE[G.stance] || STANCE.bal;
export const TECH = [['land', '육군'], ['sea', '해군'], ['air', '공군'], ['eco', '경제'], ['wpn', '무기']];
export const MATCH = { on: true, k: 0.7 }; // 병종 상성 + 무기 연구 (on:false로 끄기)
// M[공격 병종][방어 병종]: 양수면 공격 병종이 유리
export const MX = { armor: { inf: 0.3, art: 0.3, sf: 0.15, armor: 0 }, inf: { armor: 0.25, art: 0.1, sf: 0 }, sf: { armor: 0.2, art: 0.3, air: 0.1 }, art: { inf: 0.3, armor: 0.1, sf: 0.15 }, air: { armor: 0.3, art: 0.3, naval: 0.2, inf: 0.1 }, naval: { air: 0.05, art: 0.15, inf: 0.1 }, missile: { naval: 0.3, art: 0.3, armor: 0.15, air: 0.15 } };
const mxv = (a, d) => (MX[a] && MX[a][d]) || 0;
export function matchup(G, atk, dfn, aO, dO) { // 병종 구성별 상성: 양수 = 공격측 유리
  const sum = l => l.reduce((s, x) => s + x.p, 0) || 1; const sa = sum(atk), sd = sum(dfn); let adv = 0;
  for (const a of atk) for (const d of dfn) { const m = mxv(a.t, d.t) - mxv(d.t, a.t); adv += (a.p / sa) * (d.p / sd) * m; }
  const la = (G.cs[aO].tech[4] || 0), ld = (G.cs[dO].tech[4] || 0);
  const f = adv >= 0 ? (1 + 0.2 * la) / (1 + 0.2 * ld) : (1 + 0.2 * ld) / (1 + 0.2 * la);
  return Math.max(-0.4, Math.min(0.5, adv * f)) * MATCH.k;
}
const LANDLOCKED = new Set('AF AD AM AT AZ BY BT BO BW BF BI CF TD CZ SZ ET HU XK LA LS LI LU MW ML MD MN NP MK NE PY RW SM RS SK SS CH TJ TM UG UZ VA ZM ZW KZ KG'.split(' '));
export const BY_I2 = {}; DATA.forEach((c, i) => { if (!(c.i2 in BY_I2)) BY_I2[c.i2] = i; });
export const NB = LINKS.nb, SEA = LINKS.sea;
const NOPLAY = new Set(['Antarctica', 'Fr. S. Antarctic Lands', 'Siachen Glacier']);
export const playable = i => !NOPLAY.has(DATA[i].n) && DATA[i].km2 > 0;
const TOTAL_KM2 = DATA.reduce((s, c, i) => s + (playable(i) ? c.km2 : 0), 0);
const PTS_PER_M = 1 / 480; // 연간 국방비(M$) -> 전력 지수

// ---------- 난수 (저장 가능) ----------
export function rnd(G) { let t = (G.rs = (G.rs + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export const strSeed = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h | 0; };
const hash2 = (a, b) => { let h = (a * 73856093) ^ (b * 19349663); h = Math.imul(h ^ (h >>> 13), 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };

export const dateOf = (G, day) => { const d = new Date(Date.UTC(G.start[0], G.start[1] - 1, G.start[2] + Math.floor(day))); return d; };
export const dateStr = (G, day) => { const d = dateOf(G, day); return `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${String(d.getUTCDate()).padStart(2, '0')}`; };
export const unitName = u => `${DATA[u.h].ko} 제${u.n}${TYPES[u.t].suf}`;

// ---------- 초기화 ----------
export function newGame(opt) {
  const sc = SCEN[opt.scenario || 'modern'];
  const G = { v: 1, seed: String(opt.seed || Math.floor(Math.random() * 1e6)), rs: 0, scenario: sc.id, diff: opt.diff ?? 1, player: opt.player ?? null, day: 0, start: sc.start.slice(), endDay: Math.round(sc.years * 365), over: null, uid: 1, wid: 1, goal: opt.goal || 'hegemony', challenge: !!opt.challenge, log: [], cs: [], terr: [], U: [], W: [], F: [], rel: {}, truce: {}, sanc: [], hist: [], deleg: true, nukes: 0, ev: [], pend: null, stats: { kills: 0, lost: 0, captured: 0, wars: 0 } };
  G.rs = strSeed(G.seed);
  const eraM = sc.eraMult || {};
  for (let i = 0; i < N; i++) {
    const c = DATA[i]; const m = (sc.milMult && sc.milMult[c.i2]) || 1; const gm = sc.gdpMult || 1;
    const gdp = c.gdp * gm * ((sc.gdpC && sc.gdpC[c.i2]) || 1); const mil = c.mil * (sc.milBase ?? 1) * m * (sc.gdpMult && gm < 1 ? 1 : 1);
    const tax = 0.2; const R0 = gdp / 12 * tax;
    const bm = Math.max(0.02, Math.min(0.7, mil / Math.max(1, gdp * tax)));
    const cs = { id: i, alive: playable(i), pop: Math.round(c.pop * (sc.popMult || 1)), gdp, treasury: Math.round(R0 * 3), pts: 0, target: 0, stab: 62 + Math.round(rnd(G) * 16), tax, bud: { mil: round2(bm), rd: 0.05, soc: round2(1 - bm - 0.05) }, tech: [sc.tech || 0, sc.tech || 0, sc.tech || 0, sc.tech || 0, 0], rp: [0, 0, 0, 0, 0], rsel: 0, R0, aggr: 0.15 + rnd(G) * 0.6, bloc: null, inv: 0.1, rate: 0.06, infl: 0.02, ig: 0, debt: 0, al: [], nap: [], trade: [], nuc: sc.nukes ? c.nuc : 0, fat: 0, tpts: 0, ally0: [], cap: i, name: c.ko, big: 0 };
    if (!cs.alive) cs.pop = 0;
    G.cs.push(cs); G.terr.push(i);
  }
  // 진영·동맹
  for (const [bn, list] of Object.entries(sc.blocs || {})) for (const k of list) { const i = BY_I2[k]; if (i != null) G.cs[i].bloc = bn; }
  for (const grp of sc.alliances || []) { const ids = grp.map(k => BY_I2[k]).filter(x => x != null); for (const a of ids) for (const b of ids) if (a !== b && !G.cs[a].al.includes(b)) G.cs[a].al.push(b); }
  for (const [k, v] of Object.entries(sc.aggr || {})) { const i = BY_I2[k]; if (i != null) G.cs[i].aggr = v; }
  // 병력 편성
  for (let i = 0; i < N; i++) { const cs = G.cs[i]; if (!cs.alive) continue; const mil = DATA[i].mil * (sc.milBase ?? 1) * ((sc.milMult && sc.milMult[DATA[i].i2]) || 1); cs.pts = Math.max(0.6, mil * PTS_PER_M); cs.tpts = cs.pts; cs.target = cs.pts; makeUnits(G, i); }
  // 시나리오 초기 전쟁
  for (const [a, d] of sc.wars || []) { const A = BY_I2[a], D = BY_I2[d]; if (A != null && D != null) declareWar(G, A, D, true); }
  if (opt.player != null) { const p = G.cs[opt.player]; p.aggr = 0; p.R0 *= [2.5, 1.12, 0.95, 0.82][G.diff] || 1; }
  G.endDay = Math.round((NORMAL.on ? NORMAL.years : sc.years) * 365); if (opt.endless) { G.endless = true; G.endDay = 1e9; } else if (opt.challenge && CHALLENGE.years) G.endDay = Math.round(365 * CHALLENGE.years); if (opt.long) { G.long = true; G.endDay = 365 * 80; }
  if (opt.player != null) { G.rank0 = rankOf(G, opt.player); G.area0 = areaShare(G, opt.player); }
  note(G, `${sc.ko} 시나리오가 시작됐다.`, 'sys');
  return G;
}
const round2 = x => Math.round(x * 100) / 100;

function makeUnits(G, i) {
  const cs = G.cs[i], c = DATA[i], sc = SCEN[G.scenario]; const coastal = !LANDLOCKED.has(c.i2) && c.km2 > 0;
  const mix = [['inf', 0.42], ['armor', 0.2], ['art', 0.12], ['air', 0.14], ['naval', coastal ? 0.08 : 0], ['missile', sc.nukes || sc.missiles ? 0.03 : 0], ['sf', 0.01]];
  const nU = Math.max(1, Math.min(10, Math.round(Math.sqrt(cs.pts) / 2.4)));
  const tot = mix.reduce((s, x) => s + x[1], 0); let k = 0; const counts = {};
  for (let u = 0; u < nU; u++) { let r = rnd(G) * tot, t = 'inf'; for (const [tt, w] of mix) { r -= w; if (r <= 0) { t = tt; break; } } if (nU >= 6 && u < 2) t = u ? 'armor' : 'inf'; counts[t] = (counts[t] || 0) + 1; }
  if (nU === 1) { /* 소국: 보병 한 개 */ counts.inf = 1; for (const t of Object.keys(counts)) if (t !== 'inf') delete counts[t]; }
  const wsum = Object.entries(counts).reduce((s, [t, n]) => s + n * TYPES[t].cost, 0);
  for (const [t, n] of Object.entries(counts)) for (let j = 0; j < n; j++) {
    const sz = cs.pts * TYPES[t].cost / wsum; // 비용 가중으로 전력 배분
    spawn(G, i, t, sz);
  }
}
export function spawn(G, i, t, sz) {
  const cs = G.cs[i]; const n = G.U.filter(u => u.o === i && u.t === t).length + 1;
  const [x, y] = [DATA[i].ax + (rnd(G) - 0.5) * 6, DATA[i].ay + (rnd(G) - 0.5) * 6];
  const u = { id: G.uid++, o: i, h: i, t, n, sz: Math.max(0.2, sz), hp: 100, x, y, hx: x, hy: y, ord: null, cd: 0, xp: 0 };
  G.U.push(u); return u;
}
export function note(G, txt, kind, tid) { G.log.unshift({ day: G.day, txt, kind: kind || 'sys', tid }); if (G.log.length > 300) G.log.pop(); G.ev.push({ day: G.day, kind, tid, txt }); if (G.ev.length > 60) G.ev.shift(); }

// ---------- 조회 ----------
export const owner = (G, t) => G.terr[t];
export const empireOf = (G, o) => { const r = []; for (let t = 0; t < N; t++) if (G.terr[t] === o) r.push(t); return r; };
export const unitsOf = (G, o) => G.U.filter(u => u.o === o);
export const power = (G, o) => G.U.reduce((s, u) => s + (u.o === o ? u.sz * u.hp / 100 : 0), 0);
export function areaShare(G, o) { let a = 0; for (let t = 0; t < N; t++) if (G.terr[t] === o && playable(t)) a += DATA[t].km2; return a / TOTAL_KM2; }
export const atWar = (G, a, b) => G.W.some(w => (w.A.includes(a) && w.D.includes(b)) || (w.A.includes(b) && w.D.includes(a)));
export const warsOf = (G, a) => G.W.filter(w => w.A.includes(a) || w.D.includes(a));
export const isAllied = (G, a, b) => G.cs[a].al.includes(b);
export const inTruce = (G, a, b) => (G.truce[a < b ? a + ',' + b : b + ',' + a] || 0) > G.day;
export function rel(G, a, b) {
  if (a === b) return 100; const k = a < b ? a * 512 + b : b * 512 + a; const A = G.cs[a], B = G.cs[b];
  let base = (hash2(a, b) - 0.5) * 30;
  if (A.bloc && B.bloc) base += A.bloc === B.bloc ? 32 : (SCEN[G.scenario].rivals || []).some(r => (r[0] === A.bloc && r[1] === B.bloc) || (r[1] === A.bloc && r[0] === B.bloc)) ? -34 : -6;
  if (NB[a].includes(b)) base -= 6; if (A.al.includes(b)) base += 30; if (A.trade.includes(b)) base += 10;
  return Math.max(-100, Math.min(100, Math.round(base + (G.rel[k] || 0))));
}
export function addRel(G, a, b, d) { const k = a < b ? a * 512 + b : b * 512 + a; G.rel[k] = Math.max(-80, Math.min(80, (G.rel[k] || 0) + d)); }
export function reachKind(G, from, to) { // from, to: 영토 id
  if (NB[from].includes(to)) return 'land'; if (SEA[from].includes(to)) return 'sea'; return null;
}
// 한 나라(제국)의 영토가 해당 영토에 닿는지
export function borderTerrs(G, o, tid) { const r = []; for (const t of NB[tid]) if (G.terr[t] === o) r.push([t, 'land']); for (const t of SEA[tid]) if (G.terr[t] === o) r.push([t, 'sea']); return r; }
export const ROUTE = { on: true }; // 공략 경로 안내 UI (on:false로 끄기)
export function routeInfo(G, me, o) { // 내 나라 -> 목표국 최단 경유 경로(접경: 육지/바다)
  const adj = x => { const r = new Map(); for (let t = 0; t < N; t++) if (G.terr[t] === x) { for (const u of NB[t]) { const ow = G.terr[u]; if (ow !== x && !r.has(ow)) r.set(ow, 'land'); } for (const u of SEA[t]) { const ow = G.terr[u]; if (ow !== x && !r.has(ow)) r.set(ow, 'sea'); } } return r; };
  const prev = new Map([[me, null]]); let q = [me];
  while (q.length && !prev.has(o)) { const nq = []; for (const x of q) for (const [y, k] of adj(x)) if (!prev.has(y) && G.cs[y].alive) { prev.set(y, [x, k]); nq.push(y); } q = nq; }
  if (!prev.has(o)) return null;
  const path = []; let c = o; while (c !== me) { const [pv, k] = prev.get(c); path.unshift({ o: c, k }); c = pv; }
  return path; // [{o,k}] 첫 원소가 내 접경국, 마지막이 목표
}
export function routeText(G, me, o) {
  if (me == null || me === o) return null; const p = routeInfo(G, me, o); if (!p) return { direct: false, line: '경로 없음', why: '접경이 이어지지 않는다.' };
  const nm = x => G.cs[x].name; const stOf = x => atWar(G, me, x) ? '교전' : isAllied(G, me, x) ? '동맹' : (G.vas && G.vas[x] === me) ? '속국' : '중립';
  if (p.length === 1) return { direct: true, line: `직접 접경(${p[0].k === 'land' ? '육지' : '바다'})`, why: p[0].k === 'land' ? '지상군으로 바로 공격 가능.' : '해군·상륙으로 공격 가능.' };
  const mids = p.slice(0, -1); const first = mids[0];
  const line = [nm(me), ...p.map(x => nm(x.o))].join(' → ');
  let why = `접경하지 않음. 지상군은 ${nm(first.o)}(${stOf(first.o)})을 거쳐야 한다.`;
  const st = stOf(first.o); why += st === '동맹' || st === '속국' ? ' 통행 가능.' : st === '교전' ? ' 이미 교전 중이라 공격해 돌파할 수 있다.' : ' 선전포고하거나 동맹을 맺어야 통과한다.';
  why += ' 함대·항공·미사일은 사거리 안이면 직접 공격 가능.';
  return { direct: false, line, why, hops: p.length };
}
export const RES = { on: true, oilK: 0.0009, foodK: 0.0007, base: 0.35 }; // 자원·무역: 석유/식량 수급 (on:false로 끄기)
const OIL = 'SA RU IR IQ KW AE QA NG AO VE LY DZ KZ NO CA US BR MX OM GA CG GQ SS SD TM AZ ID MY CO EC'.split(' ');
const FOOD = 'US BR AR UA RU FR IN AU CA TH VN ID CN DE PL UY PY KZ TR ES MX NZ DK NL UG KE TZ ZM'.split(' ');
export const resProd = (i, r) => (r === 'oil' ? OIL : FOOD).includes(DATA[i].i2);
export function resSupply(G, i, r) { // 0~1: 내 수요 대비 확보율
  if (resProd(i, r)) return 1; const cs = G.cs[i]; let s = RES.base;
  const sanBy = []; for (const x of G.sanc) if (x[1] === i) sanBy.push(x[0]);
  let prodSan = 0; for (const x of sanBy) if (resProd(x, r)) prodSan++;
  if (sanBy.length >= 3 || prodSan >= 2) s = 0.15;
  for (const t of cs.trade) if (G.cs[t].alive && resProd(t, r) && !atWar(G, i, t) && !sanBy.includes(t)) s += 0.3;
  for (const a of cs.al) if (G.cs[a].alive && resProd(a, r) && !atWar(G, i, a)) s += 0.15;
  for (let t = 0; t < N; t++) if (G.terr[t] === i && false) s += 0;
  return Math.min(1, s);
}
export function resEffect(G, i, cs) {
  if (!RES.on) return; const so = resSupply(G, i, 'oil'), sf = resSupply(G, i, 'food');
  cs.gdp *= 1 - RES.oilK * (1 - so) * (atWar(G, i, i) ? 1 : 1); cs.stab -= 0.12 * (1 - sf); cs.pop *= 1 - 0.0004 * (1 - sf);
  let ex = 0; for (const t of cs.trade) if (G.cs[t].alive && !atWar(G, i, t)) { if (resProd(i, 'oil') && !resProd(t, 'oil')) ex++; if (resProd(i, 'food') && !resProd(t, 'food')) ex++; }
  if (ex) cs.gdp *= 1 + 0.0004 * Math.min(4, ex);
  cs.so = so; cs.sf = sf;
}
export function canReach(G, u, tid) {
  const T = TYPES[u.t]; const ux = u.x, uy = u.y; const ta = DATA[tid];
  const d = Math.hypot(ta.ax - ux, ta.ay - uy);
  if (T.ground) { // 지상군: 육지 인접 또는 해상 연결(상륙)
    for (const [t] of borderTerrs(G, u.o, tid)) return true; // 내 영토가 맞닿아 있음
    // 이미 점령한 영토 근처에 있으면 이어서 공격
    if (u.at != null && (NB[u.at].includes(tid) || SEA[u.at].includes(tid))) return true; if (ROUTEMOVE.on && ROUTEMOVE.thru && G.terr[tid] !== u.o && groundPath(G, u, tid) !== null) return true; return false;
  }
  return d <= T.range; // 공군·해군·미사일: 사거리
}

// ---------- 외교 ----------
export function acceptScore(G, kind, a, b) { // a가 b에게 제안
  const r = rel(G, a, b), A = G.cs[a], B = G.cs[b]; let s = r / 100;
  const common = A.al.filter(x => B.al.includes(x)).length * 0.1; s += common;
  if (kind === 'alliance') { s -= 0.25; if (A.bloc && A.bloc === B.bloc) s += 0.35; if (power(G, a) > power(G, b) * 3) s += 0.1; if (warsOf(G, b).length) s += 0.1; }
  if (kind === 'nap') { s += 0.1; s -= B.aggr * 0.4; }
  if (kind === 'trade') { s += 0.2; }
  if (kind === 'peace') { return null; }
  return s;
}
export const verdict = s => s == null ? '' : s > 0.35 ? '높음' : s > 0.05 ? '보통' : '낮음';
export function propose(G, kind, a, b) {
  const s = acceptScore(G, kind, a, b); const ok = s > 0.05 + (hash2(a + G.day, b) - 0.5) * 0.1 && !atWar(G, a, b);
  const A = G.cs[a], B = G.cs[b];
  if (!ok) { addRel(G, a, b, -2); return { ok: false, msg: `${iga(B.name)} 제안을 거절했다.` }; }
  if (kind === 'alliance') { if (!A.al.includes(b)) A.al.push(b); if (!B.al.includes(a)) B.al.push(a); addRel(G, a, b, 10); note(G, `${gwa(A.name)} ${iga(B.name)} 동맹을 맺었다.`, 'dipl'); }
  if (kind === 'nap') { A.nap.push({ id: b, until: G.day + 1825 }); B.nap.push({ id: a, until: G.day + 1825 }); addRel(G, a, b, 8); note(G, `${gwa(A.name)} ${iga(B.name)} 불가침 조약을 맺었다.`, 'dipl'); }
  if (kind === 'trade') { if (!A.trade.includes(b)) A.trade.push(b); if (!B.trade.includes(a)) B.trade.push(a); addRel(G, a, b, 6); note(G, `${gwa(A.name)} ${iga(B.name)} 무역 협정을 맺었다.`, 'dipl'); }
  return { ok: true, msg: `${iga(B.name)} 수락했다.` };
}
export function aid(G, a, b, amt) { const A = G.cs[a]; if (A.treasury < amt) return false; A.treasury -= amt; G.cs[b].treasury += amt * 0.8; addRel(G, a, b, Math.min(12, 2 + amt / Math.max(500, G.cs[b].R0) * 8)); return true; }

// ---------- 관계 개선 ----------
export const IMPROVE = {
  envoy: { ko: '특사 파견', cost: 0.15, cd: 45, rel: 3, desc: '외교 특사를 보내 대화 창구를 엽니다.' },
  gift: { ko: '선물·원조', cost: 0.3, cd: 30, rel: 4, desc: '국고를 나눠 줍니다. 상대 국고가 늘고 호감이 오릅니다.' },
  culture: { ko: '문화·인적 교류', cost: 0.25, cd: 90, rel: 4, desc: '유학·관광·문화 행사를 엽니다. 천천히 호감이 쌓입니다.' },
  summit: { ko: '정상회담', cost: 0.8, cd: 180, rel: 10, desc: '두 나라 정상이 직접 만납니다. 관계가 -50 이하면 응하지 않습니다.' },
  drill: { ko: '공동 군사훈련', cost: 1.2, cd: 365, rel: 8, desc: '동맹·불가침 상대나 관계 20 이상인 나라와 합니다. 양쪽 부대 경험이 오릅니다.' },
};
const cdKey = (k, a, b) => k + ':' + a + ',' + b;
export function improveInfo(G, a, b, kind) {
  const I = IMPROVE[kind], A = G.cs[a], B = G.cs[b]; const cost = Math.round(A.R0 * I.cost); const left = Math.max(0, ((G.cd || {})[cdKey(kind, a, b)] || 0) - G.day); let why = null;
  if (a === b || !B.alive || !A.alive) why = '대상이 아니다'; else if (atWar(G, a, b)) why = '교전 중에는 할 수 없다'; else if (left > 0) why = `쿨다운 ${left}일`; else if (A.treasury < cost) why = '국고가 부족하다';
  else if (kind === 'summit' && rel(G, a, b) <= -50) why = '관계가 너무 나빠 응하지 않는다'; else if (kind === 'drill' && !(isAllied(G, a, b) || napActive(G, a, b) || rel(G, a, b) >= 20)) why = '동맹·불가침이거나 관계 20 이상이어야 한다';
  return { cost, left, why };
}
export function improve(G, a, b, kind) {
  const I = IMPROVE[kind], inf = improveInfo(G, a, b, kind); if (inf.why) return { ok: false, msg: inf.why };
  const A = G.cs[a], B = G.cs[b]; A.treasury -= inf.cost; G.cd = G.cd || {}; G.cd[cdKey(kind, a, b)] = G.day + I.cd;
  let d = I.rel; if (kind === 'gift') B.treasury += inf.cost * 0.5; if (kind === 'summit') d += rel(G, a, b) > 20 ? 2 : 0;
  if (kind === 'drill') for (const u of G.U) if (u.o === a || u.o === b) u.xp = (u.xp || 0) + 1;
  addRel(G, a, b, d); if (kind === 'summit' || kind === 'drill') note(G, `${gwa(A.name)} ${iga(B.name)} ${I.ko}을 열었다.`, 'dipl');
  return { ok: true, msg: `${B.name}과의 관계가 좋아졌다. (+${d})`, d };
}
export function sanction(G, a, b) { if (!G.sanc.some(s => s[0] === a && s[1] === b)) G.sanc.push([a, b]); addRel(G, a, b, -12); note(G, `${iga(G.cs[a].name)} ${G.cs[b].name}에 제재를 시작했다.`, 'dipl'); }
export function liftSanction(G, a, b) { G.sanc = G.sanc.filter(s => !(s[0] === a && s[1] === b)); }
export function napActive(G, a, b) { return G.cs[a].nap.some(n => n.id === b && n.until > G.day); }
export const PROTECT = { cost: 10, cd: 180, minRel: 35, powMax: 0.6 }; // 보호령 편입: 비용(R0 배수), 쿨다운, 최소 관계, 상대 전력 상한(내 전력 대비)
export const vassalsOf = (G, a) => Object.keys(G.vas || {}).filter(b => G.vas[b] === a && G.cs[b].alive).map(Number);
export const influence = (G, a) => areaShare(G, a) + vassalsOf(G, a).reduce((s, v) => s + areaShare(G, v), 0);
export function protectInfo(G, a, b) {
  const A = G.cs[a], B = G.cs[b]; const cost = Math.round(A.R0 * PROTECT.cost); const left = Math.max(0, ((G.cd || {})['prot' + a] || 0) - G.day); let why = null;
  if (a === b || !A.alive || !B.alive) why = '대상이 아니다'; else if (G.vas && G.vas[b] != null) why = '이미 다른 나라의 보호령이다'; else if (G.vas && G.vas[a] != null) why = '속국은 보호령을 둘 수 없다'; else if (atWar(G, a, b)) why = '교전 중에는 할 수 없다';
  else if (left > 0) why = `쿨다운 ${left}일`; else if (rel(G, a, b) < PROTECT.minRel) why = `관계 ${PROTECT.minRel} 이상 필요 (현재 ${Math.round(rel(G, a, b))})`; else if (power(G, b) > power(G, a) * PROTECT.powMax) why = '상대 전력이 너무 강하다'; else if (A.treasury < cost) why = '국고가 부족하다';
  return { cost, left, why };
}
export function protect(G, a, b) {
  const inf = protectInfo(G, a, b); if (inf.why) return { ok: false, msg: inf.why };
  G.cs[a].treasury -= inf.cost; G.cd = G.cd || {}; G.cd['prot' + a] = G.day + PROTECT.cd; G.vas = G.vas || {}; G.vas[b] = a;
  if (!G.cs[a].al.includes(b)) G.cs[a].al.push(b); if (!G.cs[b].al.includes(a)) G.cs[b].al.push(a); addRel(G, a, b, 15);
  note(G, `${iga(G.cs[b].name)} ${G.cs[a].name}의 보호령이 되었다.`, 'dipl'); return { ok: true, msg: `${G.cs[b].name}을 보호령으로 편입했다.` };
}
export const PERS = { agg: { ko: '침략형', war: 1.6, dip: 0.7 }, def: { ko: '방어형', war: 0.4, dip: 1.3 }, mer: { ko: '상인형', war: 0.7, dip: 2 } }; // 나라 성향: 선전포고 배율, 외교 활발도
export const AIGOAL = { on: true, expandWar: 1.5, econWar: 0.55, secureWar: 0.35, econTrade: 2.5, secureAlly: 2 }; // AI 국가 목표: 팽창/경제/안보/블록 (on:false로 끄기)
const RKC = new WeakMap();
export const GOALS = { expand: '영토 팽창', econ: '경제 성장·무역', secure: '안보·동맹 확보', bloc: '진영 결속' };
export function goalOf(G, i) {
  const cs = G.cs[i]; if (i === G.player) return null; if (cs.goalY === Math.floor(G.day / 365)) return cs.goal;
  cs.goalY = Math.floor(G.day / 365); let rkc = RKC.get(G); if (!rkc || rkc.y !== cs.goalY) { rkc = { y: cs.goalY, m: new Map(ranking(G).map((r, k) => [r[0], k])) }; RKC.set(G, rkc); } const rk = rkc.m.get(i) ?? 999;
  cs.goal = cs.aggr > 0.5 && rk < 25 ? 'expand' : cs.aggr < 0.28 ? 'secure' : cs.bloc && rk < 40 ? 'bloc' : (rk > 20 && cs.aggr <= 0.5) ? 'econ' : (cs.aggr > 0.28 ? 'expand' : 'secure'); return cs.goal;
}
export const persOf = (G, i) => { const a = G.cs[i].aggr; const k = a > 0.5 ? 'agg' : a < 0.28 ? 'def' : 'mer'; return PERS[k]; };

export const EVO = { on: true, minRk0: 50, rank: [110, 70, 35, 15], ko: ['개발도상', '산업화', '신흥국', '지역 강국', '강대국'], rd: 0.2, indFloor: 0.1, nukeAt: 2, nukes: [0, 0, 1, 2, 3], deter: 0.35 }; // 약소국→강대국 진화 단계 (on:false로 끄기)
export const TRIBUTE = { on: true, k: 0.3 }; // 속국 공물·병력 흡수: 속국 월 수입의 k를 종주국 국고로, 속국 부대 일부를 종주국 군사력(pts)으로 (on:false로 끄기)
export const LONGSTAB = { on: true, warPen: 2, fatK: 5, occK: 5, occMax: 30, revoltMul: 0.25, fatCap: 1.2 }; // 장기전(20년 초과) 안정도 완화: 전쟁 피로·전시 페널티 감소, 점령 성과 보너스 (on:false로 끄기)
export const CONTAIN = { on: true, at: 0.15 }; // 패권 견제: 영향권이 at를 넘으면 세계가 경계 (on:false로 끄기)
export const DYN = { warMul: 2, warCapAdd: 2, revolt: true, base: 0.006, unrest: 0.03 }; // 세계 동적화 스위치: 점령지 반란·독립 (revolt:false로 끄기)
function secession(G) { // 점령지는 안정도가 낮을수록 반란으로 떨어져 나간다
  if (!DYN.revolt) return; const sc = SCEN[G.scenario];
  for (let t = 0; t < N; t++) {
    const o = G.terr[t]; if (o === t || !playable(t) || !G.cs[o].alive) continue; const O = G.cs[o];
    if (atWar(G, o, t) || (G.F || []).some(f => f.tid === t)) continue;
    const p = (DYN.base + Math.max(0, (55 - O.stab) / 55) * DYN.unrest) * (LONGSTAB.on && G.endDay > 365 * 20 ? LONGSTAB.revoltMul / (1 + Math.sqrt(DATA[t].km2 / 1e6)) * (0.4 + O.stab / 100) : 1); if (rnd(G) >= p) continue;
    const T = G.cs[t]; G.terr[t] = t; const pop = Math.min(O.pop * 0.5, DATA[t].pop * (sc.popMult || 1)); const gdp = O.pop > 0 ? O.gdp * pop / O.pop : 0;
    O.pop -= pop; O.gdp -= gdp * 0.95; O.stab -= (LONGSTAB.on && G.endDay > 365 * 20 ? 0.5 : 3);
    if (!T.alive) { T.alive = true; T.pop = pop; T.gdp = gdp; T.treasury = T.R0 * 2; T.stab = 55; T.al = []; T.nap = []; T.trade = []; T.pts = 0; T.target = 0; } else { T.pop += pop; T.gdp += gdp; }
    addRel(G, t, o, -30); G.truce[t < o ? t + ',' + o : o + ',' + t] = G.day + 365;
    note(G, `${iga(T.name)} ${O.name}에서 반란으로 독립했다.`, 'fall', t);
    for (const f of G.F.slice()) if (f.tid === t) G.F.splice(G.F.indexOf(f), 1);
  }
}
export const ECON = { on: true, invK: 0.04, catchExp: 0.35, rateMin: 0.01, rateMax: 0.15 }; // 경제 성장 시스템(투자·금리·인플레·부채). on:false면 기존 성장
function gpcOf(c) { return c.gdp / Math.max(1, c.pop); }
function evoStep(G, i, cs, isP) { // 경제 순위로 진화 단계 판정, 단계별 혜택(연구 가속·군수산업 하한·핵 억지)
  if (G.evoDay !== G.day) { G.evoDay = G.day; if (!G.gdpRk || G.day - (G.rkDay || 0) >= 30) { G.rkDay = G.day; const ord = G.cs.map((c, k) => [k, c.alive ? c.gdp : 0]).sort((a, b) => b[1] - a[1]); G.gdpRk = new Array(G.cs.length).fill(999); ord.forEach((x, r) => { G.gdpRk[x[0]] = r + 1; }); } }
  if (cs.rk0 == null) cs.rk0 = G.gdpRk[i]; if (cs.rk0 <= EVO.minRk0) return; // 시작 경제 순위가 낮은 나라(약소국)만 진화 혜택
  const rk = G.gdpRk[i]; let st = 0; for (let k = 0; k < EVO.rank.length; k++) if (rk <= EVO.rank[k]) st = k + 1;
  const old = cs.stage || 0; if (st > old) { cs.stage = st; if (isP || G.player == null) note(G, `${cs.name}이(가) '${EVO.ko[st]}' 단계로 올라섰다. (경제 ${rk}위)`, 'event'); if (st >= EVO.nukeAt && EVO.nukes[st] && !cs.evoNuc) { cs.evoNuc = 1; cs.nuc = (cs.nuc || 0) + EVO.nukes[st]; if (isP) note(G, `${cs.name}이(가) 핵 억지력을 갖췄다.`, 'event'); } else if (cs.evoNuc && EVO.nukes[st] > EVO.nukes[old]) cs.nuc = (cs.nuc || 0) + EVO.nukes[st] - EVO.nukes[old]; }
  if (cs.stage >= 2) cs.ind = Math.max(cs.ind || 0, EVO.indFloor * (cs.stage - 1));
  if (cs.stage >= 1) cs.rp[cs.rsel] += cs.R0 * 0.05 * EVO.rd * (cs.stage);
}
function econStep(G, i, cs, isP) { // 월별: 투자 효과(수확체감·지연), 금리/인플레, 부채 이자와 위기
  if (!ECON.on) return { mul: 1, add: 0 };
  if (G.gpcRef == null || G.day % 90 === 0) { let m = 0; for (const c of G.cs) if (c.alive && c.pop > 3e6) m = Math.max(m, gpcOf(c)); G.gpcRef = m; }
  const rel = Math.max(1, G.gpcRef / Math.max(1e-9, gpcOf(cs))); const catchup = Math.min(5, Math.pow(rel, ECON.catchExp));
  const R = cs.gdp / 12 * cs.tax; let inv = Math.max(0, Math.min(0.45, cs.inv)); const cost = R * inv * 0.6; if (cs.treasury < cost) inv = cs.treasury > 0 ? inv * cs.treasury / cost : 0; cs.treasury -= R * inv * 0.6; const iFrac = R * inv / Math.max(1, cs.gdp / 12); // 월 GDP 대비 투자율
  const stabF = Math.max(0, Math.min(1.2, (cs.stab - 30) / 50)); const raw = ECON.invK * iFrac * catchup * stabF;
  cs.ig = cs.ig * 0.9 + raw * 0.1; // 6~24개월 지연
  const rate = Math.max(ECON.rateMin, Math.min(ECON.rateMax, cs.rate)); const rateMul = Math.max(0.6, Math.min(1.3, 1 + (0.06 - rate) * 3));
  const annual = cs.ig * 12; const target = 0.02 + Math.max(0, 0.07 - rate) * 1.5 + Math.max(0, annual - 0.08) * 0.6; cs.infl += (target - cs.infl) * 0.08;
  let add = cs.ig * rateMul * (rel < 1.3 ? 0.35 + 0.65 * (rel - 1) / 0.3 : 1); // 선진국 수준에서는 투자 효과가 크게 줄어듦 (성장 폭주 방지) const over = Math.max(0, cs.infl - 0.06); add -= over * 0.05; if (over > 0.1) cs.stab -= 0.15;
  if (cs.debt > 0) { const interest = cs.debt * (rate + 0.02) / 12; cs.treasury -= interest; if (cs.debt > cs.gdp * 0.9 && rnd(G) < 0.1) { cs.gdp *= 0.9; cs.stab -= 15; cs.debt *= 0.5; note(G, `${cs.name}에서 부채 위기가 터졌다. 긴축과 경기 침체가 이어진다.`, 'event'); } }
  return { mul: rateMul > 1 ? 1 + (rateMul - 1) * 0.5 : rateMul, add };
}
export const gdpInfl = (G, a) => G.cs[a].gdp + vassalsOf(G, a).reduce((s, v) => s + G.cs[v].gdp, 0); // 영향권(본국+보호령) GDP
export function econRank(G, a) { const m = gdpInfl(G, a); let r = 1; for (let i = 0; i < N; i++) if (i !== a && G.cs[i].alive && !(G.vas && G.vas[i] === a) && gdpInfl(G, i) > m) r++; return r; }
export function borrow(G, a) { const c = G.cs[a]; if (!c.alive) return { ok: false, msg: '불가' }; if (c.debt > c.gdp * 0.6) return { ok: false, msg: '부채가 너무 많아 더 빌릴 수 없다.' }; const amt = c.R0 * 12; c.treasury += amt; c.debt += amt; return { ok: true, msg: `국채를 발행해 ${Math.round(amt)} 조달했다. 이자가 매달 나가고 부채가 GDP의 90%를 넘으면 위기가 터진다.` }; }
export function repay(G, a) { const c = G.cs[a]; const amt = Math.min(c.debt, c.treasury * 0.5); if (amt <= 0) return { ok: false, msg: '갚을 돈이 없다.' }; c.treasury -= amt; c.debt -= amt; return { ok: true, msg: '부채를 일부 갚았다.' }; }
export const COVERT = { // 첩보·비밀공작 (비용은 R0 배수, 쿨다운 일)
  split: { ko: '동맹 이간', desc: '공작 대상의 가장 강한 동맹국과의 동맹을 갈라놓는다.', cost: 3, cd: 60 },
  agit: { ko: '선동', desc: '공작 대상의 안정도를 크게 떨어뜨린다.', cost: 2, cd: 60 },
  sabo: { ko: '파괴 공작', desc: '공작 대상의 부대와 경제에 타격을 준다.', cost: 3, cd: 90 },
  fin: { ko: '금융 압박', desc: '공작 대상의 국고·통화를 흔들어 국고와 GDP를 깎고 인플레를 올린다. 같은 나라에 반복할수록 효과가 줄어든다.', cost: 4, cd: 120 },
  coup: { ko: '쿠데타 지원', desc: '안정도 35 미만인 나라에서만. 성공하면 친(親)정권이 들어서 내 보호령이 된다.', cost: 6, cd: 180 },
};
export const strongestAlly = (G, b, not) => { let best = null, bp = -1; for (const x of G.cs[b].al) { if (x === not || !G.cs[x].alive) continue; const p = power(G, x); if (p > bp) { bp = p; best = x; } } return best; };
export function covertInfo(G, a, b, kind) {
  const C = COVERT[kind], A = G.cs[a], B = G.cs[b]; const cost = Math.round(A.R0 * C.cost); const left = Math.max(0, ((G.cd || {})['cv' + kind + a + '_' + b] || 0) - G.day); let why = null;
  if (a === b || !A.alive || !B.alive) why = '대상이 아니다'; else if (left > 0) why = `쿨다운 ${left}일`; else if (A.treasury < cost) why = '국고가 부족하다';
  else if (kind === 'split' && strongestAlly(G, b, a) == null) why = '갈라놓을 동맹국이 없다'; else if (kind === 'coup' && B.stab >= 35) why = `안정도 35 미만이어야 한다 (현재 ${Math.round(B.stab)})`; else if (kind === 'coup' && G.vas && G.vas[b] != null) why = '이미 보호령이다'; else if (isAllied(G, a, b) && kind !== 'coup') why = '동맹국에게는 쓸 수 없다';
  const chance = Math.max(0.25, Math.min(0.8, 0.8 - B.stab / 200 - (kind === 'coup' ? 0.2 : 0) - (kind === 'split' ? 0.05 : 0)));
  return { cost, left, why, chance };
}
export function covert(G, a, b, kind) {
  const inf = covertInfo(G, a, b, kind); if (inf.why) return { ok: false, msg: inf.why };
  const A = G.cs[a], B = G.cs[b]; A.treasury -= inf.cost; G.cd = G.cd || {}; G.cd['cv' + kind + a + '_' + b] = G.day + COVERT[kind].cd;
  if (rnd(G) >= inf.chance) { const seen = rnd(G) < 0.6; if (seen) { addRel(G, a, b, -25); if (power(G, b) > power(G, a)) { A.gdp *= 0.995; A.stab -= 2; } for (const x of B.al) if (G.cs[x].alive) addRel(G, a, x, -6); note(G, `${iga(B.name)} ${A.name}의 공작원을 적발했다.`, 'dipl'); return { ok: false, msg: `${COVERT[kind].ko} 실패. 공작이 발각되어 ${B.name}과의 관계가 나빠졌다.` }; } return { ok: false, msg: `${COVERT[kind].ko} 실패. 들키지는 않았다.` }; }
  G.cvn = G.cvn || {}; const nk = b + kind, rep = G.cvn[nk] || 0; G.cvn[nk] = rep + 1; const dec = 1 / (1 + 0.6 * rep); // 반복할수록 효과 감소
  let msg = '';
  if (kind === 'fin') { B.treasury *= 1 - 0.25 * dec; B.gdp *= 1 - 0.015 * dec; B.infl = (B.infl || 0.02) + 0.02 * dec; msg = `${B.name}의 국고와 통화가 흔들렸다.`; }
  if (kind === 'split') { const x = strongestAlly(G, b, a); B.al = B.al.filter(k => k !== x); G.cs[x].al = G.cs[x].al.filter(k => k !== b); addRel(G, b, x, -40); msg = `${G.cs[b].name}와 ${G.cs[x].name}의 동맹을 갈라놓았다.`; note(G, `${gwa(B.name)} ${iga(G.cs[x].name)} 동맹이 이간책으로 깨졌다.`, 'dipl'); }
  if (kind === 'agit') { B.stab = Math.max(0, B.stab - 12 * dec); B.gdp *= 1 - 0.02 * dec; msg = `${B.name}의 안정도가 크게 흔들렸다.`; }
  if (kind === 'sabo') { for (const u of G.U) if (u.o === b) { const n = u.sz * (1 - 0.15 * dec); B.pts += n - u.sz; u.sz = n; } B.gdp *= 1 - 0.03 * dec; B.stab -= 3; msg = `${B.name}의 부대와 경제가 타격을 입었다.`; }
  if (kind === 'coup') { G.vas = G.vas || {}; G.vas[b] = a; if (!A.al.includes(b)) A.al.push(b); if (!B.al.includes(a)) B.al.push(a); for (const x of B.al.slice()) if (x !== a) { B.al = B.al.filter(k => k !== x); G.cs[x].al = G.cs[x].al.filter(k => k !== b); } B.stab = 50; addRel(G, a, b, 40); msg = `${B.name}에서 쿠데타가 성공해 친정권이 들어섰다.`; note(G, `${B.name}에서 쿠데타가 일어나 ${A.name}의 보호령이 되었다.`, 'fall', b); }
  return { ok: true, msg };
}
function vassalCheck(G) { for (const b of Object.keys(G.vas || {})) { const a = G.vas[b]; const bad = !G.cs[b].alive ? 'x' : !G.cs[a].alive || rel(G, a, +b) < 10 || G.cs[a].stab < 25 ? 'free' : null; if (bad) { delete G.vas[b]; if (bad === 'free') note(G, `${iga(G.cs[b].name)} ${G.cs[a].name}의 보호에서 벗어나 독립했다.`, 'dipl'); } else if (rnd(G) < 0.3) addRel(G, a, +b, 1); } }
function autoProtect(G, p) { // 강한 위임: 약한 이웃과 관계를 쌓아 보호령으로 편입
  const seen = new Set(); const me = G.cs[p]; if (G.vas && G.vas[p] != null) return; if (warsOf(G, p).length || me.treasury < me.R0 * PROTECT.cost * 1.5) return;
  const cand = []; for (const t of NB[p].concat(SEA[p])) { const o = G.terr[t]; if (o === p || seen.has(o) || !G.cs[o].alive) continue; seen.add(o); if (G.vas && G.vas[o] != null) continue; if (atWar(G, p, o) || power(G, o) > power(G, p) * PROTECT.powMax) continue; cand.push(o); }
  cand.sort((x, y) => areaShare(G, y) - areaShare(G, x));
  for (const o of cand) { for (const k of ['envoy', 'culture']) if (rel(G, p, o) < PROTECT.minRel + 5) improve(G, p, o, k); if (protect(G, p, o).ok) return; }
}
export function canDeclare(G, a, b) {
  if (a === b) return '자기 자신'; if (G.vas && (G.vas[b] === a || G.vas[a] === b)) return '속국 관계'; if (!G.cs[b].alive || !G.cs[a].alive) return '존재하지 않음';
  if (atWar(G, a, b)) return '이미 교전 중'; if (isAllied(G, a, b)) return '동맹국'; if (inTruce(G, a, b)) return '휴전 중';
  if (NOVICE.on && G.diff === 0 && b === G.player && a !== G.player && G.day < 365 * NOVICE.grace) return '입문 유예'; // 입문 난이도: 초기 유예기간 동안 AI는 플레이어에게 선전포고하지 않음
  return null;
}
export const neutral = (G, a, x) => napActive(G, a, x) || rel(G, a, x) >= 20;
export function warPreview(G, a, d) { const D = G.cs[d]; const all = D.al.filter(x => G.cs[x].alive && x !== a && !isAllied(G, a, x)); const al = all.filter(x => !neutral(G, a, x)), neu = all.filter(x => neutral(G, a, x)); const pw = al.reduce((s, x) => s + power(G, x), 0); return { neu, allies: al, allyPow: pw, foe: power(G, d), mine: power(G, a), myAllies: G.cs[a].al.filter(x => G.cs[x].alive && x !== d && !isAllied(G, d, x)) }; }
export function declareWar(G, a, d, silent) { // a, d: 나라(소유자) id
  const A = G.cs[a], D = G.cs[d]; const brk = napActive(G, a, d);
  if (brk) { A.nap = A.nap.filter(n => n.id !== d); D.nap = D.nap.filter(n => n.id !== a); for (let i = 0; i < N; i++) if (G.cs[i].alive && i !== a) addRel(G, a, i, -6); A.stab -= 6; }
  const w = { id: G.wid++, A: [a], D: [d], start: G.day, atk: a, def: d, ex: 0, init: [] };
  // 동맹 참전
  for (const x of D.al) if (G.cs[x].alive && x !== a && !isAllied(G, a, x) && !(PEACEK.on && inTruce(G, x, a)) && rnd(G) < (ALLYDEF.on ? (neutral(G, a, x) ? 0.35 : 0.85) : (neutral(G, a, x) ? 0.2 : 0.6)) && !atWar(G, x, a)) { w.D.push(x); if (ALLYDEF.on && x !== d) note(G, `${iga(G.cs[x].name)} 동맹 방위 조약에 따라 ${G.cs[d].name} 편에 참전했다.`, 'war'); }
  for (const x of A.al) if (G.cs[x].alive && x !== d && !w.D.includes(x) && !isAllied(G, d, x) && !(PEACEK.on && inTruce(G, x, d)) && rnd(G) < (silent ? 0.9 : 0.18) && rel(G, x, d) < 15 && !atWar(G, x, d)) { w.A.push(x); }
  G.W.push(w); G.stats.wars++;
  for (const x of w.D) for (const y of w.A) addRel(G, x, y, -25);
  if (!silent || true) note(G, `${iga(A.name)} ${D.name}에 선전포고했다.${w.A.length > 1 || w.D.length > 1 ? ` (참전: ${[...w.A.slice(1), ...w.D.slice(1)].map(i => G.cs[i].name).join(', ')})` : ''}`, 'war', empireOf(G, d)[0]);
  return w;
}
export function peace(G, w, how) { // 종전
  G.W = G.W.filter(x => x !== w);
  for (const x of w.A) for (const y of w.D) { const k = x < y ? x + ',' + y : y + ',' + x; G.truce[k] = G.day + 540; }
  for (const f of G.F.slice()) if (f.w === w.id) G.F.splice(G.F.indexOf(f), 1);
  for (const u of G.U) if (u.ord && u.ord.tid != null && !G.W.some(ww => isHostile(G, u.o, G.terr[u.ord.tid], ww))) { if (u.ord.k === 'attack') { u.ord = { k: 'move', tid: u.h }; } }
  note(G, `${gwa(G.cs[w.atk].name)} ${G.cs[w.def].name}의 전쟁이 ${how || '휴전으로'} 끝났다.`, 'peace');
}
export const PSEP = { on: true }; // 참전국과의 개별 휴전: 주 교전국 전쟁은 계속(끄면 예전처럼 전쟁 전체 종료)
export function peaceWith(G, w, me, foe) {
  const lead = x => w.A[0] === x || w.D[0] === x;
  if (!PSEP.on || (lead(me) && lead(foe))) { peace(G, w); return true; }
  const out = lead(me) ? foe : me; // 빠지는 쪽: 참전국
  const mySide = w.A.includes(out) ? w.A : w.D, other = mySide === w.A ? w.D : w.A;
  w.A = w.A.filter(x => x !== out); w.D = w.D.filter(x => x !== out);
  for (const y of other) { const k = out < y ? out + ',' + y : y + ',' + out; G.truce[k] = G.day + 540; }
  for (const u of G.U) if (u.ord && u.ord.tid != null && u.ord.k === 'attack' && !G.W.some(ww => isHostile(G, u.o, G.terr[u.ord.tid], ww))) u.ord = { k: 'move', tid: u.h };
  note(G, `${gwa(G.cs[out].name)} ${G.cs[other[0]].name}의 휴전이 성립했다. (${G.cs[w.atk].name} 전쟁은 계속)`, 'peace');
  return false;
}
const isHostile = (G, a, b, w) => (w.A.includes(a) && w.D.includes(b)) || (w.A.includes(b) && w.D.includes(a));
// 휴전 제안: 수락 여부
export function ceasefireVerdict(G, w, me) {
  const mine = w.A.includes(me) ? w.A : w.D, their = mine === w.A ? w.D : w.A;
  const pm = mine.reduce((s, x) => s + power(G, x), 0), pt = their.reduce((s, x) => s + power(G, x), 0);
  const days = G.day - w.start; let s = 0.15 + (pm / (pt + 0.01) < 0.7 ? 0.4 : pm / (pt + 0.01) > 1.5 ? -0.35 : 0) + Math.min(0.4, days / 365 * 0.3) + w.ex * 0.5;
  for (const x of their) s += G.cs[x].fat * 0.4;
  return s;
}

// ---------- 명령 ----------
export function order(G, u, k, tid) {
  if (k === 'move') {
    const ow = G.terr[tid]; if (ow !== u.o && !isAllied(G, u.o, ow)) return atWar(G, u.o, ow) ? `${gwa(G.cs[ow].name)} 교전 중이다. 공격 명령으로 진입해야 한다.` : `${iga(G.cs[ow].name)} 통행을 허락하지 않는다. 선전포고하거나 동맹을 맺어야 들어갈 수 있다.`;
    u.ord = { k: 'move', tid }; u.at = null; return null;
  }
  const o = G.terr[tid]; if (o === u.o) { u.ord = { k: 'move', tid }; return null; }
  if (!atWar(G, u.o, o)) return `${gwa(G.cs[o].name)} 교전 중이 아니다. 먼저 선전포고가 필요하다.`;
  if (!canReach(G, u, tid)) { const rt = ROUTE.on && TYPES[u.t].ground ? routeText(G, u.o, o) : null; return TYPES[u.t].ground ? '지상군은 맞닿은 영토나 바다 건너 인접 영토만 공격할 수 있다.' + (rt && !rt.direct ? ` 경로: ${rt.line}` : '') : '사거리 밖이다.'; }
  if (ROUTEMOVE.on && TYPES[u.t].ground && G.player === u.o && !G.deleg && groundPath(G, u, tid) === null) return `경유할 수 있는 길이 없다. 중간 나라(중립)를 지나야 한다. 공략 경로를 확인하라.`;
  u.ord = { k: 'attack', tid }; return null;
}
export function recruit(G, o, t, sz) {
  const cs = G.cs[o]; const cost = Math.round(sz * TYPES[t].cost * 120 * (1 - cs.tech[0] * 0.03)); if (cs.treasury < cost) return { ok: false, cost };
  if (SCEN[G.scenario].noType && SCEN[G.scenario].noType.includes(t)) return { ok: false, cost, msg: '이 시대에는 편성할 수 없다.' };
  cs.treasury -= cost; const u = spawn(G, o, t, sz); u.hp = 70; cs.pts += sz; cs.target += sz * 0.9; return { ok: true, cost, u };
}
export function researchSel(G, o, i) { G.cs[o].rsel = i; }
export function nuke(G, a, tid) { // 핵 공격
  const A = G.cs[a]; if (A.nuc <= 0) return '핵무기가 없다.'; const o = G.terr[tid]; if (!atWar(G, a, o)) return '교전 중인 상대만 공격할 수 있다.';
  A.nuc--; G.nukes++; const D = G.cs[o]; D.gdp *= 0.8; D.pop *= 0.88; D.stab -= 25;
  for (const u of G.U) if (u.o === o && Math.hypot(u.x - DATA[tid].ax, u.y - DATA[tid].ay) < 60) { u.hp -= 70; }
  for (let i = 0; i < N; i++) if (G.cs[i].alive && i !== a) { addRel(G, a, i, -25); }
  for (const f of G.F) if (f.tid === tid) f.prog = Math.min(1, f.prog + 0.4);
  note(G, `☢ ${iga(A.name)} ${DATA[tid].ko}에 핵 공격을 감행했다!`, 'nuke', tid);
  if (G.nukes >= 4) endGame(G, 'nuclear');
  return null;
}

// ---------- 하루 진행 ----------
export const TIMING_KO = { good: '적기', normal: '보통', risk: '위험', war: '교전 중', none: '-' };
export function timing(G, a, d) { // 침공 적기 판정
  if (atWar(G, a, d)) return { level: 'war', ratio: 0, why: ['이미 교전 중'] };
  const w = warPreview(G, a, d); const A = G.cs[a], D = G.cs[d]; const why = [];
  const foe = (w.foe + w.allyPow * 0.6 + w.neu.reduce((s, x) => s + power(G, x), 0) * 0.2) * (G.player === a ? DIFF_MUL[G.diff] || 1 : 1);
  let r = w.mine / Math.max(0.5, foe);
  if (D.stab < 50) { r *= 1 + (50 - D.stab) / 200; why.push(`공략국 안정도 ${Math.round(D.stab)}`); }
  if (warsOf(G, d).length) { r *= 1.25; why.push('공략국이 다른 나라와 교전 중'); }
  if (warsOf(G, a).length) { r *= 0.5; why.push('내가 이미 교전 중'); }
  if (!NB[a].some(t => G.terr[t] === d)) { r *= 0.8; why.push('바다 건너 침공'); }
  if (EVO.on && D.evoNuc) { r *= EVO.deter; why.push('핵 억지력 보유국'); }
  const level = r >= 2.5 ? 'good' : r >= 1.5 ? 'normal' : 'risk';
  return { level, ratio: r, mine: w.mine, foe, why, allies: w.allies.length, neu: w.neu.length };
}
export function pickAutoTarget(G, i) { // 공략국 미지정: 가장 유망한 이웃을 스스로 고른다
  let best = null, bs = -1; const seen = new Set();
  for (const t of NB[i].concat(SEA[i])) { const o = G.terr[t]; if (o === i || seen.has(o) || !G.cs[o].alive || isAllied(G, i, o) || inTruce(G, i, o) || napActive(G, i, o)) continue; seen.add(o); if (G.cs[o].al.includes(i)) continue; const x = timing(G, i, o); const v = x.ratio * (1 + Math.log10(1 + DATA[o].pop / 1e6) * 0.3 + Math.sqrt(DATA[o].km2 / 1e5) * 0.2); if (v > bs) { bs = v; best = o; } }
  if (best == null && AUTOREACH.on) { // 이웃이 모두 동맹·휴전이면, 동맹·속국 영토 너머(2차 접경)로 시야를 넓힌다
    const base = new Set(); for (let t = 0; t < N; t++) { const ow = G.terr[t]; if (ow === i || (ow !== i && isAllied(G, i, ow)) || (G.vas && G.vas[ow] === i)) base.add(t); }
    const cand = new Set(); for (const t of base) for (const u of NB[t].concat(SEA[t])) cand.add(u);
    for (const t of cand) { const o = G.terr[t]; if (o === i || seen.has(o) || !G.cs[o].alive || isAllied(G, i, o) || inTruce(G, i, o) || napActive(G, i, o)) continue; seen.add(o); if (G.cs[o].al.includes(i)) continue; const x = timing(G, i, o); const v = x.ratio * (1 + Math.log10(1 + DATA[o].pop / 1e6) * 0.3 + Math.sqrt(DATA[o].km2 / 1e5) * 0.2); if (v > bs) { bs = v; best = o; } }
  }
  return best;
}
export const NOVICE = { on: true, grace: 20 }; // 입문 보호: 유예 년수 (on:false로 끄기)
export const WEAKFIRST = { on: true, untilStage: 3 }; // 약소국 육성 우선 (on:false로 끄기)
export const RETREAT = { on: true, hp: 25 }; // 플레이어 부대 자동 후퇴 (on:false로 끄기)
export const PEACEK = { on: true, minDay: 180, cd: 150, lose: 0.5, ex: 0.5 }; // 플레이어가 공격한 전쟁: AI의 휴전 제안은 180일 이후, 상대가 정말 열세일 때만, 150일 간격 (on:false로 끄기)
function peaceWant(G, w, i, myp, th, dur, cs) {
  const target = G.player != null && i !== G.player && ((w.A.includes(G.player) && w.D.includes(i)) || (PEACEK.on && w.D.includes(G.player) && w.A.includes(i) && false));
  if (PEACEK.on && target) return dur > PEACEK.minDay && (myp < th * PEACEK.lose || w.ex > PEACEK.ex) && G.day - (w.offerDay ?? -9999) >= PEACEK.cd;
  return dur > 60 && G.day - (w.offerDay ?? -9999) >= (PEACEK.on ? 90 : 0) && (myp < th * 0.6 || cs.fat > 0.6 || w.ex > 0.35 || rnd(G) < 0.02);
}
export const AUTOECON = { on: true, max: 0.4 }; // 강한 위임의 자동 투자·금리 (on:false로 끄기)
export const AUTOREACH = { on: true }; // 위임 AI 시야 확장 (on:false로 끄기)
export const tgtOf = G => { const T = G.tgt; return T != null && G.cs[T] && G.cs[T].alive ? T : (G.autoT != null && G.cs[G.autoT] && G.cs[G.autoT].alive ? G.autoT : null); };
function aiTarget(G, i) { // 강한 전권: 공략국 주변 외교
  if (G.tgt == null || !G.cs[G.tgt] || !G.cs[G.tgt].alive) { if (G.stance === 'peace') return; if (G.day % 60 === 0 || G.autoT == null || !G.cs[G.autoT].alive) G.autoT = pickAutoTarget(G, i); if (G.autoT == null) return; if (G.tgtSince == null || G.tgt != null) G.tgtSince = G.day; }
  const cs = G.cs[i], T = G.tgt != null && G.cs[G.tgt] && G.cs[G.tgt].alive ? G.tgt : G.autoT, st = G.stance || 'bal'; const mul = { peace: 0.6, bal: 1.5, war: 2, total: 0 }[st] || 0;
  if (mul && !atWar(G, i, T) && rnd(G) < 0.1 * mul && cs.treasury > cs.R0 * 1.5) {
    const circle = new Set(G.cs[T].al.concat(NB[T], SEA[T])); circle.delete(i); circle.delete(T);
    const cand = [...circle].filter(x => G.cs[x].alive && !atWar(G, i, x) && rel(G, i, x) < 40 && rel(G, i, x) > -60);
    cand.sort((p, q) => (G.cs[T].al.includes(p) ? -1e4 : 0) + rel(G, i, p) - (G.cs[T].al.includes(q) ? -1e4 : 0) - rel(G, i, q));
    for (const x of cand) { let did = false; for (const k of ['envoy', 'culture', 'summit', 'gift']) { if (k === 'gift' && cs.treasury < cs.R0 * 12) continue; if (cs.treasury > cs.R0 * (did ? 6 : 1.5) && improve(G, i, x, k).ok) { did = true; } } if (rel(G, i, x) >= 12 && !napActive(G, i, x) && !isAllied(G, i, x)) propose(G, 'nap', i, x); if (did) break; }
  }
  if (!atWar(G, i, T) && !canDeclare(G, i, T) && G.day % 30 === 0 && G.stance !== 'peace') { const t0 = timing(G, i, T); if (t0.level === 'risk' && t0.allies > 0 && !warsOf(G, i).length) { if (covertInfo(G, i, T, 'split').why == null) covert(G, i, T, 'split'); else if (G.cs[T].stab < 34 && covertInfo(G, i, T, 'coup').why == null) covert(G, i, T, 'coup'); } }
  { const yrs = Math.max(0, (G.day - (G.tgtSince || 0)) / 365); const thr = ({ bal: 3.2, war: 2.8, total: 2.4 }[st] || 0) * Math.max(0.8, 1 - 0.05 * yrs);
    if (thr && warsOf(G, i).length < 3 && !canDeclare(G, i, T) && rnd(G) < 0.5) { const t = timing(G, i, T); if (t.ratio >= Math.max(thr, 2) && t.level !== "risk") declareWar(G, i, T); }
    if (G.day - (G.tgtSince || 0) >= 60 && G.day - (G.tgtNote || -9999) > 365 && !warsOf(G, i).length) { const t = timing(G, i, T); if (t.ratio < 0.6) { G.tgtNote = G.day; let best = null, bs = 0; for (const x of NB[i].concat(SEA[i])) { const o = G.terr[x]; if (o === i || o === T || !G.cs[o].alive || canDeclare(G, i, o)) continue; const r = timing(G, i, o).ratio; if (r > bs) { bs = r; best = o; } } note(G, `공략 보류: ${G.cs[T].name}은 동맹국 전력까지 합치면 너무 크다. 첩보 공작(동맹 이간)으로 동맹을 갈라놓거나 전력을 더 키워야 한다.` + (best != null && bs >= 1.8 ? ` 대안 공략국 추천: ${G.cs[best].name}(전력비 ${bs.toFixed(1)}배).` : ' 외교·증강을 계속한다.'), 'sys'); } } }
}
export function step(G) {
  if (G.over) return; G.day++;
  moveUnits(G); fronts(G);
  if (G.day % 5 === 0) aiMilitary(G);
  if (G.day % 30 === 0) monthly(G);
  if (G.day % 15 === 0) hist(G);
  runEvents(G);
  checkEnd(G);
}
export const ROUTEMOVE = { on: true, borders: true, anchors: false, rng: true, gnd: true, spd: 1.3, thru: true, strict: true, grid: true, gridRescue: true, sea: true, seaSlow: 1, seaCost: 2.5 }; // 지상군 이동: 접경 경로(통과 가능한 영토)를 따라 이동 (on:false로 끄기)
export const passable = (G, o, ow) => ow === o || isAllied(G, o, ow) || (G.vas && (G.vas[ow] === o || G.vas[o] === ow));
const GPC = new WeakMap();
export function groundPath(G, u, tid) { const ck = (G.deleg ? 'd' : 'm') + u.o + ':' + (u.cur != null ? u.cur : (u.at != null ? u.at : u.h)) + ':' + tid; let c = GPC.get(G); const per = G.day >> 3; if (!c || c.per !== per) { c = { per, m: new Map() }; GPC.set(G, c); } if (c.m.has(ck)) return c.m.get(ck); const r = groundPath0(G, u, tid); c.m.set(ck, r); return r; }

// ---- 격자 경로 (ROUTEMOVE.grid): 지도를 5px 칸으로 나눠 육지/바다를 실제로 피해 길을 찾는다
const GW = GRIDJ.w, GH = GRIDJ.h, GCS = GRIDJ.cs; const GRID = new Int16Array(GW * GH); { let p = 0; for (let i = 0; i < GRIDJ.rle.length; i += 2) { GRID.fill(GRIDJ.rle[i], p, p + GRIDJ.rle[i + 1]); p += GRIDJ.rle[i + 1]; } }
const gcell = (x, y) => Math.min(GH - 1, Math.max(0, Math.floor(y / GCS))) * GW + Math.min(GW - 1, Math.max(0, Math.floor(x / GCS)));
export const gridAt = (x, y) => GRID[gcell(x, y)];
function gridAstar(sx, sy, gx, gy, ok, goalTest) { // ok(cellCountry)->bool. 8방향 A*. 반환: 칸 인덱스 배열 또는 null
  const s = gcell(sx, sy), g = gcell(gx, gy); const N = GW * GH; const gs = new Float32Array(N).fill(1e9), pv = new Int32Array(N).fill(-1), cl = new Uint8Array(N);
  const hp = [[0, s]]; gs[s] = 0; const hx = c => Math.hypot((c % GW) - (g % GW), ((c / GW) | 0) - ((g / GW) | 0));
  const push = (e) => { hp.push(e); let i = hp.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (hp[p][0] <= hp[i][0]) break; [hp[p], hp[i]] = [hp[i], hp[p]]; i = p; } };
  const pop = () => { const t = hp[0], l = hp.pop(); if (hp.length) { hp[0] = l; let i = 0; for (;;) { let a = 2 * i + 1, b = a + 1, m = i; if (a < hp.length && hp[a][0] < hp[m][0]) m = a; if (b < hp.length && hp[b][0] < hp[m][0]) m = b; if (m === i) break; [hp[m], hp[i]] = [hp[i], hp[m]]; i = m; } } return t; };
  let end = -1, it = 0; const sxc = s % GW, syc = (s / GW) | 0;
  while (hp.length && it++ < 60000) { const [, c] = pop(); if (cl[c]) continue; cl[c] = 1; if (c === g || (goalTest && c !== s && goalTest(c))) { end = c; break; }
    const cx = c % GW, cy = (c / GW) | 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const nx = cx + dx, ny = cy + dy; if (nx < 0 || nx >= GW || ny < 0 || ny >= GH) continue; const n = ny * GW + nx; if (cl[n]) continue; const m = (n === g || (Math.abs(nx - sxc) < 4 && Math.abs(ny - syc) < 4)) ? 1 : ok(GRID[n], n); if (!m) continue; if (dx && dy && (!ok(GRID[cy * GW + nx], 0) || !ok(GRID[ny * GW + cx], 0))) continue; const ng = gs[c] + (dx && dy ? 1.414 : 1) * (m === true ? 1 : m); if (ng < gs[n]) { gs[n] = ng; pv[n] = c; push([ng + hx(n), n]); } } }
  if (end < 0) return null; const out = []; for (let c = end; c !== -1; c = pv[c]) out.push(c); return out.reverse();
}
function gridWaypoints(cells, ok, sx, sy, ex, ey) { // 칸 경로를 직선 가능 구간으로 합쳐 꼭짓점만 남김
  const pts = cells.map(c => [(c % GW) * GCS + GCS / 2, ((c / GW) | 0) * GCS + GCS / 2]); pts[0] = [sx, sy]; pts[pts.length - 1] = [ex, ey];
  const clear = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / (GCS * 0.5)); for (let i = 1; i < n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; if (!ok(GRID[gcell(x, y)], 0)) return false; } return true; };
  const res = [pts[0]]; let i = 0; while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !clear(pts[i], pts[j])) j--; res.push(pts[j]); i = j; } return res;
}
function gridGround(G, u, tid, start, strictOnly) {
  const ex = DATA[tid].ax, ey = DATA[tid].ay; let cells = null, ok = null;
  for (const pen of strictOnly ? [0] : [0, 7]) { // 1차: 통과 가능한 영토만. 2차: 국경이 이어진 곳(인접 규칙)을 위해 좁은 중립 땅을 비싼 비용으로 허용
    ok = (c) => c >= 0 ? ((c === tid || passable(G, u.o, G.terr[c])) && G.cs[G.terr[c]].alive ? true : (pen ? pen : false)) : false;
    cells = gridAstar(u.x, u.y, ex, ey, ok, (c) => GRID[c] === tid); if (cells) break; }
  if (!cells) return null;
  const okS = (c) => ok(c) === true; const lc = cells[cells.length - 1]; const pts = gridWaypoints(cells, okS, u.x, u.y, (lc % GW) * GCS + GCS / 2, ((lc / GW) | 0) * GCS + GCS / 2); pts.push([ex, ey]); if (pts.length < 2) return null;
  const out = [{ t: start, x: u.x, y: u.y, sea: false }]; pts.slice(1).forEach((p, i) => { const c = GRID[gcell(p[0], p[1])]; out.push({ t: i === pts.length - 2 ? tid : (c >= 0 ? c : start), x: p[0], y: p[1], sea: false }); }); return out;
}
export function seaPath(G, u, tid, rangePx) {
  const ex = DATA[tid].ax, ey = DATA[tid].ay; const ok = (c) => c === -1; const tc = (c) => GRID[c] === tid;
  const goalTest = (c) => { if (tc(c)) return true; const x = (c % GW) * GCS + GCS / 2, y = ((c / GW) | 0) * GCS + GCS / 2; return Math.hypot(x - ex, y - ey) <= rangePx * 0.85; };
  const cells = gridAstar(u.x, u.y, ex, ey, (c) => c === -1 || c === tid, goalTest); if (!cells) return null;
  const okw = (c) => c === -1 || c === tid; const last = cells[cells.length - 1]; const lx = (last % GW) * GCS + GCS / 2, ly = ((last / GW) | 0) * GCS + GCS / 2;
  const pts = gridWaypoints(cells, okw, u.x, u.y, lx, ly); return pts.slice(1).map(p => ({ t: u.cur != null ? u.cur : u.h, x: p[0], y: p[1], sea: true }));
}
function groundPath0(G, u, tid) {
  const start = u.cur != null ? u.cur : (u.at != null ? u.at : u.h); if (start === tid) return [];
  const dist = new Map([[start, 0]]), prev = new Map(), done = new Set(); const q = [start];
  while (q.length) { let bi = 0; for (let k = 1; k < q.length; k++) if (dist.get(q[k]) < dist.get(q[bi])) bi = k; const a = q.splice(bi, 1)[0]; if (done.has(a)) continue; done.add(a); if (a === tid) break;
    for (const [list, sea] of [[NB[a], false], [SEA[a], true]]) for (const b of list) { if (b !== tid && !passable(G, u.o, G.terr[b])) continue; if (!G.cs[G.terr[b]].alive) continue; const c = dist.get(a) + Math.hypot(DATA[a].ax - DATA[b].ax, DATA[a].ay - DATA[b].ay) * (sea ? ROUTEMOVE.seaCost : 1) + 1; if (!dist.has(b) || c < dist.get(b)) { dist.set(b, c); prev.set(b, [a, sea]); q.push(b); } } }
  if (!prev.has(tid)) return ROUTEMOVE.grid && ROUTEMOVE.gridRescue ? gridGround(G, u, tid, start, true) : null; if (ROUTEMOVE.grid) { const gp = gridGround(G, u, tid, start); if (gp) return gp; } const hops = []; let c = tid; while (c !== start) { const [pv, sea] = prev.get(c); hops.unshift([pv, c, sea]); c = pv; }
  const path = [];
  for (const [x, y, sea] of hops) { const k = (x < y ? x + ',' + y : y + ',' + x) + (sea ? 's' : ''); const b = ROUTEMOVE.borders && u.o === G.player && !G.deleg ? BORDERS[k] : null; // 직접 지휘 부대만 국경 통과점 경로(AI·위임은 영토 중심점 경유, 균형 보호)
    if (b) { const ex = x < y ? [b[0], b[1]] : [b[2], b[3]], en = x < y ? [b[2], b[3]] : [b[0], b[1]]; path.push({ t: x, x: ex[0], y: ex[1], sea: false }); path.push({ t: y, x: en[0], y: en[1], sea }); }
    if (y !== tid && (!b || ROUTEMOVE.anchors)) path.push({ t: y, x: DATA[y].ax, y: DATA[y].ay, sea: false }); }
  path.push({ t: tid, x: DATA[tid].ax, y: DATA[tid].ay, sea: false }); return path.length > 1 ? path : [];
}
function moveUnits(G) {
  for (const u of G.U) {
    const T = TYPES[u.t];
    if (u.ord) {
      if (RETREAT.on && u.ord.k === 'attack' && u.hp < RETREAT.hp && u.o === G.player && G.deleg !== 'auto') { u.ord = null; u.arrived = false; note(G, `${unitName(u)}이(가) 손실이 커서 후퇴한다. (체력 ${Math.round(u.hp)}%)`, 'sys'); continue; } // 파괴되기 전 자동 후퇴
      const ta = DATA[u.ord.tid]; let tx = ta.ax, ty = ta.ay; if (u.ord.k === 'move' && u.ord.tid === u.h) { tx = u.hx; ty = u.hy; }
      let wsea = false;
      if (ROUTEMOVE.on && ROUTEMOVE.gnd && T.ground) {
        const key = u.ord.k + u.ord.tid; if (u.pk !== key) { const gp = groundPath(G, u, u.ord.tid); if (gp === null && u.ord.k === 'attack' && ROUTEMOVE.strict) { G._cx = (G._cx || 0) + 1; if (u.o === G.player) G._cp = (G._cp || 0) + 1; u.ord = null; u.arrived = false; u.pk = null; u.path = null; continue; } u.pk = key; u.path = (gp || []).slice(); }
        if (u.path && u.path.length > 1) { const wp = u.path[0]; tx = wp.x; ty = wp.y; wsea = wp.sea; const dd = Math.hypot(tx - u.x, ty - u.y); const sp0 = T.spd * ROUTEMOVE.spd * (wsea ? ROUTEMOVE.seaSlow : 1) * (1 + G.cs[u.o].tech[0] * 0.04) * (u.hp < 40 ? 0.6 : 1); if (dd <= sp0) { u.x = tx; u.y = ty; u.cur = wp.t; u.path.shift(); } else { u.x += (tx - u.x) / dd * sp0; u.y += (ty - u.y) / dd * sp0; } u.arrived = false; continue; }
      } else if (ROUTEMOVE.on && ROUTEMOVE.sea && T.sea) { // 함대: 바다 칸으로만 이동
        const dr0 = Math.hypot(tx - u.x, ty - u.y); if (u.ord.k === 'attack' && dr0 <= T.range * (ROUTEMOVE.rng ? 1 : 0.7)) { u.arrived = true; u.path = null; u.pk = null; continue; }
        const key = u.ord.k + u.ord.tid; if (u.pk !== key) { const sp = seaPath(G, u, u.ord.tid, T.range); u.pk = key; u.path = sp; if (sp === null && u.ord.k === 'attack' && ROUTEMOVE.strict) { G._cx = (G._cx || 0) + 1; if (u.o === G.player) G._cp = (G._cp || 0) + 1; u.ord = null; u.arrived = false; u.pk = null; u.path = null; continue; } }
        if (u.path && u.path.length) { const wp = u.path[0]; const dd = Math.hypot(wp.x - u.x, wp.y - u.y); const sp0 = T.spd * (1 + G.cs[u.o].tech[1] * 0.04) * (u.hp < 40 ? 0.6 : 1); if (dd <= sp0) { u.x = wp.x; u.y = wp.y; u.path.shift(); } else { u.x += (wp.x - u.x) / dd * sp0; u.y += (wp.y - u.y) / dd * sp0; } u.arrived = false; continue; }
      } else if (u.path) { u.path = null; u.pk = null; }
      if (u.ord.k === 'attack' && !T.ground) { // 원거리 부대는 사거리 내에 머물며 지원
        const d = Math.hypot(tx - u.x, ty - u.y); if (d <= T.range * (ROUTEMOVE.on && ROUTEMOVE.rng ? 1 : 0.7)) { u.arrived = true; continue; }
      }
      const d = Math.hypot(tx - u.x, ty - u.y); const sp = T.spd * (ROUTEMOVE.on && ROUTEMOVE.gnd && T.ground ? ROUTEMOVE.spd : 1) * (1 + G.cs[u.o].tech[T.sea ? 1 : T.range && !T.sea ? 2 : 0] * 0.04) * (u.hp < 40 ? 0.6 : 1);
      if (d <= sp) { u.x = tx; u.y = ty; u.arrived = true; u.cur = u.ord.tid; if (u.ord.k === 'move') { u.at = u.ord.tid; u.hx = u.x; u.hy = u.y; u.ord = null; u.path = null; u.pk = null; } } else { u.x += (tx - u.x) / d * sp; u.y += (ty - u.y) / d * sp; u.arrived = false; }
    } else { // 대기 중: 원위치 회복
      if (u.pk) { u.pk = null; u.path = null; }
      const d = Math.hypot(u.hx - u.x, u.hy - u.y); if (d > 1) { const sp = T.spd; if (d <= sp) { u.x = u.hx; u.y = u.hy; } else { u.x += (u.hx - u.x) / d * sp; u.y += (u.hy - u.y) / d * sp; } } else if (u.hp < 100) u.hp = Math.min(100, u.hp + 1.2);
      u.arrived = false;
    }
    if (u.cd > 0) u.cd--;
  }
}
function sideOf(w, o) { return w.A.includes(o) ? 'A' : w.D.includes(o) ? 'D' : null; }
function fronts(G) {
  // 공격 명령을 가진 도착 부대로부터 전선 생성
  for (const u of G.U) {
    if (!u.ord || u.ord.k !== 'attack') continue; const tid = u.ord.tid; const tT = TYPES[u.t]; if (!u.arrived && tT.ground) continue;
    const def = G.terr[tid]; const w = G.W.find(ww => isHostile(G, u.o, def, ww)); if (!w) { u.ord = null; continue; }
    if (!G.F.some(f => f.tid === tid && f.w === w.id)) G.F.push({ w: w.id, tid, prog: 0.0, ang: Math.atan2(DATA[tid].ay - u.hy, DATA[tid].ax - u.hx), by: u.o });
  }
  const dead = [];
  for (const f of G.F.slice()) {
    const w = G.W.find(x => x.id === f.w); if (!w) { G.F.splice(G.F.indexOf(f), 1); continue; }
    const tid = f.tid, def = G.terr[tid]; const ta = DATA[tid];
    if (sideOf(w, def) == null) { G.F.splice(G.F.indexOf(f), 1); continue; }
    const dSide = sideOf(w, def), aSide = dSide === 'A' ? 'D' : 'A';
    let A = 0, D = 0, aAir = 0, dAir = 0; const atk = [], dfn = [], atkL = [], dfnL = [];
    for (const u of G.U) {
      const T = TYPES[u.t], sd = sideOf(w, u.o); if (!sd) continue; const eff = u.sz * u.hp / 100 * (1 + G.cs[u.o].tech[T.sea ? 1 : T.range && !T.sea ? 2 : 0] * 0.08 + (G.cs[u.o].ind || 0)) * (G.player != null && u.o !== G.player ? DIFF_MUL[G.diff] || 1 : 1);
      if (sd === aSide) { if (u.ord && u.ord.k === 'attack' && u.ord.tid === tid && (u.arrived || !T.ground)) { const p = eff * T.att * (u.t === 'sf' ? 1 : 1); A += p; atk.push(u); atkL.push({ t: u.t, p, o: u.o }); if (u.t === 'air') aAir += eff; } }
      else { const d = Math.hypot(u.x - ta.ax, u.y - ta.ay); if (d < 30) { const p = eff * T.def; D += p; dfn.push(u); dfnL.push({ t: u.t, p }); if (u.t === 'air') dAir += eff; } else if (!u.ord && TYPES[u.t].ground && d < 260 && G.terr[u.h] === def) { const p = eff * T.def * 0.25 * (1 / (1 + d / 90)); D += p; dfn.push(u); dfnL.push({ t: u.t, p }); } else if (T.range && d < T.range && !T.sea) { D += eff * T.att * 0.3; dfnL.push({ t: u.t, p: eff * T.att * 0.3 }); if (u.t === 'air') dAir += eff * 0.4; } }
    }
    // 수비대·지형·요새
    const gar = 0.9 + 1.8 * Math.sqrt(DATA[tid].pop / 1e6) * (0.5 + G.cs[def].stab / 200); dfnL.push({ t: 'inf', p: gar }); D += gar + power(G, def) * 0.22 * (G.player != null && def !== G.player ? DIFF_MUL[G.diff] || 1 : 1); const fort = 1.25 + (G.cs[def].tech[0]) * 0.03;
    const air = 1 + 0.35 * (aAir - dAir) / (aAir + dAir + 6); A *= air; D *= fort; f.m = 0; if (MATCH.on && atkL.length) { const m = matchup(G, atkL, dfnL, atkL[0].o, def); f.m = m; A *= 1 + m; D *= 1 - m; }
    f.A = A; f.D = D;
    if (A <= 0) { f.prog = Math.max(0, f.prog - 0.03); if (f.prog <= 0 && !G.U.some(u => u.ord && u.ord.tid === tid && u.ord.k === 'attack')) G.F.splice(G.F.indexOf(f), 1); continue; }
    const r = A / (A + D); const sup = 1;
    f.prog += (r - 0.5) * 0.034 / (1 + Math.sqrt(DATA[tid].km2) / 500) * Math.min(1.5, 0.5 + A / (D + 1)); if (f.prog < 0) f.prog = 0;
    // 손실
    const lossA = 2.4 * (D / (A + D)) * 1.0, lossD = 2.2 * (A / (A + D));
    for (const u of atk) { u.hp -= lossA * (0.6 + 0.8 / (1 + u.sz * 0.1)) * (u.t === 'air' ? 0.7 : 1); u.xp += 0.2; }
    for (const u of dfn) { u.hp -= lossD * (0.6 + 0.8 / (1 + u.sz * 0.1)); }
    G.cs[def].gdp *= 1 - 0.0004 * (r > 0.4 ? 1 : 0.4);
    w.ex += 0.0006;
    for (const u of [...atk, ...dfn]) if (u.hp <= 0) dead.push(u);
    if (f.prog >= 1) { capture(G, f, w); }
  }
  if (dead.length) for (const u of new Set(dead)) killUnit(G, u);
}
function killUnit(G, u) { const i = G.U.indexOf(u); if (i < 0) return; G.U.splice(i, 1); const cs = G.cs[u.o]; cs.pts = Math.max(0, cs.pts - u.sz); G.stats.kills++; if (u.o === G.player) G.stats.lost++; }
function capture(G, f, w) {
  const tid = f.tid, old = G.terr[tid]; const atkSide = sideOf(w, old) === 'A' ? 'D' : 'A'; const atks = (atkSide === 'A' ? w.A : w.D);
  // 가장 많이 기여한 공격국이 점령
  let best = f.by; const cnt = {}; for (const u of G.U) if (u.ord && u.ord.k === 'attack' && u.ord.tid === tid && atks.includes(u.o)) cnt[u.o] = (cnt[u.o] || 0) + u.sz; let bv = -1; for (const [o, v] of Object.entries(cnt)) if (v > bv) { bv = v; best = +o; }
  if (!atks.includes(best)) best = atks[0];
  G.terr[tid] = best; G.F.splice(G.F.indexOf(f), 1); G.stats.captured++;
  const A = G.cs[best]; A.capt = (A.capt || 0) + 1; const D = G.cs[old]; const share = DATA[tid].pop / Math.max(1, DATA[tid].pop + 0);
  // 영토 자원 이전
  const fracP = D.pop > 0 ? Math.min(1, DATA[tid].pop * (SCEN[G.scenario].popMult || 1) / Math.max(1, ownedPop(G, old, tid))) : 0;
  const mv = Math.max(0.05, Math.min(1, fracP)); const gdpMove = D.gdp * mv * 0.8, popMove = D.pop * mv * 0.9; D.gdp -= gdpMove; D.pop -= popMove; A.gdp += gdpMove * 0.8; A.pop += popMove; D.stab -= 10; A.stab = Math.min(100, A.stab + 3);
  note(G, `${iga(A.name)} ${eul(DATA[tid].ko)} 점령했다.${old !== tid && G.terr[old] !== old ? '' : ''}`, 'capture', tid);
  // 수도(본토) 함락: 해당 나라의 모든 영토가 넘어감
  const left = empireOf(G, old);
  if (left.length === 0 || old === tid && !left.includes(D.cap)) {
    for (const t of left) G.terr[t] = best;
    if (left.length || true) eliminate(G, old, best);
  }
  // 전선이 열려 있는 다른 유닛의 명령 정리
  for (const u of G.U) if (u.ord && u.ord.tid === tid && u.ord.k === 'attack') u.ord = u.o === best ? { k: 'move', tid } : null;
}
function ownedPop(G, o, extra) { let p = 0; for (let t = 0; t < N; t++) if (G.terr[t] === o || t === extra) p += DATA[t].pop; return p; }
function eliminate(G, o, by) {
  const D = G.cs[o], A = G.cs[by]; if (!D.alive) return; D.alive = false;
  A.gdp += D.gdp * 0.6; A.pop += D.pop; A.treasury += D.treasury * 0.5; D.gdp = D.pop = 0;
  for (const u of G.U.slice()) if (u.o === o) { if (rnd(G) < 0.5) { u.o = by; u.h = by; u.hx = DATA[by].ax; u.hy = DATA[by].ay; u.ord = null; u.n = G.U.filter(x => x.o === by && x.t === u.t).length + 1; A.pts += u.sz; u.hp = Math.min(u.hp, 55); } else killUnit(G, u); }
  for (const w of G.W.slice()) { w.A = w.A.filter(x => x !== o); w.D = w.D.filter(x => x !== o); if (w.A.length === 0 || w.D.length === 0) peace(G, w, '한쪽의 항복으로'); }
  for (let i = 0; i < N; i++) { const c = G.cs[i]; c.al = c.al.filter(x => x !== o); c.trade = c.trade.filter(x => x !== o); }
  note(G, `${iga(D.name)} ${A.name}에 병합되며 멸망했다.`, 'fall', DATA[o] && D.cap);
  if (o === G.player) endGame(G, 'defeat');
}

// ---------- AI: 군사 ----------
function aiMilitary(G) {
  const ph = G.day / 5 | 0;
  for (const w of G.W) for (const me of [...w.A, ...w.D]) {
    if (me === G.player && !G.deleg) continue; if ((me + ph) % 3) continue; if (!G.cs[me].alive) continue;
    const foes = (w.A.includes(me) ? w.D : w.A);
    // 목표: 적 영토 중 내 영토와 닿고 가장 약한 곳
    const cands = []; for (let t = 0; t < N; t++) { const o = G.terr[t]; if (!foes.includes(o)) continue; const bt = borderTerrs(G, me, t); if (bt.length) { const gar = 1 + 1.8 * Math.sqrt(DATA[t].pop / 1e6); const near = G.U.reduce((s, u) => s + (u.o === o && Math.hypot(u.x - DATA[t].ax, u.y - DATA[t].ay) < 40 ? u.sz : 0), 0); cands.push([t, gar + near, bt]); } }
    cands.sort((a, b) => a[1] - b[1]);
    const mine = G.U.filter(u => u.o === me && u.hp > 35);
    const idle = mine.filter(u => !u.ord || u.ord.k === 'move');
    const home = G.W.some(x => sideOf(x, me)) ? 0.25 : 0;
    let sent = 0; const target = cands[0];
    if (target) {
      // 아군 집결 후 공격: 지상군은 가장 가까운 거점으로
      const tid = target[0];
      for (const u of idle) { const T = TYPES[u.t]; if (T.ground ? canReach(G, u, tid) : (Math.hypot(DATA[tid].ax - u.x, DATA[tid].ay - u.y) <= T.range)) { if (sent < idle.length * (1 - home) + 0.5) { u.ord = { k: 'attack', tid }; sent++; } } }
    }
    // 방어: 위협받는 내 영토로 예비대 이동
    for (const f of G.F) { if (G.terr[f.tid] !== me) continue; const near = G.U.filter(u => u.o === me && !u.ord && TYPES[u.t].ground && Math.hypot(u.x - DATA[f.tid].ax, u.y - DATA[f.tid].ay) < 300).slice(0, 4); for (const u of near) u.ord = { k: 'move', tid: f.tid }; }
  }
}

// ---------- 월간 ----------
export const ALLYDEF = { on: true, p: 0.18, max: 6 }; // 동맹 방위: 방어국이 밀리면 동맹이 뒤늦게 참전 (on:false로 끄기)
function allyAid(G) {
  if (!ALLYDEF.on) return;
  for (const w of G.W) {
    if (w.A.length + w.D.length >= ALLYDEF.max + 2) continue; const d = w.D[0]; if (d == null || !G.cs[d].alive) continue;
    const pa = w.A.reduce((s, x) => s + power(G, x), 0), pd = w.D.reduce((s, x) => s + power(G, x), 0); if (pd > pa * 0.9 || G.day - w.start < 30) continue;
    for (const x of G.cs[d].al) { if (!G.cs[x].alive || w.D.includes(x) || w.A.includes(x) || isAllied(G, w.A[0], x) || inTruce(G, x, w.A[0]) || atWar(G, x, w.A[0])) continue; if (x === G.player && !G.deleg) continue; if (rnd(G) < ALLYDEF.p) { w.D.push(x); for (const y of w.A) addRel(G, x, y, -20); note(G, `${iga(G.cs[x].name)} 밀리는 동맹 ${G.cs[d].name}을 구원하러 참전했다.`, 'war'); break; } }
  }
}
function monthly(G) {
  allyAid(G);
  secession(G); vassalCheck(G); if (G.player != null && G.deleg === 'auto' && G.stance !== 'peace' && (G.stance === 'total' || G.stance === 'war' || G.stance === 'bal')) autoProtect(G, G.player);
  for (const k in G.rel) { G.rel[k] = Math.round(G.rel[k] * 0.98 * 10) / 10; if (Math.abs(G.rel[k]) < 0.5) delete G.rel[k]; }
  if (CONTAIN.on) { let top = -1, ts = 0; for (let i = 0; i < N; i++) if (G.cs[i].alive) { const f = influence(G, i); if (f > ts) { ts = f; top = i; } } if (top >= 0 && ts > CONTAIN.at) { const sev = Math.min(3, (ts - CONTAIN.at) / 0.1 + 1); for (let i = 0; i < N; i++) { if (i === top || !G.cs[i].alive || isAllied(G, i, top) || (G.vas && G.vas[i] === top)) continue; addRel(G, i, top, -1.5 * sev); } if (G.day % 90 === 0 && !G.contNote) { G.contNote = 1; note(G, `${G.cs[top].name}의 영향권이 ${Math.round(ts * 100)}%에 이르자 세계가 견제에 나섰다.`, 'dipl'); } if (ts <= CONTAIN.at + 0.02) G.contNote = 0; } }
  if (TRIBUTE.on && G.vas) for (const v in G.vas) { const o = G.vas[v], V = G.cs[v], O = G.cs[o]; if (!V || !O || !V.alive || !O.alive) continue; O.treasury += V.R0 * TRIBUTE.k; O.pts += V.pts * 0.02 * TRIBUTE.k; }
  if (WEAKFIRST.on && G.player != null && G.deleg === 'auto' && !G.wfOff) { // 약소국 육성 단계: 위임 AI가 경제·방어에 집중하다 진화 단계가 오르면 원래 성향으로 복귀
    const c = G.cs[G.player]; const weak = c.rk0 != null && c.rk0 > EVO.minRk0 && (c.stage || 0) < WEAKFIRST.untilStage;
    if (G.wfOn && G.stance !== 'peace') { G.wfOff = 1; G.wfOn = 0; } // 사용자가 직접 바꿨다
    else if (weak && !G.wfOn && G.stance !== 'peace') { G.wfOn = 1; G.wfSt = G.stance; G.stance = 'peace'; note(G, `${c.name}은(는) 아직 약소국이라 위임 AI가 성장에 집중합니다. (${EVO.ko[WEAKFIRST.untilStage]} 단계가 되면 '${STANCE[G.wfSt].ko}' 성향으로 돌아갑니다)`, 'event'); }
    else if (!weak && G.wfOn) { G.wfOn = 0; G.stance = G.wfSt; note(G, `${c.name}이(가) 성장해 위임 성향이 '${STANCE[G.stance].ko}'(으)로 돌아왔습니다.`, 'event'); }
  }
  const sc = SCEN[G.scenario];
  const warCount = G.W.length;
  for (let i = 0; i < N; i++) {
    const cs = G.cs[i]; if (!cs.alive) continue; const isP = i === G.player;
    const eco = 1 + cs.tech[3] * 0.012; const econ = econStep(G, i, cs, isP); cs.ind = Math.min(0.8, (cs.ind || 0) + Math.max(0, cs.inv - 0.1) * 0.01); if (EVO.on) evoStep(G, i, cs, isP); // 군수산업: 평균(10%) 초과 투자분이 전투 효율로 쌓임
    const growth = (0.0016 + (cs.stab - 50) / 50 * 0.0008) * eco * econ.mul + econ.add - (G.W.some(w => w.A.includes(i) || w.D.includes(i)) ? 0.0012 : 0);
    cs.gdp *= 1 + growth; cs.pop *= 1 + 0.0006; resEffect(G, i, cs); let trade = 0; for (const t of cs.trade) if (G.cs[t].alive) trade += 0.0005; cs.gdp *= 1 + trade;
    { let sh = 0; for (const s of G.sanc) if (s[1] === i && G.cs[s[0]].alive) sh += G.cs[s[0]].gdp; if (sh > 0) cs.gdp *= 1 - Math.min(0.005, 0.004 * Math.sqrt(sh / Math.max(1, cs.gdp))); } // 제재 연합: 제재국 GDP 합이 클수록 효과 (단독 약소국은 거의 무력)
    const R = cs.gdp / 12 * cs.tax * (isP ? [2.5, 1.12, 0.95, 0.82][G.diff] || 1 : 1);
    const b = cs.bud; const milF = R * b.mil, rdF = R * b.rd, soc = R * b.soc;
    cs.treasury += soc * 0.4 + (cs.treasury < 0 ? 0 : 0); cs.R = R;
    // 연구
    if (cs.tech.length < 5) { cs.tech[4] = 0; cs.rp[4] = 0; } cs.rp[cs.rsel] += rdF; const cost = cs.R0 * 1.2 * (cs.tech[cs.rsel] + 1) * 1.5; if (cs.tech[cs.rsel] < 5 && cs.rp[cs.rsel] >= cost) { cs.rp[cs.rsel] -= cost; cs.tech[cs.rsel]++; if (isP) note(G, `연구 완료: ${TECH[cs.rsel][1]} ${cs.tech[cs.rsel]}단계`, 'tech'); if (!isP) cs.rsel = (cs.rsel + 1) % 5; }
    // 군비 → 전력 목표
    cs.target = Math.max(0.5, milF * PTS_PER_M * 12 / 12 * 1); cs.target = milF * 12 * PTS_PER_M * (1 + cs.tech[0] * 0.02);
    const ratio = Math.max(0.92, Math.min(1.06, cs.target / Math.max(0.1, cs.pts)));
    const mine = G.U.filter(u => u.o === i);
    if (mine.length === 0 && cs.target > 0.8) { spawn(G, i, 'inf', Math.min(cs.target, 3)); cs.pts += Math.min(cs.target, 3); }
    else if (ratio !== 1) for (const u of mine) { const n = u.sz * ratio; cs.pts += n - u.sz; u.sz = n; }
    // 안정도
    const socT = (b.soc - 0.5) * 80 + 55 - (cs.tax - 0.2) * 100 - (G.W.some(w => w.A.includes(i) || w.D.includes(i)) ? (LONGSTAB.on && G.endDay > 365 * 20 ? LONGSTAB.warPen : 8) : 0) - cs.fat * (LONGSTAB.on && G.endDay > 365 * 20 ? LONGSTAB.fatK : 20) + (LONGSTAB.on && G.endDay > 365 * 20 ? Math.min(LONGSTAB.occMax, Math.log1p(cs.capt || 0) * LONGSTAB.occK) : 0);
    cs.stab += (socT - cs.stab) * 0.08; cs.stab = Math.max(0, Math.min(100, cs.stab));
    cs.fat = Math.max(0, cs.fat + (G.W.some(w => w.A.includes(i) || w.D.includes(i)) ? 0.02 : -0.03)); if (LONGSTAB.on && G.endDay > 365 * 20) cs.fat = Math.min(LONGSTAB.fatCap, cs.fat); // 장기전: 전쟁 피로 상한
    if (cs.stab < 8 && rnd(G) < 0.1) { cs.gdp *= 0.97; note(G, `${cs.name}에서 대규모 소요가 발생했다.`, 'event'); cs.stab += 14; }
    if (!isP || G.deleg === 'full' || G.deleg === 'auto') aiEconomy(G, i);
  }
  // 외교·전쟁 AI
  const capW = sc.warCap + (G.diff >= 2 ? 3 : 0) + DYN.warCapAdd;
  const am = [0.6, 1, 1.4, 1.9][G.diff] || 1;
  for (let i = 0; i < N; i++) {
    const autoP = i === G.player && G.deleg === 'auto'; const cs = G.cs[i]; if (!cs.alive || (i === G.player && !autoP)) continue;
    // 평화 제안
    for (const w of warsOf(G, i).slice()) { if (!G.W.includes(w)) continue; if (w.A[0] !== i && w.D[0] !== i) continue; const myp = (w.A.includes(i) ? w.A : w.D).reduce((s, x) => s + power(G, x), 0), th = (w.A.includes(i) ? w.D : w.A).reduce((s, x) => s + power(G, x), 0); const dur = G.day - w.start; if (!(autoP && G.stance === 'total') && peaceWant(G, w, i, myp, th, dur, cs)) { const pl = [...w.A, ...w.D].includes(G.player); if (!pl || true) { const other = w.A.includes(i) ? w.D[0] : w.A[0]; if (other === G.player) { if (!G.pend) { w.offerDay = G.day; G.pend = { k: 'peace', wid: w.id, from: i, day: G.day }; note(G, `${iga(cs.name)} 휴전을 제안했다.`, 'dipl'); } } else { const sc2 = ceasefireVerdict(G, w, other); if (sc2 > 0.3 || w.ex > 0.4) peace(G, w); } } } }
    // 동맹/조약
    if (rnd(G) < (autoP && G.stance === 'peace' ? 0.09 : 0.03 * persOf(G, i).dip * (AIGOAL.on && !autoP && goalOf(G, i) === 'secure' ? AIGOAL.secureAlly : 1))) { const cand = NB[i].concat(SEA[i]).filter(x => G.cs[x].alive && !cs.al.includes(x) && x !== G.player && rel(G, i, x) > 22); if (cand.length) { const x = cand[(rnd(G) * cand.length) | 0]; if (acceptScore(G, 'alliance', i, x) > 0.3 && acceptScore(G, 'alliance', x, i) > 0.3) propose(G, 'alliance', i, x); } }
    if (autoP && rnd(G) < 0.05 * ({ peace: 3, bal: 1, war: 0.3, total: 0 }[G.stance || 'bal'])) { const cand = NB[i].concat(SEA[i]).filter(x => G.cs[x].alive && x !== i && !atWar(G, i, x) && rel(G, i, x) < 40); if (cand.length) { const x = cand.sort((p, q) => rel(G, i, p) - rel(G, i, q))[0]; for (const k of ['summit', 'culture', 'envoy']) { if (cs.treasury > cs.R0 * 4 && improve(G, i, x, k).ok) break; } } }
    if (autoP) aiTarget(G, i);
    if (rnd(G) < 0.04 * (AIGOAL.on && goalOf(G, i) === 'econ' ? AIGOAL.econTrade : 1)) { const cand = NB[i].concat(SEA[i]).filter(x => G.cs[x].alive && !cs.trade.includes(x) && x !== G.player && rel(G, i, x) > 5 && !atWar(G, i, x)); if (cand.length) propose(G, 'trade', i, cand[(rnd(G) * cand.length) | 0]); }
    // 선전포고
    if (G.W.length < capW && !warsOf(G, i).length && !autoP && cs.stab > 35 && rnd(G) < cs.aggr * 0.03 * am * (sc.tension || 1) * DYN.warMul * persOf(G, i).war * (AIGOAL.on && !autoP ? ({ expand: AIGOAL.expandWar, econ: AIGOAL.econWar, secure: AIGOAL.secureWar }[goalOf(G, i)] || 1) : 1)) {
      const my = power(G, i); const cand = [];
      for (const t of NB[i].concat(SEA[i])) { const o = G.terr[t]; if (o === i || !G.cs[o].alive || canDeclare(G, i, o)) continue; if (napActive(G, i, o)) continue; const th = (power(G, o) + 0.5) / (EVO.on && G.cs[o].evoNuc ? EVO.deter : 1); const rr = rel(G, i, o); let sc3 = (autoP ? timing(G, i, o).ratio * 0.3 : my / th) + (-rr / 100) * 0.8 + (G.cs[i].bloc && G.cs[o].bloc && G.cs[i].bloc !== G.cs[o].bloc ? 0.5 : 0); if (autoP ? (cs.stab > (G.stance === 'total' ? 20 : 55) && timing(G, i, o).ratio >= ({ bal: 3.2, war: 2.8, total: 2.4 }[G.stance || 'bal'] || 99)) : (my / th > 1.2 || (rr < -40 && my / th > 0.8))) cand.push([o, sc3]); }
      if (cand.length) { cand.sort((a, b) => b[1] - a[1]); declareWar(G, i, cand[0][0]); }
    }
    // 핵 (절박한 핵보유국만)
    if (cs.nuc > 0 && !cs.evoNuc && warsOf(G, i).length && rnd(G) < 0.004 * (cs.fat + 0.2) * (autoP ? stOf(G).nuke : 1) && sc.nukes) { const f = G.F.find(f => G.terr[f.tid] === i); if (f) { const aTid = f.tid; const att = G.U.find(u => u.ord && u.ord.tid === aTid && u.o !== i); if (att) { const tt = empireOf(G, att.o)[0]; if (tt != null && atWar(G, i, att.o)) nuke(G, i, tt); } } }
  }
  // 플레이어 방어용: 휴전 제안 만료
  if (G.pend && G.day - G.pend.day > 60) G.pend = null;
  // 전쟁 피로 → 강제 소강
  for (const w of G.W.slice()) { if (w.A.includes(G.player) || w.D.includes(G.player)) continue; if (w.ex > 0.6) peace(G, w); }
}
function aiEconomy(G, i) {
  const cs = G.cs[i]; const war = G.W.some(w => w.A.includes(i) || w.D.includes(i));
  const base = cs.bud.mil; const dflt = Math.max(0.02, Math.min(0.7, DATA[i].mil / Math.max(1, DATA[i].gdp * cs.tax)));
  let want = war ? Math.min(0.45, dflt * 1.8 + 0.05) : dflt; if (i === G.player) want = Math.min(0.6, want * stOf(G).mil[war ? 1 : 0]);
  cs.bud.mil = round2(base + (want - base) * 0.2); cs.bud.rd = war ? 0.05 : 0.06; cs.bud.soc = round2(1 - cs.bud.mil - cs.bud.rd);
  if (i === G.player && G.deleg === 'auto' && tgtOf(G) != null && G.stance !== 'peace' && !war && cs.stab >= 55) { // 공략국 지정: 전력 증강
    const bm = G.stance === 'total' ? 0.55 : G.stance === 'war' ? 0.48 : 0.4; cs.bud.mil = round2(cs.bud.mil + (Math.max(cs.bud.mil, bm) - cs.bud.mil) * 0.3); cs.bud.rd = 0.08; cs.bud.soc = round2(1 - cs.bud.mil - cs.bud.rd); if (cs.tech[0] < 5) cs.rsel = 0;
    if (cs.treasury > cs.R0 * 10 && !G.pend) { const sz = cs.treasury * 0.15 / (120 * TYPES.inf.cost); if (sz > 0.05) recruit(G, i, 'inf', Math.min(sz, 3)); }
  }
  if (i === G.player && G.deleg === 'auto') { // 강한 위임: 세율·안정 관리
    if (AUTOECON.on && ECON.on) { const rel = Math.max(1, (G.gpcRef || 1) / Math.max(1e-9, gpcOf(cs))); let inv = Math.min(AUTOECON.max, 0.1 + 0.09 * Math.log2(rel)); if (cs.stab < 45) inv = Math.min(inv, 0.1); if (cs.debt > cs.gdp * 0.5) inv = Math.min(inv, 0.1); cs.inv = round2(cs.inv + (inv - cs.inv) * 0.3); cs.rate = cs.infl > 0.12 ? Math.min(0.1, round2(cs.rate + 0.005)) : cs.infl < 0.07 ? Math.max(0.03, round2(cs.rate - 0.005)) : cs.rate; } // 강한 위임: 가난할수록 투자↑, 인플레 보고 금리 조절
    if (cs.stab < 50) { cs.tax = Math.max(0.15, round2(cs.tax - 0.01)); cs.bud.mil = Math.min(cs.bud.mil, 0.3); cs.bud.soc = round2(1 - cs.bud.mil - cs.bud.rd); }
    else if (cs.stab > 78 && cs.treasury < cs.R0 * 3) cs.tax = Math.min(0.3, round2(cs.tax + 0.01));
    if (cs.treasury < 0) cs.tax = Math.min(0.32, round2(cs.tax + 0.01));
  }
  // 국고 사용: 전시에 국고로 병력 보강
  if (cs.treasury > cs.R0 * 8 && war) { const sz = cs.treasury * 0.2 / (120 * TYPES.inf.cost); const mine = G.U.filter(u => u.o === i && u.ord == null); if (mine.length) { const u = mine[0]; u.sz += sz * 0.5; cs.pts += sz * 0.5; cs.treasury *= 0.8; } }
}
function hist(G) {
  const row = { d: G.day, p: G.player != null ? G.player : -1, w: G.W.length, n: G.cs.reduce((a, c) => a + (c.alive ? 1 : 0), 0) };
  const top = []; for (let i = 0; i < N; i++) if (G.cs[i].alive) top.push([i, G.cs[i].gdp]);
  if (G.player != null) { row.g = G.cs[G.player].gdp; row.m = power(G, G.player); row.a = areaShare(G, G.player); row.s = G.cs[G.player].stab; } G.hist.push(row); if (G.hist.length > 400) G.hist.shift();
}

// ---------- 이벤트 ----------
export const RANDOM_EVENTS = [
  { id: 'boom', ko: '경기 호황', txt: '수출이 급증해 경제가 활기를 띤다.', a: { ko: '받아들인다 (GDP +2.5%)', f: (G, i) => { G.cs[i].gdp *= 1.025; } } },
  { id: 'slump', ko: '경기 침체', txt: '국제 수요가 줄어 경기가 가라앉고 있다.', a: { ko: '긴축한다 (안정도 -3, GDP -1%)', f: (G, i) => { G.cs[i].stab -= 3; G.cs[i].gdp *= 0.99; } }, b: { ko: '재정을 푼다 (국고 -10%, GDP +0.5%)', f: (G, i) => { G.cs[i].treasury *= 0.9; G.cs[i].gdp *= 1.005; G.cs[i].stab += 2; } } },
  { id: 'coup', ko: '군부 불만', txt: '군 일각에서 처우 개선을 요구하며 술렁인다.', a: { ko: '군비를 올려 달랜다 (군비 +2%p)', f: (G, i) => { const b = G.cs[i].bud; b.mil = round2(Math.min(0.7, b.mil + 0.02)); b.soc = round2(1 - b.mil - b.rd); } }, b: { ko: '엄정 대응 (안정도 -6)', f: (G, i) => { G.cs[i].stab -= 6; } } },
  { id: 'tech', ko: '기술 도약', txt: '연구진이 뜻밖의 성과를 냈다.', a: { ko: '연구 중인 분야에 투입', f: (G, i) => { const c = G.cs[i]; c.rp[c.rsel] += c.R0 * 3; } } },
  { id: 'disaster', ko: '자연재해', txt: '대규모 재해가 발생해 복구가 필요하다.', a: { ko: '복구비를 지원한다 (국고 -15%)', f: (G, i) => { G.cs[i].treasury *= 0.85; G.cs[i].stab += 3; } }, b: { ko: '민간에 맡긴다 (GDP -2%)', f: (G, i) => { G.cs[i].gdp *= 0.98; G.cs[i].stab -= 3; } } },
  { id: 'refugee', ko: '난민 유입', txt: '이웃 나라의 혼란으로 난민이 몰려든다.', a: { ko: '수용한다 (안정도 -2, 외교 호감↑)', f: (G, i) => { G.cs[i].stab -= 2; for (const x of NB[i]) addRel(G, i, x, 3); } }, b: { ko: '국경을 닫는다 (외교 호감↓)', f: (G, i) => { for (const x of NB[i]) addRel(G, i, x, -3); } } },
  { id: 'spy', ko: '정보 유출', txt: '군사 정보 유출 사건이 터졌다.', a: { ko: '수사한다 (국고 -5%)', f: (G, i) => { G.cs[i].treasury *= 0.95; G.cs[i].stab += 1; } } },
];
function runEvents(G) {
  const sc = SCEN[G.scenario];
  G.done = G.done || {}; for (const e of sc.events || []) if (!G.done[e.id] && G.day >= e.day) { G.done[e.id] = 1; e.f(G, { declareWar, note, BY_I2, addRel, atWar, N }); }
  if (G.player != null && G.day % 60 === 0 && !G.pend && rnd(G) < 0.55 && !G.over) { const ev = RANDOM_EVENTS[(rnd(G) * RANDOM_EVENTS.length) | 0]; G.pend = { k: 'event', id: ev.id, day: G.day }; }
}
export const PEACEREJ = { on: true }; // 위임(약한·강한 전권): 내가 공격한 전쟁에서 우세하면 휴전 제안 거절 (on:false로 끄기)
export function rejectPeace(G, pd) { // 우세·대등할 때만 휴전을 거절한다
  if (!pd || pd.k !== 'peace') return false; const w = G.W.find(x => x.id === pd.wid); if (!w) return false; const me = G.player;
  const mine = (w.A.includes(me) ? w.A : w.D).reduce((s, x) => s + power(G, x), 0), foe = (w.A.includes(me) ? w.D : w.A).reduce((s, x) => s + power(G, x), 0);
  if (PEACEREJ.on && w.A.includes(me)) return w.ex < 0.6 && mine >= foe * 0.8;
  if (G.stance !== 'total') return false; return mine >= foe * 0.8;
}
export function resolveEvent(G, choice) { const p = G.pend; if (!p) return; G.pend = null; if (p.k === 'event') { const ev = RANDOM_EVENTS.find(e => e.id === p.id); const c = ev[choice] || ev.a; c.f(G, G.player); note(G, `${ev.ko}: ${c.ko}`, 'event'); } else if (p.k === 'peace') { const w = G.W.find(x => x.id === p.wid); if (choice === 'a' && w) peace(G, w); } }

// ---------- 종료 ----------
export function score(G, o) {
  const c = G.cs[o]; if (!c) return 0; const a = areaShare(G, o);
  return Math.round(Math.sqrt(c.pop / 1e6) * 40 + Math.sqrt(c.gdp) * 0.25 + a * 12000 + power(G, o) * 0.5 + (c.capt || 0) * 60);
}
function checkEnd(G) {
  if (G.over) return; const p = G.player;
  if (p != null) {
    const a = areaShare(G, p); if (!G.cs[p].alive) return endGame(G, 'defeat');
    if (G.rank0 == null) { G.rank0 = rankOf(G, p); G.area0 = a; }
    if (G.endless) { if (G.day % 30 === 0 && worldTaken(G, p)) return endGame(G, 'conquest'); if (G.cs[p].stab <= 0) return endGame(G, 'collapse'); return; }
    if (G.long && G.day % 30 === 0 && econRank(G, p) === 1) return endGame(G, 'econ');
    if (influence(G, p) >= goalArea(G)) return endGame(G, 'hegemony');
    if (a >= 0.999 || G.cs.every((c, i) => !c.alive || i === p || false)) return endGame(G, 'conquest');
    if (G.cs[p].stab <= 0) return endGame(G, 'collapse');
  } else { const owners = new Set(G.terr.filter((t, i) => playable(i))); if (owners.size === 1) return endGame(G, 'conquest'); }
  if (G.day >= G.endDay) { if (p != null && G.cs[p].alive && (!G.challenge || CHALLENGE.useRank) && rankOf(G, p) <= goalRank(G)) return endGame(G, 'rank'); endGame(G, 'time'); }
}
export function endGame(G, kind) { if (G.over) return; G.over = { kind, day: G.day, score: G.player != null ? score(G, G.player) : 0, area: G.player != null ? areaShare(G, G.player) : 0 }; note(G, kind === 'defeat' ? '패배했다.' : kind === 'collapse' ? '정부가 붕괴했다.' : kind === 'time' ? '시나리오 기간이 끝났다.' : kind === 'rank' ? '순위 목표를 달성했다!' : kind === 'nuclear' ? '핵전쟁으로 문명이 무너졌다.' : '승리했다!', 'end'); }

export const rankOf = (G, o) => ranking(G).findIndex(x => x[0] === o) + 1;
export const NORMAL = { on: true, years: 80 }; // 일반 모드 기본 기간 80년 (on:false로 끄면 시나리오별 6~10년)
export const worldTaken = (G, p) => G.cs.every((c, i) => !c.alive || i === p || (G.vas && G.vas[i] === p) || !playable(i)); // 종료 없음 모드 승리: 모든 나라가 소멸하거나 내 속국
export const CHALLENGE = { flat: 0.5, years: 80, useRank: false, useWorld: false, world: [0.008, 0.015, 0.15, 0.25], k: [1.4, 2, 1.2, 2], area: [0.08, 0.15, 0.3, 0.5], f: [0.8, 0.45, 0.3, 0], floor: [0, 0.0035, 0, 0] }; // 난이도별 도전 목표(입문·보통·어려움·극한). 되돌리려면 area를 0.5, f를 0으로
export const goalArea = G => G.challenge ? (CHALLENGE.flat ? CHALLENGE.flat : CHALLENGE.useRank ? CHALLENGE.area[G.diff] ?? 0.5 : CHALLENGE.useWorld ? CHALLENGE.world[G.diff] ?? 0.2 : Math.min(0.5, Math.max((CHALLENGE.floor && CHALLENGE.floor[G.diff]) || 0, (G.area0 || 0.001) * (CHALLENGE.k[G.diff] ?? 2)))) : 0.25;
export const goalRank = G => G.challenge ? ((G.rank0 || 99) <= 4 ? (G.diff === 2 ? Math.ceil(G.rank0 * 0.5) : 1) : Math.max(1, Math.ceil((G.rank0 || 99) * (CHALLENGE.f[G.diff] ?? 0)))) : (G.rank0 || 99) <= 3 ? G.rank0 || 1 : Math.ceil((G.rank0 || 99) * (G.diff === 0 ? 0.85 : 0.7));
export const goalText = G => G.endless ? `종료 없이 계속: 모든 나라를 점령하거나 속국으로 삼아야 승리 (남은 나라 ${G.cs.filter((c, i) => c.alive && i !== G.player && !(G.vas && G.vas[i] === G.player) && playable(i)).length}곳)` : G.long ? `장기 모드: 영향권(본국+보호령) GDP 세계 1위 달성 (현재 ${econRank(G, G.player)}위, 최대 80년)` : G.challenge && !CHALLENGE.useRank ? `기간 안에 영향권(영토+보호령) 세계 ${(goalArea(G) * 100).toFixed(2)}% 이상${CHALLENGE.useWorld || CHALLENGE.flat ? '' : ` (시작의 ${CHALLENGE.k[G.diff] ?? 2}배)`}` : `기간 안에 영토 ${Math.round(goalArea(G) * 100)}% 이상, 또는 종료 시 세계 순위 ${goalRank(G)}위 이내 (시작 ${G.rank0 || '?'}위${G.diff === 0 && !G.challenge ? ', 입문 완화' : ''})`;
export function ranking(G) { const r = []; for (let i = 0; i < N; i++) if (G.cs[i].alive) r.push([i, score(G, i)]); r.sort((a, b) => b[1] - a[1]); return r; }
export { DATA, TOTAL_KM2, SCEN, BLOC_KO, LANDLOCKED, PTS_PER_M };

export function migrate(G) { for (const c of G.cs) { if (c.tech && c.tech.length < 5) c.tech[4] = 0; if (c.rp && c.rp.length < 5) c.rp[4] = 0; } return G; }
