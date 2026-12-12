#!/bin/sh
# v59 : allège un GLB de Toledo pour le téléphone et l'écrit en base64 dans dist/assets/modeles3d/
# usage : tools/modeles3d.sh fichier.glb [sommets_visés=30000]   (npm i @gltf-transform/cli@4 dans un dossier de travail)
set -e
IN="$1"; N=$(basename "$IN" .glb); T=${2:-30000}; G=${GLTF:-npx gltf-transform}; D=$(mktemp -d)
V=$(python3 -c "import json,struct,sys;b=open(sys.argv[1],'rb').read();l=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+l]);print(sum(j['accessors'][p['attributes']['POSITION']]['count'] for m in j['meshes'] for p in m['primitives']))" "$IN")
R=$(python3 -c "print(min(1,$T/$V))")
$G weld "$IN" $D/w.glb && $G simplify $D/w.glb $D/s.glb --ratio $R --error 0.006 && $G resize $D/s.glb $D/r.glb --width 1024 --height 1024 && $G quantize $D/r.glb $D/q.glb
base64 -w0 $D/q.glb > "$(dirname "$0")/../dist/assets/modeles3d/$N.glb.b64.txt"; rm -rf $D; echo "$N : $V sommets -> ratio $R"
