import {createElement as h,useRef,useEffect} from 'react';
import {normalizedTransform,transformFromGesture} from '../lib/media-transform.js';
export default function MediaTransformSurface({draft,setDraft,disabled=false,onTap}){
 const tap=useRef(null),points=useRef(new Map()),start=useRef(null),latest=useRef(draft),frame=useRef(null),queued=useRef(null);latest.current=draft;
 const flush=()=>{frame.current=null;if(queued.current){const patch=queued.current;queued.current=null;latest.current={...latest.current,...patch};setDraft(old=>({...old,...patch}));}};
 const baseline=node=>{start.current={value:normalizedTransform(latest.current),points:[...points.current.values()],box:node.getBoundingClientRect()};};
 useEffect(()=>()=>{if(frame.current!==null)globalThis.cancelAnimationFrame?.(frame.current);queued.current=null;points.current.clear();},[]);
 const end=e=>{if(!points.current.has(e.pointerId))return;const activate=tap.current&&Date.now()-tap.current.at<400&&points.current.size===1;tap.current=null;if(frame.current!==null)globalThis.cancelAnimationFrame?.(frame.current);flush();points.current.delete(e.pointerId);if(e.currentTarget.hasPointerCapture?.(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId);baseline(e.currentTarget);if(activate&&!disabled)onTap?.(e);};
 return h('div',{className:'media-transform-surface','data-no-page-swipe':true,role:'group','aria-label':'Pinch to zoom and drag media','aria-disabled':disabled,tabIndex:disabled?-1:0,
  onPointerDown:e=>{if(disabled||e.button>0||points.current.size>=2)return;e.preventDefault();tap.current=points.current.size?null:{x:e.clientX,y:e.clientY,at:Date.now()};points.current.set(e.pointerId,{x:e.clientX,y:e.clientY});e.currentTarget.setPointerCapture?.(e.pointerId);baseline(e.currentTarget);},
  onPointerMove:e=>{if(disabled||!points.current.has(e.pointerId)||!start.current)return;if(tap.current&&Math.hypot(e.clientX-tap.current.x,e.clientY-tap.current.y)>8)tap.current=null;points.current.set(e.pointerId,{x:e.clientX,y:e.clientY});queued.current=transformFromGesture(start.current.value,start.current.points,[...points.current.values()],start.current.box);if(frame.current===null){if(globalThis.requestAnimationFrame)frame.current=requestAnimationFrame(flush);else flush();}},
  onPointerUp:end,onPointerCancel:e=>{tap.current=null;end(e);},onLostPointerCapture:e=>{tap.current=null;end(e);},
  onDoubleClick:()=>{if(!disabled&&!onTap)setDraft(old=>({...old,mediaScale:old.mediaScale>1?1:2,mediaX:0,mediaY:0}));},
  onKeyDown:e=>{if(disabled)return;if(onTap&&['Enter',' '].includes(e.key)){e.preventDefault();onTap(e);return;}const move={ArrowLeft:['mediaX',-.05],ArrowRight:['mediaX',.05],ArrowUp:['mediaY',-.05],ArrowDown:['mediaY',.05]}[e.key];if(move){e.preventDefault();setDraft(old=>({...old,...normalizedTransform({...old,[move[0]]:(old[move[0]]||0)+move[1]})}));}else if(['+','=','-'].includes(e.key)){e.preventDefault();setDraft(old=>({...old,...normalizedTransform({...old,mediaScale:(old.mediaScale||1)+(e.key==='-'?-.1:.1)})}));}}
 });
}
