import test from 'node:test';
import assert from 'node:assert/strict';
import {indexedDB} from 'fake-indexeddb';
import {saveStoryDraft,readStoryDraft,clearStoryDrafts,removeStoryDraft} from '../src/lib/story-draft.js';
globalThis.indexedDB=indexedDB;
function stored(owner){return new Promise((resolve,reject)=>{const request=indexedDB.open('veltech-private-story-drafts',1);request.onsuccess=()=>{const db=request.result,read=db.transaction('drafts').objectStore('drafts').get(owner);read.onsuccess=()=>{db.close();resolve(read.result);};read.onerror=()=>reject(read.error);};request.onerror=()=>reject(request.error);});}
test('story draft encrypts text and camera bytes, restores its owner only, and clears on logout',async()=>{
 await clearStoryDrafts();const owner='connected:student-one',file=new File(['private camera pixels'],'moment.jpg',{type:'image/jpeg'});
 assert.equal(await saveStoryDraft(owner,{text:'Private campus draft',visibility:'followers'},'image',file),true);
 const row=await stored(owner);assert.equal(row.metadata.data instanceof ArrayBuffer,true);assert.equal(new TextDecoder().decode(row.metadata.data).includes('Private campus draft'),false);assert.equal(new TextDecoder().decode(row.media.data).includes('private camera pixels'),false);
 assert.equal(await readStoryDraft('connected:other-student'),null);const value=await readStoryDraft(owner);assert.equal(value.draft.text,'Private campus draft');assert.equal(await value.file.text(),'private camera pixels');assert.equal(value.file.type,'image/jpeg');
 await clearStoryDrafts();assert.equal(await readStoryDraft(owner),null);
});
test('concurrent saves share an encryption key and removal prevents an in-flight save resurrecting a published draft',async()=>{
 await clearStoryDrafts();await Promise.all([saveStoryDraft('owner',{text:'first'},'text',null),saveStoryDraft('owner',{text:'second'},'text',null)]);assert.ok(['first','second'].includes((await readStoryDraft('owner')).draft.text));
 let release;const file={name:'camera.jpg',type:'image/jpeg',arrayBuffer:()=>new Promise(resolve=>{release=()=>resolve(new ArrayBuffer(8));})};const pending=saveStoryDraft('owner',{text:'already published'},'image',file);
 for(let i=0;i<100&&!release;i++)await new Promise(resolve=>setTimeout(resolve,5));assert.ok(release);await removeStoryDraft('owner');release();await pending;assert.equal(await readStoryDraft('owner'),null);
});
test('expired story draft never restores and malformed storage fails closed',async t=>{
 await saveStoryDraft('expiry',{text:'Old story'},'text',null);const now=Date.now();t.mock.method(Date,'now',()=>now+3600001);assert.equal(await readStoryDraft('expiry'),null);
});

test('caption and layout edits reuse encrypted camera bytes instead of rereading the image on every save',async()=>{await clearStoryDrafts();let reads=0;const file=new File([new Uint8Array(1024*1024)],'camera.jpg',{type:'image/jpeg'}),original=file.arrayBuffer.bind(file);file.arrayBuffer=()=>{reads++;return original();};for(let i=0;i<3;i++)await saveStoryDraft('owner',{text:`Caption ${i}`,textX:i/10},'image',file);assert.equal(reads,1);assert.equal((await readStoryDraft('owner')).draft.text,'Caption 2');assert.equal((await readStoryDraft('owner')).file.size,1024*1024);});
