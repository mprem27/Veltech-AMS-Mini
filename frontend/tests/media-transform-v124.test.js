import test from 'node:test';
import assert from 'node:assert/strict';
import {transformFromGesture,normalizedTransform} from '../src/lib/media-transform.js';
import {framedMediaStyle} from '../src/lib/social-overlay.js';
import {eligibleSuggestions} from '../src/lib/social-follow.js';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import MediaTransformSurface from '../src/components/MediaTransformSurface.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const box={left:0,top:0,width:200,height:400};
test('pinch zoom keeps the touched midpoint anchored and is bounded',()=>{
 const center=transformFromGesture({mediaScale:1,mediaX:0,mediaY:0},[{x:80,y:200},{x:120,y:200}],[{x:60,y:200},{x:140,y:200}],box);assert.equal(center.mediaScale,2);assert.equal(center.mediaX,0);assert.equal(center.mediaY,0);
 const maximum=transformFromGesture({mediaScale:3},[{x:80,y:200},{x:120,y:200}],[{x:0,y:200},{x:200,y:200}],box);assert.equal(maximum.mediaScale,4);
});
test('dragging zoomed media uses frame-relative coordinates and clamps empty edges',()=>{
 const moved=transformFromGesture({mediaScale:2,mediaX:0,mediaY:0},[{x:50,y:100}],[{x:100,y:150}],box);assert.equal(moved.mediaX,.5);assert.equal(moved.mediaY,.25);
 assert.equal(transformFromGesture({mediaScale:2},[{x:0,y:0}],[{x:999,y:999}],box).mediaX,1);
 assert.deepEqual(normalizedTransform({mediaScale:NaN,mediaX:Infinity}),{mediaScale:1,mediaX:0,mediaY:0});
});
test('published media applies the same stored pan, zoom and rotation as its editor',()=>{
 const style=framedMediaStyle({mediaScale:2,mediaX:.5,mediaY:-.5,mediaRotation:90});assert.equal(style.left,'75%');assert.equal(style.top,'25%');assert.match(style.transform,/rotate\(90deg\) scale\(2\)/);
});
test('suggestion cards exclude self, duplicates, followed members and pending requests',()=>{
 const rows=[{id:'me'},{id:'a'},{id:'b',requestStatus:'requested'},{id:'c'},{id:'c'},{id:'d',following:true}];assert.deepEqual(eligibleSuggestions(rows,[{id:'a',following:true}],'me').map(row=>row.id),['c']);
 assert.deepEqual(eligibleSuggestions([{id:'a'}],[{id:'a',following:false,requestStatus:null}],'me').map(row=>row.id),['a']);
});
test('the actual touch surface supports two captured fingers and releases the gesture on cancel',async()=>{
 let draft={mediaScale:1,mediaX:0,mediaY:0},view;await act(async()=>{view=create(React.createElement(MediaTransformSurface,{draft,setDraft:fn=>{draft=fn(draft);}}));});
 try{const surface=view.root.findByProps({'aria-label':'Pinch to zoom and drag media'}),target={getBoundingClientRect:()=>box,setPointerCapture(){}};for(const [pointerId,x] of [[1,80],[2,120]])await act(async()=>surface.props.onPointerDown({button:0,pointerId,clientX:x,clientY:200,currentTarget:target,preventDefault(){}}));
 await act(async()=>surface.props.onPointerMove({pointerId:2,clientX:160,clientY:200}));assert.equal(draft.mediaScale,2);await act(async()=>surface.props.onPointerCancel({pointerId:2,currentTarget:target}));await act(async()=>surface.props.onPointerUp({pointerId:1,currentTarget:target}));const previous=draft;await act(async()=>surface.props.onPointerMove({pointerId:2,clientX:999,clientY:999}));assert.equal(draft,previous);
 }finally{await act(async()=>view.unmount());}
});

test('story text opens on a simple media tap but never after a drag, pinch or cancelled gesture',async()=>{
 let taps=0,view;await act(async()=>{view=create(React.createElement(MediaTransformSurface,{draft:{mediaScale:1},setDraft:()=>{},onTap:()=>{taps++;}}));});
 try{const surface=view.root.findByProps({'aria-label':'Pinch to zoom and drag media'}),target={getBoundingClientRect:()=>box,setPointerCapture(){}},event=(pointerId,x)=>({button:0,pointerId,clientX:x,clientY:100,currentTarget:target,preventDefault(){}});
 await act(async()=>surface.props.onPointerDown(event(1,40)));await act(async()=>surface.props.onPointerUp(event(1,40)));assert.equal(taps,1);
 await act(async()=>surface.props.onPointerDown(event(1,40)));await act(async()=>surface.props.onPointerMove(event(1,80)));await act(async()=>surface.props.onPointerUp(event(1,80)));assert.equal(taps,1);
 await act(async()=>surface.props.onPointerDown(event(1,40)));await act(async()=>surface.props.onPointerDown(event(2,80)));await act(async()=>surface.props.onPointerUp(event(2,80)));await act(async()=>surface.props.onPointerUp(event(1,40)));assert.equal(taps,1);
 await act(async()=>surface.props.onPointerDown(event(1,40)));await act(async()=>surface.props.onPointerCancel(event(1,40)));assert.equal(taps,1);
 }finally{await act(async()=>view.unmount());}
});
