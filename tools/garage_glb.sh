#!/bin/sh
set -e
IN="$1"; N=$(basename "$IN" .glb); SZ=$2; G=/tmp/gt/node_modules/.bin/gltf-transform; D=$(mktemp -d)
$G weld "$IN" $D/w.glb >/dev/null
V=$(python3 -c "import json,struct,sys;b=open(sys.argv[1],'rb').read();l=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+l]);print(sum(j['accessors'][p['attributes']['POSITION']]['count'] for m in j['meshes'] for p in m['primitives']))" $D/w.glb)
R=$(python3 -c "print(min(1,$3/$V))")
$G simplify $D/w.glb $D/s.glb --ratio $R --error 0.002 >/dev/null
$G resize $D/s.glb $D/r.glb --width $SZ --height $SZ >/dev/null
$G webp $D/r.glb $D/p.glb --quality 82 >/dev/null
$G meshopt $D/p.glb /tmp/glbout/$N.glb --level high >/dev/null
rm -rf $D; echo "$N $V -> $(stat -c%s /tmp/glbout/$N.glb)"
