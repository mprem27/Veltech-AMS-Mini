import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import {transformWithOxc} from 'vite';
import {moduleUrl,settle,browserFixture} from './helpers/jsx.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const file=new URL('../src/components/Stories.jsx',import.meta.url),react=JSON.stringify(import.meta.resolve('react'));
const replacements={
 '../hooks/useNativeBack.js':moduleUrl('export default ()=>{};'),
 '../context/CampusContext':moduleUrl('export const useCampus=()=>globalThis.__storyViewerCampus;'),
 '../context/AppPreferences':moduleUrl('export const useAppPreferences=()=>({preferences:{}});'),
 '../lib/api':moduleUrl('export const request=(...args)=>globalThis.__storyViewerRequest(...args);'),
 'react-router-dom':moduleUrl(`import {createElement as h} from ${react};export const Link=({children,...props})=>h('a',props,children);export const useParams=()=>({id:globalThis.__storyViewerId});export const useLocation=()=>({pathname:'/stories/'+globalThis.__storyViewerId});export const useNavigate=()=>()=>{};`),
 './UI':moduleUrl(`import {createElement as h} from ${react};export const Avatar=()=>null;export const Button=({children,busy,...props})=>h('button',{...props,disabled:busy||props.disabled},children);export const EmptyState=()=>null;export const Feedback=()=>null;export const Field=()=>null;export const PageHeader=()=>null;`),
 './SocialComposer':moduleUrl('export const OverlayText=()=>null;export const OverlayOptions=()=>null;export const overlayDefaults={};export const filterStyle=()=>"none";export const safeLink=()=>"";export const entityId=v=>String(v?.id||v?._id||v||"");export const listItems=v=>Array.isArray(v)?v:v?.items||[];export const uploadSocialFile=()=>{};export const validateFile=()=>{};')
};
let source=(await fs.readFile(file,'utf8')).replace(/^import ['"].*\.css['"];?$/gm,'').replace(/^export \{default as StoryCreator\}.*$/gm,'').replace(/from\s+(['"])([^'"]+)\1/g,(_,q,p)=>`from ${JSON.stringify(replacements[p]||(p.startsWith('.')?new URL(p+(/\.(?:m?js|jsx)$/.test(p)?'':'.js'),file).href:import.meta.resolve(p)))}`);
const {code}=await transformWithOxc(source,file.pathname,{jsx:{runtime:'automatic'}}),{StoryViewerPage,default:Stories}=await import(moduleUrl(code.replace(/from "react\/jsx-runtime"/g,`from ${JSON.stringify(import.meta.resolve('react/jsx-runtime'))}`)));
async function fixture({own=true,type='text',read=async()=>({items:[{id:'v1',name:'First Viewer',username:'first.viewer'}],total:2,nextCursor:'next-id'})}={}){
 const env=browserFixture();document.querySelector=()=>null;globalThis.__storyViewerId='s1';const calls=[];
 const rows=[{id:'s1',type,text:'Welcome',media:'/fictional.png',author:{id:own?'owner':'other',name:'Story author'},canEdit:own},{id:'s2',type:'text',text:'Next',author:{id:'other',name:'Other author'}}];
 globalThis.__storyViewerCampus={mode:'connected',data:{profile:{id:'owner'}},notify(){},updateDemo(){}};
 globalThis.__storyViewerRequest=async(path,options)=>{calls.push({path,options});return path==='/stories'?rows:read(path,options);};let view;
 await act(async()=>{view=create(React.createElement(StoryViewerPage));await settle();});
 return {view,calls,async close(){await act(async()=>view.unmount());env.restore();delete globalThis.__storyViewerCampus;delete globalThis.__storyViewerRequest;delete globalThis.__storyViewerId;}};
}
test('author opens the viewer sheet and loads remaining viewer pages',async()=>{
 const f=await fixture({read:async path=>path.includes('after=')?{items:[{id:'v2',name:'Second Viewer',username:'second.viewer'}],total:2,nextCursor:null}:{items:[{id:'v1',name:'First Viewer',username:'first.viewer'}],total:2,nextCursor:'next-id'}});
 try{await act(async()=>{await f.view.root.findByProps({'aria-label':'See who viewed your story'}).props.onClick();await settle();});assert.equal(f.view.root.findByProps({'data-story-sheet':'viewers'}).props['data-story-options'],true);assert.match(JSON.stringify(f.view.toJSON()),/first.viewer/);
 await act(async()=>{await f.view.root.findAllByType('button').find(n=>n.children.includes('Load more viewers')).props.onClick();await settle();});assert.match(JSON.stringify(f.view.toJSON()),/Second Viewer/);assert.ok(f.calls.some(c=>c.path.endsWith('after=next-id')));
 }finally{await f.close();}
});
test('another student never sees the author-only viewer shortcut',async()=>{const f=await fixture({own:false});try{assert.equal(f.view.root.findAllByProps({'aria-label':'See who viewed your story'}).length,0);assert.equal(f.calls.some(c=>c.path.includes('/views')),false);}finally{await f.close();}});
test('leaving a story aborts an in-flight viewer lookup before showing the next story',async()=>{
 let release,signal;const f=await fixture({read:(_path,options)=>{signal=options.signal;return new Promise(resolve=>{release=resolve;});}});
 try{await act(async()=>{void f.view.root.findByProps({'aria-label':'See who viewed your story'}).props.onClick();await settle();});globalThis.__storyViewerId='s2';await act(async()=>f.view.update(React.createElement(StoryViewerPage)));assert.equal(signal.aborted,true);await act(async()=>{release({items:[{id:'private',name:'Previous private viewer'}],total:1});await settle();});assert.doesNotMatch(JSON.stringify(f.view.toJSON()),/Previous private viewer/);}finally{await f.close();}
});

test('your story opens its published moment while the separate add action opens the creator',async()=>{
 const env=browserFixture();let view;globalThis.__storyViewerCampus={mode:'demo',data:{profile:{id:'owner'},stories:[{id:'mine',author:{id:'owner',name:'Me'},createdAt:'2026-11-18'},{id:'other',author:{id:'classmate',name:'Classmate'},createdAt:'2026-11-18'}]}};
 try{await act(async()=>{view=create(React.createElement(Stories));await settle();});assert.equal(view.root.findByProps({'aria-label':'View your story'}).props.to,'/stories/mine');assert.equal(view.root.findByProps({'aria-label':'Add to your story'}).props.to,'/stories/create');assert.equal(view.root.findAllByType('a').filter(node=>node.props.to==='/stories/mine').length,1);}finally{await act(async()=>view?.unmount());env.restore();delete globalThis.__storyViewerCampus;}
});
