#!/usr/bin/env python3
"""Optional local-only import of the owner's Anki image references. No uploads."""
import argparse, concurrent.futures, gzip, hashlib, json, pathlib, shutil
parser=argparse.ArgumentParser()
parser.add_argument('media',type=pathlib.Path)
parser.add_argument('dataset',type=pathlib.Path)
args=parser.parse_args(); media,folder=args.media,args.dataset
rows=json.loads((media/'_kanjilist.json').read_text())
info_path=folder/'info.json.gz';meta=json.loads(gzip.decompress(info_path.read_bytes()))
out=folder/'images';out.mkdir(parents=True,exist_ok=True)
refs={}
for row in rows:
    ch=str(row.get('한자','')).strip()
    if ch not in meta['characters']:continue
    names=row.get('image') or []
    if isinstance(names,str):names=[names]
    refs[ch]=[name for name in names if isinstance(name,str) and pathlib.Path(name).name==name and pathlib.Path(name).suffix.lower() in ('.png','.jpg','.jpeg','.webp') and (media/name).is_file()]
files=sorted({n for names in refs.values() for n in names})
try: from PIL import Image
except ImportError: Image=None
def copy(name):
    source=media/name;stem=hashlib.sha256(name.encode()).hexdigest()[:20]; ext=source.suffix.lower()
    destination=out/(stem+ext)
    if Image is not None and ext=='.png':
        webp=out/(stem+'.webp')
        try:
            with Image.open(source) as im:
                im.convert('RGBA' if 'A' in im.getbands() or 'transparency' in im.info else 'RGB').save(webp,format='WEBP',lossless=True,method=2,exact=True)
            if webp.stat().st_size<source.stat().st_size:
                return name, 'dataset/images/'+webp.name
            webp.unlink()
        except (OSError,ValueError):
            if webp.exists(): webp.unlink()
    shutil.copyfile(source,destination)
    return name, 'dataset/images/'+destination.name
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
    mapping=dict(pool.map(copy,files))
for ch,row in meta['characters'].items():row['image']=[mapping[n] for n in refs.get(ch,[])]
meta['kind']='private'
info_path.write_bytes(gzip.compress(json.dumps(meta,ensure_ascii=False,separators=(',',':')).encode(),compresslevel=6,mtime=0))
print(f'{len(mapping)} private images, {sum(p.stat().st_size for p in out.iterdir())/1024/1024:.1f} MiB',flush=True)
