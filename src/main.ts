import { Modal, Notice, Plugin, PluginSettingTab, Setting, setIcon, getLanguage, type Command } from 'obsidian';
import { Dataset, componentCharacters, isKanji, relatedGroups, vocabularyFor, type InfoDataset, type KanjiInfo, type VocabShard, type Example, type Vocabulary } from './data';
import { LongPress, HOLD_MS } from './gesture';
import { alignKanjiReading } from './readingAlignment';
import { resolveLanguage, translator, translatePos, type LanguagePreference, type Key } from './i18n';
import { PracticeBoard, type PenStroke, type PracticePrefs } from './practice';

type Tab='write'|'components'|'vocab';
type History={ch:string;tab:Tab;query:string;visible:number};
type Settings=PracticePrefs&{language:LanguagePreference;hold:number; drawings:Record<string,PenStroke[]>};
const DEFAULT:Settings={language:'auto',hold:HOLD_MS,speed:5,width:4,numbers:true,repeat:false,drawings:{}};
const PAGE=12;

class KanjiPopup extends Modal {
	private history:History[]=[];
	private index=-1;
	private serial=0;
	private closed=false;
	private board?:PracticeBoard;
	private panel!:HTMLElement;
	private title!:HTMLElement;
	private nav!:HTMLElement;
	private tabs!:HTMLElement;
	private info?:InfoDataset;
	private t=(key:Key,params?:Record<string,string|number>)=>this.plugin.t(key,params);
	constructor(private plugin:KanjiPopupPlugin,ch:string){super(plugin.app);this.history.push({ch,tab:'write',query:'',visible:PAGE});this.index=0;}
	get current(){return this.history[this.index];}
	onOpen(){
		this.closed=false;
		this.modalEl.addClass('ckp-modal');
		const root=this.contentEl;root.empty();
		this.nav=root.createDiv({cls:'ckp-history'});
		this.title=root.createDiv({cls:'ckp-title'});
		this.tabs=root.createDiv({cls:'ckp-tabs',attr:{role:'tablist','aria-label':this.t('info')}});
		this.panel=root.createDiv({cls:'ckp-panel',attr:{role:'tabpanel'}});
		void this.render();
	}
	navigate(ch:string){
		if(!isKanji(ch)||this.current.ch===ch)return;
		this.history.splice(this.index+1);
		this.history.push({ch,tab:'write',query:'',visible:PAGE});
		if(this.history.length>60)this.history.shift();
		this.index=this.history.length-1;void this.render();
	}
	private go(delta:number){const i=this.index+delta;if(i<0||i>=this.history.length)return;this.index=i;void this.render();}
	private iconButton(root:HTMLElement,icon:string,label:string,action:()=>void,disabled=false){
		const button=root.createEl('button',{cls:'clickable-icon',attr:{type:'button','aria-label':label,title:label}});
		setIcon(button,icon);button.disabled=disabled;button.addEventListener('click',action);return button;
	}
	private alive(id:number){return !this.closed&&id===this.serial;}
	private async render(){
		const id=++this.serial;this.board?.destroy();this.board=undefined;
		const state=this.current;const ch=state.ch;
		this.nav.empty();this.iconButton(this.nav,'arrow-left',this.t('prev'),()=>this.go(-1),this.index<=0);
		this.nav.createSpan({text:`${this.index+1} / ${this.history.length}`,cls:'ckp-muted'});
		this.iconButton(this.nav,'arrow-right',this.t('next'),()=>this.go(1),this.index>=this.history.length-1);
		this.title.empty();this.title.createSpan({cls:'ckp-glyph',text:ch});const titleText=this.title.createDiv({cls:'ckp-title-text'});titleText.createEl('h2',{text:this.t('info')});const meaning=titleText.createDiv({cls:'ckp-muted ckp-lookup-text',text:this.t('loading')});
		this.tabs.empty();
		for(const [key,label] of [['write',this.t('write')],['components',this.t('components')],['vocab',this.t('vocab')]] as const){
			const b=this.tabs.createEl('button',{text:label,attr:{type:'button',role:'tab','aria-selected':String(state.tab===key)}});
			b.addEventListener('click',()=>{if(this.current.tab!==key){this.current.tab=key;void this.render();}});
		}
		this.panel.empty();this.panel.scrollTop=0;const loading=this.panel.createDiv({cls:'ckp-empty',text:this.t('infoLoading')});
		try{this.info??=await this.plugin.dataset.info();}
		catch(error){if(this.alive(id))loading.setText(this.t('infoError'));return;}
		if(!this.alive(id))return;
		const info=this.info.characters[ch];
		meaning.setText(this.kanjiMeaning(info)||info?.korean||this.t('noMeaning'));
		this.panel.empty();
		if(state.tab==='write')await this.renderWrite(id,ch,info);
		else if(state.tab==='components')this.renderComponents(ch,info);
		else await this.renderVocab(id,state);
	}
	private async renderWrite(id:number,ch:string,info?:KanjiInfo){
		if(info){
			const facts=this.panel.createDiv({cls:'ckp-facts'});
			for(const [label,value] of [[this.t(this.info?.kind==='public'?'koreanReading':'koreanMeaning'),info.korean],[this.t('radical'),info.radical],[this.t('strokes'),info.strokes],[this.t('on'),info.on],[this.t('kun'),info.kun],[this.t('level'),info.level],[this.t('schoolGrade'),info.grade],[this.t('components'),info.components]]){
				if(!value)continue;const row=facts.createDiv({cls:'ckp-fact'});row.createSpan({cls:'ckp-fact-label',text:label});row.createSpan({cls:'ckp-lookup-text',text:value});
			}
		}else this.panel.createDiv({cls:'ckp-muted',text:this.t('noInfo')});
		await this.renderImages(id,ch,info);
		if(!this.alive(id))return;
		const area=this.panel.createDiv();const msg=area.createDiv({cls:'ckp-empty',text:this.t('strokeLoading')});
		let diagram;try{diagram=await this.plugin.dataset.strokes(ch);}catch{if(this.alive(id))msg.setText(this.t('strokeError'));}
		if(!this.alive(id))return;
		area.empty();
		this.board=new PracticeBoard(area,ch,diagram,this.plugin.settings,this.plugin.settings.drawings[ch]??[],strokes=>this.plugin.saveDrawing(ch,strokes),()=>this.plugin.scheduleSave(),this.t);
	}
	private kanjiMeaning(info?:KanjiInfo):string {
		if(!info)return '';
		if(this.info?.kind==='public'){
			return this.plugin.language==='ko'?(info.koreanGloss||info.englishMeaning||info.meaning):(info.englishMeaning||info.koreanGloss||info.meaning);
		}
		return info.meaning;
	}
	private async renderImages(id:number,ch:string,info?:KanjiInfo){
		const current=await this.plugin.dataset.imagePaths(ch,info);
		const components=await Promise.all(componentCharacters(info?.components??'').filter(c=>c!==ch).map(async c=>({ch:c,paths:await this.plugin.dataset.imagePaths(c,this.info?.characters[c])})));
		if(!this.alive(id))return;
		const section=(label:string,groups:{ch:string;paths:string[]}[])=>{
			const count=groups.reduce((n,g)=>n+g.paths.length,0);
			if(!count)return;
			const details=this.panel.createEl('details',{cls:'ckp-group ckp-image-group'});
			details.createEl('summary',{text:`${label} (${count})`});
			let initialized=false;
			details.addEventListener('toggle',()=>{
				if(!details.open||initialized)return;initialized=true;
				const body=details.createDiv({cls:'ckp-images'});
				for(const group of groups){
					if(!group.paths.length)continue;
					body.createDiv({cls:'ckp-muted',text:group.ch});
					for(const path of group.paths){
						const image=body.createEl('img',{attr:{src:this.plugin.dataset.imageResource(path),alt:`${this.t('imageAlt')} ${group.ch}`,loading:'lazy'}});
						image.addEventListener('error',()=>{image.remove();});
					}
				}
			});
		};
		section(this.t('images'),[{ch,paths:current}]);
		section(this.t('componentImages'),components);
	}
	private renderComponents(ch:string,info?:KanjiInfo){
		if(info?.components)this.panel.createDiv({cls:'ckp-component-formula ckp-lookup-text',text:info.components});
		const groups=relatedGroups(this.info!,ch);
		if(!groups.length){this.panel.createDiv({cls:'ckp-empty',text:this.t('noComponents')});return;}
		for(const group of groups){
			const details=this.panel.createEl('details',{cls:'ckp-group'});
			details.createEl('summary',{text:this.t('componentGroup',{component:group.component,count:group.members.length})});
			let initialized=false;
			details.addEventListener('toggle',()=>{
				if(!details.open||initialized)return;initialized=true;
				const grid=details.createDiv({cls:'ckp-related-grid'});
				let shown=0;
				const more=details.createEl('button',{cls:'ckp-more',text:this.t('more'),attr:{type:'button'}});
				const add=()=>{for(const related of group.members.slice(shown,shown+24)){
					const card=grid.createEl('button',{cls:'ckp-related-card',attr:{type:'button'}});
					card.createSpan({cls:'ckp-related-glyph',text:related});
					card.createSpan({cls:'ckp-muted',text:this.kanjiMeaning(this.info!.characters[related])||this.info!.characters[related]?.korean||''});
					card.addEventListener('click',()=>this.navigate(related));
				}shown=Math.min(group.members.length,shown+24);more.hidden=shown>=group.members.length;more.setText(this.t('moreCount',{shown,total:group.members.length}));};
				more.addEventListener('click',add);add();
			});
		}
	}
	private async renderVocab(id:number,state:History){
		const toolbar=this.panel.createDiv({cls:'ckp-search'});
		const search=toolbar.createEl('input',{attr:{type:'search',placeholder:this.t('searchPlaceholder'),'aria-label':this.t('searchLabel')}});
		search.value=state.query;

		const meta=this.panel.createDiv({cls:'ckp-muted',text:this.t('vocabLoading')});
		const list=this.panel.createDiv({cls:'ckp-vocab-list'});
		const more=this.panel.createEl('button',{cls:'ckp-more',text:this.t('more'),attr:{type:'button'}});more.hidden=true;
		let shard:VocabShard;
		try{shard=await this.plugin.dataset.vocab(state.ch);}catch{if(this.alive(id))meta.setText(this.t('vocabError'));return;}
		if(!this.alive(id))return;
		const render=()=>{
			if(!this.alive(id))return;
			const matches=vocabularyFor(shard,state.ch,state.query);
			const stored=shard.index[state.ch]?.length??0,total=shard.totals[state.ch]??stored;
			meta.setText(this.t('resultCount',{count:matches.length.toLocaleString(),stored:stored.toLocaleString(),total:total.toLocaleString()}));
			list.empty();
			for(const record of matches.slice(0,state.visible))this.renderWord(list,record,shard,state);
			if(!matches.length)list.createDiv({cls:'ckp-empty',text:this.t('emptyVocab')});
			more.hidden=matches.length<=state.visible;more.setText(this.t('moreCount',{shown:Math.min(state.visible,matches.length),total:matches.length}));
		};
		search.addEventListener('input',()=>{state.query=search.value;state.visible=PAGE;render();});
		more.addEventListener('click',()=>{const scroll=this.panel.scrollTop;state.visible+=PAGE;render();this.panel.scrollTop=scroll;});
		render();
	}
	private renderWord(list:HTMLElement,record:Vocabulary,shard:VocabShard,state:History){
		const [word,reading,meaning,pronunciation,pos,,ids,englishMeaning]=record;
		const card=list.createEl('article',{cls:'ckp-vocab-item'});
		const head=card.createDiv({cls:'ckp-vocab-head'});
		const text=head.createSpan({cls:'ckp-vocab-word ckp-lookup-text'});
		this.appendReading(text,word,reading,state.ch);
		const badges=head.createDiv({cls:'ckp-badges'});if(pos)badges.createSpan({cls:'ckp-badge',text:translatePos(pos,this.plugin.language)});
		card.createDiv({cls:'ckp-meaning ckp-lookup-text',text:[this.plugin.language==='ko'?meaning:(englishMeaning||meaning),pronunciation&&pronunciation!==meaning?this.t('pronunciation')+' '+pronunciation:''].filter(Boolean).join(' · ')});
		const rows=new Map<string,Example>();
		for(const i of ids??[]){const group=shard.examples[i];if(!group)continue;for(const example of group[1]??[]){const s=Array.isArray(example)?example[0]:example;if(s&&!rows.has(s))rows.set(s,example);}}
		if(!rows.size)return;
		const details=card.createEl('details',{cls:'ckp-examples'});details.createEl('summary',{text:this.t('examples',{count:rows.size})});
		let initialized=false;
		details.addEventListener('toggle',()=>{
			if(!details.open||initialized)return;
			initialized=true;
			const body=details.createDiv({cls:'ckp-example-list ckp-lookup-text',attr:{tabindex:'0',role:'region','aria-label':this.t('examples',{count:rows.size})}});
			const examples=[...rows.values()];
			let shown=0;
			const append=()=>{
				for(const example of examples.slice(shown,shown+40))this.renderExample(body,example);
				shown=Math.min(examples.length,shown+40);
			};
			body.addEventListener('scroll',()=>{
				if(shown<examples.length&&body.scrollHeight-body.scrollTop-body.clientHeight<80)append();
			},{passive:true});
			append();
		});
	}
	private renderExample(body:HTMLElement,example:Example){
		const row=body.createDiv({cls:'ckp-example'});if(typeof example==='string'){row.setText(example);return;}
		const [text,spans,sourceId]=example;let cursor=0;
		for(const [start,end,reading] of spans??[]){
			if(!Number.isInteger(start)||!Number.isInteger(end)||start<cursor||end<=start||end>text.length||!reading)continue;
			row.appendText(text.slice(cursor,start));this.appendReading(row,text.slice(start,end),reading,'');cursor=end;
		}
		row.appendText(text.slice(cursor));
		if(sourceId&&/^\d+$/.test(sourceId)){
			const credit=row.createDiv({cls:'ckp-example-credit'});
			credit.createEl('a',{text:`Tatoeba #${sourceId}`,href:`https://tatoeba.org/en/sentences/show/${sourceId}`,attr:{target:'_blank',rel:'noopener noreferrer'}});
		}
	}
	private appendReading(root:HTMLElement,word:string,reading:string,focus:string){
		const base=(el:HTMLElement,value:string)=>{for(const ch of value){if(ch===focus&&focus)el.createSpan({text:ch,cls:'ckp-current-kanji'});else el.appendText(ch);}};
		const ruby=(value:string,yomi:string)=>{const el=root.createEl('ruby');base(el,value);el.createEl('rt',{text:yomi});};
		if(!reading||![...word].some(isKanji)){base(root,word);return;}
		const matches=alignKanjiReading(word,reading);
		if(!matches.length){ruby(word,reading);return;}
		let cursor=0;
		for(const m of matches){base(root,word.slice(cursor,m.start));ruby(m.base,m.reading);cursor=m.end;}
		base(root,word.slice(cursor));
	}
	onClose(){this.closed=true;this.serial++;this.board?.destroy();this.contentEl.empty();this.plugin.modalClosed(this);}
}

