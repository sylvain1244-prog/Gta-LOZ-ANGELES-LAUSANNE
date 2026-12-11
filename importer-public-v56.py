"""Restore the known public V56 release. Only hash-matching files are written."""
import concurrent.futures
import hashlib
import json
import time
from pathlib import Path, PurePosixPath
from urllib.parse import quote, urlsplit
from urllib.request import Request, urlopen

origin = 'https://mafia-hero-ouchy.sylvain1244.chatgpt.site'
manifest = json.loads(Path('V56-MANIFEST.json').read_text(encoding='utf-8'))
assert manifest['commit'] == '8ba9ede9d36c3b2e60e35fb98d12fe0e6de882cd'
assert len(manifest['files']) == 660
assert not Path('dist').exists()  # no overwrite of a working copy

def restore(item):
    name, meta = item
    rel = PurePosixPath(name)
    if rel.parts[0] != 'dist' or any(p in ('..', '.git', '.openai') for p in rel.parts):
        raise ValueError(name)
    url = origin + '/' + quote('/'.join(rel.parts[1:]), safe='/')
    for i in range(4):
        try:
            with urlopen(Request(url, headers={'Accept-Encoding':'identity'}), timeout=35) as response:
                if urlsplit(response.url).netloc != urlsplit(origin).netloc:
                    raise ValueError('unexpected origin')
                payload = response.read(meta['bytes'] + 1)
            if len(payload) != meta['bytes'] or hashlib.sha256(payload).hexdigest() != meta['sha256']:
                raise ValueError('V56 checksum mismatch')
            p = Path(name)
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(payload)
            return
        except (OSError, ValueError) as error:
            if i == 3:
                raise RuntimeError(f'{name}: {error}') from error
            time.sleep(2 ** i)

with concurrent.futures.ThreadPoolExecutor(max_workers=7) as pool:
    for count, _ in enumerate(pool.map(restore, manifest['files'].items()), 1):
        if count % 55 == 0:
            print(count, 'files verified', flush=True)
