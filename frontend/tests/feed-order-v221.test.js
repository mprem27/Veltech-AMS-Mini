import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import {transformWithOxc} from 'vite';
import {moduleUrl} from './helpers/jsx.js';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const react=JSON.stringify(import.meta.resolve('react')),empty=moduleUrl('export default ()=>null;');
const replacements={'../components/ConfirmDeleteDialog':moduleUrl('export default ()=>null;'),
 '../components/CommunityHeader':moduleUrl('export default ()=>null;'),
 '../hooks/useCommunityPage':moduleUrl('export default ()=>globalThis.__feedPage;'),
 '../context/CampusContext':moduleUrl('export const useCampus=()=>globalThis.__feedCampus;'),
 '../context/AppPreferences':moduleUrl('export const useAppPreferences=()=>({preferences:{showStories:false}});'),
 'react-router-dom':moduleUrl(`import {createElement as h} from ${react};export const Link=({children,...p})=>h('a',p,children);export const useNavigate=()=>()=>{};`),
 '../lib/api':moduleUrl('export const request=async()=>({});'),
 '../components/UI':moduleUrl(`import {createElement as h} from ${react};export const Avatar=()=>null;export const PageHeader=()=>null;export const Field=()=>null;export const Feedback=()=>null;export const EmptyState=()=>null;export const Button=({children,...p})=>h('button',p,children);export const IconButton=Button;`),
 '../components/SocialComposer':moduleUrl("export const entityId=x=>String(x?.id || x?._id || '');export const listItems=x=>x || [];export const filterStyle=()=>'';export const safeLink=()=>'';export const OverlayText=()=>null;"),
 '../components/ReelViewer':moduleUrl(`import {createElement as h} from ${react};export default ()=>null;export const ReelCard=({reel})=>h('article',{'data-reel-id':reel.id});`),
 '../components/useSocialReactions':moduleUrl('export default ()=>({pending:{},act:async()=>{}});'),
 '../components/useMediaGesture':moduleUrl('export default ()=>({handlers:{}});'),
 '../components/useCommunitySwipe':moduleUrl('export default ()=>({});'),
 '../components/Stories':empty,'../components/Comments':empty,'../components/ContentMenu':empty,'../components/PhotoCarousel':empty,
};
const file=new URL('../src/pages/Feed.jsx',import.meta.url);
let source=(await fs.readFile(file,'utf8')).replace(/^import ['"].*\.css['"];?$/gm,'');
source=source.replace(/from\s+(['"])([^'"]+)\1/g,(_,q,p)=>`from ${JSON.stringify(replacements[p] || (p.startsWith('.')?new URL(p+(/\.(?:m?js|jsx)$/.test(p)?'':'.js'),file).href:import.meta.resolve(p)))}`);
const {code}=await transformWithOxc(source,file.pathname,{jsx:{runtime:'automatic'}}),{default:Feed,PostCard}=await import(moduleUrl(code.replace(/from "react\/jsx-runtime"/g,`from ${JSON.stringify(import.meta.resolve('react/jsx-runtime'))}`)));

test('rendered connected feed appends older photos after existing reels without interleaving them above the viewport',async()=>{
 const author={id:'student',name:'Fictional Student'},row=(kind,id)=>({kind,item:{id,author,text:id,createdAt:'2026-01-01',visibility:'account'}});
 globalThis.__feedCampus={mode:'connected',data:{profile:{id:'owner'},people:[],posts:[],reels:[]},notify(){}};
 globalThis.__feedPage={items:[row('reel','r1'),row('reel','r2')],loading:false,error:'',nextCursor:'more',sentinel:{current:null},loadMore(){}};
 let view;const ids=()=>view.root.findAll(n=>n.type==='article'&&(n.props['data-post-id']||n.props['data-reel-id'])).map(n=>n.props['data-post-id']||n.props['data-reel-id']);
 try{await act(async()=>{view=create(React.createElement(Feed));});assert.deepEqual(ids(),['r1','r2']);
  globalThis.__feedPage={...globalThis.__feedPage,items:[...globalThis.__feedPage.items,row('post','p1'),row('post','p2')]};await act(async()=>view.update(React.createElement(Feed)));assert.deepEqual(ids(),['r1','r2','p1','p2']);
 }finally{await act(async()=>view?.unmount());delete globalThis.__feedPage;delete globalThis.__feedCampus;}
});
test('a media post keeps its author above the photo and places its caption after actions',async()=>{
 globalThis.__feedCampus={mode:'demo',data:{profile:{id:'owner'},people:[],posts:[],reels:[]},notify(){},updateDemo(){}};
 const post={id:'photo-fixture',author:{id:'author',name:'Fictional Student',username:'fixture'},images:['/first.png','/second.png'],text:'A campus photo',mediaAspect:'square',likeCount:4,createdAt:'2026-11-17'};let view;
 try{
  await act(async()=>{view=create(React.createElement(PostCard,{post}));});
  const card=view.root.findByType('article'),classes=card.children.filter(child=>typeof child==='object').map(child=>child.props.className || '');
  const find=name=>classes.findIndex(value=>value.includes(name));
  assert.ok(find('post-author')<find('social-post-media'));
  assert.ok(find('post-actions')<find('post-media-caption'));
  assert.equal(card.findByProps({className:'social-post-media media-viewport'}).props['data-aspect'],'square');
  assert.match(card.findByProps({className:'post-text post-media-caption'}).children.filter(child=>typeof child==='string').join(''),/A campus photo/);
  assert.match(card.findByProps({className:'post-stats'}).findByType('span').children.join(''),/4 likes/);
 }finally{await act(async()=>view?.unmount());delete globalThis.__feedCampus;}
});
