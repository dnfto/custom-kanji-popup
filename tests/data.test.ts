import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { componentCharacters, isKanji, shardIndex, vocabularyFor, relatedGroups, safeImagePaths, preferredDatasetPath, Dataset, type InfoDataset, type VocabShard, type StrokeDiagram } from '../src/data';
import { movedTooFar } from '../src/gesture';
import { resolveLanguage, translator, translatePos } from '../src/i18n';
import { normalizeSettings, copySettings } from '../src/settings';
const read=<T>(name:string):T=>JSON.parse(gunzipSync(readFileSync(`dataset/${name}.json.gz`)).toString());
const fixture: VocabShard = {
 records:[['漢字','かんじ','한자','','명사','k',[]],['漢語','かんご','한자어','','명사','n',[]],['漢文','かんぶん','한문','','명사','b',[]]],
 examples:[], index:{漢:[0,1,2]}, totals:{漢:3}
};
assert.equal(vocabularyFor(fixture,'漢','').length,3,'all sources are included');
assert.deepEqual(vocabularyFor(fixture,'漢','한자').map(r=>r[0]),['漢字','漢語']);
assert.deepEqual(vocabularyFor(fixture,'漢','かんぶん').map(r=>r[0]),['漢文']);
assert.equal(vocabularyFor(fixture,'漢','Naver').length,0);
assert.equal(resolveLanguage('auto','ja-JP'),'ja');
assert.equal(resolveLanguage('auto','ko'),'ko');
assert.equal(resolveLanguage('auto','fr'),'en');
assert.equal(resolveLanguage('en','ko'),'en');
assert.equal(translator('en')('moreCount',{shown:12,total:20}),'Show more (12/20)');
assert.equal(translator('ja')('examples',{count:5}),'用例（5）');
assert.equal(translatePos('명사·동사','en'),'Noun · Verb');
assert.equal(translatePos('명사·동사','ja'),'名詞・動詞');
if(existsSync('dataset/info.json.gz')){
	const info=read<InfoDataset>('info');
	assert.ok(Object.keys(info.characters).length>3200);
	assert.ok(info.characters['漢'].on.includes('カン'));
	assert.deepEqual(componentCharacters(info.characters['漢'].components),['氵','廿','口','夫']);
	assert.ok(relatedGroups(info,'漢').some(g=>g.component==='氵'&&g.members.includes('海')));
	assert.ok(info.characters['漢'].image===undefined||Array.isArray(info.characters['漢'].image));
	assert.equal(isKanji('𠮷'),true);assert.equal(isKanji('かな'),false);
	const shard=read<VocabShard>('vocab-'+shardIndex('漢'));
	const records=vocabularyFor(shard,'漢','');
	assert.ok(records.length>0);
	assert.ok(records.every(r=>r[0].includes('漢')));
	assert.ok(records.some(r=>r[5]==='n'||r[5]==='b'));
	assert.ok(records.some(r=>r[5]==='k'||r[5]==='b'));
	assert.ok(vocabularyFor(shard,'漢','漢字').every(r=>r.slice(0,6).join(' ').includes('漢字')));
	for(const r of records)for(const index of r[6])assert.ok(shard.examples[index]);
	const stroke=read<Record<string,StrokeDiagram>>('stroke-'+shardIndex('漢'))['漢'];
	assert.equal(stroke.paths.length,13);
	assert.equal(movedTooFar(0,0,6,6),false);assert.equal(movedTooFar(0,0,11,0),true);
}
assert.deepEqual(safeImagePaths(['images/漢.png','../secret.png','https://example.com/a.png','images/a.svg','images/漢.png','images/字.webp']),['images/漢.png','images/字.webp']);
assert.equal(preferredDatasetPath('plugin','info',true),'plugin/dataset/info.json.gz');
assert.match(preferredDatasetPath('plugin','info',false),/plugin\/public-data\/data-20261208\/info.json.gz/);
const privateInfo={characters:{漢:{meaning:'private',image:['dataset/images/kanji.webp']}},groups:{}};
const publicInfo={kind:'public',characters:{漢:{meaning:'public',image:[]}},groups:{}};
const {gzipSync}=await import('node:zlib');
function adapterDataset(hasPrivate:boolean){
 const reads:string[]=[];
 const adapter={
  exists:async(path:string)=>path.endsWith('image-overrides.json')||path==='plugin/images/custom.png'||path.includes('/public-data/')||(hasPrivate&&path.includes('/dataset/')),
  readBinary:async(path:string)=>{reads.push(path);const bytes=gzipSync(JSON.stringify(path.includes('/dataset/')?privateInfo:publicInfo));return bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength);},
  read:async()=>JSON.stringify({字:['images/custom.png','images/missing.png']}),
  getResourcePath:(path:string)=>'app://'+path,
 };
 return {dataset:new Dataset({manifest:{dir:'plugin'},app:{vault:{adapter}}} as never),reads};
}
for(const privateAvailable of [true,false]){
 const {dataset,reads}=adapterDataset(privateAvailable);
 const info=await dataset.info();
 assert.equal(info.characters['漢'].meaning,privateAvailable?'private':'public');
 assert.deepEqual(await dataset.imagePaths('漢',info.characters['漢']),privateAvailable?['dataset/images/kanji.webp']:[]);
 assert.deepEqual(await dataset.imagePaths('字'),['images/custom.png']);
 assert.equal(dataset.imageResource('images/custom.png'),'app://plugin/images/custom.png');
 assert.equal(reads.length,1);
 dataset.destroy();
}
if(existsSync('public-data/info.json.gz')){
 const data=<T>(name:string):T=>JSON.parse(gunzipSync(readFileSync(`public-data/${name}.json.gz`)).toString());
 const info=data<InfoDataset>('info');
 assert.equal(info.kind,'public');
 assert.ok(Object.keys(info.characters).length>=10000);
 assert.ok(Object.values(info.characters).every(row=>Array.isArray(row.image)&&row.image.length===0),'every public image slot is empty');
 assert.ok(info.characters['漢'].on.includes('カン'));
 const strokes=data<Record<string,StrokeDiagram>>('stroke-'+shardIndex('漢'))['漢'];
 assert.equal(strokes.paths.length,13);
 const shard=data<VocabShard>('vocab-'+shardIndex('漢'));
 const words=vocabularyFor(shard,'漢','漢字');
 assert.ok(words.length>0);
 assert.ok(words.some(w=>w[7]?.length));
 assert.ok(shard.examples.some(group=>group[1].some(e=>Array.isArray(e)&&e[2])));
 assert.ok(shard.records.every(r=>r[5]==='open'),'no personal dictionary source records');
}
const normalized=normalizeSettings({language:'ja',hold:999,width:0,speed:NaN,numbers:false,repeat:true,drawings:{漢:[{width:4,points:[[.1,.2],[.3,.4],[Infinity,.5]]}],bad:[]}});
assert.equal(normalized.language,'ja');
assert.equal(normalized.hold,800);
assert.equal(normalized.width,1);
assert.equal(normalized.speed,5);
assert.equal(normalized.numbers,false);
assert.deepEqual(normalized.drawings['漢'][0].points,[[.1,.2],[.3,.4]]);
const copied=copySettings(normalized);
copied.drawings['漢'][0].points[0][0]=.9;
assert.equal(normalized.drawings['漢'][0].points[0][0],.1);
assert.equal(normalizeSettings(null).language,'auto');
assert.equal(normalizeSettings({language:42,drawings:'invalid'}).language,'auto');
console.log('Search, locale, private priority, image customization, public dataset and attributed examples: passed');
