#!/usr/bin/env python3
"""Prepare private local data from the user's Anki media. No image files are copied."""
import argparse, collections, gzip, json, pathlib, re, xml.etree.ElementTree as ET
parser = argparse.ArgumentParser()
parser.add_argument('media', type=pathlib.Path)
parser.add_argument('output', type=pathlib.Path, nargs='?', default=pathlib.Path('dataset'))
args=parser.parse_args()
media,out=args.media,args.output
out.mkdir(parents=True,exist_ok=True)
def dump(name,value):
    payload=json.dumps(value,ensure_ascii=False,separators=(',',':')).encode()
    (out/name).write_bytes(gzip.compress(payload,compresslevel=9,mtime=0))
def han(c):
    n=ord(c)
    return 0x3400<=n<=0x4dbf or 0x4e00<=n<=0x9fff or 0xf900<=n<=0xfaff or 0x20000<=n<=0x323af
def text(d,*keys):
    return next((str(d[k]) for k in keys if d.get(k)), '')
kanji=json.loads((media/'_kanjilist.json').read_text())
vocab=json.loads((media/'_kanji_vocab.json').read_text())
assert vocab['version']==8
metadata={}
groups=collections.defaultdict(list)
for row in kanji:
    ch=text(row,'한자').strip()
    if len(ch)!=1 or not han(ch): continue
    info={'meaning':text(row,'일상무따','훈음'),'korean':text(row,'훈음'),'components':text(row,'모양자'),'radical':text(row,'部首'),'strokes':text(row,'画数','画수'),'on':text(row,'音読み'),'kun':text(row,'訓読み','訓検読み'),'level':text(row,'漢字検定','漢字定'),'image':[]}
    metadata[ch]=info
    for c in dict.fromkeys(c for c in info['components'] if han(c)):
        groups[c].append(ch)
dump('info.json.gz',{'characters':metadata,'groups':groups})
N=64
chars=[[] for _ in range(N)]
for ch in sorted(set(metadata)|set(vocab['kanji'])):
    if len(ch)==1 and han(ch):chars[ord(ch)%N].append(ch)
stroke_count=0
for i,characters in enumerate(chars):
    # The vocabulary entry and example table is deduplicated per shard, not per word or kanji.
    entry_ids={}
    example_ids={}
    records=[]
    examples=[]
    indexes={}
    strokes={}
    for ch in characters:
        ids=[]
        for eid in dict.fromkeys(vocab['kanji'].get(ch,[])):
            if not isinstance(eid,int) or not 0<=eid<len(vocab['entries']):continue
            if eid not in entry_ids:
                original=vocab['entries'][eid]
                record=list(original[:6])
                refs=[]
                for exid in (original[6] if len(original)>6 and isinstance(original[6],list) else []):
                    if not isinstance(exid,int) or not 0<=exid<len(vocab['examples']):continue
                    if exid not in example_ids:
                        example_ids[exid]=len(examples)
                        examples.append(vocab['examples'][exid])
                    refs.append(example_ids[exid])
                entry_ids[eid]=len(records)
                records.append(record+[refs])
            ids.append(entry_ids[eid])
        if ids:indexes[ch]=ids
        f=media/f'_{ord(ch):05x}.svg'
        if f.exists():
            try:
                root=ET.parse(f).getroot()
                paths=[x.get('d','') for x in root.iter() if x.tag.split('}')[-1]=='path' and x.get('d')]
                numbers=[{'n':(x.text or '').strip(),'transform':x.get('transform',''),'x':x.get('x','0'),'y':x.get('y','0')} for x in root.iter() if x.tag.split('}')[-1]=='text']
                if paths:strokes[ch]={'paths':paths,'numbers':numbers};stroke_count+=1
            except (ET.ParseError,OSError):pass
    dump(f'stroke-{i:02}.json.gz',strokes)
    dump(f'vocab-{i:02}.json.gz',{'records':records,'examples':examples,'index':indexes,'totals':{ch:vocab['totals'].get(ch,len(indexes.get(ch,[]))) for ch in characters}})
print(f'{len(metadata)} characters, {stroke_count} stroke diagrams, {len(vocab["entries"])} vocabulary entries, {sum(p.stat().st_size for p in out.glob("*.gz"))/1024/1024:.1f} MiB')
