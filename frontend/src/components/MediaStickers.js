import {createElement as h,Fragment,useRef,useState} from 'react';
import {mediaStyle,normalizedOverlay,optionLabel,OVERLAY_FONTS,OVERLAY_STYLES} from '../lib/social-overlay.js';
import {MAX_STICKERS,visibleStickers,stickerMove} from '../../../shared/media-stickers.mjs';
export function OverlayText({entry={}}){
 const rows=[{...entry,id:'primary',text:entry.overlayText??entry.text},...visibleStickers(entry.textStickers)];
 return h(Fragment,null,...rows.filter(row=>typeof row.text==='string'&&row.text.trim()).map(row=>{const appearance=normalizedOverlay(row);return h('span',{key:row.id,dir:'auto',className:`social-media-overlay social-text-${appearance.textStyle} social-font-${appearance.textFont}`,style:mediaStyle(row)},row.text.trim());}));
}
export function DraggableOverlay({draft,setDraft,disabled=false,selectedId,onSelect,onEdit}){
 const editTap=useRef(false),drag=useRef(null),[localSelected,setLocalSelected]=useState('primary'),selected=selectedId??localSelected;
 const select=id=>{setLocalSelected(id);onSelect?.(id);};
 const rows=[{...draft,id:'primary',text:draft.text},...visibleStickers(draft.textStickers)];
 const update=(id,patch)=>setDraft(old=>id==='primary'?{...old,...patch}:{...old,textStickers:(old.textStickers||[]).map(row=>row.id===id?{...row,...patch}:row)});
 const stop=e=>{const state=drag.current;if(!state?.points.has(e.pointerId))return;state.points.delete(e.pointerId);if(state.points.size){state.initial=[...state.points.values()];state.row=state.last;}else{editTap.current=!state.moved;drag.current=null;}if(e.currentTarget.hasPointerCapture?.(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);};
 return h('div',{className:'media-sticker-canvas','aria-label':'Drag text and emoji on your media'},...rows.filter(row=>row.text?.trim()).map(row=>{
  const appearance=normalizedOverlay(row);
  return h('button',{key:row.id,type:'button',disabled,dir:'auto','aria-label':`Move ${row.text}`,'aria-pressed':selected===row.id,className:`social-media-overlay media-sticker-handle social-text-${appearance.textStyle} social-font-${appearance.textFont}`,style:mediaStyle(row),
   onPointerDown:e=>{if(disabled||e.button>0)return;e.preventDefault();e.stopPropagation?.();select(row.id);const state=drag.current?.id===row.id?drag.current:{id:row.id,points:new Map(),box:e.currentTarget.parentElement.getBoundingClientRect(),last:appearance,moved:false};editTap.current=false;if(state.points.size>=2)return;if(state.points.size)state.moved=true;state.points.set(e.pointerId,{x:e.clientX,y:e.clientY});state.row=state.last;state.initial=[...state.points.values()];drag.current=state;e.currentTarget.setPointerCapture?.(e.pointerId);},
   onPointerMove:e=>{const state=drag.current;if(!state?.points.has(e.pointerId)||!state.box.width||!state.box.height)return;state.points.set(e.pointerId,{x:e.clientX,y:e.clientY});const current=[...state.points.values()],middle=points=>points.length>1?{x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2}:points[0],before=middle(state.initial),after=middle(current);if(Math.hypot(after.x-before.x,after.y-before.y)>8||current.length>1)state.moved=true;const next=stickerMove(state.row,(after.x-before.x)/state.box.width,(after.y-before.y)/state.box.height);if(current.length===2&&state.initial.length===2){const span=Math.hypot(state.initial[0].x-state.initial[1].x,state.initial[0].y-state.initial[1].y);if(span>2)next.textSize=Math.max(16,Math.min(100,state.row.textSize*Math.hypot(current[0].x-current[1].x,current[0].y-current[1].y)/span));}state.last=next;update(state.id,{textX:next.textX,textY:next.textY,textSize:next.textSize});},
   onClick:e=>{if(!disabled&&(editTap.current||e.detail===0))onEdit?.(row.id);editTap.current=false;},onPointerUp:stop,onPointerCancel:()=>{drag.current=null;editTap.current=false;},onLostPointerCapture:stop,
   onKeyDown:e=>{const delta={ArrowLeft:[-.01,0],ArrowRight:[.01,0],ArrowUp:[0,-.01],ArrowDown:[0,.01]}[e.key];if(!delta)return;e.preventDefault();const moved=stickerMove(appearance,delta[0]*(e.shiftKey?5:1),delta[1]*(e.shiftKey?5:1));update(row.id,{textX:moved.textX,textY:moved.textY});}
  },row.text);
 }));
}
export function StickerTools({draft,setDraft,disabled=false,showMainText=true,selectedId,onSelect}){
 const [localSelected,setLocalSelected]=useState('primary'),selected=selectedId??localSelected,select=id=>{setLocalSelected(id);onSelect?.(id);},rows=draft.textStickers||[],active=selected==='primary'?draft:rows.find(row=>row.id===selected)||draft;
 const primary=selected==='primary'||!rows.some(row=>row.id===selected);
 const change=patch=>setDraft(old=>primary?{...old,...patch}:{...old,textStickers:(old.textStickers||[]).map(row=>row.id===selected?{...row,...patch}:row)});
 const add=text=>{if(rows.length>=MAX_STICKERS)return;const id=crypto.randomUUID();setDraft(old=>({...old,textStickers:(old.textStickers||[]).length>=MAX_STICKERS?old.textStickers:[...(old.textStickers||[]),{id,text,textX:.5,textY:.35,textSize:text==='New text'?28:48}]}));select(id);};
 const label=(title,child)=>h('label',{className:'sticker-field'},h('span',null,title),child);
 return h('fieldset',{className:'media-sticker-tools',disabled},h('legend',null,'Text & stickers'),
  h('div',{className:'sticker-add-row'},h('button',{type:'button',disabled:rows.length>=MAX_STICKERS,onClick:()=>add('New text')},'Add text'),h('span',null,`${rows.length} / ${MAX_STICKERS}`)),
  h('div',{className:'sticker-emoji-row','aria-label':'Emoji stickers'},...['🎓','📚','✨','❤️','👏','📍','🏆','💡'].map(text=>h('button',{key:text,type:'button','aria-label':`Add ${text} sticker`,disabled:rows.length>=MAX_STICKERS,onClick:()=>add(text)},text))),
  h('div',{className:'sticker-layer-row','aria-label':'Select text layer'},h('button',{type:'button','aria-pressed':primary,onClick:()=>select('primary')},'Main text'),...rows.map((row,i)=>h('button',{key:row.id,type:'button','aria-pressed':selected===row.id,onClick:()=>select(row.id)},row.text?.slice(0,14)||`Text ${i+1}`))),
  (showMainText||!primary)?label(primary?'Main overlay text':'Sticker text',h('textarea',{rows:2,maxLength:primary?250:120,value:active.text||'','aria-label':'Selected overlay text',onChange:e=>change({text:e.target.value})})):null,
  h('div',{className:'sticker-style-row'},label('Size',h('input',{type:'range',min:16,max:100,value:active.textSize||28,onChange:e=>change({textSize:Number(e.target.value)})})),label('Color',h('input',{type:'color',value:/^#[a-f\d]{6}$/i.test(active.textColor)?active.textColor:'#ffffff',onChange:e=>change({textColor:e.target.value})}))),
  h('div',{className:'sticker-layer-row','aria-label':'Text font'},...OVERLAY_FONTS.map(textFont=>h('button',{key:textFont,type:'button','aria-pressed':(active.textFont||'classic')===textFont,onClick:()=>change({textFont})},optionLabel(textFont)))),
  h('div',{className:'sticker-layer-row','aria-label':'Text style'},...OVERLAY_STYLES.map(textStyle=>h('button',{key:textStyle,type:'button','aria-pressed':(active.textStyle||'classic')===textStyle,onClick:()=>change({textStyle})},optionLabel(textStyle)))),
  !primary?h('button',{type:'button',className:'text-button',onClick:()=>{setDraft(old=>({...old,textStickers:(old.textStickers||[]).filter(row=>row.id!==selected)}));select('primary');}},'Remove selected sticker'):null,
  h('small',null,'Drag a text or emoji sticker in the preview. Arrow keys move focused text; Shift moves it faster.')
 );
}
