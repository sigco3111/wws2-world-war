import fs from 'fs'; import path from 'path';
const GI = '/tmp/ast/gi/icons/ffffff/transparent/1x1/';
const kinds = { inf: 'skoll/brodie-helmet', armor: 'lorc/tank', art: 'lorc/cannon', naval: 'cathelineau/battleship', air: 'delapouite/jet-fighter', missile: 'lorc/rocket', sf: 'lorc/ninja-mask' };
const out = { gi: {}, tiny: {}, bd: {}, line: {} };
for (const [k, p] of Object.entries(kinds)) out.gi[k] = fs.readFileSync(GI + p + '.svg', 'utf8').replace(/fill="#fff"/g, 'fill="%C%"');
const T = '/tmp/ast/tb/Tiles/tile_';
const tiny = { own: { inf: '0142', armor: '0133', art: '0135', naval: '0139', air: '0136', missile: '0137', sf: '0143' }, ally: { inf: '0124', armor: '0115', art: '0117', naval: '0121', air: '0118', missile: '0119', sf: '0125' }, hostile: { inf: '0160', armor: '0152', art: '0153', naval: '0157', air: '0154', missile: '0155', sf: '0161' } };
for (const a in tiny) { out.tiny[a] = {}; for (const k in tiny[a]) out.tiny[a][k] = 'data:image/png;base64,' + fs.readFileSync(T + tiny[a][k] + '.png').toString('base64'); }
const bd = { inf: 'trooper', armor: 'goliath', art: 'mortar', naval: 'condor', air: 'hornet', missile: 'stinger', sf: 'sniper' };
for (const a of ['own', 'ally', 'hostile']) { out.bd[a] = {}; const dir = a === 'hostile' ? 'red' : 'green'; for (const k in bd) out.bd[a][k] = 'data:image/webp;base64,' + fs.readFileSync(`/tmp/ast/bd/${dir}/${bd[k]}.webp`).toString('base64'); }
// own line glyphs (40x40, stroke only)
out.line = {
  inf: '<path d="M12 30V20a8 8 0 0 1 16 0v10M10 30h20M16 20h8M20 8v4"/>',
  armor: '<path d="M7 27h26l-3 5H10zM12 27v-6h16v6M18 21v-5h10M28 17h6"/>',
  art: '<path d="M8 28h14l3-4M14 28l-4 5M20 28l4 5M16 22l14-9"/><circle cx="32" cy="12" r="1.5"/>',
  naval: '<path d="M6 26h28l-5 7H11zM14 26v-6h12v6M20 20v-8M20 12h6"/>',
  air: '<path d="M20 6l3 12 13 6v3l-13-3-1 8 4 3v2l-6-2-6 2v-2l4-3-1-8-13 3v-3l13-6z"/>',
  missile: '<path d="M20 5c5 5 6 12 6 18H14c0-6 1-13 6-18zM14 23l-5 6h5M26 23l5 6h-5M18 27v7M22 27v7"/>',
  sf: '<path d="M20 6l12 6v8c0 8-6 13-12 15C14 33 8 28 8 20v-8zM20 14l5 9h-10z"/>',
};
fs.writeFileSync('src/icons.json', JSON.stringify(out)); console.log(fs.statSync('src/icons.json').size);
