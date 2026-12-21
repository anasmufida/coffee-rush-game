"""Reproducible standard ZIP for the static game. Run from the project root."""
from pathlib import Path
import hashlib
import json
import re
import sys
import zipfile

root = Path('dist')
output = Path(sys.argv[1] if len(sys.argv) > 1 else 'coffee-rush.zip')
html = (root / 'index.html').read_text()
game = json.loads((root / 'game.json').read_bytes())
config = json.loads((root / 'config.json').read_bytes())
scripts = re.findall(r'(?:src|href)="\./(scripts/[\w-]+\.(?:js|css))"', html)
assets = set(config['assets'].values())
expected = {'index.html','config.json','game.json',*scripts,*('assets/'+n for n in assets)}
files = sorted(p.relative_to(root).as_posix() for p in root.rglob('*') if p.is_file())
if (game['config_file'] != 'config.json' or set(files) != expected or len(scripts) != 2
        or assets != {'cars.webp','home.webp','shop.webp','cw.svg'}
        or any(p.is_symlink() for p in root.rglob('*'))):
    raise ValueError('Unexpected runtime paths or incomplete package')
if output.resolve().is_relative_to(root.resolve()):
    raise ValueError('ZIP must be outside dist')
with zipfile.ZipFile(output,'w') as archive:
    for name in files:
        entry = zipfile.ZipInfo(name, (1980,1,1,0,0,0))
        entry.create_system = 3
        entry.external_attr = 0o100644 << 16
        archive.writestr(entry,(root/name).read_bytes(),zipfile.ZIP_DEFLATED,compresslevel=9)
with zipfile.ZipFile(output) as archive:
    if archive.testzip() or any(archive.read(n) != (root/n).read_bytes() for n in files):
        raise ValueError('Archive verification failed')
print(output, output.stat().st_size, 'bytes', hashlib.sha256(output.read_bytes()).hexdigest())
