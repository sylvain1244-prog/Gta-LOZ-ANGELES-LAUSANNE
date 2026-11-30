#!/usr/bin/env python3
"""LOZ'ANGELES V12 — import_geodata.py : géodonnées officielles swisstopo -> fichiers du moteur.

Reprend l'importeur de la phase 1 (tools/import_geo.py du dossier projet) et l'étend :
  - emprise rectangulaire (lot 1 : Flon, Saint-François, Montbenon, Chauderon),
  - lecture de la géodatabase swissBUILDINGS3D avec ogr2ogr (GDAL), MultiPatch -> polygones 3D,
  - manifeste de provenance (licence, millésime, URL, tuile, taille, SHA-256) : data/manifest.json,
  - inventaire bâtiment par bâtiment (UUID, EGID si présent, genre, emprise, hauteurs) : data/inventory.json.

Aucune donnée n'est inventée : un élément absent de swisstopo reste absent.

Sources (Office fédéral de topographie swisstopo, géodonnées ouvertes, mention « © swisstopo ») :
  swissALTI3D 0,5 m            data.geo.admin.ch, collection ch.swisstopo.swissalti3d
  swissBUILDINGS3D 3.0 (2020)  data.geo.admin.ch, collection ch.swisstopo.swissbuildings3d_3_0 (tuiles par feuille)
  swissTLM3D routes            api3.geo.admin.ch, service identify, couche ch.swisstopo.swisstlm3d-strassen

Repère : référentiel LV95 (EPSG:2056), altitudes LN02/NF02 comme livrées par swisstopo.
three.js : X = E - E0, Y = H - H0, Z = -(N - N0). Origine inchangée depuis la phase 1.

Usage : python3 tools/import_geodata.py [cache] [sortie]
Dépendances : numpy, tifffile, imagecodecs, shapely, gdal-bin (ogr2ogr)
"""
import json, os, sys, struct, glob, hashlib, datetime, urllib.request, urllib.parse, zipfile
import subprocess
import numpy as np, tifffile, shapely, shapely.geometry
from shapely.geometry import Polygon
from shapely.ops import unary_union

CACHE = sys.argv[1] if len(sys.argv) > 1 else 'cache'
OUT = sys.argv[2] if len(sys.argv) > 2 else 'data'
os.makedirs(CACHE, exist_ok=True); os.makedirs(OUT, exist_ok=True)

E0, N0, H0 = 2538150.0, 1152600.0, 450.0
# emprise rendue (repère local, x vers l'est, z vers le sud) et zone jouable
# V14 : emprise agrandie (Gare, Sous-Gare, Ouchy au sud ; Chauderon -> Malley à l'ouest)
X0, X1, Z0, Z1 = -2600.0, 400.0, -760.0, 1900.0
# zones jouables (rectangles réunis) : centre V12, couloir sud Gare-Ouchy, couloir ouest Chauderon-Malley
REGIONS = [(-760.0, 340.0, -250.0, 320.0), (-720.0, 170.0, 320.0, 1760.0), (-2480.0, -740.0, -640.0, -100.0)]
PX0, PX1 = min(r[0] for r in REGIONS), max(r[1] for r in REGIONS)
PZ0, PZ1 = min(r[2] for r in REGIONS), max(r[3] for r in REGIONS)
GRID = 2.0
STAC = 'https://data.geo.admin.ch/api/stac/v0.9/collections/'
UA = {'User-Agent': 'lozangeles-geodata-importer'}
MANIFEST = {'generated': datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'), 'crs': 'EPSG:2056 (LV95)',
            'vertical': 'altitudes swisstopo (LN02 / NF02)', 'origin': {'E0': E0, 'N0': N0, 'H0': H0},
            'threejs': 'X=E-E0, Y=H-H0, Z=-(N-N0)', 'bounds_local': [X0, X1, Z0, Z1], 'play_local': [PX0, PX1, PZ0, PZ1],
            'licence': 'Géodonnées ouvertes swisstopo (OGD), utilisation libre avec mention « © swisstopo »',
            'attribution': '© swisstopo', 'files': []}

