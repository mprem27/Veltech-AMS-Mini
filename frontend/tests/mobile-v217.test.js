import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {createSocialDraftStore} from '../src/lib/social-drafts.js';
import {customFields,customAnswers} from '../../shared/custom-fields.mjs';
import {defaultStudentUsername,studentEmail} from '../../shared/student-alias.mjs';
import {loadJsx,moduleUrl} from './helpers/jsx.js';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
function store(){const rows=new Map();let now=100000;return {rows,setNow:value=>{now=value;},api:createSocialDraftStore({crypto:webcrypto,now:()=>now,storage:async(action,key,value)=>action==='read'?rows.get(key):action==='write'?rows.set(key,value):rows.clear()})};}
test('story recovery encrypts text and attachment, scopes accounts, and expires at six hours',async()=>{
 const f=store(),file=new File(['private pixels'],'story.jpg',{type:'image/jpeg'});f.api.owner('student-a');await f.api.save('student-a',{text:'Private unfinished story',password:'must not persist'},file,'image');
 assert.doesNotMatch(JSON.stringify(f.rows.get('story:student-a')),/Private unfinished story|must not persist|private pixels|story\.jpg/);
 const restored=await f.api.load('student-a');assert.equal(restored.draft.text,'Private unfinished story');assert.equal(restored.draft.password,undefined);assert.equal(await restored.file.text(),'private pixels');
 f.api.owner('student-b');assert.equal(await f.api.load('student-a'),null);assert.equal(await f.api.load('student-b'),null);
 f.api.owner('student-a');f.setNow(100000+21600001);assert.equal(await f.api.load('student-a'),null);
});
test('logout clears recovery and encryption keys; a reused file is encrypted under the new key',async()=>{
 const f=store(),file=new File(['pixels'],'story.jpg',{type:'image/jpeg'});f.api.owner('a');await f.api.save('a',{text:'First'},file,'image');await f.api.clear();assert.equal(f.rows.size,0);f.api.owner('a');await f.api.save('a',{text:'Second'},file,'image');assert.equal(await (await f.api.load('a')).file.text(),'pixels');await f.api.remove('a');assert.equal(await f.api.load('a'),null);
});
test('stale account writes and tampered ciphertext never restore a story',async()=>{
 const f=store();f.api.owner('a');const pending=f.api.save('a',{text:'Stale'},null,'text');f.api.owner('b');await pending;assert.equal(f.rows.has('story:a'),false);await f.api.save('b',{text:'Valid'},null,'text');f.rows.get('story:b').data.iv[0]^=255;assert.equal(await f.api.load('b'),null);
});
test('event question schema rejects reserved keys and answers are bounded, typed and snapshotted',()=>{
 const fields=customFields([{id:'meal',label:'Meal',type:'choice',required:true,options:['Vegetarian','Other']},{id:'consent',label:'Read the rules',type:'toggle',required:true}]);
 assert.throws(()=>customAnswers(fields,{meal:'Unlisted',consent:true}));assert.throws(()=>customAnswers(fields,{meal:'Other',consent:false}));assert.throws(()=>customAnswers(fields,{meal:'Other',consent:true,role:'admin'}));
 assert.deepEqual(customAnswers(fields,{meal:'Other',consent:true}),[{id:'meal',label:'Meal',type:'choice',value:'Other'},{id:'consent',label:'Read the rules',type:'toggle',value:true}]);assert.throws(()=>customFields([{id:'password',label:'Password',type:'text'}]));
});
test('verified student display uses name and VTU without changing an internal binding',()=>{
 const row={role:'student',portalOnly:true,portalPrincipal:'VTU00000',portalPrincipalVerifiedAt:new Date(),portalAcademicId:'a'.repeat(24),email:'ams-private@portal.invalid'};
 assert.equal(studentEmail(row),'vtu00000@veltech.edu.in');assert.equal(row.email,'ams-private@portal.invalid');assert.equal(defaultStudentUsername('K. Fictional Student','vtu00000'),'fictional_vtu00000');assert.equal(studentEmail({...row,portalPrincipalVerifiedAt:null}),'ams-private@portal.invalid');
});
const Camera=await loadJsx(new URL('../src/components/StoryCamera.jsx',import.meta.url),{'../hooks/useNativeBack.js':moduleUrl('export default ()=>{};')});
async function cameraFixture(getUserMedia){const saved={navigator:Object.getOwnPropertyDescriptor(globalThis,'navigator'),document:globalThis.document},document=new EventTarget();document.hidden=false;globalThis.document=document;Object.defineProperty(globalThis,'navigator',{value:{mediaDevices:{getUserMedia}},configurable:true});let view;await act(async()=>{view=create(React.createElement(Camera.default,{onClose(){},onCapture(){throw new Error('Unmount must not publish');}}),{createNodeMock:()=>({play:async()=>{},srcObject:null})});});return {view,document,async close(){await act(async()=>view.unmount());if(saved.navigator)Object.defineProperty(globalThis,'navigator',saved.navigator);globalThis.document=saved.document;}};}
test('in-app camera releases a permission result arriving after the editor closes',async()=>{
 let release,stopped=0;const f=await cameraFixture(()=>new Promise(r=>{release=r;}));await f.close();await act(async()=>release({getTracks:()=>[{stop(){stopped++;}}]}));assert.equal(stopped,1);
});
test('backgrounding the camera releases tracks and offers an explicit retry without publishing',async()=>{
 let stopped=0;const f=await cameraFixture(async()=>({getTracks:()=>[{stop(){stopped++;}}]}));try{assert.ok(f.view.root.findAllByType('button').every(b=>b.props.type==='button'),'camera controls cannot submit the outer story form');await act(async()=>{f.document.hidden=true;f.document.dispatchEvent(new Event('visibilitychange'));});assert.equal(stopped,1);assert.match(JSON.stringify(f.view.toJSON()),/paused while the app was in the background/);}finally{await f.close();}
});
test('binary setting is an accessible switch and multiple choices remain explicit buttons',async()=>{
 const {default:Choice}=await loadJsx(new URL('../src/components/ChoiceControl.jsx',import.meta.url));let view,chosen;
 try{await act(async()=>{view=create(React.createElement(Choice,{value:'yes','aria-label':'Alerts',onChange:e=>{chosen=e.target.value;}},React.createElement('option',{value:'yes'},'Enabled'),React.createElement('option',{value:'no'},'Disabled')));});const toggle=view.root.findByProps({role:'switch'});assert.equal(toggle.props['aria-checked'],true);await act(async()=>toggle.props.onClick());assert.equal(chosen,'no');}finally{await act(async()=>view?.unmount());}
});

