#!/bin/sh
# v60 : conversion des immeubles envoyés par Toledo (archives Blender) en GLB allégés pour le téléphone.
# 1) python3.11 -m venv /tmp/bpyenv && /tmp/bpyenv/bin/pip install bpy   (Blender 5 en module Python)
# 2) archives décompressées dans /tmp/up (les .rar avec node-unrar-js)
# 3) pour chaque type : res, b2, bauhaus, cyber
set -e
G=${GLTF:-npx gltf-transform}; OUT="$(dirname "$0")/../dist/assets/immeubles60"; mkdir -p "$OUT"
for w in res b2 bauhaus cyber; do
  /tmp/bpyenv/bin/python -c "import sys;sys.argv=['x','--','$w','/tmp/$w.glb'];exec(open('$(dirname "$0")/immeubles60_blender.py').read())"
  $G resize /tmp/$w.glb /tmp/$w-r.glb --width 512 --height 512 && $G quantize /tmp/$w-r.glb /tmp/$w-q.glb
  base64 -w0 /tmp/$w-q.glb > "$OUT/$w.glb.b64.txt"
done
