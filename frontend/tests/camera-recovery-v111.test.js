import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareStoryCamera,recoverStoryCamera} from '../src/lib/camera-recovery.js';
function fixture({changed=false}={}){
 const previous=globalThis.window,calls=[],bytes=new Uint8Array(70000).fill(73);const window=new EventTarget();
 window.VeltechNativeBridge={postMessage(raw){const request=JSON.parse(raw);calls.push(request);let result;if(request.type==='hello')result={runtime:'android-native',packageId:'in.velstudents.veltechams',versionName:'1.1.1',versionCode:20321,capabilities:{captureRecovery:true}};else if(request.type==='prepareCapture')result={ready:true};else if(request.payload.discard)result={cleared:true};else result={available:true,token:'capture-token',offset:request.payload.offset,bytes:changed&&request.payload.offset?70001:bytes.length,mime:'image/jpeg',base64:Buffer.from(bytes.subarray(request.payload.offset,request.payload.offset+65536)).toString('base64')};queueMicrotask(()=>this.onmessage({data:JSON.stringify({id:request.id,ok:true,result})}));}};
 globalThis.window=window;return {calls,restore(){globalThis.window=previous;}};
}
test('camera recovery transfers bounded chunks with the same opaque account binding then discards the native copy',async()=>{
 const env=fixture();try{await prepareStoryCamera('connected:student-one');const file=await recoverStoryCamera('connected:student-one');assert.equal(file.size,70000);assert.equal(file.type,'image/jpeg');const calls=env.calls.filter(call=>call.type!=='hello');assert.ok(calls.every(call=>/^[a-f0-9]{64}$/.test(call.payload.owner)));assert.equal(new Set(calls.map(call=>call.payload.owner)).size,1);assert.equal(calls.filter(call=>call.type==='recoverCapture'&&!call.payload.discard).length,2);assert.equal(calls.at(-1).payload.discard,true);assert.ok(!JSON.stringify(calls).includes('student-one'));}finally{env.restore();}
});
test('changed camera metadata rejects the result without clearing it; account cancellation stops transfer',async()=>{
 const env=fixture({changed:true});try{await assert.rejects(recoverStoryCamera('owner'),/changed/);assert.equal(env.calls.some(call=>call.payload.discard),false);const before=env.calls.length;assert.equal(await recoverStoryCamera('other',()=>false),null);assert.equal(env.calls.length,before);}finally{env.restore();}
});
