import { requestUrl, type Plugin } from 'obsidian';
import { PUBLIC_DATA_TAG, PUBLIC_DATA_HASHES } from './publicAssets';
export interface KanjiInfo {
	meaning: string; korean: string; components: string; radical: string;
	strokes: string; on: string; kun: string; level: string; image?:string[]|string; englishMeaning?:string; koreanGloss?:string; grade?:string;
}
export interface InfoDataset { kind?:'private'|'public'; characters: Record<string, KanjiInfo>; groups: Record<string, string[]> }
export interface StrokeDiagram { paths: string[]; numbers: { n: string; transform: string; x: string; y: string }[] }
export type Example = string | [string, [number, number, string][], string?];
export type ExampleGroup = [string, Example[]];
export type Vocabulary = [string, string, string, string, string, string, number[], string?];
export interface VocabShard { records: Vocabulary[]; examples: ExampleGroup[]; index: Record<string, number[]>; totals: Record<string, number> }
export const HAN = /\p{Script=Han}/u;
export const isKanji = (text: string) => [...text].length === 1 && HAN.test(text);
export function componentCharacters(text: string): string[] { return [...new Set([...text].filter(isKanji))]; }
export function shardIndex(ch: string): string { return String((ch.codePointAt(0) ?? 0) % 64).padStart(2, '0'); }
export function vocabularyFor(shard: VocabShard, ch: string, query: string): Vocabulary[] {
	const q = query.normalize('NFKC').toLocaleLowerCase().trim();
	return (shard.index[ch] ?? []).map(id => shard.records[id]).filter(record =>
		!!record &&
		(!q || [...record.slice(0, 5), record[7]??''].join(' ').normalize('NFKC').toLocaleLowerCase().includes(q)));
}
export function relatedGroups(data: InfoDataset, ch: string): { component: string; members: string[] }[] {
	return componentCharacters(data.characters[ch]?.components ?? '').map(component => ({
		component,
		members: [...new Set([...(data.characters[component] ? [component] : []), ...(data.groups[component] ?? [])])].filter(x => x !== ch)
	})).filter(g => g.members.length).sort((a,b) => a.members.length-b.members.length);
}

