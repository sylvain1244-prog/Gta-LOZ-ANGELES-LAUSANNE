#!/usr/bin/env python3
"""v58 : regroupe les modèles Möbiverse (dist/assets/mobiverse/*.glb, ~300 fichiers) en quelques paquets
dist/assets/mobipack/*.gz.b64.txt (gzip + base64 : l'hébergement de l'artefact n'accepte pas les .glb/.bin), un par intérieur (plan), pour rester sous la limite de 512 fichiers de l'artefact.
L'index (nom -> paquet, début, taille) est écrit dans dist/js/mobipack-index.js ; index.html sert les .glb
depuis les paquets (fetch). Crédits Möbiverse : Leïla & Charlie, Têtard Studio (assets/mobiverse/credits.json).
Usage : python3 tools/pack_mobiverse.py [--delete]   (--delete enlève les .glb d'origine une fois empaquetés)
Pour défaire : python3 tools/pack_mobiverse.py --unpack"""
import os, re, sys, glob, json, gzip, base64
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'dist')
M = os.path.join(D, 'assets', 'mobiverse'); P = os.path.join(D, 'assets', 'mobipack'); IDX = os.path.join(D, 'js', 'mobipack-index.js')
MAXP = 15e6  # octets bruts par paquet ; le fichier texte (gzip + base64) reste bien sous 32 Mo
if '--unpack' in sys.argv:
    idx = json.loads(open(IDX, encoding='utf-8').read().split('=', 1)[1].rstrip().rstrip(';'))
    packs = {}
    for name, (pk, off, ln) in idx['m'].items():
        b = packs.setdefault(pk, gzip.decompress(base64.b64decode(open(os.path.join(P, pk), 'rb').read())))
        open(os.path.join(M, name + '.glb'), 'wb').write(b[off:off + ln])
    print('dépaqueté', len(idx['m'])); sys.exit()
ids = sorted(f[:-4] for f in os.listdir(M) if f.endswith('.glb'))
plans = {os.path.basename(p)[:-5]: open(p, encoding='utf-8').read() for p in sorted(glob.glob(os.path.join(M, 'plans', '*.json')))}
js = {os.path.basename(p)[:-3]: open(p, encoding='utf-8', errors='ignore').read() for p in sorted(glob.glob(os.path.join(D, 'js', '*.js')))}
def owner(i):
    rx = re.compile(r'(?<![a-z0-9_])' + re.escape(i) + r'(?![a-z0-9_])')
    for k, t in plans.items():
        if rx.search(t): return k
    for k, t in js.items():
        if k != 'mobipack-index' and rx.search(t): return 'js-' + k
    return 'divers'
groups = {}
for i in ids: groups.setdefault(owner(i), []).append(i)
os.makedirs(P, exist_ok=True)
for f in glob.glob(os.path.join(P, '*')): os.remove(f)
def wr(name, buf): open(os.path.join(P, name), 'wb').write(base64.b64encode(gzip.compress(bytes(buf), 9)))
index = {}; small = []
# petits groupes (< 3 Mo) réunis dans un paquet commun
for g in sorted(groups):
    if sum(os.path.getsize(os.path.join(M, i + '.glb')) for i in groups[g]) < 3e6: small += groups.pop(g)
if small: groups['commun'] = small
for g, members in sorted(groups.items()):
    part, buf, n = 0, bytearray(), 0
    for i in members:
        b = open(os.path.join(M, i + '.glb'), 'rb').read()
        if buf and len(buf) + len(b) > MAXP:
            wr(f'{g}-{part}.gz.b64.txt', buf); part += 1; buf = bytearray()
        index[i] = [f'{g}-{part}.gz.b64.txt', len(buf), len(b)]; buf += b
        buf += b'\0' * ((-len(buf)) % 8)
    if buf: wr(f'{g}-{part}.gz.b64.txt', buf)
open(IDX, 'w', encoding='utf-8').write('// généré par tools/pack_mobiverse.py : modèle Möbiverse -> [paquet, début, taille]\nwindow.__MOBIPACK=' + json.dumps({'m': index}, separators=(',', ':')) + ';\n')
for f in sorted(glob.glob(os.path.join(P, '*.txt'))): print(os.path.basename(f), round(os.path.getsize(f) / 1e6, 1), 'Mo')
print(len(index), 'modèles')
if '--delete' in sys.argv:
    for i in ids: os.remove(os.path.join(M, i + '.glb'))
    print('originaux enlevés')
