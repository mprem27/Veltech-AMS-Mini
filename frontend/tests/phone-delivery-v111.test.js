import test from 'node:test';
import assert from 'node:assert/strict';
import React,{act} from 'react';
import {create} from 'react-test-renderer';
import {loadJsx,moduleUrl,settle} from './helpers/jsx.js';
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
globalThis.__phoneUi=await loadJsx(new URL('../src/components/UI.jsx',import.meta.url));
const {default:PhoneDelivery}=await loadJsx(new URL('../src/components/PhoneDeliveryStatus.jsx',import.meta.url),{
 '../context/CampusContext':moduleUrl('export const useCampus=()=>globalThis.__delivery.campus;'),
 '../context/AppPreferences':moduleUrl('export const useAppPreferences=()=>({preferences:{browserAlerts:false},update:patch=>globalThis.__delivery.preferences.push(patch)});'),
 '../lib/api':moduleUrl("export const request=(path,options={})=>{globalThis.__delivery.calls.push({path,options});return Promise.resolve(path==='/push/status'?{configured:true,devices:1}:{});};"),
 '../lib/native-app':moduleUrl("export const isNativeShell=()=>true;export const nativeRequest=(type,...args)=>globalThis.__delivery.native(type,...args);"),
 './UI':moduleUrl('export const {Button,Feedback}=globalThis.__phoneUi;')
});
function state(){return globalThis.__delivery={campus:{mode:'connected',data:{profile:{id:'alpha'}}},calls:[],preferences:[],native:async type=>type==='notificationPermission'?{granted:true}:{configured:true,token:'test-token-0000000000000000',installationId:'test-install-0000000'}};}
test('connecting phone alerts registers the current device and exposes Android sound settings',async()=>{const data=state();let view;try{await act(async()=>{view=create(React.createElement(PhoneDelivery));await settle();});assert.equal(data.calls.length,1);const button=view.root.findAllByType('button').find(item=>item.children.includes('Allow & connect phone alerts'));await act(async()=>{await button.props.onClick();await settle();});assert.equal(data.calls.find(call=>call.path==='/push/devices').options.body.installationId,'test-install-0000000');assert.deepEqual(data.preferences,[{browserAlerts:true}]);assert.match(JSON.stringify(view.toJSON()),/Phone delivery registered/);assert.ok(view.root.findAllByType('button').some(item=>item.children.includes('Phone notification settings')));}finally{await act(async()=>view?.unmount());delete globalThis.__delivery;}});
test('account changes during Android permission prompts cannot register a device or enable alerts for the next account',async()=>{const data=state();let view,resolve,pending;data.native=()=>new Promise(done=>resolve=done);try{await act(async()=>{view=create(React.createElement(PhoneDelivery));await settle();});await act(async()=>{pending=view.root.findAllByType('button').find(item=>item.children.includes('Allow & connect phone alerts')).props.onClick();await settle();});data.campus={mode:'connected',data:{profile:{id:'beta'}}};await act(async()=>{view.update(React.createElement(PhoneDelivery));await settle();});await act(async()=>{resolve({granted:true});await pending;await settle();});assert.equal(data.calls.some(call=>call.path==='/push/devices'),false);assert.equal(data.preferences.length,0);}finally{await act(async()=>view?.unmount());delete globalThis.__delivery;}});
