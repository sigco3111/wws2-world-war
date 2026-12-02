import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, loader: { '.json': 'json', '.svg': 'text' } });
const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const icons = 'pause right fastForward stop home video cross wrench multiplayer leaderboardsSimple target zoom menuList'.split(' ');
const vars = icons.map(n => `--i-${n}:url(data:image/png;base64,${fs.readFileSync(`assets/kenney-gameicons/${n}.png`).toString('base64')});`).join('');
const css = fs.readFileSync('src/style.css', 'utf8').replace(':root{', ':root{' + vars);
const html = fs.readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
fs.writeFileSync('index.html', html);
console.log('index.html', (html.length / 1e6).toFixed(2), 'MB');
