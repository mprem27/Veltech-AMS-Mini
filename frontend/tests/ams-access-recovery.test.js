import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import TestRenderer,{act} from 'react-test-renderer';
import {MemoryRouter} from 'react-router-dom';
import {loadJsx,moduleUrl,browserFixture} from './helpers/jsx.js';
import {COLLEGE_ACCESS_MESSAGE,OFFICIAL_AMS_URL,isCollegeAccessRestricted} from '../../shared/college-connection.mjs';
import {syncMutationFeedback} from '../src/lib/sync-feedback.js';

globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const reactUrl=import.meta.resolve('react');
const ui=moduleUrl(`import {createElement as h} from '${reactUrl}';export const Field=({label,...props})=>h('label',null,label,h('input',props));export const Button=({busy,children,...props})=>h('button',props,children);export const Feedback=({error,success})=>h('p',null,error||success);`);
const collegeStub=moduleUrl(`import {createElement as h} from '${reactUrl}';export default ()=>h('a',{href:'${OFFICIAL_AMS_URL}'},'Open official AMS');`);
const context=moduleUrl(`export const useCampus=()=>globalThis.__amsPortalUi;`);
const api=moduleUrl(`export const request=(...args)=>globalThis.__amsPortalUi.request(...args);export const setCsrf=()=>{};`);
let portal;
async function portalComponent(){return portal ||= (await loadJsx(new URL('../src/pages/PortalLogin.jsx',import.meta.url),{'../context/CampusContext':context,'../lib/api':api,'../components/UI':ui,'../components/OfficialCollegeAccess':collegeStub})).default;}
async function signIn(result){
 const browser=browserFixture();let resumed=0,requests=0,renderer;
 globalThis.__amsPortalUi={resume:async()=>{resumed++;},finishWelcome:()=>{},request:async()=>{requests++;if(result instanceof Error)throw result;return result;}};
 try{
  const Component=await portalComponent();await act(async()=>{renderer=TestRenderer.create(React.createElement(MemoryRouter,null,React.createElement(Component)));});
  await act(async()=>{
   renderer.root.findAllByType('input').find(n=>n.props.autoComplete==='username').props.onChange({target:{value:'vtu70001'}});
   renderer.root.findAllByType('input').find(n=>n.props.autoComplete==='current-password').props.onChange({target:{value:'fictional-password'}});
   renderer.root.findAllByType('input').find(n=>n.props.type==='checkbox' && n.props.required).props.onChange({target:{checked:true}});
  });
  await act(async()=>{await renderer.root.findByType('form').props.onSubmit({preventDefault(){}});});
  return {json:JSON.stringify(renderer.toJSON()),resumed,requests};
 }finally{if(renderer)await act(async()=>renderer.unmount());browser.restore();delete globalThis.__amsPortalUi;}
}
test('the official portal handoff is fixed HTTPS without credential or session query parameters',async()=>{
 const Component=(await loadJsx(new URL('../src/components/OfficialCollegeAccess.js',import.meta.url))).default;
 const html=renderToStaticMarkup(React.createElement(Component));assert.ok(html.includes(OFFICIAL_AMS_URL));assert.ok(html.includes('noopener noreferrer'));assert.ok(!/password=|token=|username=/.test(html));
});
test('source refusal offers browser access without a fabricated CAPTCHA or automatic login',async()=>{
 const value=await signIn(Object.assign(new Error(COLLEGE_ACCESS_MESSAGE),{status:503,retryAfter:60}));
 assert.ok(value.json.includes('Open official AMS'));assert.ok(value.json.includes(COLLEGE_ACCESS_MESSAGE));assert.equal(value.resumed,0);assert.equal(value.requests,1);
});
test('saved-account recovery is clearly app access rather than university verification',async()=>{
 const value=await signIn({verificationRequired:true,challenge:{challengeId:'fictional-owned-code',requiresCaptcha:true,recovery:true,sourceState:'access_restricted',display:'ABC123'}});
 assert.ok(value.json.includes('App access code'));assert.ok(value.json.includes('It does not connect to AMS.'));assert.ok(value.json.includes('Open official AMS'));assert.equal(value.resumed,0);
});
test('an ordinary university challenge keeps its CAPTCHA label',async()=>{
 const value=await signIn({verificationRequired:true,challenge:{challengeId:'fictional-source-code',requiresCaptcha:true,display:'ABC123'}});
 assert.ok(value.json.includes('CAPTCHA'));assert.ok(!value.json.includes('App access code'));assert.equal(value.resumed,0);
});
test('only the controlled source refusal is classified as an access restriction',()=>{
 assert.equal(isCollegeAccessRestricted({status:503,message:COLLEGE_ACCESS_MESSAGE}),true);
 for(const e of [{status:403,message:COLLEGE_ACCESS_MESSAGE},{status:503,message:'Busy'},{status:401,message:'Incorrect password'}])assert.equal(isCollegeAccessRestricted(e),false);
 assert.equal(syncMutationFeedback({accessRestricted:true,queued:false}).type,'error');
});
