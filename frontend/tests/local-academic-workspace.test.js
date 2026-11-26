import test from 'node:test';
import assert from 'node:assert/strict';
import {IDBFactory} from 'fake-indexeddb';
import {
 commitAcademicVault,createAcademicVaultKey,listAcademicVaults,readAcademicVault,
 sealAcademicVault,unlockAcademicVault,
} from '../src/lib/device-storage.js';
import {
 makeLocalAcademicProfile,mergeLocalRecords,parseAcademicImport,validateLocalProfile,
} from '../src/lib/local-academic-model.js';
import {nativeAcademicRoute,requiresWebAcademicConnection} from '../src/lib/academic-access.js';

test('structured CSV retains quoted names and zero attendance and rejects inconsistent rows',()=>{
 const csv='kind,code,name,present,total,semester\r\nsummary,CS1,"Computing, Lab",0,4,1\r\n';
 assert.deepEqual(parseAcademicImport(csv,'csv').subjects,[{
  code:'CS1',name:'Computing, Lab',present:0,total:4,semester:'1',source:'imported',
 }]);
 assert.throws(()=>parseAcademicImport('kind,code,present,total\nsummary,CS1,10,9','csv'),/Attendance needs/);
 assert.throws(()=>parseAcademicImport('kind,code,present,total\nsummary,CS1,"1,9','csv'),/quote/);
 assert.throws(()=>parseAcademicImport('kind,code,code,total\nsummary,CS1,CS2,2','csv'),/unique/);
});

test('partial imports preserve existing internal marks and same course in separate terms',()=>{
 const input=(results)=>parseAcademicImport(JSON.stringify({academic:{results},password:'omit'}),'json');
 let profile=mergeLocalRecords(makeLocalAcademicProfile('Term reports'),input([
  {courseCode:'CS1',semester:'1',internalMark:0,labMark:'8',password:'omit'},
  {courseCode:'CS1',semester:'2',internalMark:16,grade:'O'},
 ]));
 const newRows=input([{courseCode:'CS1',semester:'1',testMark2:10}]);
 profile=mergeLocalRecords(profile,newRows);
 assert.equal(profile.sections.results.length,2);
 assert.deepEqual(profile.sections.results[0],{
  courseCode:'CS1',semester:'1',testMark2:'10',labMark:'8',internalMark:'0',source:'imported',
 });
 assert.equal(profile.sections.results[1].grade,'O');
 assert.equal(mergeLocalRecords(profile,newRows,{replace:true}).sections.results.length,1);
 assert.throws(()=>parseAcademicImport('{"timetable":[{"subjectCode":"CS1","day":"Monday","startTime":"25:30"}]}','json'),/24-hour/);
});

test('encrypted workspaces isolate keys, reject tampering, and prevent stale writes',async()=>{
 const old=globalThis.indexedDB;globalThis.indexedDB=new IDBFactory();
 try{
  const a=crypto.randomUUID(),b=crypto.randomUUID();
  const secret='fixture backup 314 only';
  const primary=await createAcademicVaultKey(secret);
  const secondary=await createAcademicVaultKey('separate fixture passphrase');
  const initial=makeLocalAcademicProfile('Synthetic academic workspace');
  const first=await sealAcademicVault(a,initial,primary);
  await Promise.all([commitAcademicVault(a,null,first),commitAcademicVault(b,null,await sealAcademicVault(b,initial,secondary))]);
  assert.deepEqual(new Set(await listAcademicVaults()),new Set([a,b]));
  assert.ok(!JSON.stringify(await readAcademicVault(a)).includes(initial.label));
  const opened=await unlockAcademicVault(JSON.parse(JSON.stringify(first)),secret);
  assert.equal(opened.key.extractable,false);
  assert.deepEqual(validateLocalProfile(opened.data),initial);
  await assert.rejects(unlockAcademicVault(await readAcademicVault(b),secret),/Could not unlock/);
  await assert.rejects(unlockAcademicVault({...first,id:b},secret),/Could not unlock/);
  const modified=mergeLocalRecords(initial,{subjects:[{code:'CS1',present:1,total:1}]},{source:'manual'});
  const next=await sealAcademicVault(a,modified,opened);
  assert.notEqual(next.iv,first.iv);
  await commitAcademicVault(a,first.iv,next);
  await assert.rejects(commitAcademicVault(a,first.iv,first),/changed in another tab/);
  await assert.rejects(commitAcademicVault(a,first.iv,null),/changed in another tab/);
  assert.equal((await unlockAcademicVault(await readAcademicVault(a),secret)).data.sections.subjects[0].present,1);
  await commitAcademicVault(a,next.iv,null);
  assert.deepEqual(await listAcademicVaults(),[b]);
 }finally{globalThis.indexedDB=old;}
});

test('the Android workspace uses independent campus authentication and blocks cloud academic requests',()=>{
 const before=globalThis.window;
 try{
  globalThis.window={};
  assert.equal(nativeAcademicRoute('/academics'),false);
  assert.equal(requiresWebAcademicConnection('/portal/challenge'),false);
  globalThis.window.VeltechNativeBridge={postMessage(){}};
  for(const path of ['/', '/academics', '/attendance/subjects/CS1', '/timetable'])assert.equal(nativeAcademicRoute(path),true);
  for(const path of ['/portal/challenge', '/portal/sign-in', '/academics/overview','/academics?section=marks'])assert.equal(requiresWebAcademicConnection(path),true);
  for(const path of ['/campus-sign-in','/login','/community','/academic-calendar?from=2026-05-01']) {
   assert.equal(nativeAcademicRoute(path),false);
   assert.equal(requiresWebAcademicConnection(path),false);
  }
 }finally{globalThis.window=before;}
});