e_min, e_max = E0 + X0, E0 + X1
n_min, n_max = N0 - Z1, N0 - Z0

def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
    return h.hexdigest()

def fetch(url, path, dataset, tile, year):
    if not os.path.exists(path):
        print('télécharge', url)
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300) as r, open(path, 'wb') as f:
            while True:
                b = r.read(1 << 20)
                if not b: break
                f.write(b)
    MANIFEST['files'].append({'dataset': dataset, 'tile': tile, 'year': year, 'url': url, 'bytes': os.path.getsize(path), 'sha256': sha(path)})
    return path

def lv95_to_wgs(e, n):
    y = (e - 2600000) / 1e6; x = (n - 1200000) / 1e6
    lon = 2.6779094 + 4.728982 * y + 0.791484 * y * x + 0.1306 * y * x * x - 0.0436 * y ** 3
    lat = 16.9023892 + 3.238272 * x - 0.270978 * y * y - 0.002528 * x * x - 0.0447 * y * y * x - 0.0140 * x ** 3
    return lon * 100 / 36, lat * 100 / 36

lo0, la0 = lv95_to_wgs(e_min, n_min); lo1, la1 = lv95_to_wgs(e_max, n_max)
BB = [lo0 - .002, la0 - .002, lo1 + .002, la1 + .002]
def stac(coll):
    q = STAC + coll + '/items?bbox=' + ','.join(map(str, BB)) + '&limit=100'
    return json.load(urllib.request.urlopen(urllib.request.Request(q, headers=UA), timeout=60))['features']

# ---------------------------------------------------------------- relief swissALTI3D (tuiles de 1 km, millésime le plus récent)
tiles = {}
for f in stac('ch.swisstopo.swissalti3d'):
    key, yr = f['id'].split('_')[-1], int(f['id'].split('_')[1])
    for k, a in f['assets'].items():
        if k.endswith('_0.5_2056_5728.tif') and (key not in tiles or tiles[key][0] < yr): tiles[key] = (yr, a['href'])
nx, nz = int((X1 - X0) / GRID) + 1, int((Z1 - Z0) / GRID) + 1
H = np.full((nz, nx), np.nan, np.float32)
for key, (yr, url) in sorted(tiles.items()):
    te, tn = [int(v) * 1000 for v in key.split('-')]
    if te > e_max or te + 1000 < e_min or tn > n_max or tn + 1000 < n_min: continue
    a = tifffile.imread(fetch(url, os.path.join(CACHE, os.path.basename(url)), 'swissALTI3D 0.5 m', key, yr)).astype(np.float32)
    for j in range(nz):                 # lignes : nord -> sud (z croissant)
        N = n_max - j * GRID; r = int(round((tn + 1000 - N) / 0.5))
        if r < 0 or r >= a.shape[0]: continue
        E = e_min + np.arange(nx) * GRID; c = np.round((E - te) / 0.5).astype(int); ok = (c >= 0) & (c < a.shape[1])
        H[j, ok] = a[r, c[ok]]
assert not np.isnan(H).any(), 'relief incomplet : tuile swissALTI3D manquante'
print('relief', H.shape, float(H.min()), float(H.max()))
with open(os.path.join(OUT, 'terrain.bin'), 'wb') as f:
    f.write(struct.pack('<4f2i2f', E0, N0, H0, GRID, nx, nz, X0, Z0))   # en-tête V12 : 32 octets
    f.write(np.round((H - H0) * 100).astype('<i2').tobytes())
# V14 : fichiers binaires compressés (gzip) puis encodés en base64 : data/*.bin.b64.txt (décompressés par le navigateur)
def pack(name):
    import gzip, base64
    raw = open(os.path.join(OUT, name), 'rb').read()
    open(os.path.join(OUT, name + '.b64.txt'), 'w').write(base64.b64encode(gzip.compress(raw, 9)).decode())