class PopupSettings extends PluginSettingTab {
	constructor(private plugin:KanjiPopupPlugin){super(plugin.app,plugin);}
	display(){this.containerEl.empty();
		const t=this.plugin.t.bind(this.plugin);
		this.containerEl.createEl('p',{text:t('help')});
		new Setting(this.containerEl).setName(t('language')).setDesc(t('languageDesc')).addDropdown(d=>d
			.addOption('auto',t('autoLanguage')).addOption('ko','한국어').addOption('en','English').addOption('ja','日本語')
			.setValue(this.plugin.settings.language).onChange(value=>{
				this.plugin.settings.language=value as LanguagePreference;this.plugin.languageChanged();this.display();
			}));
		new Setting(this.containerEl).setName(t('hold')).setDesc(t('holdDesc'))
			.addSlider(s=>s.setLimits(350,800,25).setValue(this.plugin.settings.hold).setDynamicTooltip().onChange(v=>{this.plugin.settings.hold=v;this.plugin.scheduleSave();}));
		new Setting(this.containerEl).setName(t('showNumbers')).addToggle(t=>t.setValue(this.plugin.settings.numbers).onChange(v=>{this.plugin.settings.numbers=v;this.plugin.scheduleSave();}));
		new Setting(this.containerEl).setName(t('repeatPlayback')).addToggle(t=>t.setValue(this.plugin.settings.repeat).onChange(v=>{this.plugin.settings.repeat=v;this.plugin.scheduleSave();}));
		new Setting(this.containerEl).setName(t('sources')).setDesc(t('sourceDesc')).setHeading();
		const links=this.containerEl.createDiv({cls:'ckp-source-links'});
		for(const [name,url] of [
			['JMdict / KANJIDIC2 / KRADFILE · EDRDG (CC BY-SA 4.0)','https://www.edrdg.org/edrdg/licence.html'],
			['KanjiVG · Ulrich Apel (CC BY-SA 3.0)','https://kanjivg.tagaini.net/'],
			['Korean Wiktionary (CC BY-SA 4.0)','https://ko.wiktionary.org/'],
			['Tanaka Corpus / Tatoeba (CC BY)','https://www.edrdg.org/wiki/Tanaka_Corpus.html']
		])links.createEl('div').createEl('a',{text:name,href:url,attr:{target:'_blank',rel:'noopener noreferrer'}});

	}
}

