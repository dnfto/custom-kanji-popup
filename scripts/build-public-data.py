#!/usr/bin/env python3
"""Generate a redistributable dataset solely from open dictionary assets."""
import argparse, collections, gzip, hashlib, json, pathlib, tarfile, unicodedata, xml.etree.ElementTree as ET, zipfile
parser=argparse.ArgumentParser()
parser.add_argument('input',type=pathlib.Path)
parser.add_argument('output',type=pathlib.Path,nargs='?',default=pathlib.Path('public-data'))
parser.add_argument('--tag',default='data-20261208')
parser.add_argument('--asset-source',type=pathlib.Path,default=pathlib.Path('src/publicAssets.ts'))
parser.add_argument('--wiktionary-sha256',default='eac0ff52c156ab04ad5c078d7ad1dadf096778bccec258d386dbee9cce1a5ef2')
a=parser.parse_args(); src,out=a.input,a.output;out.mkdir(parents=True,exist_ok=True)
def load(pattern):
    files=list(src.glob(pattern));assert len(files)==1,(pattern,files)
    with tarfile.open(files[0]) as t:
        return json.load(t.extractfile(next(f for f in t.getmembers() if f.name.endswith('.json'))))
def dump(name,value):
    (out/name).write_bytes(gzip.compress(json.dumps(value,ensure_ascii=False,separators=(',',':')).encode(),compresslevel=6,mtime=0))
def han(c):
    n=ord(c)
    return 0x2e80<=n<=0x2fdf or 0x3400<=n<=0x4dbf or 0x4e00<=n<=0x9fff or 0xf900<=n<=0xfaff or 0x20000<=n<=0x323af
def uniq(values):return list(dict.fromkeys(v for v in values if v))
def joined(values,sep='・',limit=10):return sep.join(uniq(values)[:limit])
def pos_label(tag):
    if tag in ('n','n-adv','n-t','n-pr'):return '명사'
    if tag=='pn':return '대명사'
    if tag.startswith('v') or tag=='aux-v':return '동사'
    if tag.startswith('adj') or tag=='aux-adj':return '형용사'
    if tag.startswith('adv'):return '부사'
    if tag=='prt':return '조사'
    if tag=='num':return '수사'
    if tag=='int':return '감탄사'
    if tag=='pref':return '접두사'
    if tag=='suf':return '접미사'
    if tag=='conj':return '접속사'
    return ''
print('Reading published sources...',flush=True)
kd=load('kanjidic2-en*.tgz')
krad=load('kradfile*.tgz')['kanji']
ko=json.loads(gzip.decompress(next(src.glob('wiktionary-ja-ko*.json.gz')).read_bytes()))['entries']
assert hashlib.sha256(next(src.glob('wiktionary-ja-ko*.json.gz')).read_bytes()).hexdigest()==a.wiktionary_sha256
meta={}
for row in kd['characters']:
    ch=row['literal']; groups=(row.get('readingMeaning') or {}).get('groups',[])
    readings=[r for group in groups for r in group.get('readings',[])]
    meanings=joined([m['value'] for g in groups for m in g.get('meanings',[]) if m['lang']=='en'],', ',6)
    korean_gloss=joined(ko.get(ch,{}).get('definitions',[]),'; ',4)
    rad=next((r['value'] for r in row['radicals'] if r['type']=='classical'),0)
    misc=row.get('misc') or {};grade=misc.get('grade')
    meta[ch]={'meaning':korean_gloss or meanings,'englishMeaning':meanings,'koreanGloss':korean_gloss,
        'korean':joined([r['value'] for r in readings if r['type']=='korean_h']),
        'components':' + '.join(krad.get(ch,[])),
        'radical':unicodedata.normalize('NFKC',chr(0x2f00+rad-1)) if 1<=rad<=214 else '',
        'strokes':str((misc.get('strokeCounts') or [''])[0]),'on':joined([r['value'] for r in readings if r['type']=='ja_on']),
        'kun':joined([r['value'] for r in readings if r['type']=='ja_kun']),
        'level':'','grade':str(grade) if grade and 1<=grade<=6 else '', 'image':[]}
