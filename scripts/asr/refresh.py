"""Pin local binary digests and refresh the offline shell after changing app assets."""
from hashlib import sha256
from pathlib import Path
import re

root = Path(__file__).resolve().parents[2] / 'asr'
worker = root / 'worker.js'
text = worker.read_text()
for filename in ('english64.wasm', 'suppress.f32'):
    digest = sha256((root / filename).read_bytes()).hexdigest()
    text, n = re.subn(r"'" + re.escape(filename) + r"': '[0-9a-f]{64}'",
                      f"'{filename}': '{digest}'", text)
    assert n == 1
worker.write_text(text)
sw = root / 'sw.js'
content = sw.read_text()
files = re.findall(r"'([^']+)'", content.split('const files = [')[1].split('];')[0])
h = sha256()
for name in files:
    h.update((root / ('index.html' if name == './' else name)).read_bytes())
content, n = re.subn("const version = prefix [+] '[^']+';",
                     f"const version = prefix + '{h.hexdigest()[:16]}';", content)
assert n == 1
sw.write_text(content)
