import test from 'node:test';
import assert from 'node:assert/strict';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import {checkedStickers,stickerMove} from '../../shared/media-stickers.mjs';
import {DraggableOverlay,OverlayText,StickerTools} from '../src/components/MediaStickers.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
test('stickers validate bounded text, IDs, positions and style without trusting arbitrary markup',()=>{
 assert.equal(checkedStickers([{id:'a',text:'Campus 🎓',textX:0,textY:1}])[0].textX,0);
 for(const value of [[{id:'a',text:'x',textX:NaN}],[{id:'a',text:'x',textY:2}],[{id:'a',text:'x',html:'<script>'}],[{id:'a',text:'x'},{id:'a',text:'y'}],Array.from({length:9},(_,i)=>({id:String(i),text:'x'}))])assert.throws(()=>checkedStickers(value));
});
test('drag preserves the initial finger offset, clamps to the frame and stops on cancel',async()=>{
 let draft={text:'Campus',textX:.5,textY:.5},view;
 const update=fn=>{draft=fn(draft);};
 await act(async()=>{view=create(React.createElement(DraggableOverlay,{draft,setDraft:update}));});
 try{const button=view.root.findByType('button'),target={parentElement:{getBoundingClientRect:()=>({left:0,top:0,width:200,height:400})},setPointerCapture(){}};
 await act(async()=>button.props.onPointerDown({button:0,pointerId:1,clientX:120,clientY:210,preventDefault(){},currentTarget:target}));
 await act(async()=>button.props.onPointerMove({pointerId:1,clientX:140,clientY:250}));assert.equal(draft.textX,.6);assert.equal(draft.textY,.6);
 await act(async()=>button.props.onPointerMove({pointerId:2,clientX:999,clientY:999}));assert.equal(draft.textX,.6);
 await act(async()=>button.props.onPointerCancel({pointerId:1,currentTarget:{}}));await act(async()=>button.props.onPointerMove({pointerId:1,clientX:999,clientY:999}));assert.equal(draft.textX,.6);
 }finally{await act(async()=>view.unmount());}
});
test('keyboard moves only the focused sticker and never changes the main text',async()=>{
 let draft={text:'Main',textX:.5,textStickers:[{id:'one',text:'🎓',textX:.2,textY:.3}]},view;
 await act(async()=>{view=create(React.createElement(DraggableOverlay,{draft,setDraft:fn=>{draft=fn(draft);}}));});
 try{await act(async()=>view.root.findByProps({'aria-label':'Move 🎓'}).props.onKeyDown({key:'ArrowRight',shiftKey:true,preventDefault(){}}));assert.equal(draft.textStickers[0].textX,.25);assert.equal(draft.textX,.5);}finally{await act(async()=>view.unmount());}
});
test('published renderer includes the primary overlay and every separately positioned sticker',async()=>{
 let view;await act(async()=>{view=create(React.createElement(OverlayText,{entry:{overlayText:'Welcome',textStickers:[{id:'one',text:'🎓',textX:.2,textY:.8}]}}));});
 try{const spans=view.root.findAllByType('span');assert.equal(spans.length,2);assert.equal(spans[1].props.style.left,'20%');assert.equal(spans[1].props.style.top,'80%');assert.equal(spans[1].children[0],'🎓');}finally{await act(async()=>view.unmount());}
});
test('movement remains normalized across phone and desktop frames',()=>{assert.deepEqual(stickerMove({textX:.98,textY:.01},.2,-.2),{textX:1,textY:0});});
test('emoji tool adds an independent layer and preserves the existing draft',async()=>{
 let draft={text:'Keep this',textStickers:[]},view;
 await act(async()=>{view=create(React.createElement(StickerTools,{draft,setDraft:fn=>{draft=fn(draft);}}));});
 try{await act(async()=>view.root.findByProps({'aria-label':'Add 🎓 sticker'}).props.onClick());assert.equal(draft.text,'Keep this');assert.equal(draft.textStickers[0].text,'🎓');assert.ok(draft.textStickers[0].id);}finally{await act(async()=>view.unmount());}
});
test('selecting a sticker in the preview edits that same layer in the text tools',async()=>{
 let saved,view;
 function Editor(){const [draft,setDraft]=React.useState({text:'Main caption',textStickers:[{id:'one',text:'Campus sticker',textX:.5,textY:.5}]}),[selected,onSelect]=React.useState('primary');saved=draft;return React.createElement(React.Fragment,null,React.createElement(DraggableOverlay,{draft,setDraft,selectedId:selected,onSelect}),React.createElement(StickerTools,{draft,setDraft,selectedId:selected,onSelect}));}
 await act(async()=>{view=create(React.createElement(Editor));});
 try{await act(async()=>view.root.findByProps({'aria-label':'Move Campus sticker'}).props.onPointerDown({button:0,pointerId:1,clientX:10,clientY:10,preventDefault(){},currentTarget:{parentElement:{getBoundingClientRect:()=>({width:100,height:100})}}}));assert.equal(view.root.findByProps({'aria-label':'Selected overlay text'}).props.value,'Campus sticker');
 await act(async()=>view.root.findByProps({'aria-label':'Selected overlay text'}).props.onChange({target:{value:'Edited sticker'}}));assert.equal(saved.text,'Main caption');assert.equal(saved.textStickers[0].text,'Edited sticker');
 }finally{await act(async()=>view.unmount());}
});

test('a story text layer edits on tap or keyboard but not after dragging',async()=>{
 let edits=0,view;await act(async()=>{view=create(React.createElement(DraggableOverlay,{draft:{text:'Campus'},setDraft:()=>{},onEdit:()=>edits++}));});
 try{const button=view.root.findByType('button'),target={parentElement:{getBoundingClientRect:()=>({left:0,top:0,width:200,height:400})},setPointerCapture(){}},event=x=>({button:0,pointerId:1,clientX:x,clientY:100,preventDefault(){},currentTarget:target});
 await act(async()=>button.props.onPointerDown(event(20)));await act(async()=>button.props.onPointerUp(event(20)));await act(async()=>button.props.onClick({detail:1}));assert.equal(edits,1);
 await act(async()=>button.props.onPointerDown(event(20)));await act(async()=>button.props.onPointerMove(event(80)));await act(async()=>button.props.onPointerUp(event(80)));await act(async()=>button.props.onClick({detail:1}));assert.equal(edits,1);await act(async()=>button.props.onClick({detail:0}));assert.equal(edits,2);
 }finally{await act(async()=>view.unmount());}
});
