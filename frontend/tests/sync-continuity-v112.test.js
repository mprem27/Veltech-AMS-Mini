import test from 'node:test';
import assert from 'node:assert/strict';
import {academicContentKey,startAcademicRefresh} from '../src/lib/workspace-loader.js';
import {adminNavigationFor,filterAdminNavigation} from '../src/lib/admin-workspace.js';
import {browserFixture,settle} from './helpers/jsx.js';

function fixture(code=409){
 const browser=browserFixture(),tasks=new Map();let serial=0,time=0,reads=0,writes=0,secondary=0,applied=0;
 let status={state:'partial',contentVersion:'primary-v1',lastSuccessAt:null,modules:[{id:'profile',lastSuccessAt:'2026-11-17T00:00:00Z'}],secondaryFallbackAvailable:true,sourceSession:{refreshAvailable:false,expiresInSeconds:0}},snapshot=status;
 let fail=true;
 const stop=startAcademicRefresh({getSnapshotStatus:()=>snapshot,initialStatus:status,refreshSeconds:120,isCurrent:()=>true,readStatus:async()=>{reads++;return status;},requestRefresh:async()=>{writes++;if(fail)throw Object.assign(new Error('Reconnect AMS'),{status:code});return {queued:true};},requestSecondary:async()=>{secondary++;return {queued:true};},readWorkspace:async()=>({syncStatus:status}),onStatus(){},onWorkspace(value){snapshot=value.syncStatus;applied++;},schedule:(fn,delay)=>{tasks.set(++serial,{fn,delay});return serial;},unschedule:id=>tasks.delete(id),now:()=>time,documentTarget:browser.document,windowTarget:browser.window});
 return {stop,tasks,get reads(){return reads;},get writes(){return writes;},get secondary(){return secondary;},get applied(){return applied;},set(patch){status={...status,...patch};},allow(){fail=false;},async tick(){assert.ok(tasks.size);const [id,task]=tasks.entries().next().value;tasks.delete(id);time+=task.delay;await task.fn();await settle();},close(){stop();browser.restore();}};
}
test('secondary commits invalidate an unchanged primary content version; secondary progress does not',()=>{
 const first={contentVersion:'same',secondaryResults:{state:'available',attemptedAt:'first'}};
 assert.notEqual(academicContentKey(first),academicContentKey({...first,secondaryResults:{state:'available',attemptedAt:'second'}}));
 assert.equal(academicContentKey({contentVersion:'same'}),academicContentKey({contentVersion:'same',secondaryResults:{state:'syncing',attemptedAt:'pending'}}));
});
test('AMS expiry retains authorized secondary checks after partial first sync and applies completed results',async()=>{
 const f=fixture();try{
  await assert.rejects(f.stop.refreshSource(),/Reconnect/);await f.tick();assert.equal(f.secondary,1);assert.equal(f.writes,1);
  assert.equal([...f.tasks.values()][0].delay,1000);
  f.set({secondaryResults:{state:'syncing',attemptedAt:'pending'}});await f.tick();assert.equal(f.secondary,1);assert.equal(f.applied,0);
  f.set({secondaryResults:{state:'available',attemptedAt:'completed'}});await f.tick();assert.equal(f.applied,1);assert.equal(f.writes,1);
 }finally{f.close();}
});
test('a later authoritative reconnection resumes AMS writes without restarting the application',async()=>{
 const f=fixture();try{await assert.rejects(f.stop.refreshSource());await f.tick();f.allow();f.set({sourceSession:{refreshAvailable:true,expiresInSeconds:300},secondaryFallbackAvailable:false});await f.tick();assert.equal(f.writes,2);}finally{f.close();}
});
test('a source reverified before the next poll is recovered from its new primary commit',async()=>{
 const f=fixture();try{await assert.rejects(f.stop.refreshSource());f.allow();f.set({lastSuccessAt:'2026-11-17T00:01:00Z',sourceSession:{refreshAvailable:true,expiresInSeconds:300},secondaryFallbackAvailable:false});await f.tick();assert.equal(f.writes,2);}finally{f.close();}
});
test('revoked campus sessions stop all automatic source dispatch',async()=>{
 for(const code of [401,403]){const f=fixture(code);try{await assert.rejects(f.stop.refreshSource());assert.equal(f.tasks.size,0);assert.equal(f.secondary,0);}finally{f.close();}}
});
test('module search filters only permission-qualified administration links',()=>{
 const groups=adminNavigationFor({accountRole:'admin',adminAccessRole:'custom',adminPermissions:['events'],adminActionPermissions:{events:['view']}});
 assert.equal(filterAdminNavigation(groups,'moderation').length,0);
 assert.equal(filterAdminNavigation(groups,'EVENT').flatMap(group=>group.links).some(link=>link.to==='/admin/manage/events'),true);
 assert.deepEqual(filterAdminNavigation(groups,'   '),groups);
});
