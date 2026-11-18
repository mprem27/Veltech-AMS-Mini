import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import {transformWithOxc} from 'vite';
import {moduleUrl} from './helpers/jsx.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
test('embedded Reels preserves campus navigation access and keeps at most three players',async()=>{
 const saved={document:globalThis.document,window:globalThis.window,IntersectionObserver:globalThis.IntersectionObserver,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};
 const root={inert:false,querySelectorAll:()=>[]},handlers={};let view;
 globalThis.document={hidden:false,body:{style:{overflow:'scroll'}},getElementById:()=>root,addEventListener(type,handler){handlers[type]=handler;},removeEventListener(){}};globalThis.window=new EventTarget();globalThis.IntersectionObserver=class{observe(){}disconnect(){}};globalThis.requestAnimationFrame=callback=>{callback();return 1;};globalThis.cancelAnimationFrame=()=>{};
 try{
  const module=await renderer(new URL('../src/components/ReelViewer.jsx',import.meta.url));
  const reels=Array.from({length:50},(_,i)=>({id:'embedded-'+i,video:'/fixture.mp4',author:{id:'author',name:'Fixture'}}));
  await act(async()=>{view=create(React.createElement(module.default,{embedded:true,reels,initialId:'embedded-20',onClose(){}}),{createNodeMock:()=>({children:[],style:{},clientHeight:600,pause(){},removeAttribute(){},load(){},querySelectorAll:()=>[]})});});
  assert.equal(root.inert,false);assert.equal(document.body.style.overflow,'scroll');
  let trapped=false;handlers.keydown({key:'Tab',target:{tagName:'BUTTON'},preventDefault(){trapped=true;}});assert.equal(trapped,false,'campus navigation must retain its normal keyboard focus order');
  assert.equal(view.root.findByProps({role:'region'}).props['aria-modal'],undefined);
  assert.equal(view.root.findAllByType('video').length,3);
 }finally{await act(async()=>view?.unmount());Object.assign(globalThis,saved);}
});
test('an inline reel places profile and options above media and caption below actions',async()=>{
 let view,opened=0,commented=0;const reel={id:'inline-fixture',video:'/fixture.mp4',caption:'A campus project',author:{id:'author',name:'Fictional Student',username:'fictional'},likeCount:7,commentCount:2};
 try{
  const module=await renderer(new URL('../src/components/ReelViewer.jsx',import.meta.url));
  await act(async()=>{view=create(React.createElement(module.ReelCard,{reel,compact:true,onOpen:()=>opened++,onComments:()=>commented++}));});
  const card=view.root.findByType('article'),header=card.findByProps({className:'feed-reel-author'}),media=card.findByProps({className:'v15-reel-preview-media'});
  assert.equal(header.findByType('a').props.to,'/members/fictional');
  assert.equal(header.findAll(node=>node.props.kind==='reel' && node.props.item===reel).length,1);
  assert.equal(media.findAllByType('a').length,0);
  assert.match(card.findByProps({className:'feed-reel-copy'}).findByType('p').children.filter(child=>typeof child==='string').join(''),/A campus project/);
  assert.match(JSON.stringify(card.findByProps({className:'feed-reel-likes'}).props.children),/7/);
  assert.equal(card.findAll(node=>node.props.className==='v15-preview-caption').length,0);
  await act(async()=>card.findByProps({'aria-label':'Open reel comments'}).props.onClick());assert.equal(commented,1);assert.equal(opened,0);
  await act(async()=>media.props.onClick());assert.equal(opened,1);
 }finally{await act(async()=>view?.unmount());}
});
test('enabling data saver or disabling autoplay releases an already visible feed preview',async()=>{
 const saved={document:globalThis.document,window:globalThis.window,IntersectionObserver:globalThis.IntersectionObserver},observers=[];let tree,released=0;
 globalThis.document={hidden:false,getElementById:()=>null,addEventListener(){},removeEventListener(){}};
 globalThis.window=new EventTarget();globalThis.IntersectionObserver=class{constructor(callback){this.callback=callback;observers.push(this);}observe(){}unobserve(){}disconnect(){}};
 globalThis.__reelPreferences={autoplayReels:true,dataSaver:false};
 try{
  const module=await renderer(new URL('../src/components/ReelViewer.jsx',import.meta.url),true),reel={id:'media-policy-fixture',video:'/fixture.mp4',author:{name:'Fixture'}};
  const render=()=>React.createElement(module.ReelCard,{reel,autoplay:true});
  await act(async()=>{tree=create(render(),{createNodeMock:()=>({pause(){},removeAttribute(){released++;},load(){}})});});
  await act(async()=>observers.at(-1).callback([{isIntersecting:true,intersectionRatio:1}]));assert.equal(tree.root.findAllByType('video').length,1);
  globalThis.__reelPreferences={autoplayReels:true,dataSaver:true};await act(async()=>tree.update(render()));assert.equal(tree.root.findAllByType('video').length,0);assert.ok(released>0);
  globalThis.__reelPreferences={autoplayReels:true,dataSaver:false};await act(async()=>tree.update(render()));
  await act(async()=>observers.at(-1).callback([{isIntersecting:true,intersectionRatio:1}]));assert.equal(tree.root.findAllByType('video').length,1);
  globalThis.__reelPreferences={autoplayReels:false,dataSaver:false};await act(async()=>tree.update(render()));assert.equal(tree.root.findAllByType('video').length,0);
 }finally{await act(async()=>tree?.unmount());delete globalThis.__reelPreferences;Object.assign(globalThis,saved);}
});
async function renderer(file,preview=false){
 const react=JSON.stringify(import.meta.resolve('react')),empty=moduleUrl('export default function Empty(){return null;}');
 const replace={
 '../lib/api':moduleUrl('export const request=async()=>({});'),
 '../lib/community':moduleUrl("export const socialAuthor=x=>x.author || {};export const socialCount=x=>Array.isArray(x)?x.length:Number(x || 0);export const shareContent=()=>{};"),
 'react-dom':moduleUrl('export const createPortal=children=>children;'),
 'react-router-dom':moduleUrl(`import {createElement as h} from ${react};export const Link=({children,...p})=>h('a',p,children);`),
 '../context/CampusContext':moduleUrl("export const useCampus=()=>({mode:'demo',data:{profile:{id:'owner'}},notify:()=>{},updateDemo:()=>{}});"),
 '../context/AppPreferences':moduleUrl('export const useAppPreferences=()=>({preferences:globalThis.__reelPreferences || {autoplayReels:'+String(preview)+',dataSaver:'+String(!preview)+'}});'),
 './SocialComposer':moduleUrl("export const entityId=x=>String(x?.id || x?._id || '');export const filterStyle=()=>'';export const safeLink=()=>'';export const OverlayText=()=>null;"),
 './UI':moduleUrl(`import {createElement as h} from ${react};export const Avatar=()=>null;export const Feedback=()=>null;export const Button=({children,...p})=>h('button',p,children);export const IconButton=({children,label,...p})=>h('button',{'aria-label':label,...p},children);`),
 './ConfirmDeleteDialog':empty,'./Comments':empty,'./ContentMenu':empty,
 './useMediaGesture':moduleUrl('export default ()=>({handlers:{}});'),
 './useSocialReactions':moduleUrl('export default ()=>({pending:{},act:async()=>{}});'),
 '../hooks/useNativeBack.js':moduleUrl('export default ()=>{};'),
 };
 let source=(await fs.readFile(file,'utf8')).replace(/^import ['"].*\.css['"];?$/gm,'');
 source=source.replace(/from\s+(['"])([^'"]+)\1/g,(_,q,p)=>`from ${JSON.stringify(replace[p] || (p.startsWith('.')?new URL(p+(/\.(?:m?js|jsx)$/.test(p)?'':'.js'),file).href:import.meta.resolve(p)))}`);
 const {code}=await transformWithOxc(source,file.pathname,{jsx:{runtime:'automatic'}});
 return import(moduleUrl(code.replace(/from "react\/jsx-runtime"/g,`from ${JSON.stringify(import.meta.resolve('react/jsx-runtime'))}`)));
}
test('real reel viewer keeps 100 scroll slots but at most three players; previews mount no video',async()=>{
 const previous={document:globalThis.document,window:globalThis.window,IntersectionObserver:globalThis.IntersectionObserver,requestAnimationFrame:globalThis.requestAnimationFrame,cancelAnimationFrame:globalThis.cancelAnimationFrame};
 globalThis.document={hidden:false,body:{style:{}},activeElement:null,getElementById:()=>({querySelectorAll:()=>[]}),addEventListener(){},removeEventListener(){}};globalThis.window=new EventTarget();globalThis.IntersectionObserver=class{observe(){}disconnect(){}};globalThis.requestAnimationFrame=fn=>{fn();return 1;};globalThis.cancelAnimationFrame=()=>{};
 const fixtures=Array.from({length:100},(_,i)=>({id:'reel-'+i,video:'/fictional-'+i+'.mp4',author:{id:'actor',name:'Fictional Student'},comments:[]}));
 const node=()=>({style:{},children:[],clientHeight:800,scrollTop:0,pause(){},removeAttribute(){},load(){},querySelector:()=>({focus(){}}),querySelectorAll:()=>[]});let view,previews,baseline;
 try{
  const module=await renderer(new URL('../src/components/ReelViewer.jsx',import.meta.url));await act(async()=>{view=create(React.createElement(module.default,{reels:fixtures,initialId:'reel-50',onClose(){},onDelete(){}}),{createNodeMock:node});});
  assert.equal(view.root.findAllByType('video').length,3);assert.equal(view.root.findAll(x=>x.type==='article'&&x.props['data-reel-id']).length,100);
  await act(async()=>{previews=create(React.createElement(React.Fragment,null,...fixtures.map(reel=>React.createElement(module.ReelCard,{key:reel.id,reel}))));});assert.equal(previews.root.findAllByType('video').length,0);
  let before=null;
  if(process.env.REEL_BASELINE_PATH){const legacy=await renderer(new URL('file:///'+process.env.REEL_BASELINE_PATH.replaceAll('\\','/')));await act(async()=>{baseline=create(React.createElement(legacy.default,{reels:fixtures,initialId:'reel-50',onClose(){},onDelete(){}}),{createNodeMock:node});});before=baseline.root.findAllByType('video').length;assert.equal(before,100);}
  if(process.env.REEL_BENCHMARK_OUTPUT)await fs.writeFile(process.env.REEL_BENCHMARK_OUTPUT,JSON.stringify({scenario:'Actual React viewer rendered with 100 fictional reels, active index 50; not physical decoder/FPS measurement',scrollSlots:100,baselineMountedVideos:before,updatedMountedVideos:3,updatedPreviewVideos:0},null,2)+'\n');
 }finally{await act(async()=>{view?.unmount();previews?.unmount();baseline?.unmount();});Object.assign(globalThis,previous);}
});

test('preview video mounts only in a visible card and is released when it leaves the viewport',async()=>{
 const saved={document:globalThis.document,window:globalThis.window,IntersectionObserver:globalThis.IntersectionObserver},observers=[];let tree,paused=0;
 globalThis.document={hidden:false,addEventListener(){},removeEventListener(){}};globalThis.window=new EventTarget();globalThis.IntersectionObserver=class{constructor(callback){this.callback=callback;observers.push(this);}observe(){}unobserve(){}disconnect(){}};
 try{const module=await renderer(new URL('../src/components/ReelViewer.jsx',import.meta.url),true);await act(async()=>{tree=create(React.createElement(React.Fragment,null,...Array.from({length:20},(_,i)=>React.createElement(module.ReelCard,{autoplay:true,key:i,reel:{id:String(i),video:'/fake.mp4',author:{name:'Fictional'}}}))),{createNodeMock:()=>({pause(){paused++;},removeAttribute(){},load(){}})});});assert.equal(tree.root.findAllByType('video').length,0);await act(async()=>observers[0].callback([{isIntersecting:true,intersectionRatio:.8}]));assert.equal(tree.root.findAllByType('video').length,1);await act(async()=>observers[0].callback([{isIntersecting:false,intersectionRatio:0}]));assert.equal(tree.root.findAllByType('video').length,0);assert.ok(paused>0);}finally{await act(async()=>tree?.unmount());Object.assign(globalThis,saved);}
});

test('profile grid thumbnails allocate no video players when visible',async()=>{
 const saved={document:globalThis.document,window:globalThis.window,IntersectionObserver:globalThis.IntersectionObserver},observers=[];let updated,baseline;
 globalThis.document={hidden:false,addEventListener(){},removeEventListener(){}};globalThis.window=new EventTarget();globalThis.IntersectionObserver=class{constructor(callback){this.callback=callback;observers.push(this);}observe(){}unobserve(){}disconnect(){}};
 const fixtures=Array.from({length:6},(_,i)=>({id:String(i),video:'/fictional.mp4',author:{name:'Fictional Student'}})),node=()=>({pause(){},removeAttribute(){},load(){}});
 try{const current=await renderer(new URL('../src/components/ReelViewer.jsx',import.meta.url),true);await act(async()=>{updated=create(React.createElement(React.Fragment,null,...fixtures.map(reel=>React.createElement(current.ReelCard,{key:reel.id,reel}))),{createNodeMock:node});});assert.equal(observers.length,0);assert.equal(updated.root.findAllByType('video').length,0);let before=null;
 if(process.env.REEL_GRID_BASELINE_PATH){const legacy=await renderer(new URL('file:///'+process.env.REEL_GRID_BASELINE_PATH.replaceAll('\\','/')),true);await act(async()=>{baseline=create(React.createElement(React.Fragment,null,...fixtures.map(reel=>React.createElement(legacy.ReelCard,{key:reel.id,reel}))),{createNodeMock:node});});await act(async()=>{for(const observer of [...observers])observer.callback([{isIntersecting:true,intersectionRatio:1}]);});before=baseline.root.findAllByType('video').length;assert.equal(before,6);}
 if(process.env.REEL_GRID_BENCHMARK_OUTPUT)await fs.writeFile(process.env.REEL_GRID_BENCHMARK_OUTPUT,JSON.stringify({scenario:'React rendering of six visible grid thumbnails with data saver off; not a physical decoder/FPS measurement',baseline:'3423ade / local v1.1.0',beforeMountedVideos:before,afterMountedVideos:0,fullViewerMaximumResidentVideos:3},null,2)+'\n');
 }finally{await act(async()=>{updated?.unmount();baseline?.unmount();});Object.assign(globalThis,saved);}
});
