import test from 'node:test';
import assert from 'node:assert/strict';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import '../src/lib/update-policy.js';
import {loadJsx,moduleUrl,browserFixture,settle} from './helpers/jsx.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;

test('accepted Android installer closes its dialog and defers the same release on remount',async()=>{
 const browser=browserFixture(),react=JSON.stringify(import.meta.resolve('react')),sha='a'.repeat(64);let tree;
 const policy={available:true,packageId:'in.velstudents.veltechams',versionCode:20315,versionName:'2.1.5',bytes:10000,sha256:sha,url:'/api/campus/app-release/apk?sha='+sha};
 globalThis.__updateRelease215=policy;
 try{
  const {default:Notice}=await loadJsx(new URL('../src/components/AndroidUpdateNotice.jsx',import.meta.url),{
   '../context/CampusContext':moduleUrl('export const useCampus=()=>({mode:"connected",data:{profile:{id:"fictional-owner"}}});'),
   '../lib/api':moduleUrl('export const request=async()=>globalThis.__updateRelease215;'),
   '../hooks/useInstallation.js':moduleUrl('export default ()=>({installed:true,pending:false,native:true,versionCode:20314});'),
   './AndroidUpdates':moduleUrl(`import {createElement as h} from ${react};export default ({onAccepted})=>h('button',{onClick:onAccepted},'Fictional accepted installer');`),
   './UI':moduleUrl(`import {createElement as h} from ${react};export const Dialog=({children})=>h('section',{role:'dialog'},children);`)
  });
  await act(async()=>{tree=create(React.createElement(Notice));await settle();});
  await act(async()=>tree.root.findAllByType('button').find(b=>b.children.includes('View update')).props.onClick());
  assert.equal(tree.root.findAllByProps({role:'dialog'}).length,1);
  await act(async()=>tree.root.findAllByType('button').find(b=>b.children.includes('Fictional accepted installer')).props.onClick());
  assert.equal(tree.root.findAllByProps({role:'dialog'}).length,0);assert.equal(tree.root.findAllByType('aside').length,0);
  await act(async()=>tree.unmount());await act(async()=>{tree=create(React.createElement(Notice));await settle();});
  assert.equal(tree.root.findAllByType('aside').length,0);
 }finally{await act(async()=>tree?.unmount());delete globalThis.__updateRelease215;browser.restore();}
});
