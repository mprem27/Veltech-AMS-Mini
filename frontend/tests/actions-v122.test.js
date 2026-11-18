import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import {loadJsx,moduleUrl,browserFixture,settle} from './helpers/jsx.js';
import {notificationTones} from '../../shared/notification-tones.mjs';
import {normalizeAlertPreferences} from '../src/lib/notifications.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.__actionUI=await loadJsx(new URL('../src/components/UI.jsx',import.meta.url));
const replacements={
 'react-dom':moduleUrl('export const createPortal=(children)=>children;'),
 './UI':moduleUrl('export const {Dialog,Button,Feedback,IconButton}=globalThis.__actionUI;'),
 '../context/CampusContext':moduleUrl('export const useCampus=()=>({mode:"demo",data:{profile:{id:"owner"}},notify:()=>{},updateDemo:()=>{}});'),
 './ChoiceSelect':moduleUrl('import React from "'+import.meta.resolve('react')+'";export default props=>React.createElement("select",props);'),
 './SocialComposer':moduleUrl('export const entityId=x=>x?.id || x?._id || "";'),
};
const {default:Confirm}=await loadJsx(new URL('../src/components/ConfirmDeleteDialog.jsx',import.meta.url),replacements);
const {default:Menu}=await loadJsx(new URL('../src/components/ContentMenu.jsx',import.meta.url),replacements);
function fixture(){const env=browserFixture();document.body={style:{overflow:''}};document.activeElement={focus(){}};return env;}
function createNodeMock(){const node=new EventTarget();node.querySelector=()=>({focus(){}});node.querySelectorAll=()=>[];return node;}
async function mount(Component,props){let view;await act(async()=>{view=create(React.createElement(Component,props),{createNodeMock});await settle();});return view;}
const words=node=>typeof node==='string'?node:node?.children?.map(words).join('') || '';
const button=(view,label)=>view.root.findAllByType('button').find(b=>b.props['aria-label']===label || words(b)===label);
test('real reel menu opens, exposes owner actions, and routes Delete to confirmation',async()=>{const env=fixture();let view,requested=0;try{view=await mount(Menu,{item:{id:'reel',user:{id:'owner',name:'Student'}},kind:'reel',onDelete:()=>requested++});assert.equal(view.root.findAllByProps({role:'dialog'}).length,0);await act(async()=>button(view,'Reel options').props.onClick());assert.equal(view.root.findAllByProps({role:'dialog'}).length,1);assert.equal(requested,0);await act(async()=>button(view,'Delete reel').props.onClick());assert.equal(requested,1);assert.equal(view.root.findAllByProps({role:'dialog'}).length,0);}finally{if(view)await act(async()=>view.unmount());env.restore();}});
test('delete dialog cancels without deleting and rejects rapid double submit while busy',async()=>{const env=fixture();let view,deleted=0,closed=0,release;try{view=await mount(Confirm,{kind:'reel',onClose:()=>closed++,onConfirm:async()=>{deleted++;await new Promise(r=>release=r);}});assert.equal(deleted,0);await act(async()=>button(view,'Keep reel').props.onClick());assert.equal(closed,1);const confirm=button(view,'Delete reel');let pending;await act(async()=>{pending=confirm.props.onClick();await confirm.props.onClick();button(view,'Keep reel').props.onClick();});assert.equal(deleted,1);assert.equal(closed,1);await act(async()=>{release();await pending;});await act(async()=>view.update(React.createElement(Confirm,{kind:'reel',busy:true,error:'Deletion failed; retry',onClose:()=>closed++,onConfirm:()=>deleted++})));assert.equal(button(view,'Delete reel').props.disabled,true);assert.match(JSON.stringify(view.toJSON()),/Deletion failed/);}finally{if(view)await act(async()=>view.unmount());env.restore();}});
test('action layers stay above the existing fullscreen reel and academic details disclosure is removed',async()=>{const css=await fs.readFile(new URL('../src/release-v122.css',import.meta.url),'utf8');assert.match(css,/content-action-sheet\{z-index:2000!important/);const academic=await fs.readFile(new URL('../src/pages/Academics.jsx',import.meta.url),'utf8');assert.doesNotMatch(academic,/<summary>Sync details/);assert.match(academic,/source|updated/i);});
test('all eight original notification tones normalize and have matching native WAV resources',async()=>{assert.equal(notificationTones.length,8);for(const tone of notificationTones){assert.equal(normalizeAlertPreferences({sound:tone.id}).sound,tone.id);const data=await fs.readFile(new URL('../../android/native-template/app/src/main/res/raw/campus_'+tone.id+'.wav',import.meta.url));assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.toString('ascii',8,12),'WAVE');assert.ok(data.length>1000);}assert.equal(normalizeAlertPreferences({sound:'unknown'}).sound,'chime');});