for(const [name,info,expected] of [['restored native activity',{restoredActivity:true},0],['fresh native process',{restoredActivity:false},1]])test(`${name} uses the native launch decision`,async()=>{
 const {default:Launch}=await loadJsx(new URL('../src/components/AppLaunch.jsx',import.meta.url),{'../lib/native-app.js':moduleUrl('export const isNativeShell=()=>true;export const getNativeRuntime=async()=>('+JSON.stringify(info)+');'),'../context/AppPreferences':moduleUrl('export const useAppPreferences=()=>({preferences:{openingAnimation:true,motion:"system"}});'),'./CampusBackdrop':moduleUrl('export default ()=>null;'),'./HybridLogo':moduleUrl('export default ()=>null;')});let view;try{await act(async()=>{view=create(React.createElement(Launch,null,'Campus'));});assert.equal(view.root.findAllByProps({'aria-label':'Opening Veltech mini'}).length,expected);assert.equal(view.root.findByProps({className:'app-launch-content'}).props.inert,!!expected);}finally{await act(async()=>view?.unmount());}
});
test('a failed native hello releases the interface without replaying the logo',async()=>{
 const {default:Launch}=await loadJsx(new URL('../src/components/AppLaunch.jsx',import.meta.url),{'../lib/native-app.js':moduleUrl('export const isNativeShell=()=>true;export const getNativeRuntime=async()=>{throw new Error("No bridge");};'),'../context/AppPreferences':moduleUrl('export const useAppPreferences=()=>({preferences:{}});'),'./CampusBackdrop':moduleUrl('export default ()=>null;'),'./HybridLogo':moduleUrl('export default ()=>null;')});let view;try{await act(async()=>{view=create(React.createElement(Launch,null,'Campus'));});assert.equal(view.root.findByProps({className:'app-launch-content'}).props.inert,false);assert.equal(view.root.findAllByProps({'aria-label':'Opening Veltech mini'}).length,0);}finally{await act(async()=>view?.unmount());}
});

