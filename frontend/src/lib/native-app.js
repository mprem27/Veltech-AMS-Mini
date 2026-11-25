import {ANDROID_PACKAGE_ID,validateAndroidRelease} from './app-release.js';
const clients=new WeakMap(),runtimes=new WeakMap();
const actions=new Set(['hello','openAcademicReader','recoverCapture','prepareCapture','beginFile','appendFile','finishFile','cancelFile','share','downloadApk','notificationPermission','notify','backgroundNotifications','notificationSettings','pushToken']);
const MAX_FILE=15*1024*1024,CHUNK=64*1024;
function bridge(){const value=globalThis.window?.VeltechNativeBridge;return value && typeof value.postMessage==='function'?value:null;}
export const isNativeShell=()=>!!bridge();
function aborted(){return Object.assign(new Error('The action was cancelled or the account changed.'),{name:'AbortError'});}
function clientFor(value){
 if(clients.has(value))return clients.get(value);
 const pending=new Map();
 value.onmessage=event=>{
  if(typeof event?.data!=='string' || event.data.length>100000)return;
  let message;try{message=JSON.parse(event.data);}catch{return;}
  const action=pending.get(message?.id);if(!action||action.type!=='recoverCapture'&&event.data.length>16000)return;
  if(message.ok===true)action.finish(null,message.result);
  else if(message.ok===false)action.finish(new Error(String(message.error || 'Android could not complete this action.').slice(0,1000)));
 };
 const close=()=>{for(const action of [...pending.values()])action.finish(aborted());clients.delete(value);runtimes.delete(value);};
 globalThis.window?.addEventListener?.('pagehide',close,{once:true});
 const state={pending};clients.set(value,state);return state;
}
export function nativeRequest(type,payload={}, {timeout=30000,signal}={}){
 const value=bridge();
 if(!value)return Promise.reject(new Error('This action requires the Android app.'));
 if(!actions.has(type))return Promise.reject(new Error('Unsupported Android action.'));
 if(signal?.aborted)return Promise.reject(aborted());
 const state=clientFor(value);if(state.pending.size>=8)return Promise.reject(new Error('Finish the current Android action before starting another.'));
 const id=crypto.randomUUID(),message=JSON.stringify({id,type,payload});
 if(message.length>196608)return Promise.reject(new Error('The Android action is too large.'));
 return new Promise((resolve,reject)=>{
  let timer;
  const cancel=()=>finish(aborted());
  const finish=(error,result)=>{if(!state.pending.has(id))return;state.pending.delete(id);clearTimeout(timer);signal?.removeEventListener('abort',cancel);error?reject(error):resolve(result);};
  state.pending.set(id,{finish,type});
  timer=setTimeout(()=>finish(new Error('The Android action did not finish. Please try again.')),Math.min(300000,Math.max(1000,timeout)));
  signal?.addEventListener('abort',cancel,{once:true});
  try{value.postMessage(message);}catch(error){finish(error);}
 });
}
function runtime(value){
 if(value?.runtime!=='android-native' || value.packageId!==ANDROID_PACKAGE_ID || !Number.isInteger(value.versionCode) || value.versionCode<1 || !/^\d+\.\d+\.\d+$/.test(value.versionName || ''))throw new Error('The Android runtime identity could not be verified.');
 return Object.freeze({...value,capabilities:Object.freeze({...value.capabilities})});
}
export async function getNativeRuntime({refresh=false}={}){
 const value=bridge();if(!value)return null;
 if(!refresh && runtimes.has(value))return runtimes.get(value);
 const work=nativeRequest('hello').then(runtime);
 runtimes.set(value,work);
 try{return await work;}catch(error){if(runtimes.get(value)===work)runtimes.delete(value);throw error;}
}
function base64(bytes){let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);}
export async function saveNativeFile(name,blob,{signal,isCurrent=()=>true}={}){
 if(!(blob instanceof Blob) || !blob.size || blob.size>MAX_FILE)throw new Error('Choose a file of at most 15 MB to save on this device.');
 const current=()=>{if(signal?.aborted || !isCurrent())throw aborted();};
 current();const data=new Uint8Array(await blob.arrayBuffer());current();
 const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),byte=>byte.toString(16).padStart(2,'0')).join('');current();
 const filename=String(name || 'download').replace(/[\\/\u0000-\u001f\u007f]/g,'_').slice(0,180);
 const mimeType=(blob.type || 'application/octet-stream').split(';')[0].trim();
 if(!/^[a-zA-Z0-9!#$&^_.+-]+\/[a-zA-Z0-9!#$&^_.+-]+$/.test(mimeType))throw new Error('The download file type is unsupported.');
 let transferId;
 try{
  // beginFile may create its private temp file before the owner is revoked.
  // Keep its reply handler alive so a late transfer can still be cancelled.
  const work=nativeRequest('beginFile',{name:filename,mimeType,bytes:data.length,sha256});
  const start=await new Promise((resolve,reject)=>{
   const cancel=()=>reject(aborted());signal?.addEventListener('abort',cancel,{once:true});
   if(signal?.aborted)cancel();
   work.then(value=>{
    signal?.removeEventListener('abort',cancel);
    if(signal?.aborted || !isCurrent()){
     if(typeof value?.transferId==='string' && value.transferId.length<=100)void nativeRequest('cancelFile',{transferId:value.transferId}).catch(()=>{});
     reject(aborted());return;
    }
    resolve(value);
   },error=>{signal?.removeEventListener('abort',cancel);reject(error);});
  });
  if(typeof start?.transferId!=='string' || start.transferId.length>100)throw new Error('Android could not start the file save.');
  transferId=start.transferId;
  for(let offset=0,index=0;offset<data.length;offset+=CHUNK,index++){
   current();await nativeRequest('appendFile',{transferId,index,base64:base64(data.subarray(offset,offset+CHUNK))},{signal});
  }
  current();const result=await nativeRequest('finishFile',{transferId},{signal,timeout:180000});
  if(result?.cancelled || result?.saved===false)throw aborted();
  if(result?.saved!==true)throw new Error('Android did not confirm that the file was saved.');
  return true;
 }catch(error){if(transferId)void nativeRequest('cancelFile',{transferId}).catch(()=>{});throw error;}
}
export async function downloadNativeApk(value){
 const release=validateAndroidRelease(value);if(!release.available)throw new Error('An Android release is not available.');
 const origin=globalThis.location?.origin || globalThis.window?.location?.origin;
 let url;try{url=new URL(release.url,origin);}catch{throw new Error('The Android appâ€™s HTTPS address is unavailable. Reopen the app.');}
 if(url.protocol!=='https:' || url.origin!==origin)throw new Error('The Android update must use this appâ€™s HTTPS address.');
 return nativeRequest('downloadApk',{url:url.href,sha256:release.sha256,versionCode:release.versionCode},{timeout:300000});
}
export function shareNative(value){
 const title=String(value?.title || '').slice(0,150),text=String(value?.text || '').slice(0,2000),url=String(value?.url || '');
 let parsed;try{parsed=new URL(url);}catch{throw new Error('Choose a valid HTTPS sharing link.');}
 if(parsed.protocol!=='https:' || parsed.username || parsed.password || url.length>2048)throw new Error('Choose a valid HTTPS sharing link.');
 return nativeRequest('share',{title,text,url});
}
