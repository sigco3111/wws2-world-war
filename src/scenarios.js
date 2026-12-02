// 시나리오: 현대 지도 위에 역사 진영을 근사해서 표시한다. (국경은 근사, 수치는 현대 통계 기반)
const S = s => s.split(' ');
export const BLOC_KO = { WEST: '서방', EAST: '동방', NATO: '나토', ALLIED: '연합국', AXIS: '추축국', SOV: '소련권', ENTENTE: '협상국', CENTRAL: '동맹국', NEUTRAL: '중립' };

const NATO = S('US CA GB FR DE IT ES PT NL BE LU DK NO IS PL CZ SK HU RO BG GR TR HR SI EE LV LT AL ME MK FI SE');

export const SCEN = {
  modern: {
    id: 'modern', ko: '현대 2026', desc: '오늘의 세계. 서방 동맹과 유라시아 축이 맞서고, 러시아와 우크라이나는 전쟁 중이다.',
    start: [2026, 1, 25], years: 10, warCap: 8, tension: 1, nukes: 1, missiles: 1, tech: 0,
    blocs: { WEST: [...NATO, ...S('KR JP AU NZ PH IL')], EAST: S('RU BY CN KP IR SY') },
    alliances: [NATO, S('US KR'), S('US JP'), S('US AU'), S('US PH'), S('RU BY'), S('CN KP'), S('RU KP')],
    rivals: [['WEST', 'EAST']],
    wars: [['RU', 'UA']],
    aggr: { RU: 0.7, KP: 0.55, CN: 0.4, IR: 0.45, IL: 0.5 },
  },
  cold: {
    id: 'cold', ko: '냉전 1962', desc: '쿠바 미사일 위기. 핵을 가진 두 진영이 서로를 노려본다.',
    start: [1962, 10, 16], years: 10, warCap: 7, tension: 1.3, nukes: 1, missiles: 1, tech: 0, popMult: 0.4, gdpMult: 0.12, milBase: 0.6,
    milMult: { US: 1.4, RU: 2.2, CN: 0.8, GB: 1.2, FR: 1 },
    blocs: { WEST: [...NATO.filter(x => !['HR', 'SI', 'EE', 'LV', 'LT', 'AL', 'ME', 'MK', 'FI', 'SE', 'CZ', 'SK', 'HU', 'RO', 'BG', 'PL'].includes(x)), ...S('JP KR AU NZ PH TH PK')], EAST: S('RU BY UA KZ UZ TM TJ KG AM AZ GE MD EE LV LT PL CZ SK HU RO BG CN KP CU VN MN') },
    alliances: [S('US GB FR CA DE IT NL BE LU DK NO TR GR PT IS'), S('US JP'), S('US KR'), S('US PH'), S('RU BY UA KZ PL CZ SK HU RO BG'), S('CN KP'), S('RU CU'), S('CN RU VN')],
    rivals: [['WEST', 'EAST']],
    wars: [], aggr: { RU: 0.55, US: 0.4, CU: 0.4, CN: 0.45 },
    events: [{ id: 'cuba', day: 20, f: (G, h) => { const a = h.BY_I2.US, b = h.BY_I2.CU; h.addRel(G, a, b, -40); h.note(G, '쿠바에 소련 미사일이 배치됐다. 세계가 핵전쟁 직전이다.', 'event'); } }],
  },
  ww2: {
    id: 'ww2', ko: '2차대전 1939', desc: '독일의 폴란드 침공. 추축국, 연합국, 소련이 얽혀든다. (국경은 현대 지도로 근사)',
    start: [1939, 9, 1], years: 8, warCap: 12, tension: 1.6, nukes: 0, missiles: 0, tech: 0, popMult: 0.3, gdpMult: 0.08, milBase: 0.5, noType: ['missile'],
    milMult: { DE: 3.5, RU: 2.4, JP: 2.6, GB: 2.2, FR: 2.4, IT: 1.8, US: 0.5, CN: 0.8, PL: 3 },
    blocs: { AXIS: S('DE IT JP HU RO BG AT SK HR TH FI'), ALLIED: S('GB FR PL CA AU NZ IN ZA BE NL NO DK GR CZ RS'), SOV: S('RU UA BY KZ UZ TM TJ KG AM AZ GE MD EE LV LT MN'), NEUTRAL: S('US ES PT SE CH TR') },
    alliances: [S('DE IT'), S('DE JP'), S('GB FR PL'), S('GB CA AU NZ IN ZA'), S('GB FR BE NL NO DK GR'), S('DE HU RO BG SK HR'), S('RU UA BY KZ UZ TM TJ KG AM AZ GE MD EE LV LT MN')],
    rivals: [['AXIS', 'ALLIED'], ['AXIS', 'SOV'], ['ALLIED', 'SOV']],
    wars: [['DE', 'PL']], aggr: { DE: 0.85, JP: 0.8, IT: 0.6, RU: 0.45, US: 0.15 },
    events: [
      { id: 'molotov', day: 17, f: (G, h) => { const r = h.BY_I2.RU, p = h.BY_I2.PL; if (!h.atWar(G, r, p)) { h.note(G, '소련이 폴란드 동부로 진입했다.', 'event'); } } },
      { id: 'pearl', day: 800, f: (G, h) => { const jp = h.BY_I2.JP, us = h.BY_I2.US; if (!h.atWar(G, jp, us) && G.cs[jp].alive && G.cs[us].alive) { G.cs[us].bloc = 'ALLIED'; G.cs[jp].al.forEach(() => 0); h.declareWar(G, jp, us, true); h.note(G, '일본이 미국의 진주만을 기습했다. 미국이 참전한다.', 'event'); } } },
    ],
  },
  ww1: {
    id: 'ww1', ko: '1차대전 1914', desc: '사라예보의 총성. 오스트리아-헝가리와 세르비아의 전쟁이 동맹망을 타고 번진다. (국경은 근사)',
    start: [1914, 6, 28], years: 6, warCap: 12, tension: 1.5, nukes: 0, missiles: 0, tech: 0, popMult: 0.22, gdpMult: 0.05, milBase: 0.35, noType: ['missile', 'sf'],
    milMult: { DE: 3, RU: 2.4, FR: 2.5, GB: 2.5, AT: 2.5, TR: 1.8, IT: 1.8, JP: 1.2, RS: 5 },
    blocs: { ENTENTE: S('GB FR RU RS BE JP IT UA BY EE LV LT GE AM AZ MD KZ'), CENTRAL: S('DE AT HU TR BG CZ SK HR SI BA'), NEUTRAL: S('US ES CH NL DK NO SE') },
    alliances: [S('GB FR RU'), S('DE AT HU'), S('DE AT HU TR BG'), S('RU RS'), S('GB BE FR'), S('GB JP')],
    rivals: [['ENTENTE', 'CENTRAL']],
    wars: [], aggr: { AT: 0.8, DE: 0.8, RU: 0.5 },
    events: [
      { id: 'sarajevo', day: 30, f: (G, h) => { const a = h.BY_I2.AT, b = h.BY_I2.RS; if (!h.atWar(G, a, b)) h.declareWar(G, a, b); } },
      { id: 'us1917', day: 1000, f: (G, h) => { const us = h.BY_I2.US; if (G.cs[us].alive && G.W.length && !G.W.some(w => w.A.includes(us) || w.D.includes(us))) { const de = h.BY_I2.DE; if (G.cs[de].alive) { G.cs[us].bloc = 'ENTENTE'; h.declareWar(G, us, de, true); } } } },
    ],
  },
};
