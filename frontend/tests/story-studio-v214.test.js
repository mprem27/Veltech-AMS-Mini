import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import {transformWithOxc} from 'vite';
import {moduleUrl,settle} from './helpers/jsx.js';
import {groupStories} from '../src/lib/story-groups.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const react=JSON.stringify(import.meta.resolve('react')),file=new URL('../src/components/StoryStudio.jsx',import.meta.url);
const replacements={
 '../hooks/useNativeBack.js':moduleUrl('export default ()=>{};'),
 '../context/CampusContext':moduleUrl('export const useCampus=()=>globalThis.__storyCampus;'),
 '../lib/api':moduleUrl('export const request=(...args)=>globalThis.__storyRequest(...args);'),
 './SocialComposer':moduleUrl("export const OverlayOptions=()=>null;export const OverlayText=()=>null;export const overlayDefaults={text:''};export const uploadSocialFile=(...args)=>globalThis.__storyUpload(...args);export const validateFile=f=>f.type.startsWith('video/')?'video':'image';export const safeLink=x=>x;"),
 './UI':moduleUrl(`import {createElement as h} from ${react};export const Dialog=({children,title,onClose})=>h('section',{role:'dialog','aria-label':title},h('button',{onClick:onClose},'Close'),children);export const Avatar=()=>null;export const Button=({children,...p})=>h('button',p,children);export const Field=({children,label,...p})=>h('label',null,label,children||h('input',p));export const Feedback=({error})=>h('p',{'role':'alert'},error);`)
};
let source=(await fs.readFile(file,'utf8')).replace(/from\s+(['"])([^'"]+)\1/g,(_,q,p)=>`from ${JSON.stringify(replacements[p]||(p.startsWith('.')?new URL(p+(/\.(?:m?js|jsx)$/.test(p)?'':'.js'),file).href:import.meta.resolve(p)))}`);
const {code}=await transformWithOxc(source,file.pathname,{jsx:{runtime:'automatic'}}),{default:Studio}=await import(moduleUrl(code.replace(/from "react\/jsx-runtime"/g,`from ${JSON.stringify(import.meta.resolve('react/jsx-runtime'))}`)));
async function fixture({request=async()=>({}),upload=async()=>({id:'photo',url:'/fixture.png'})}={}){
 globalThis.__storyCampus={mode:'connected',data:{profile:{id:'owner',name:'Fictional student'}},notify(){},updateDemo(){}};globalThis.__storyRequest=request;globalThis.__storyUpload=upload;
 let view;await act(async()=>{view=create(React.createElement(Studio));});
 return {view,async close(){await act(async()=>view.unmount());delete globalThis.__storyCampus;delete globalThis.__storyRequest;delete globalThis.__storyUpload;}};
}
test('text story publishes both saved text and explicit visible overlay text',async()=>{
 const sent=[];const f=await fixture({request:async(path,options)=>sent.push({path,...options})});
 try{await act(async()=>f.view.root.findByType('textarea').props.onChange({target:{value:'Fictional visible story'}}));await act(async()=>f.view.root.findByType('form').props.onSubmit({preventDefault(){}}));assert.equal(sent[0].body.text,'Fictional visible story');assert.equal(sent[0].body.overlayText,'Fictional visible story');}finally{await f.close();}
});
test('failed story publication retains its draft and reuses the completed upload on retry',async()=>{
 let uploads=0,sends=0;const f=await fixture({upload:async()=>{uploads++;return {url:'/photo.png',id:'photo'};},request:async()=>{if(++sends===1)throw new Error('Fictional temporary failure');}});
 try{await act(async()=>f.view.root.findByProps({'aria-label':'Story photo or video'}).props.onChange({target:{files:[new File(['png'],'photo.png',{type:'image/png'})],value:''}}));await act(async()=>f.view.root.findByType('form').props.onSubmit({preventDefault(){}}));assert.match(JSON.stringify(f.view.toJSON()),/Fictional temporary failure/);await act(async()=>f.view.root.findByType('form').props.onSubmit({preventDefault(){}}));assert.equal(uploads,1);assert.equal(sends,2);}finally{await f.close();}
});
test('leaving during a story upload aborts it and prevents a late publication',async()=>{
 let release,signal,sends=0;const f=await fixture({upload:(_f,_m,o)=>{signal=o.signal;return new Promise(r=>{release=r;});},request:async()=>{sends++;}});
 try{await act(async()=>f.view.root.findByProps({'aria-label':'Story photo or video'}).props.onChange({target:{files:[new File(['png'],'photo.png',{type:'image/png'})],value:''}}));let pending;await act(async()=>{pending=f.view.root.findByType('form').props.onSubmit({preventDefault(){}});await settle();});await act(async()=>f.view.unmount());assert.equal(signal.aborted,true);release({url:'/late.png',id:'late'});await pending;assert.equal(sends,0);}finally{await f.close();}
});
test('the story rail groups an author once and opens the first unread story',()=>{
 const author={id:'student'},rows=[{id:'new',author,viewed:false,createdAt:'2026-01-02'},{id:'old',author,viewed:true,createdAt:'2026-01-01'}],groups=groupStories(rows);assert.equal(groups.length,1);assert.equal(groups[0].entry.id,'new');assert.deepEqual(rows.map(x=>x.id),['new','old']);
});
test('sharing empty text opens the text tool and shows a useful error without publishing',async()=>{
 let sends=0;const f=await fixture({request:async()=>{sends++;}});
 try{await act(async()=>f.view.root.findByType('form').props.onSubmit({preventDefault(){}}));assert.equal(sends,0);assert.equal(f.view.root.findByProps({'aria-label':'Create your story'}).props['data-tool'],'text');assert.match(JSON.stringify(f.view.toJSON()),/Add text to your story/);}finally{await f.close();}
});
test('account changes cancel an upload and discard the previous private draft',async()=>{
 let release,signal,sends=0;const f=await fixture({upload:(_f,_m,o)=>{signal=o.signal;return new Promise(r=>{release=r;});},request:async()=>{sends++;}});
 try{await act(async()=>f.view.root.findByProps({'aria-label':'Story photo or video'}).props.onChange({target:{files:[new File(['png'],'photo.png',{type:'image/png'})],value:''}}));let pending;await act(async()=>{pending=f.view.root.findByType('form').props.onSubmit({preventDefault(){}});await settle();});globalThis.__storyCampus={...globalThis.__storyCampus,data:{profile:{id:'new-owner',name:'Another fictional student'}}};await act(async()=>f.view.update(React.createElement(Studio)));assert.equal(signal.aborted,true);release({url:'/late.png',id:'late'});await pending;assert.equal(sends,0);assert.equal(f.view.root.findByType('textarea').props.value,'');}finally{await f.close();}
});
test('a rapid second Share does not publish twice during the same operation',async()=>{
 let release,sends=0;const f=await fixture({request:async()=>{sends++;await new Promise(r=>{release=r;});}});
 try{await act(async()=>f.view.root.findByType('textarea').props.onChange({target:{value:'Fictional story'}}));let pending;await act(async()=>{pending=f.view.root.findByType('form').props.onSubmit({preventDefault(){}});await settle();});await act(async()=>f.view.root.findByType('form').props.onSubmit({preventDefault(){}}));assert.equal(sends,1);release();await pending;}finally{await f.close();}
});

test('tapping the empty story canvas offers camera, phone gallery and text without auto-opening a camera',async()=>{
 const f=await fixture();try{await act(async()=>f.view.root.findByProps({'aria-label':'Choose how to create your story'}).props.onClick());assert.equal(f.view.root.findByProps({role:'dialog'}).props['aria-label'],'Create your story');const textButton=f.view.root.findByProps({role:'dialog'}).findAllByType('button').find(node=>node.children.includes('Text story'));await act(async()=>textButton.props.onClick());assert.equal(f.view.root.findAllByProps({role:'dialog'}).length,0);assert.equal(f.view.root.findByProps({'aria-label':'Create your story'}).props['data-tool'],'text');}finally{await f.close();}
});
