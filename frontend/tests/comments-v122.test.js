import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import {transformWithOxc} from 'vite';
import {loadJsx,moduleUrl,browserFixture,settle} from './helpers/jsx.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.__commentsUI=await loadJsx(new URL('../src/components/UI.jsx',import.meta.url));
const file=new URL('../src/components/Comments.jsx',import.meta.url),replacements={
 '../hooks/useNativeBack.js':moduleUrl('export default ()=>{};'),
 '../context/CampusContext':moduleUrl('export const useCampus=()=>globalThis.__commentsState.context;'),
 '../context/AppPreferences':moduleUrl('export const useAppPreferences=()=>({preferences:{}});'),
 '../lib/api':moduleUrl('export const request=(...args)=>globalThis.__commentsState.request(...args);'),
 './SocialComposer':moduleUrl('export const entityId=x=>x?.id || x?._id || "";'),
 './UI':moduleUrl('export const {Avatar,Button,Feedback,IconButton}=globalThis.__commentsUI;'),
 'react-router-dom':moduleUrl('import React from "'+import.meta.resolve('react')+'";export const Link=({children,...props})=>React.createElement("a",props,children);')
};
let source=(await fs.readFile(file,'utf8')).replace(/^import ['"].*\.css['"];?$/gm,'');source=source.replace(/from\s+(['"])([^'"]+)\1/g,(_m,_q,path)=>`from ${JSON.stringify(replacements[path] || (path.startsWith('.')?new URL(path+(/\.(?:m?js|jsx)$/.test(path)?'':'.js'),file).href:import.meta.resolve(path)))}`);const {code}=await transformWithOxc(source,file.pathname,{jsx:{runtime:'automatic'}});const {default:Comments}=await import(moduleUrl(code.replace(/from "react\/jsx-runtime"/g,`from ${JSON.stringify(import.meta.resolve('react/jsx-runtime'))}`)));
async function fixture(status='checking'){
 const env=browserFixture(),saved={raf:globalThis.requestAnimationFrame,caf:globalThis.cancelAnimationFrame,match:globalThis.matchMedia};globalThis.requestAnimationFrame=()=>0;globalThis.cancelAnimationFrame=()=>{};globalThis.matchMedia=()=>({matches:false});
 const state={calls:[],item:{id:'post',comments:[]},context:{mode:'connected',data:{profile:{id:'alpha',name:'Student'}},notify(){},updateDemo(){},isCurrentAccount:key=>key==='connected:'+state.context.data.profile.id},request:async(route,options)=>{state.calls.push([route,options]);return options?.method==='POST'?{pendingReview:true,id:'job',status:'checking'}:route.includes('/submissions/')?{status}:[];}};globalThis.__commentsState=state;
 function Wrapper(){const [item,setItem]=React.useState(state.item);state.item=item;return React.createElement(Comments,{item,onChange:setItem});}
 let view;await act(async()=>{view=create(React.createElement(Wrapper));await settle();});
 return {state,view,Wrapper,async close(){await act(async()=>view.unmount());Object.assign(globalThis,{requestAnimationFrame:saved.raf,cancelAnimationFrame:saved.caf,matchMedia:saved.match});env.restore();delete globalThis.__commentsState;}};
}
async function send(view){await act(async()=>view.root.findByProps({'aria-label':'Your post comment'}).props.onChange({target:{value:'Campus discussion'}}));await act(async()=>{await view.root.findByType('form').props.onSubmit({preventDefault(){}});await settle();});}
test('queued comment removes the optimistic row and never says it was posted',async()=>{const f=await fixture();try{await send(f.view);assert.deepEqual(f.state.item.comments,[]);assert.match(JSON.stringify(f.view.toJSON()),/being checked/);assert.doesNotMatch(JSON.stringify(f.view.toJSON()),/Comment posted/);assert.equal(f.state.calls[0][1].method,'POST');assert.ok(f.state.calls.some(([url])=>url==='/community/submissions/job'));}finally{await f.close();}});
test('published check refreshes the actual server conversation',async()=>{const f=await fixture('published');try{f.state.request=async(url,options)=>{f.state.calls.push([url,options]);return options?.method==='POST'?{pendingReview:true,id:'job'}:url.includes('/submissions/')?{status:'published'}:[{id:'server-comment',text:'Campus discussion',author:{id:'alpha'}}];};await send(f.view);assert.equal(f.state.item.comments[0].id,'server-comment');assert.match(JSON.stringify(f.view.toJSON()),/now published/);}finally{await f.close();}});
test('late screening responses cannot update another signed-in account',async()=>{const f=await fixture();let resolve;try{f.state.request=async(url,options)=>options?.method==='POST'?{pendingReview:true,id:'job'}:new Promise(r=>resolve=r);await send(f.view);f.state.context.data.profile={id:'beta',name:'Other'};await act(async()=>{f.view.update(React.createElement(f.Wrapper));await settle();});await act(async()=>{resolve({status:'published'});await settle();});assert.deepEqual(f.state.item.comments,[]);assert.doesNotMatch(JSON.stringify(f.view.toJSON()),/now published/);}finally{await f.close();}});