test('a recording error never publishes a partial clip when the recorder subsequently stops',async()=>{
 const previous=globalThis.MediaRecorder;let recorder;globalThis.MediaRecorder=class{static isTypeSupported(){return true;}constructor(){recorder=this;this.state='inactive';this.mimeType='video/mp4';}start(){this.state='recording';}stop(){this.state='inactive';this.onstop?.();}};
 const f=await cameraFixture(async()=>({getTracks:()=>[{stop(){}}]}));try{await act(async()=>{const button=f.view.root.findAllByType('button').find(b=>b.props.children==='Video');assert.ok(button,'Video mode button missing');button.props.onClick();});await act(async()=>f.view.root.findByType('video').props.onLoadedMetadata());await act(async()=>f.view.root.findByProps({'aria-label':'Record video'}).props.onClick());await act(async()=>{recorder.ondataavailable({data:new Blob(['partial'])});recorder.onerror();recorder.stop();});assert.match(JSON.stringify(f.view.toJSON()),/Recording stopped/);}finally{await f.close();globalThis.MediaRecorder=previous;}
});
test('radio choices wrap backwards from the first focusable choice without a prior selection',async()=>{
 const {default:Choice}=await loadJsx(new URL('../src/components/ChoiceControl.jsx',import.meta.url));let view,chosen,focused;try{await act(async()=>{view=create(React.createElement(Choice,{value:'','aria-label':'Mode',onChange:e=>{chosen=e.target.value;}},...['a','b','c'].map(value=>React.createElement('option',{key:value,value},value))));});await act(async()=>view.root.findByProps({role:'radiogroup'}).props.onKeyDown({key:'ArrowLeft',preventDefault(){},currentTarget:{querySelectorAll:()=>['a','b','c'].map(value=>({dataset:{value},focus(){focused=value;}}))}}));assert.equal(chosen,'c');assert.equal(focused,'c');}finally{await act(async()=>view?.unmount());}
});

test('phone academic cards preserve course identity, explicit zero values and source warnings',async()=>{
 const {CreditRowCards,ResultRowCards}=await loadJsx(new URL('../src/components/AcademicRowCards.jsx',import.meta.url));let view;
 try{await act(async()=>{view=create(React.createElement(React.Fragment,null,React.createElement(CreditRowCards,{rows:[{category:'FOUNDATION',courseCode:'CS101',courseName:'Networks',earnedCredits:0,semester:'1'}],fields:['category','courseCode','courseName','earnedCredits']}),React.createElement(ResultRowCards,{view:'grades',rows:[{courseCode:'CS101',courseName:'Networks',grade:'P',credits:0,gradePoints:0,creditClassificationConflict:true}]})));});const text=JSON.stringify(view.toJSON());assert.match(text,/Networks/);assert.match(text,/CS101/);assert.match(text,/FOUNDATION/);assert.match(text,/Non-credit grade/);assert.match(text,/Year 1/);assert.ok(view.root.findAllByType('dd').some(n=>n.children.join('')==='0'));}finally{await act(async()=>view?.unmount());}
});
