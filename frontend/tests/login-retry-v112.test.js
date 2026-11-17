import test from 'node:test';
import assert from 'node:assert/strict';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import {loadJsx,moduleUrl,settle} from './helpers/jsx.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.__loginUi=await loadJsx(new URL('../src/components/UI.jsx',import.meta.url));
const {default:Login}=await loadJsx(new URL('../src/pages/PortalLogin.jsx',import.meta.url),{
 '../context/CampusContext':moduleUrl('export const useCampus=()=>({resume:async()=>true,finishWelcome(){}});'),
 '../lib/api':moduleUrl('export const request=(...args)=>globalThis.__loginRequest(...args);export const setCsrf=()=>{};'),
 '../components/UI':moduleUrl('export const {Button,Field,Feedback}=globalThis.__loginUi;'),
 'react-router-dom':moduleUrl(`import React from ${JSON.stringify(import.meta.resolve('react'))};export const Link=props=>React.createElement('a',props,props.children);`)
});
test('login omits university step explanations and installation links inside Android',async()=>{
 let view;const previous=globalThis.window;globalThis.window={VeltechNativeBridge:{postMessage(){}}};
 try{
  await act(async()=>{view=create(React.createElement(Login));});
  const text=JSON.stringify(view.toJSON());assert.doesNotMatch(text,/Every new student|University verification|College connection unavailable|Get the Android app|portal-login-steps/);
  assert.equal(view.root.findAllByType('form').length,1);
  assert.ok(view.root.findAllByType('input').some(node=>node.props.type==='checkbox' && node.props.required));
 }finally{await act(async()=>view?.unmount());globalThis.window=previous;}
});
test('wrong CAPTCHA reloads a fresh challenge while retaining the entered password for retry',async()=>{
 const calls=[];let submits=0,completed=0,view;
 globalThis.__loginRequest=async(path,options)=>{calls.push({path,options});if(path==='/portal/challenge')return {challengeId:'new-challenge',requiresCaptcha:true,display:'SAMPLE'};if(++submits===1)return {verificationRequired:true,challenge:{challengeId:'first-challenge',requiresCaptcha:true,display:'SAMPLE'}};if(submits===2)throw Object.assign(new Error('Verification failed'),{status:400});return {user:{id:'sample'},csrfToken:'test'};};
 try{
  await act(async()=>{view=create(React.createElement(Login,{onSuccess:()=>completed++}));await settle();});
  const inputs=()=>view.root.findAllByType('input');
  await act(async()=>{inputs().find(n=>n.props.autoComplete==='username').props.onChange({target:{value:'vtu00000'}});inputs().find(n=>n.props.autoComplete==='current-password').props.onChange({target:{value:'sample-password'}});inputs().find(n=>n.props.type==='checkbox'&&n.props.required).props.onChange({target:{checked:true}});});
  const submit=()=>view.root.findByType('form').props.onSubmit({preventDefault(){}});
  await act(async()=>{await submit();await settle();});
  await act(async()=>{inputs().find(n=>n.props.autoComplete==='off').props.onChange({target:{value:'wrong'}});});
  await act(async()=>{await submit();await settle();});
  assert.equal(inputs().find(n=>n.props.autoComplete==='current-password').props.value,'sample-password');
  assert.equal(calls.at(-1).path,'/portal/challenge');assert.equal(inputs().find(n=>n.props.autoComplete==='off').props.value,'');
  await act(async()=>{inputs().find(n=>n.props.autoComplete==='off').props.onChange({target:{value:'typed-by-user'}});});
  await act(async()=>{await submit();await settle();});
  assert.equal(calls.at(-1).options.body.challengeId,'new-challenge');assert.equal(completed,1);
 }finally{await act(async()=>view?.unmount());delete globalThis.__loginRequest;}
});