export default class KanjiPopupPlugin extends Plugin {
	settings:Settings={...DEFAULT,drawings:{}};
	dataset!:Dataset;
	private modal?:KanjiPopup;
	private gestures=new Map<Document,LongPress>();
	private saveTimer?:number;
	private saveTail=Promise.resolve();
	private command?:Command;
	get language(){return resolveLanguage(this.settings.language,getLanguage());}
	t(key:Key,params?:Record<string,string|number>){return translator(this.language)(key,params);}
	languageChanged(){if(this.command)this.command.name=this.t('command');this.modal?.close();this.scheduleSave();}
	async onload(){
		const saved=await this.loadData().catch(()=>null);
		this.settings={...DEFAULT,...(saved&&typeof saved==='object'?saved:{}),drawings:saved?.drawings??{}};
		if(!['auto','ko','en','ja'].includes(this.settings.language))this.settings.language='auto';
		this.settings.hold=Math.max(350,Math.min(800,Number(this.settings.hold)||HOLD_MS));
		this.settings.speed=Math.max(1,Math.min(10,Number(this.settings.speed)||5));
		this.settings.width=Math.max(1,Math.min(10,Number(this.settings.width)||4));
		this.dataset=new Dataset(this);this.attach(document);
		this.registerEvent(this.app.workspace.on('window-open',win=>this.attach(win.doc)));
		this.registerEvent(this.app.workspace.on('window-close',win=>{this.gestures.get(win.doc)?.destroy();this.gestures.delete(win.doc);}));
		this.addSettingTab(new PopupSettings(this));
		// Keyboard access is optional; normal clicks in notes never open a popup.
		this.command=this.addCommand({id:'show-selected-kanji',name:this.t('command'),editorCallback:editor=>{
			const ch=[...editor.getSelection()].find(isKanji);if(ch)this.openKanji(ch);else new Notice(this.t('selectKanji'));
		}});
	}
	private attach(doc:Document){if(!this.gestures.has(doc))this.gestures.set(doc,new LongPress(doc,ch=>this.openKanji(ch),()=>this.settings.hold));}
	openKanji(ch:string){if(!isKanji(ch))return;if(this.modal){this.modal.navigate(ch);return;}this.modal=new KanjiPopup(this,ch);this.modal.open();}
	modalClosed(modal:KanjiPopup){if(this.modal===modal)this.modal=undefined;}
	saveDrawing(ch:string,strokes:PenStroke[]){
		delete this.settings.drawings[ch];if(strokes.length)this.settings.drawings[ch]=strokes;
		const points=()=>Object.values(this.settings.drawings).reduce((n,strokes)=>n+strokes.reduce((m,stroke)=>m+stroke.points.length,0),0);
		while(Object.keys(this.settings.drawings).length>30||points()>25000)delete this.settings.drawings[Object.keys(this.settings.drawings)[0]];
		this.scheduleSave();
	}
	scheduleSave(){if(this.saveTimer!==undefined)window.clearTimeout(this.saveTimer);this.saveTimer=window.setTimeout(()=>{this.saveTimer=undefined;this.flushSave();},300);}
	private flushSave(){const snapshot=JSON.parse(JSON.stringify(this.settings));this.saveTail=this.saveTail.then(()=>this.saveData(snapshot)).catch(error=>{console.warn('Custom Kanji Popup: settings save failed',error);});}
	onunload(){this.modal?.close();this.dataset?.destroy();for(const gesture of this.gestures.values())gesture.destroy();this.gestures.clear();if(this.saveTimer!==undefined){window.clearTimeout(this.saveTimer);this.flushSave();}}
}