# ---------------------------------------------------------------- bâtiments swissBUILDINGS3D 3.0 (tuiles 2020 par feuille)
gdbs = []
for it in stac('ch.swisstopo.swissbuildings3d_3_0'):
    parts = it['id'].split('_')
    if len(parts) < 5: continue                    # éditions nationales sans découpage : trop lourdes
    b = it['bbox']
    if b[0] > BB[2] or b[2] < BB[0] or b[1] > BB[3] or b[3] < BB[1]: continue
    for k, a in it['assets'].items():
        if k.endswith('.gdb.zip'):
            z = fetch(a['href'], os.path.join(CACHE, k), 'swissBUILDINGS3D 3.0', parts[-1], int(parts[3]))
            d = os.path.join(CACHE, k[:-8])
            if not os.path.isdir(d): zipfile.ZipFile(z).extractall(d)
            gdbs += glob.glob(d + '/*.gdb')
KIND = {'Sakrales Gebaeude': 1, 'Sakraler Turm': 1, 'Offenes Gebaeude': 2}
uuid_ix, inv = {}, {}
def bid(u):
    if u not in uuid_ix: uuid_ix[u] = len(uuid_ix)
    return uuid_ix[u]
def wkt_polys(w):
    # V14 : lecteur WKT minimal (POLYGON Z, MULTIPOLYGON Z, TIN Z, POLYHEDRALSURFACE Z) : anneaux extérieurs seulement.
    # GDAL ne sait pas convertir les murs livrés en TIN vers GeoJSON (géométrie nulle) : on lit le WKT nous-mêmes.
    out, depth, start, ring_ix = [], 0, None, 0
    body = w[w.index('('):]
    for i, ch in enumerate(body):
        if ch == '(':
            depth += 1; start = i + 1
            if depth == 2: ring_ix = 0
        elif ch == ')':
            if start is not None:
                is_ext = ring_ix == 0
                ring_ix += 1
                if is_ext and depth >= 2:
                    pts = [tuple(float(v) for v in q.split()) for q in body[start:i].split(',') if q.strip()]
                    if len(pts) >= 4: out.append(Polygon(pts))
                start = None
            depth -= 1
    return shapely.geometry.MultiPolygon(out) if out else None
def layer(name):
    # la géodatabase livre des MultiPatch (TIN ou multipolygones) : ogr2ogr (GDAL) les écrit en WKT, découpés à l'emprise
    import csv
    csv.field_size_limit(1 << 30)
    feats = []
    for g in gdbs:
        out = os.path.join(CACHE, name + '.csv')
        if os.path.exists(out): os.remove(out)
        subprocess.check_call(['ogr2ogr', '-f', 'CSV', '-lco', 'GEOMETRY=AS_WKT', '-spat', str(e_min), str(n_min), str(e_max), str(n_max),
                               '-skipfailures', out, g, name], stderr=subprocess.DEVNULL)
        for row in csv.DictReader(open(out, newline='')):
            w = row.pop('WKT', None) or row.pop('SHAPE', '')
            if not w or '(' not in w: continue
            geom = wkt_polys(w)
            if geom is not None: feats.append((row, geom))
    return feats
def polys(g):
    if g.geom_type == 'Polygon': return [g]
    if hasattr(g, 'geoms'): return [p for q in g.geoms for p in polys(q)]
    return []
