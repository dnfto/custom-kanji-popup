import type { LanguagePreference } from './i18n';
import type { PenStroke, Point, PracticePrefs } from './practice';
import { HOLD_MS } from './gesture';
import { isKanji } from './data';

export type Settings=PracticePrefs&{language:LanguagePreference;hold:number;drawings:Record<string,PenStroke[]>};
export function defaultSettings():Settings{return {language:'auto',hold:HOLD_MS,speed:5,width:4,numbers:true,repeat:false,drawings:{}};}
export function isRecord(value:unknown):value is Record<string,unknown>{return !!value&&typeof value==='object'&&!Array.isArray(value);}
export function isLanguagePreference(value:unknown):value is LanguagePreference{
	return value==='auto'||value==='ko'||value==='en'||value==='ja';
}
function numberInRange(value:unknown,fallback:number,min:number,max:number):number{
	return typeof value==='number'&&Number.isFinite(value)?Math.max(min,Math.min(max,value)):fallback;
}
function validPoint(value:unknown):value is Point{
	if(!Array.isArray(value)||value.length!==2)return false;
	const [x,y]=value as unknown[];
	return typeof x==='number'&&typeof y==='number'&&Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=1&&y>=0&&y<=1;
}
export function normalizeSettings(raw:unknown):Settings{
	const defaults=defaultSettings();
	const saved=isRecord(raw)?raw:{};
	const result:Settings={
		language:isLanguagePreference(saved.language)?saved.language:defaults.language,
		hold:numberInRange(saved.hold,defaults.hold,350,800),
		speed:numberInRange(saved.speed,defaults.speed,1,10),
		width:numberInRange(saved.width,defaults.width,1,10),
		numbers:typeof saved.numbers==='boolean'?saved.numbers:defaults.numbers,
		repeat:typeof saved.repeat==='boolean'?saved.repeat:defaults.repeat,
		drawings:{},
	};
	if(!isRecord(saved.drawings))return result;
	let total=0;
	for(const [ch,rawStrokes] of Object.entries(saved.drawings).reverse()){
		if(!isKanji(ch)||!Array.isArray(rawStrokes)||Object.keys(result.drawings).length>=30)continue;
		const strokes:PenStroke[]=[];
		let count=0;
		for(const stroke of (rawStrokes as unknown[]).slice(-60)){
			if(!isRecord(stroke)||!Array.isArray(stroke.points))continue;
			const points=(stroke.points as unknown[]).slice(0,800).filter(validPoint).map(([x,y]):Point=>[x,y]);
			if(!points.length||count+points.length>6000||total+points.length>25000)continue;
			strokes.push({width:numberInRange(stroke.width,4,1,10),points});
			count+=points.length;total+=points.length;
		}
		if(strokes.length)result.drawings[ch]=strokes;
	}
	// Preserve the original LRU insertion order for future drawing saves.
	result.drawings=Object.fromEntries(Object.entries(result.drawings).reverse());
	return result;
}
export function copySettings(settings:Settings):Settings{
	return {...settings,drawings:Object.fromEntries(Object.entries(settings.drawings).map(([ch,strokes])=>[ch,strokes.map(s=>({width:s.width,points:s.points.map(([x,y]):Point=>[x,y])}))]))};
}
