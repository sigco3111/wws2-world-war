import { geoNaturalEarth1, geoPath, geoGraticule10 } from 'd3-geo';
import { feature } from 'topojson-client';
import topo from 'world-atlas/countries-50m.json';
import DATA from './data/countries.json';
export const W = 2000;
const fc = feature(topo, topo.objects.countries);
export const proj = geoNaturalEarth1(); proj.fitWidth(W, { type: 'Sphere' });
const gp = geoPath(proj);
export const H = Math.ceil(gp.bounds({ type: 'Sphere' })[1][1]);
export const sphere = new Path2D(gp({ type: 'Sphere' })), grat = new Path2D(gp(geoGraticule10()));
const byName = {}; fc.features.forEach(f => { byName[f.properties.name] = f; });
export const paths = DATA.map(d => {
  const f = byName[d.n]; const s = f && gp(f);
  if (!s) return { p: null, b: [d.ax - 2, d.ay - 2, d.ax + 2, d.ay + 2], size: 1 };
  const [[x0, y0], [x1, y1]] = gp.bounds(f);
  return { p: new Path2D(s), b: [x0, y0, x1, y1], size: Math.sqrt(gp.area(f) || 0) };
});