stroke_shards=[{} for _ in range(64)]
with zipfile.ZipFile(next(src.glob('kanjivg-*-main.zip'))) as z:
    for name in z.namelist():
        if not name.endswith('.svg'):continue
        try: ch=chr(int(pathlib.Path(name).stem,16))
        except ValueError:continue
        if not han(ch):continue
        try: root=ET.fromstring(z.read(name))
        except ET.ParseError:continue
        paths=[p.get('d') for p in root.iter() if p.tag.split('}')[-1]=='path' and p.get('d')]
        if not paths:continue
        nums=[{'n':(t.text or '').strip(),'transform':t.get('transform',''),'x':t.get('x','0'),'y':t.get('y','0')} for t in root.iter() if t.tag.split('}')[-1]=='text']
        stroke_shards[ord(ch)%64][ch]={'paths':paths,'numbers':nums}
        if ch not in meta:meta[ch]={'meaning':'','englishMeaning':'','koreanGloss':'','korean':'','components':' + '.join(krad.get(ch,[])),'radical':'','strokes':str(len(paths)),'on':'','kun':'','level':'','grade':'','image':[]}
groups=collections.defaultdict(list)
for ch, info in meta.items():
    for component in uniq(c for c in info['components'] if han(c)):groups[component].append(ch)
dump('info.json.gz',{'kind':'public','characters':meta,'groups':groups})
for i,shard in enumerate(stroke_shards):dump(f'stroke-{i:02}.json.gz',shard)
print('Building vocabulary and attributed examples...',flush=True)
jm=load('jmdict-examples-eng*.tgz')
records=[]; example_groups=[]; index=collections.defaultdict(list)
# UTF-16 source offsets match browser strings.
def utf16(s):return len(s.encode('utf-16-le'))//2
for w in jm['words']:
    for form in w.get('kanji',[]):
        word=form['text']; chars=uniq(c for c in word if han(c))
        if not chars:continue
        for kana in w.get('kana',[]):
            reading=kana['text']
            if '*' not in kana['appliesToKanji'] and word not in kana['appliesToKanji']:continue
            senses=[s for s in w.get('sense',[]) if ('*' in s['appliesToKanji'] or word in s['appliesToKanji']) and ('*' in s['appliesToKana'] or reading in s['appliesToKana'])]
            gloss=joined([g['text'] for s in senses for g in s['gloss'] if g['lang']=='eng'],'; ',8)
            if not gloss:continue
            k=ko.get(word,{})
            local=joined(k.get('definitions',[]),'; ',5)
            pos=joined([pos_label(t) for s in senses for t in s['partOfSpeech']],'·',3)
            examples=[];seen=set()
            for s in senses:
                for ex in s.get('examples',[]):
                    ja=next((x['text'] for x in ex['sentences'] if x['lang']=='jpn'),'')
                    en=next((x['text'] for x in ex['sentences'] if x['lang']=='eng'),'')
                    if not ja or ja in seen:continue
                    seen.add(ja)
                    text=ja+('\n'+en if en else '')
                    at=ja.find(word);spans=[[utf16(ja[:at]),utf16(ja[:at+len(word)]),reading]] if at>=0 else []
                    sid=str(ex.get('source',{}).get('value',''))
                    examples.append([text,spans,sid if sid.isdigit() else ''])
            exids=[]
            if examples:exids=[len(example_groups)];example_groups.append(['tatoeba',examples])
            record=[word,reading,local or gloss,'',pos,'open',exids,gloss]
            rid=len(records);records.append(record)
            rank=(not (form['common'] or kana['common']),not bool(exids),len(word),rid)
            for ch in chars:index[ch].append((rank,rid))
print('Packaging bounded shards...',flush=True)
for i in range(64):
    rmap={};emap={};rows=[];exrows=[];idx={}
    for ch,values in index.items():
        if ord(ch)%64!=i:continue
        ids=[]
        for _,rid in sorted(values):
            if rid not in rmap:
                row=list(records[rid]);refs=[]
                for eid in row[6]:
                    if eid not in emap:emap[eid]=len(exrows);exrows.append(example_groups[eid])
                    refs.append(emap[eid])
                row[6]=refs;rmap[rid]=len(rows);rows.append(row)
            ids.append(rmap[rid])
        idx[ch]=ids
    dump(f'vocab-{i:02}.json.gz',{'records':rows,'examples':exrows,'index':idx,'totals':{ch:len(ids) for ch,ids in idx.items()}})
manifest={f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in sorted(out.glob('*.json.gz'))}
(out/'checksums.json').write_text(json.dumps(manifest,indent=2)+'\n')
a.asset_source.write_text('// Generated from the publicly licensed data build.\nexport const PUBLIC_DATA_TAG = '+json.dumps(a.tag)+';\nexport const PUBLIC_DATA_HASHES: Record<string,string> = '+json.dumps(manifest,indent=2)+';\n')
print(f'{len(meta)} kanji, {sum(len(s) for s in stroke_shards)} stroke diagrams, {len(records)} headword/readings, {len(example_groups)} example groups, {sum(f.stat().st_size for f in out.glob("*.gz"))/1024/1024:.1f} MiB',flush=True)
