"""Pack the released English64-MR directory into verified, browser-decompressed shards."""
import sys,gzip,json,hashlib,shutil
from pathlib import Path
src=Path(sys.argv[1])
dest=Path(__file__).resolve().parents[2]/'asr'
checks={p:h for h,p in (line.split('  ') for line in (src/'SHA256SUMS').read_text().splitlines())}
assert json.loads((src/'settings.json').read_text())=={'beam':8,'mix':[.24,.08,.96,.4]}
manifest=[]
for file in ['english.tzf','vad.onnx','english.gate','e64-neural.bin','e64-words.bin']:
    data=(src/file).read_bytes()
    assert hashlib.sha256(data).hexdigest()==checks[file]
    packed=gzip.compress(data,compresslevel=6,mtime=0)
    sha=hashlib.sha256(packed).hexdigest()
    name=file.split('.')[0]+'-'+sha[:12]+'.pack'
    (dest/name).write_bytes(packed)
    manifest.append(dict(name=name,bytes=len(packed),size=len(data),sha256=sha))
for f in ('LICENSE-TinyASR','LICENSE-Silero'):shutil.copyfile(src/f,dest/(f+'.txt'))
(dest/'model.json').write_text(json.dumps(manifest,indent=2)+'\n')
print('compressed model bytes',sum(x['bytes'] for x in manifest))