export function safeImagePaths(value: unknown): string[] {
	const list:unknown[]=Array.isArray(value)?value as unknown[]:typeof value==='string'?[value]:[];
	return [...new Set(list.filter((p):p is string=>typeof p==='string'&&p.length>0&&p.length<=500&&
		!p.startsWith('/')&&!/[\\:?#%]/.test(p)&&![...p].some(ch=>ch.charCodeAt(0)<32)&&p.split('/').every(part=>part&&part!=='.'&&part!=='..')&&
		/\.(?:png|jpe?g|webp|gif|avif)$/i.test(p)))];
}
export function preferredDatasetPath(dir:string,name:string,privateExists:boolean):string {
	return privateExists?`${dir}/dataset/${name}.json.gz`:`${dir}/public-data/${PUBLIC_DATA_TAG}/${name}.json.gz`;
}

function isObject(value:unknown):value is Record<string,unknown>{return !!value&&typeof value==='object'&&!Array.isArray(value);}

export class Dataset {
	private infoPromise?: Promise<InfoDataset>;
	private imageOverrides?:Promise<Record<string,unknown>>;
	private cache = new Map<string, unknown>();
	private pending = new Map<string, Promise<unknown>>();
	private stopped = false;
	private tail:Promise<void>=Promise.resolve();
	constructor(private plugin: Plugin) {}
	private async read<T>(name: string): Promise<T> {
		if (this.stopped) throw new Error('Plugin unloaded');
		const dir=this.plugin.manifest.dir;
		const adapter=this.plugin.app.vault.adapter;
		const privatePath=`${dir}/dataset/${name}.json.gz`;
		const isPrivate=await adapter.exists(privatePath);
		const path=preferredDatasetPath(dir!,name,isPrivate);
		let bytes:ArrayBuffer;
		if(isPrivate||await adapter.exists(path)){
			bytes=await adapter.readBinary(path);
		}else{
			const filename=name+'.json.gz';
			const expected=PUBLIC_DATA_HASHES[filename];
			if(!expected)throw new Error('Unknown public data asset');
			const response=await requestUrl({url:`https://github.com/dnfto/obsidian-kanji-popup/releases/download/${PUBLIC_DATA_TAG}/${filename}`,throw:false});
			if(response.status!==200)throw new Error('Data download failed: '+response.status);
			bytes=response.arrayBuffer;
			const digest=await crypto.subtle.digest('SHA-256',bytes);
			const actual=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
			if(actual!==expected)throw new Error('Public data checksum mismatch');
			if(this.stopped)throw new Error('Plugin unloaded');
			for(const folder of [`${dir}/public-data`,`${dir}/public-data/${PUBLIC_DATA_TAG}`]){
				if(!await adapter.exists(folder)){
					try{await adapter.mkdir(folder);}catch(error){if(!await adapter.exists(folder))throw error;}
				}
			}
			await adapter.writeBinary(path,bytes);
		}
		const stream = new Response(bytes).body;
		if (!stream) throw new Error('Cannot read dataset');
		const raw = await new Response(stream.pipeThrough(new DecompressionStream('gzip'))).text();
		if (this.stopped) throw new Error('Plugin unloaded');
		const data:unknown=JSON.parse(raw);
		if(!isObject(data))throw new Error('Invalid dataset');
		if(name==='info')data.kind=isPrivate?'private':'public';
		return data as T;
	}
	private overrides():Promise<Record<string,unknown>> {
		return this.imageOverrides??=(async()=>{
			const adapter=this.plugin.app.vault.adapter;
			const file=`${this.plugin.manifest.dir}/image-overrides.json`;
			try{
				if(!await adapter.exists(file))return {};
				const value:unknown=JSON.parse(await adapter.read(file));
				return isObject(value)?value:{};
			}catch(error){console.warn('Custom Kanji Popup: could not read image overrides',error);return {};}
		})();
	}
	async imagePaths(ch:string,info?:KanjiInfo):Promise<string[]> {
		const custom=await this.overrides();
		const paths=safeImagePaths(Object.prototype.hasOwnProperty.call(custom,ch)?custom[ch]:info?.image);
		const adapter=this.plugin.app.vault.adapter;
		const available=await Promise.all(paths.map(async path=>await adapter.exists(`${this.plugin.manifest.dir}/${path}`)));
		return paths.filter((_,index)=>available[index]);
	}
	imageResource(path:string):string {
		if(!safeImagePaths(path).length)throw new Error('Invalid image path');
		return this.plugin.app.vault.adapter.getResourcePath(`${this.plugin.manifest.dir}/${path}`);
	}

	info(): Promise<InfoDataset> {
		return this.infoPromise ??= this.read<InfoDataset>('info').catch(error => { this.infoPromise=undefined; throw error; });
	}
	private shard<T>(key: string): Promise<T> {
		if (this.cache.has(key)) {
			const item = this.cache.get(key);
			this.cache.delete(key); this.cache.set(key,item);
			return Promise.resolve(item as T);
		}
		const prior=this.pending.get(key);
		if (prior) return prior as Promise<T>;
		const task=this.tail.then(()=>this.read<T>(key)).then(data=>{
			if (!this.stopped) {
				this.cache.set(key,data);
				while(this.cache.size>3) this.cache.delete(this.cache.keys().next().value!);
			}
			return data;
		}).finally(()=>this.pending.delete(key));
		this.pending.set(key,task);this.tail=task.then(()=>undefined,()=>undefined);
		return task;
	}
	async strokes(ch: string): Promise<StrokeDiagram | undefined> { return (await this.shard<Record<string,StrokeDiagram>>('stroke-'+shardIndex(ch)))[ch]; }
	vocab(ch: string): Promise<VocabShard> { return this.shard('vocab-'+shardIndex(ch)); }
	destroy(): void { this.stopped=true; this.cache.clear(); this.infoPromise=undefined; this.imageOverrides=undefined; }
}