def inplay(x, z, m): return any(r[0] - m <= x <= r[1] + m and r[2] - m <= z <= r[3] + m for r in REGIONS)
def loc(q): return (q[0] - E0, q[2] - H0, -(q[1] - N0))
roof, wall = layer('Roof'), layer('Wall')
OX, OZ = round((X0 + X1) / 2), round((Z0 + Z1) / 2)   # V14 : positions en int16 au 1/20 m, relatives au centre (±1638 m)
verts = []
for surf, feats in ((0, roof), (1, wall)):
    for props, g in feats:
        k, b = KIND.get(props.get('OBJEKTART'), 0), bid(props['UUID'])
        e = inv.setdefault(b, {'b': b, 'uuid': props['UUID'], 'egid': (int(props['EGID']) if props.get('EGID') not in (None, '') and str(props.get('EGID')).isdigit() else None),
                               'objektart': props.get('OBJEKTART'), 'name': props.get('NAME_KOMPLETT') or None, 'usage': props.get('GEBAEUDE_NUTZUNG') or None,
                               'herkunft': props.get('HERKUNFT'), 'herkunft_jahr': props.get('HERKUNFT_JAHR'), 'source': 'swissBUILDINGS3D 3.0', 'bb': [1e9, -1e9, 1e9, -1e9], 'h': [1e9, -1e9]})
        for p in polys(g):
            ring = list(p.exterior.coords)
            pts = ring[:-1] if ring[0] == ring[-1] else ring
            if len(pts) < 3 or any(len(q) < 3 for q in pts): continue
            for q in pts:
                x, y, z = loc(q); e['bb'] = [min(e['bb'][0], x), max(e['bb'][1], x), min(e['bb'][2], z), max(e['bb'][3], z)]; e['h'] = [min(e['h'][0], y), max(e['h'][1], y)]
            for t in ([pts[0], pts[i], pts[i + 1]] for i in range(1, len(pts) - 1)):
                cx = sum(q[0] for q in t) / 3 - E0; cz = -(sum(q[1] for q in t) / 3 - N0)
                if not (X0 <= cx <= X1 and Z0 <= cz <= Z1) or not inplay(cx, cz, 160): continue   # V14 : décor seulement autour des zones
                core = 1 if inplay(cx, cz, 30) else 0
                for q in t:
                    x, y, z = loc(q)
                    verts.append((round((x - OX) * 20), round(y * 20), round((z - OZ) * 20), b & 0xffff, k | (surf << 2) | (core << 3)))
print('sommets bâtiments', len(verts), 'bâtiments', len(uuid_ix))
pack('terrain.bin')
arr = np.array(verts, dtype=np.int32)
with open(os.path.join(OUT, 'buildings.bin'), 'wb') as f:
    f.write(struct.pack('<i2f', -len(verts), OX, OZ))   # V14 : n négatif = en-tête avec origine (OX, OZ) des positions
    f.write(arr[:, 0:3].astype('<i2').tobytes()); f.write(arr[:, 3].astype('<u2').tobytes()); f.write(arr[:, 4].astype('<u1').tobytes())
pack('buildings.bin')

# empreintes de collision : union des toits projetés, par bâtiment, dans la zone jouable
parts, tops, bases = {}, {}, {}
for props, g in roof:
    b = bid(props['UUID'])
    for p in polys(g):
        r = list(p.exterior.coords)
        if len(r) < 4 or any(len(q) < 3 for q in r): continue
        cx = sum(q[0] for q in r) / len(r) - E0; cz = -(sum(q[1] for q in r) / len(r) - N0)
        if not inplay(cx, cz, 40): continue
        pg = Polygon([(q[0] - E0, -(q[1] - N0)) for q in r])
        if pg.is_valid and pg.area > .01: parts.setdefault(b, []).append(pg)
        tops[b] = max(tops.get(b, -1e9), max(q[2] for q in r) - H0)
for props, g in wall:
    b = bid(props['UUID'])
    for p in polys(g):
        zs = [q[2] for q in p.exterior.coords if len(q) > 2]
        if zs: bases[b] = min(bases.get(b, 1e9), min(zs) - H0)
