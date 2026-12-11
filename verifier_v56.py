"""Vérifie la copie locale contre la version publique V56, sans modifier de fichier."""
import hashlib
import json
import sys
from pathlib import Path

root = Path(__file__).resolve().parent
spec = json.loads((root / 'V56-MANIFEST.json').read_text(encoding='utf-8'))
seen = set()
diff = []
for p in (root / 'dist').rglob('*'):
    if not p.is_file():
        continue
    rel = p.relative_to(root).as_posix()
    seen.add(rel)
    expected = spec['files'].get(rel)
    if expected is None:
        diff.append(('ajouté', rel))
    elif p.stat().st_size != expected['bytes'] or hashlib.sha256(p.read_bytes()).hexdigest() != expected['sha256']:
        diff.append(('modifié', rel))
diff += [('manquant', rel) for rel in sorted(spec['files'].keys() - seen)]
for kind, path in diff[:30]:
    print(f'{kind}: {path}')
if diff:
    print(f'{len(diff)} différence(s) par rapport à la V56.')
    sys.exit(1)
print(f"V56 intacte : {len(seen)} fichiers · commit {spec['commit']}")
