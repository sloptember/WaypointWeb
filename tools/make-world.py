"""Makes hunt/world-shapes.js, the country shapes of Hunt's map, from Natural Earth's public domain 1:50m countries.

    python tools/make-world.py ne_50m_admin_0_countries.geojson

The file is geojson/ne_50m_admin_0_countries.geojson in github.com/nvkelso/natural-earth-vector. Only needed to change
the map; the result is in the repo. Uses the Equal Earth projection, so countries keep their true relative size.
A border between two countries is simplified once and used for both, so no gaps open up between them."""
import json, math, os, sys

W = 4000            # map units across; one unit is well under a pixel until you zoom in far
TOL = 0.8           # how far (in units) a simplified line may stray
SAME = {'Somaliland': 'SO', 'Northern Cyprus': 'CY'}      # no ISO code of their own; shown with the ISO country
NAMES = {'KR': 'South Korea', 'KP': 'North Korea', 'RU': 'Russia', 'CZ': 'Czechia', 'CI': "Côte d'Ivoire", 'LA': 'Laos',
         'BN': 'Brunei', 'CD': 'DR Congo', 'CG': 'Congo', 'SY': 'Syria', 'CV': 'Cape Verde', 'GM': 'Gambia', 'VA': 'Vatican City',
         'FK': 'Falkland Islands', 'SZ': 'Eswatini', 'MK': 'North Macedonia', 'TR': 'Türkiye', 'FO': 'Faroe Islands', 'FM': 'Micronesia', 'MO': 'Macao', 'HK': 'Hong Kong'}

def project(lon, lat):
    a1, a2, a3, a4 = 1.340264, -0.081106, 0.000893, 0.003796
    t = math.asin(math.sqrt(3) / 2 * math.sin(math.radians(lat)))
    x = 2 * math.sqrt(3) * math.radians(lon) * math.cos(t) / (3 * (9 * a4 * t**8 + 7 * a3 * t**6 + 3 * a2 * t**2 + a1))
    return x, a4 * t**9 + a3 * t**7 + a2 * t**3 + a1 * t

K = W / (2 * project(180, 0)[0])
TOP = project(0, 83.7)[1]
def at(p):
    x, y = project(*p[:2]); return x * K + W / 2, (TOP - y) * K

def simplify(pts):
    if len(pts) < 3: return pts
    keep = {0, len(pts) - 1}; todo = [(0, len(pts) - 1)]
    while todo:
        a, b = todo.pop(); (x1, y1), (x2, y2) = pts[a], pts[b]; dx, dy = x2 - x1, y2 - y1; l = dx * dx + dy * dy; far, m = 0, None
        for i in range(a + 1, b):
            x, y = pts[i]; t = max(0, min(1, ((x - x1) * dx + (y - y1) * dy) / l)) if l else 0
            d = math.hypot(x - x1 - t * dx, y - y1 - t * dy)
            if d > far: far, m = d, i
        if far > TOL: keep.add(m); todo += [(a, m), (m, b)]
    return [pts[i] for i in sorted(keep)]

feats = [f for f in json.load(open(sys.argv[1], encoding='utf-8'))['features'] if f['properties']['ISO_A2_EH'] != 'AQ']
rings, near = [], {}
for f in feats:
    g = f['geometry']; p = f['properties']; code = SAME.get(p['ADMIN'], p['ISO_A2_EH'])
    for poly in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
        for ring in poly:
            r = [(round(q[0], 6), round(q[1], 6)) for q in ring[:-1]]
            rings.append((code, r))
            for i, q in enumerate(r): near.setdefault(q, set()).update((r[i - 1], r[(i + 1) % len(r)]))
done = {}
def arc(pts):
    """One stretch of border, always simplified in the same direction so both sides get the same points."""
    back = pts[-1] < pts[0] or (pts[0] == pts[-1] and pts[-2] < pts[1]); q = tuple(reversed(pts)) if back else tuple(pts)
    if q not in done: done[q] = [(round(x), round(y)) for x, y in simplify([at(p) for p in q])]
    return list(reversed(done[q])) if back else done[q]

shapes = {}
for code, r in rings:
    cut = [i for i, q in enumerate(r) if len(near[q]) > 2] or [r.index(min(r))]
    r = r[cut[0]:] + r[:cut[0]] + [r[cut[0]]]; cut = [i - cut[0] for i in cut] + [len(r) - 1]
    if len(cut) == 2: cut.insert(1, len(r) // 2)            # an island: simplified in two halves, or it could collapse
    out = []
    for a, b in zip(cut, cut[1:]): out += arc(r[a:b + 1])[:-1]
    pts = [p for i, p in enumerate(out) if p != out[i - 1]]
    if len(pts) < 3: continue
    d = 'M%d %d' % pts[0] + 'l' + ' '.join('%d %d' % (b[0] - a[0], b[1] - a[1]) for a, b in zip(pts, pts[1:]))
    shapes.setdefault(code, []).append(d.replace(' -', '-') + 'z')

main = {}
for f in feats:                                              # the largest feature names a code (Australia also has tiny islands)
    p = f['properties']; c = p['ISO_A2_EH']
    if c != '-99' and (c not in main or p['POP_EST'] > main[c]['POP_EST']): main[c] = p
out = {c: [NAMES.get(c, p['NAME_LONG'])] + [round(v) for v in at((p['LABEL_X'], p['LABEL_Y']))] + [''.join(shapes.get(c, []))] for c, p in sorted(main.items())}
H = math.ceil(at((0, -56.2))[1])
js = "/* Made by tools/make-world.py from Natural Earth (public domain, naturalearthdata.com). Code: [name, label x, label y, shape]. */\n'use strict';\n(function () {\n  const shapes = { w: %d, h: %d, other: %s, countries: {\n%s\n  } };\n  if (typeof module !== 'undefined' && module.exports) module.exports = shapes; else window.WorldShapes = shapes;\n})();\n" % (
    W, H, json.dumps(''.join(shapes.get('-99', []))), ',\n'.join('    %s: %s' % (c, json.dumps(v, ensure_ascii=False, separators=(',', ':'))) for c, v in out.items()))
path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'hunt', 'world-shapes.js')
open(path, 'w', encoding='utf-8', newline='\n').write(js)
print(len(out), 'countries,', len(js) // 1024, 'KB,', W, 'x', H, '| no shape:', [c for c, v in out.items() if not v[3]])
print('; '.join(c + ' ' + v[0] for c, v in out.items()))
