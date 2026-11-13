import test from 'node:test';
import assert from 'node:assert/strict';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import {loadJsx} from './helpers/jsx.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const {default:Editor}=await loadJsx(new URL('../src/components/AlbumEditor.jsx',import.meta.url));
test('album controls reorder the cover and remove a photo without changing file content',async()=>{
 const first=new File(['one'],'one.png',{type:'image/png'}),second=new File(['two'],'two.png',{type:'image/png'}),seen=[];
 let view;await act(async()=>{view=create(React.createElement(Editor,{files:[first,second],onChange:next=>seen.push(next)}));});
 try{await act(async()=>view.root.findByProps({'aria-label':'Move photo 2 earlier'}).props.onClick());assert.deepEqual(seen[0],[second,first]);await act(async()=>view.update(React.createElement(Editor,{files:seen[0],onChange:next=>seen.push(next)})));await act(async()=>view.root.findByProps({'aria-label':'Remove photo 1'}).props.onClick());assert.deepEqual(seen[1],[first]);assert.equal(await second.text(),'two');}finally{await act(async()=>view.unmount());}
});