foot = []
for b, ps in parts.items():
    u = unary_union([q.buffer(.05) for q in ps]).buffer(-.45).simplify(.25)
    for pg in getattr(u, 'geoms', [u]):
        if pg.is_empty or pg.area < 2: continue
        foot.append({'b': b, 'y': round(bases.get(b, 0), 2), 'top': round(tops[b], 2), 'p': [[round(x, 2), round(z, 2)] for x, z in list(pg.exterior.coords)[:-1]]})
json.dump(foot, open(os.path.join(OUT, 'footprints.json'), 'w'), separators=(',', ':'))
print('empreintes', len(foot))
inventory = [dict(v, bb=[round(c, 1) for c in v['bb']], h=[round(c, 1) for c in v['h']]) for v in inv.values() if v['bb'][0] < 1e8]
json.dump({'note': 'Un identifiant = un objet swissBUILDINGS3D (UUID). Les îlots contigus peuvent être livrés comme un seul objet.',
           'count': len(inventory), 'buildings': inventory}, open(os.path.join(OUT, 'inventory.json'), 'w'), separators=(',', ':'), ensure_ascii=False)

# ---------------------------------------------------------------- routes et chemins swissTLM3D
res, off, Bx = [], 0, ','.join(map(str, (e_min, n_min, e_max, n_max)))
while True:
    q = urllib.parse.urlencode(dict(geometryType='esriGeometryEnvelope', geometry=Bx, imageDisplay='1200,850,96', mapExtent=Bx, tolerance=0,
                                    layers='all:ch.swisstopo.swisstlm3d-strassen', returnGeometry='true', sr=2056, geometryFormat='geojson', limit=200, offset=off))
    r = json.load(urllib.request.urlopen(urllib.request.Request('https://api3.geo.admin.ch/rest/services/all/MapServer/identify?' + q, headers=UA), timeout=60))['results']
    res += r; off += len(r)
    if len(r) < 200: break
MANIFEST['files'].append({'dataset': 'swissTLM3D routes et chemins', 'tile': 'identify ' + Bx, 'year': None,
                          'url': 'https://api3.geo.admin.ch/rest/services/all/MapServer/identify (ch.swisstopo.swisstlm3d-strassen)', 'features': len(res)})
WIDTH = {20: 10.0, 9: 7.0, 8: 9.0, 12: 7.0, 10: 5.0, 11: 4.0, 4: 4.0, 15: 2.4, 16: 1.6}
roads = []
for f in res:
    p = f['properties']; w = WIDTH.get(p['objektart'], 3.0)
    car = p['objektart'] in (20, 9, 10, 8) and p['verkehrsbeschraenkung'] == 100
    for line in f['geometry']['coordinates']:
        if not any(inplay(x - E0, -(y - N0), 220) for x, y in line): continue   # V14 : routes autour des zones seulement
        roads.append({'n': p['strassenname'] or '', 'k': p['objektart'], 'w': w, 'car': car, 'p': [[round(x - E0, 2), round(-(y - N0), 2)] for x, y in line]})
json.dump(roads, open(os.path.join(OUT, 'roads.json'), 'w'), separators=(',', ':'), ensure_ascii=False)
print('routes', len(roads))
json.dump({'E0': E0, 'N0': N0, 'H0': H0, 'play': max(-PX0, PX1, -PZ0, PZ1), 'ring': max(-X0, X1, -Z0, Z1), 'grid': GRID,
           'bounds': [X0, X1, Z0, Z1], 'playBox': [PX0, PX1, PZ0, PZ1], 'playBoxes': [list(r) for r in REGIONS], 'gz': True,
           'sources': ['swissALTI3D', 'swissBUILDINGS3D 3.0', 'swissTLM3D'], 'attribution': '© swisstopo'}, open(os.path.join(OUT, 'meta.json'), 'w'), indent=1)
json.dump(MANIFEST, open(os.path.join(OUT, 'manifest.json'), 'w'), indent=1, ensure_ascii=False)
print('manifeste', len(MANIFEST['files']), 'fichiers')
