import test from 'node:test';
import assert from 'node:assert/strict';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import {loadJsx,moduleUrl,browserFixture,settle} from './helpers/jsx.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const react=JSON.stringify(import.meta.resolve('react'));
const {default:Setup}=await loadJsx(new URL('../src/components/NativePermissionSetup.jsx',import.meta.url),{
 '../lib/native-app.js':moduleUrl('export const isNativeShell=()=>true;'),
 '../lib/permission-setup.js':moduleUrl("export const permissionSetupSeen=()=>localStorage.getItem('setup')==='seen';export const rememberPermissionSetup=()=>localStorage.setItem('setup','seen');export const requestSetupPermissions=async value=>{globalThis.__permissionCalls.push(value);};"),
 './UI':moduleUrl(`import {createElement as h} from ${react};export const Dialog=({children,title})=>h('section',{role:'dialog','aria-label':title},children);export const Button=({children,busy,...props})=>h('button',{...props,disabled:busy||props.disabled},children);`)
});
test('first-open setup waits for the logo and skipping prevents a repeated Recents prompt',async()=>{
 const env=browserFixture();globalThis.__permissionCalls=[];document.querySelector=()=>({});let view;
 try{await act(async()=>{view=create(React.createElement(Setup));});assert.equal(view.root.findAllByProps({role:'dialog'}).length,0);
 await act(async()=>window.dispatchEvent(new Event('campus:launch-ready')));assert.equal(view.root.findAllByProps({role:'dialog'}).length,1);assert.equal(view.root.findByProps({'aria-label':'Location · optional'}).props.checked,false);assert.equal(globalThis.__permissionCalls.length,0);
 await act(async()=>view.root.findAllByType('button').find(node=>node.children.includes('Not now')).props.onClick());await act(async()=>view.unmount());await act(async()=>{view=create(React.createElement(Setup));});assert.equal(view.root.findAllByProps({role:'dialog'}).length,0);
 }finally{await act(async()=>view?.unmount());env.restore();delete globalThis.__permissionCalls;}
});
test('permissions begin only after Allow selected and location remains an explicit choice',async()=>{
 const env=browserFixture();globalThis.__permissionCalls=[];document.querySelector=()=>null;let view;
 try{await act(async()=>{view=create(React.createElement(Setup));});await act(async()=>view.root.findByProps({'aria-label':'Location · optional'}).props.onChange({target:{checked:true}}));
 const allow=view.root.findAllByType('button').find(node=>node.children.includes('Allow selected')).props.onClick;await act(async()=>{allow();allow();await settle();});assert.equal(globalThis.__permissionCalls.length,1);assert.equal(globalThis.__permissionCalls[0].location,true);assert.ok(view.root.findAllByType('button').some(node=>node.children.includes('Continue to app')));
 }finally{await act(async()=>view?.unmount());env.restore();delete globalThis.__permissionCalls;}
});
