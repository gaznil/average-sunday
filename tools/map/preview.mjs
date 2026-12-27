import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { buildMap } from '../../src/world/map/index.ts';
import { cross, triangles } from '../../src/world/map/mesh.ts';

const data = JSON.parse(readFileSync(new URL('../../data/osm-caltex.json', import.meta.url), 'utf8'));
const { surfaces, buildings } = buildMap(data);
const colours = { asphalt: '#625e66', kerb: '#dfd9c9', footpath: '#ba8e72', soil: '#777956', marking: '#eee7cf' };
const escape = value => String(value).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]);
const xy = ({ x, z }) => `${x.toFixed(3)},${z.toFixed(3)}`;
const path = ring => `M${ring.map(xy).join('L')}Z`;
const surfacesSvg = Object.entries(colours).map(([name, colour]) => {
  const outline = triangles(surfaces[name]).filter(t => cross(...t) < 0).map(path).join('');
  return `<path fill="${colour}" stroke="${colour}" stroke-width=".04" d="${outline}"><title>${name}</title></path>`;
}).join('\n');
const shellsSvg = buildings.map(({ buildingId, rings, name, height }) => {
  const title = name ? `${buildingId} · ${name}` : String(buildingId);
  const ring = rings[0];
  const center = ring.reduce((p, q) => ({ x: p.x + q.x / ring.length, z: p.z + q.z / ring.length }), { x: 0, z: 0 });
  return `<g><title>${escape(title)} · ${height.toFixed(1)} m</title>
  <path d="${rings.map(path).join('')}" fill="#dbc4a2" fill-rule="evenodd" stroke="#55463e" stroke-width=".35"/>
  <text x="${center.x}" y="${center.z}" text-anchor="middle" font-family="monospace" font-size="1.8" fill="#272420">${buildingId}</text>
  ${name ? `<text x="${center.x}" y="${center.z + 2.7}" text-anchor="middle" font-size="2.35" font-weight="600" fill="#272420">${escape(name)}</text>` : ''}</g>`;
}).join('\n');

const points = buildings.flatMap(building => building.rings.flat());
const minX = Math.min(-150, ...points.map(p => p.x)) - 12;
const minZ = Math.min(-150, ...points.map(p => p.z)) - 22;
const maxX = Math.max(150, ...points.map(p => p.x)) + 12;
const maxZ = Math.max(150, ...points.map(p => p.z)) + 23;
const width = maxX - minX, height = maxZ - minZ;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minZ} ${width} ${height}" width="1600" height="${Math.round(1600 * height / width)}">
<title>Caltex junction · map geometry</title>
<style>
  text { fill:#272420; font-family:system-ui,sans-serif }



</style>
<rect x="${minX}" y="${minZ}" width="${width}" height="${height}" fill="#f2ede2"/>
<text x="${minX + 8}" y="${minZ + 12}" font-size="6">Caltex junction · Kannur</text>
<g>${surfacesSvg}</g>
<g>${shellsSvg}</g>
<g transform="translate(${maxX - 12} ${minZ + 20})">
  <text y="-12" text-anchor="middle" font-size="4">N</text>
  <path d="M0,-10L-2.5,-4L0,-5L2.5,-4Z" fill="#272420"/>
  <path d="M0,-5V5" stroke="#272420" stroke-width=".65"/>
</g>
<g transform="translate(${minX + 8} ${maxZ - 10})">
  <path d="M0,-2V2M0,0H50M25,-2V2M50,-2V2" stroke="#272420" stroke-width=".7"/>
  <text x="25" y="-3" text-anchor="middle" font-size="3.5">50 m</text>
</g>
<text x="${maxX - 8}" y="${maxZ - 9}" text-anchor="end" font-size="3">© OpenStreetMap contributors</text>
</svg>\n`;
const destination = new URL('../../captures/map/', import.meta.url);
mkdirSync(destination, { recursive: true });
writeFileSync(new URL('top.svg', destination), svg);
console.log('Wrote captures/map/top.svg');
