"""Measured building heights for the real map buildings, from Google Open Buildings 2.5D Temporal 2023 (CC BY 4.0 / ODbL).
python tools/buildings/heights.py <grid.npy>   The grid: 600 x 600 cells of 0.5 m round the circle, UTM 43N, bands (count, height, presence)."""
import json, math, sys
import numpy as np
LAT, LON = 11.8761, 75.3735
grid = np.load(sys.argv[1]); print(grid.shape)
height, presence = grid[..., 1], grid[..., 2]
kx, kz = 111320 * math.cos(math.radians(LAT)), 110574
# UTM north leans against true north by the meridian convergence
turn = math.radians(LON - 75) * math.sin(math.radians(LAT)); c, s = math.cos(turn), math.sin(turn)
def cell(lat, lon):
    e, n = (lon - LON) * kx, (lat - LAT) * kz
    e, n = e * c - n * s, e * s + n * c
    return 300 + e * 2, 300 - n * 2
def inside(px, py, ring):
    hit = np.zeros(px.shape, bool)
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        cross = (y1 > py) != (y2 > py)
        with np.errstate(divide='ignore', invalid='ignore'): hit ^= cross & (px < (x2 - x1) * (py - y1) / (y2 - y1) + x1)
    return hit
yy, xx = np.mgrid[0:grid.shape[0], 0:grid.shape[1]] + 0.5
data = json.load(open('data/osm-caltex.json', encoding='utf-8')); out = {}
for e in data['elements']:
    t = e.get('tags', {})
    if e['type'] != 'way' or not t.get('building') or not e.get('geometry'): continue
    ring = [cell(p['lat'], p['lon']) for p in e['geometry']]
    if min(min(p) for p in ring) < 0 or max(max(p) for p in ring) > grid.shape[0]: continue
    m = inside(xx, yy, ring)
    if m.sum() < 60: continue
    h, p = height[m], presence[m]
    # The upper part of the roof: edges are blurred over about 4 m.
    out[e['id']] = (round(float(np.percentile(h, 75)), 1), round(float(p.mean()), 2), int(m.sum() / 4), t.get('name', ''), t.get('building:levels', ''))
for k, v in sorted(out.items(), key=lambda i: -i[1][0]): print(k, *v)
good = {k: v[0] for k, v in out.items() if v[1] > 0.3 and v[0] > 2.2}
with open('src/world/buildings/measured.ts', 'w', encoding='utf-8', newline='\n') as f:
    f.write('/** Roof heights in metres by map id, measured in 2023. Made by tools/buildings/heights.py from Google Open Buildings 2.5D Temporal (CC BY 4.0), see CREDITS.md. */\nexport const MEASURED: Record<number, number> = {\n')
    f.writelines(f'  {k}: {v},\n' for k, v in sorted(good.items())); f.write('};\n')
print(len(good), 'of', len(out))
