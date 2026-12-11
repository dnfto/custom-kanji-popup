import { isKanji } from './data';
export const HOLD_MS=480;
export const MOVE_LIMIT=10;
export const movedTooFar = (x: number,y: number, x2: number,y2: number) => Math.hypot(x-x2,y-y2)>MOVE_LIMIT;
const NOTE_SCOPE='.workspace-leaf .markdown-preview-view, .workspace-leaf .markdown-source-view .cm-content, .ckp-modal .ckp-lookup-text';
const EXCLUDED='rt, rp, input, textarea, button, select, pre, code, .cm-inline-code, .cm-math, .math';
function pointInside(rect: DOMRect,x:number,y:number):boolean { return x>=rect.left-1&&x<=rect.right+1&&y>=rect.top-1&&y<=rect.bottom+1; }
/** Never wrap or alter editor text; use glyph geometry to find the exact character. */
export function kanjiAtPoint(target: Element,x:number,y:number): string|null {
	const scope=target.closest(NOTE_SCOPE);
	if (!scope || target.closest(EXCLUDED)) return null;
	const noneditable=target.closest('[contenteditable="false"]');
	if(noneditable && scope.contains(noneditable) && !target.closest('ruby,.custom-furigana-editor-auto'))return null;
	const doc=target.ownerDocument;
	const custom=doc as Document & {caretPositionFromPoint?: (x:number,y:number)=>{offsetNode:Node,offset:number}|null;caretRangeFromPoint?: (x:number,y:number)=>Range|null};
	const caret=custom.caretPositionFromPoint?.(x,y);
	const range=caret ? null : custom.caretRangeFromPoint?.(x,y);
	const node=caret?.offsetNode??range?.startContainer;
	const offset=caret?.offset??range?.startOffset??0;
	function charAt(text:Text, near?:number):string|null {
		if (!scope!.contains(text) || text.parentElement?.closest(EXCLUDED)) return null;
		const value=text.data;
		let pos=0;
		for (const ch of value) {
			const end=pos+ch.length;
			if (isKanji(ch) && (near===undefined || Math.abs(pos-near)<=2)) {
				const r=doc.createRange();r.setStart(text,pos);r.setEnd(text,end);
				if ([...Array.from(r.getClientRects())].some(rect=>pointInside(rect,x,y))) return ch;
			}
			pos=end;
		}
		return null;
	}
	if(node?.nodeType===3) { const ch=charAt(node as Text,offset); if(ch)return ch; }
	// CodeMirror replacement widgets and ruby often return an element rather than
	// a text caret. Search only the hit inline container, never the full document.
	const inline=target.closest('ruby,.custom-furigana-editor-auto')??target;
	if((inline.textContent?.length??0)>500) return null;
	const walker=doc.createTreeWalker(inline,4);
	for(let n=walker.nextNode();n;n=walker.nextNode()) { const ch=charAt(n as Text); if(ch)return ch; }
	return null;
}
type Pending={id:number,x:number,y:number,ch:string,target:Element,timer:number,started:number};
export class LongPress {
	private pending?:Pending;
	private suppress?:{x:number,y:number,until:number};
	constructor(private doc:Document,private open:(ch:string)=>void,private duration:()=>number=()=>HOLD_MS) {
		doc.addEventListener('pointerdown',this.down,true);
		doc.addEventListener('pointermove',this.move,true);
		doc.addEventListener('pointerup',this.up,true);
		doc.addEventListener('pointercancel',this.cancel,true);
		doc.addEventListener('scroll',this.scroll,true);
		doc.addEventListener('contextmenu',this.context,true);
		doc.addEventListener('click',this.click,true);
		doc.defaultView?.addEventListener('blur',this.cancel);
	}
	private down=(e:PointerEvent)=>{
		if(this.pending){this.cancel();return;}
		this.suppress=undefined;
		if(!e.isPrimary||e.button!==0||(e.target as Node|null)?.nodeType!==1)return;
		const target=e.target as Element;
		const ch=kanjiAtPoint(target,e.clientX,e.clientY);
		if(!ch)return;
		const p:Pending={id:e.pointerId,x:e.clientX,y:e.clientY,ch,target,timer:0,started:Date.now()};
		this.pending=p;
		p.timer=this.doc.defaultView!.setTimeout(()=>this.fire(p),this.duration());
		// Suppress only the hit element's iOS callout during a recognized hold.
		// Normal taps, selection and scrolling elsewhere are untouched.
		if(e.pointerType==='touch')p.target.classList.add('ckp-press-candidate');
	};
	private move=(e:PointerEvent)=>{const p=this.pending;if(p&&(p.id!==e.pointerId||movedTooFar(p.x,p.y,e.clientX,e.clientY)))this.cancel();};
	private up=(e:PointerEvent)=>{
		const p=this.pending;if(!p||p.id!==e.pointerId)return;
		if(Date.now()-p.started>=this.duration()&&!movedTooFar(p.x,p.y,e.clientX,e.clientY))this.fire(p);else this.cancel();
	};
	private scroll=(e:Event)=>{
		const p=this.pending;const t=e.target as Node|null;
		if(p&&(t===this.doc||t?.contains?.(p.target)))this.cancel();
	};
	private cancel=()=>{if(!this.pending)return;this.doc.defaultView?.clearTimeout(this.pending.timer);this.pending.target.classList.remove('ckp-press-candidate');this.pending=undefined;};
	private fire(p:Pending){if(this.pending!==p||!p.target.isConnected)return this.cancel();this.suppress={x:p.x,y:p.y,until:Date.now()+900};this.cancel();this.open(p.ch);}
	private context=(e:MouseEvent)=>{if(this.suppress&&Date.now()<this.suppress.until&&!movedTooFar(this.suppress.x,this.suppress.y,e.clientX,e.clientY)){e.preventDefault();e.stopPropagation();return;}if(this.pending&&!movedTooFar(this.pending.x,this.pending.y,e.clientX,e.clientY)){e.preventDefault();e.stopPropagation();}};
	private click=(e:MouseEvent)=>{if(this.suppress&&Date.now()<this.suppress.until&&!movedTooFar(this.suppress.x,this.suppress.y,e.clientX,e.clientY)){e.preventDefault();e.stopImmediatePropagation();this.suppress=undefined;}};
	destroy(){this.cancel();const d=this.doc;d.removeEventListener('pointerdown',this.down,true);d.removeEventListener('pointermove',this.move,true);d.removeEventListener('pointerup',this.up,true);d.removeEventListener('pointercancel',this.cancel,true);d.removeEventListener('scroll',this.scroll,true);d.removeEventListener('contextmenu',this.context,true);d.removeEventListener('click',this.click,true);d.defaultView?.removeEventListener('blur',this.cancel);}
}
