import {recordDeviceDownload,downloadOwner,downloadContext,deviceDownloadForSource} from './device-downloads.js';
import {isNativeShell,saveNativeFile} from './native-app.js';
export function downloadFile(name,content,type='text/plain',{store=true,owner=downloadOwner()}={}) {
 const context=downloadContext(),isCurrent=()=>{const current=downloadContext();return owner===current.owner && context.generation===current.generation;};
 if(!isCurrent())return false;
 const blob=content instanceof Blob?content:new Blob([content],{type});
 const failure=error=>{if(isCurrent() && error.name!=='AbortError')globalThis.dispatchEvent?.(new CustomEvent('campus-download-error',{detail:error.message}));};
 if(store)void recordDeviceDownload(name,blob,owner,{requireActiveOwner:true}).catch(failure);
 if(isNativeShell()){
  const abort=new AbortController(),target=globalThis.window,cancel=()=>{if(!isCurrent())abort.abort();};
  target.addEventListener('campus:download-owner-changed',cancel);
  return saveNativeFile(name,blob,{signal:abort.signal,isCurrent}).catch(error=>{failure(error);return false;}).finally(()=>target.removeEventListener('campus:download-owner-changed',cancel));
 }
 const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),5000);return true;
}
export function csv(rows) {return rows.map(row=>row.map(value=>{let text=String(value ?? '');if(/^[\s\u0000-\u001f]*[=+@-]/.test(text))text="'"+text;return '"'+text.replaceAll('"','""')+'"';}).join(',')).join('\r\n');}

export function academicDownloadName(name,type){const extension={'application/pdf':'.pdf','image/png':'.png','image/jpeg':'.jpg','text/csv':'.csv','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'.xlsx'}[type];const safe=String(name || 'AMS document').replace(/[\\/\u0000-\u001f]/g,'_').slice(0,170);return extension?safe.replace(/\.(?:pdf|png|jpe?g|csv|xlsx)$/i,'')+extension:safe;}

export async function downloadRemote(url,name){
 const context=downloadContext(),owner=context.owner,current=()=>{const value=downloadContext();return value.owner===owner && value.generation===context.generation;};
 if(!/^\/api\/campus\/(?:academics\/documents\/[a-f0-9]{24}|academics\/campus-documents\/[a-f0-9]{24}\/file|academics\/exam-seating\/[a-f0-9]{24}\/file|faculty-exams\/[a-f0-9]{24}\/seating\/template|exam-plans\/[a-f0-9]{24}\/document)$/.test(url))throw new Error('This academic file link is unavailable.');
 if(globalThis.navigator?.onLine===false){
  const saved=await deviceDownloadForSource(url,owner);if(!current())return;
  if(!saved)throw new Error('This file was not previously downloaded for your account. Connect to download it first.');
  return downloadFile(saved.name,saved.blob,saved.type,{store:false,owner});
 }
 const response=await fetch(url,{credentials:'same-origin',headers:{'X-Campus-Account':owner}});
 if(!current())return;
 if(!response.ok)throw new Error('The file could not be downloaded. Refresh this section and retry.');
 const blob=await response.blob();if(!current())return;if(blob.size>15000000)throw new Error('This file is too large for device download storage.');
 const filename=academicDownloadName(name,blob.type);
 try{await recordDeviceDownload(filename,blob,owner,{sourceURL:url,requireActiveOwner:true});}catch(error){if(!current())return;globalThis.dispatchEvent?.(new CustomEvent('campus-download-error',{detail:error.message}));}
 if(!current())return;return downloadFile(filename,blob,blob.type,{store:false,owner});
}
