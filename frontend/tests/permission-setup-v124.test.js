import test from 'node:test';
import assert from 'node:assert/strict';
import {requestSetupPermissions,permissionSetupSeen,rememberPermissionSetup} from '../src/lib/permission-setup.js';
test('permission setup requests only selected features and stops camera/microphone immediately',async()=>{
 const calls=[],results=[];let stops=0;
 await requestSetupPermissions({notifications:true,camera:true,microphone:true,location:false},{native:async type=>{calls.push(type);return {granted:true};},media:{getUserMedia:async options=>{calls.push(options);return {getTracks:()=>[{stop(){stops++;}}]};}},geo:{getCurrentPosition(){throw new Error('Location was not selected');}},onResult:(...result)=>results.push(result)});
 assert.equal(stops,2);assert.equal(calls.length,3);assert.equal(calls[1].audio,false);assert.equal(calls[2].video,false);assert.equal(calls[2].audio,true);assert.deepEqual(results.map(row=>row[0]),['notifications','camera','microphone']);
});
test('denial does not block the next selected permission or silently request location',async()=>{
 const results=[];await requestSetupPermissions({notifications:true,camera:true},{native:async()=>{throw new Error('Denied');},media:{getUserMedia:async()=>{throw new Error('Denied');}},onResult:(...result)=>results.push(result)});assert.deepEqual(results,[['notifications','Not allowed'],['camera','Not allowed']]);
});
test('late camera grants after closing setup release tracks without changing UI state',async()=>{
 let current=true,release,stopped=0;const results=[],work=requestSetupPermissions({camera:true},{media:{getUserMedia:()=>new Promise(resolve=>{release=resolve;})},isCurrent:()=>current,onResult:(...result)=>results.push(result)});current=false;release({getTracks:()=>[{stop(){stopped++;}}]});await work;assert.equal(stopped,1);assert.equal(results.length,0);
});
test('the first-open marker persists across upgrades and Recents without storing location',()=>{
 const values=new Map(),storage={getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)};assert.equal(permissionSetupSeen(storage),false);rememberPermissionSetup(storage);assert.equal(permissionSetupSeen(storage),true);assert.deepEqual([...values.values()],['seen']);
});

test('denying microphone preserves a separately granted camera result',async()=>{
 const results=[];let stops=0;await requestSetupPermissions({camera:true,microphone:true},{media:{getUserMedia:async options=>{if(options.audio)throw new Error('Denied');return {getTracks:()=>[{stop(){stops++;}}]};}},onResult:(...result)=>results.push(result)});assert.equal(stops,1);assert.deepEqual(results,[['camera','Allowed'],['microphone','Not allowed']]);
});
