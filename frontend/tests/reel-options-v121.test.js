import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import {loadJsx,moduleUrl} from './helpers/jsx.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const previousDocument=globalThis.document;
before(()=>{globalThis.document={body:{}};});after(()=>{globalThis.document=previousDocument;});
const react=JSON.stringify(import.meta.resolve('react'));
const {default:Menu}=await loadJsx(new URL('../src/components/ContentMenu.jsx',import.meta.url),{
 'react-dom':moduleUrl('export const createPortal=value=>value;'),
 '../hooks/useNativeBack':moduleUrl('export default ()=>{};'),
 './ChoiceSelect':moduleUrl(`import {createElement as h} from ${react};export default p=>h('select',p);`),
 '../context/CampusContext':moduleUrl('export const useCampus=()=>({mode:"connected",data:{profile:{id:"viewer"}},notify(){},updateDemo(){}});'),
 '../lib/api':moduleUrl('export const request=(...args)=>globalThis.__reelMenuRequest(...args);'),
 '../lib/community':moduleUrl('export const socialAuthor=x=>x.author;export const shareContent=()=>{};'),
 './SocialComposer':moduleUrl('export const entityId=x=>String(x?.id || x?._id || x || "");'),
 './UI':moduleUrl(`import {createElement as h} from ${react};export const Button=({children,...p})=>h('button',p,children);export const Feedback=({error})=>error?h('p',null,error):null;export const IconButton=({label,children,...p})=>h('button',{'aria-label':label,...p},children);export const Dialog=({children})=>h('section',{role:'dialog'},children);`),
});
const text=n=>n.children.map(c=>typeof c==='string'?c:text(c)).join('');
const item={id:'reel-fixture',author:{id:'author'},saved:false};
test('reel three-dot control opens its action sheet and saves without leaving it open',async()=>{
 let tree,saved=0;
 try{await act(async()=>{tree=create(React.createElement(Menu,{kind:'reel',item,onSave:()=>saved++}));});
  const trigger=()=>tree.root.findByProps({'aria-label':'Reel options'});
  assert.equal(trigger().props['aria-expanded'],false);
  await act(async()=>trigger().props.onClick());assert.equal(trigger().props['aria-expanded'],true);
  await act(async()=>tree.root.findAllByType('button').find(n=>text(n)==='Save for later').props.onClick());
  assert.equal(saved,1);assert.equal(trigger().props['aria-expanded'],false);
 }finally{if(tree)await act(async()=>tree.unmount());}
});
test('reel report sheet submits the selected reason and closes after server acceptance',async()=>{
 let tree,submitted;
 globalThis.__reelMenuRequest=async(route,options)=>{submitted={route,...options};return {received:true};};
 try{await act(async()=>{tree=create(React.createElement(Menu,{kind:'reel',item}));});
  await act(async()=>tree.root.findByProps({'aria-label':'Reel options'}).props.onClick());
  await act(async()=>tree.root.findAllByType('button').find(n=>text(n)==='Report reel').props.onClick());
  await act(async()=>tree.root.findByProps({'aria-label':'Report reason'}).props.onChange({target:{value:'sexual'}}));
  await act(async()=>tree.root.findByType('form').props.onSubmit({preventDefault(){}}));
  assert.equal(submitted.route,'/community/reports');assert.deepEqual(submitted.body,{targetType:'reel',targetId:'reel-fixture',reason:'sexual',details:''});
  assert.equal(tree.root.findByProps({'aria-label':'Reel options'}).props['aria-expanded'],false);
 }finally{if(tree)await act(async()=>tree.unmount());delete globalThis.__reelMenuRequest;}
});
