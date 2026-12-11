import type { StrokeDiagram } from './data';
import type { Translator } from './i18n';
export type Point=[number,number];
export type PenStroke={width:number; points:Point[]};
export type PracticePrefs={speed:number; width:number; numbers:boolean; repeat:boolean};
const NS='http://www.w3.org/2000/svg';
export class PracticeBoard {
	private svg:SVGSVGElement;
	private paths:SVGPathElement[]=[];
	private numbers:SVGTextElement[]=[];
	private canvas:HTMLCanvasElement;
	private ctx:CanvasRenderingContext2D|null;
	private drawings:PenStroke[];
	private current?:PenStroke;
	private pointer?:number;
	private timer?:number;
	private step=0;
	private running=false;
	private paused=false;
	private stopPlay?:HTMLButtonElement;
	private closed=false;
	private win:Window;
	constructor(root:HTMLElement, ch:string, diagram:StrokeDiagram|undefined, private prefs:PracticePrefs, drawings:PenStroke[], private save: (strokes:PenStroke[])=>void, private savePrefs:()=>void, private t:Translator) {
		this.win=root.ownerDocument.defaultView!;
		this.drawings=drawings.map(s=>({width:s.width,points:s.points.map(p=>[...p] as Point)}));
		const layout=root.createDiv({cls:'ckp-practice'});
		const board=layout.createDiv({cls:'ckp-board'});
		this.svg=root.ownerDocument.createElementNS(NS,'svg');
		this.svg.setAttribute('viewBox','0 0 109 109');
		this.svg.setAttribute('aria-label',ch+' '+this.t('strokeOrder'));
		board.appendChild(this.svg);
		if(diagram?.paths.length){
			for(const d of diagram.paths){
				const p=root.ownerDocument.createElementNS(NS,'path');
				p.setAttribute('d',d);p.setAttribute('fill','none');p.setAttribute('stroke-linecap','round');p.setAttribute('stroke-linejoin','round');p.setAttribute('stroke-width','3');
				this.svg.appendChild(p);this.paths.push(p);
			}
			for(const n of diagram.numbers){
				const text=root.ownerDocument.createElementNS(NS,'text');
				text.textContent=n.n;text.setAttribute('x',n.x);text.setAttribute('y',n.y);
				// KanjiVG uses numeric matrix/translate transforms. Only copy these
				// harmless geometry attributes, never arbitrary SVG/HTML.
				if(/^(?:matrix|translate)\([\d., +\-eE]+\)$/.test(n.transform))text.setAttribute('transform',n.transform);
				text.setAttribute('class','ckp-stroke-number');this.svg.appendChild(text);this.numbers.push(text);
			}
		}else{
			const glyph=root.ownerDocument.createElementNS(NS,'text');
			glyph.textContent=ch;glyph.setAttribute('x','54.5');glyph.setAttribute('y','82');glyph.setAttribute('text-anchor','middle');glyph.setAttribute('font-size','88');glyph.setAttribute('class','ckp-guide-glyph');this.svg.appendChild(glyph);
		}
		this.canvas=board.createEl('canvas',{attr:{width:'640',height:'640','aria-label':this.t('writingArea')}});
		this.ctx=this.canvas.getContext('2d');
		this.canvas.addEventListener('pointerdown',this.down);
		this.canvas.addEventListener('pointermove',this.move);
		this.canvas.addEventListener('pointerup',this.up);
		this.canvas.addEventListener('pointercancel',this.up);
		this.canvas.addEventListener('lostpointercapture',this.up);
		const controls=layout.createDiv({cls:'ckp-practice-controls'});
		const buttons=controls.createDiv({cls:'ckp-controls-row'});
		this.stopPlay=buttons.createEl('button',{text:this.t('play'),attr:{type:'button'}});
		this.stopPlay.disabled=!this.paths.length;
		this.stopPlay.addEventListener('click',()=>this.togglePlay());
		const nums=buttons.createEl('button',{text:this.t('numbers'),attr:{type:'button'}});
		const repeat=buttons.createEl('button',{text:this.t('repeat'),attr:{type:'button'}});
		const clear=buttons.createEl('button',{text:this.t('clear'),attr:{type:'button'}});
		const undo=buttons.createEl('button',{text:this.t('undo'),attr:{type:'button'}});
		const update=()=>{nums.setAttribute('aria-pressed',String(this.prefs.numbers));repeat.setAttribute('aria-pressed',String(this.prefs.repeat));this.numbers.forEach(n=>n.style.display=this.prefs.numbers?'':'none');};
		nums.addEventListener('click',()=>{this.prefs.numbers=!this.prefs.numbers;update();this.savePrefs();});
		repeat.addEventListener('click',()=>{this.prefs.repeat=!this.prefs.repeat;update();this.savePrefs();});
		clear.addEventListener('click',()=>{this.drawings=[];this.current=undefined;this.redraw();this.save(this.drawings);});
		undo.addEventListener('click',()=>{this.drawings.pop();this.current=undefined;this.redraw();this.save(this.drawings);});
		this.slider(controls,this.t('speed'),this.prefs.speed,v=>{this.prefs.speed=v;this.savePrefs();});
		this.slider(controls,this.t('penWidth'),this.prefs.width,v=>{this.prefs.width=v;this.savePrefs();});
		if(!diagram?.paths.length)controls.createDiv({cls:'ckp-muted',text:this.t('noStroke')});
		update();this.redraw();
	}
	private slider(root:HTMLElement,label:string,value:number,change:(v:number)=>void){
		const row=root.createEl('label',{cls:'ckp-slider'});row.createSpan({text:label});
		const el=row.createEl('input',{attr:{type:'range',min:'1',max:'10',value:String(value)}});
		const val=row.createSpan({text:String(value)});
		el.addEventListener('input',()=>{val.setText(el.value);change(+el.value);});
	}
	private point(e:PointerEvent):Point{const r=this.canvas.getBoundingClientRect();return [Math.max(0,Math.min(1,(e.clientX-r.left)/Math.max(1,r.width))),Math.max(0,Math.min(1,(e.clientY-r.top)/Math.max(1,r.height)))];}
	private down=(e:PointerEvent)=>{if(this.pointer!==undefined||e.button!==0)return;e.preventDefault();this.pointer=e.pointerId;this.canvas.setPointerCapture(e.pointerId);this.current={width:this.prefs.width,points:[this.point(e)]};this.redraw();};
	private move=(e:PointerEvent)=>{if(this.pointer!==e.pointerId||!this.current)return;e.preventDefault();const p=this.point(e);const last=this.current.points[this.current.points.length-1];if(Math.hypot(p[0]-last[0],p[1]-last[1])<.002||this.current.points.length>=800)return;this.current.points.push(p);
		const ctx=this.ctx;if(ctx){
			const w=this.canvas.width;ctx.strokeStyle=this.win.getComputedStyle(this.canvas).getPropertyValue('--text-accent').trim()||'#7851a9';ctx.lineWidth=this.current.width*w/240;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();ctx.moveTo(last[0]*w,last[1]*w);ctx.lineTo(p[0]*w,p[1]*w);ctx.stroke();
		}};
	private up=(e:PointerEvent)=>{if(this.pointer!==e.pointerId)return;this.pointer=undefined;if(this.current){this.drawings.push(this.current);this.drawings=this.drawings.slice(-60);
			while(this.drawings.length>1&&this.drawings.reduce((n,s)=>n+s.points.length,0)>6000)this.drawings.shift();this.current=undefined;this.save(this.drawings);}this.redraw();};
	private redraw(){
		const ctx=this.ctx;if(!ctx)return;const w=this.canvas.width;ctx.clearRect(0,0,w,w);
		ctx.strokeStyle=this.win.getComputedStyle(this.canvas).getPropertyValue('--text-accent').trim()||'#7851a9';ctx.fillStyle=ctx.strokeStyle;
		for(const s of [...this.drawings,...(this.current?[this.current]:[])]){
			if(!s.points.length)continue;ctx.lineWidth=s.width*w/240;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();
			const [x,y]=s.points[0];ctx.moveTo(x*w,y*w);
			for(const [a,b] of s.points.slice(1))ctx.lineTo(a*w,b*w);
			if(s.points.length===1){ctx.arc(x*w,y*w,ctx.lineWidth/2,0,Math.PI*2);ctx.fill();}else ctx.stroke();
		}
	}
	private togglePlay(){
		if(this.running){this.running=false;this.paused=true;this.win.clearTimeout(this.timer);this.stopPlay!.setText(this.t('resume'));return;}
		if(!this.paused){this.step=0;this.paths.forEach(p=>{p.classList.remove('ckp-stroke-active');p.style.removeProperty('stroke-dasharray');p.style.removeProperty('stroke-dashoffset');});}
		this.running=true;this.paused=false;this.stopPlay!.setText(this.t('pause'));this.advance();
	}
	private advance(){
		if(this.closed||!this.running)return;
		if(this.step>=this.paths.length){
			if(this.prefs.repeat){this.timer=this.win.setTimeout(()=>{this.step=0;this.paths.forEach(p=>p.classList.remove('ckp-stroke-active'));this.advance();},600);}
			else{this.running=false;this.stopPlay!.setText(this.t('replay'));}
			return;
		}
		const path=this.paths[this.step++];
		let length=0;try{length=path.getTotalLength();}catch{}
		path.style.transition='none';path.style.strokeDasharray=String(length);path.style.strokeDashoffset=String(length);
		path.classList.add('ckp-stroke-active');
		path.getBoundingClientRect(); // flush before animation
		const duration=650-this.prefs.speed*50;
		path.style.transition=`stroke-dashoffset ${duration}ms linear`;path.style.strokeDashoffset='0';
		this.timer=this.win.setTimeout(()=>this.advance(),duration+80);
	}
	destroy(){this.closed=true;this.running=false;this.win.clearTimeout(this.timer);this.canvas.removeEventListener('pointerdown',this.down);this.canvas.removeEventListener('pointermove',this.move);this.canvas.removeEventListener('pointerup',this.up);this.canvas.removeEventListener('pointercancel',this.up);this.canvas.removeEventListener('lostpointercapture',this.up);}
}
