import {getNativeRuntime,nativeRequest} from './native-app.js';
const ownerHash=async owner=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(owner)))].map(byte=>byte.toString(16).padStart(2,'0')).join('');
export async function prepareStoryCamera(owner){const info=await getNativeRuntime();if(info?.capabilities?.captureRecovery)await nativeRequest('prepareCapture',{owner:await ownerHash(owner)});}
export async function recoverStoryCamera(account,isCurrent=()=>true){
 const info=await getNativeRuntime();if(!info?.capabilities?.captureRecovery||!isCurrent())return null;
 const owner=await ownerHash(account);
 let value=await nativeRequest('recoverCapture',{owner,offset:0}),chunks=[],offset=0,token=value.token;
 if(!value.available)return null;
 if(!['image/jpeg','video/mp4'].includes(value.mime)||!Number.isInteger(value.bytes)||value.bytes<1||value.bytes>25*1024*1024)throw new Error('The camera file could not be recovered safely. Choose it from Gallery.');
 const total=value.bytes,mime=value.mime;
 while(offset<total){if(!isCurrent())return null;if(value.offset!==offset||value.token!==token||value.bytes!==total||value.mime!==mime)throw new Error('The camera result changed. Try Gallery.');const bytes=Uint8Array.from(atob(value.base64),c=>c.charCodeAt(0));if(!bytes.length||offset+bytes.length>total)throw new Error('The camera result was incomplete.');chunks.push(bytes);offset+=bytes.length;if(offset<total)value=await nativeRequest('recoverCapture',{owner,offset,token});}
 if(!isCurrent())return null;await nativeRequest('recoverCapture',{owner,discard:true,token});return new File(chunks,'camera-'+Date.now()+(mime==='image/jpeg'?'.jpg':'.mp4'),{type:mime});
}
