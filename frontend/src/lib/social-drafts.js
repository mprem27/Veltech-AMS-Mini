// Owner-scoped, encrypted recovery only. Same-origin scripts can use the device
// key; this convenience storage is not a substitute for authentication.
const DB='veltech-private-social-v217',encoder=new TextEncoder(),decoder=new TextDecoder();
async function dbOp(action,key,value){
 if(!globalThis.indexedDB||!globalThis.crypto?.subtle)return null;
 const db=await new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore('private');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
 return new Promise((resolve,reject)=>{const tx=db.transaction('private',action==='read'?'readonly':'readwrite'),s=tx.objectStore('private'),r=action==='read'?s.get(key):action==='write'?s.put(value,key):s.clear();let result;r.onsuccess=()=>{result=r.result;};tx.oncomplete=()=>{db.close();resolve(result);};tx.onerror=()=>{db.close();reject(tx.error);};});
}
export function createSocialDraftStore({storage=dbOp,crypto=globalThis.crypto,now=Date.now}={}){
 let owner='',generation=0,queue=Promise.resolve();let media=new WeakMap();
 const enqueue=fn=>{const p=queue.then(fn);queue=p.catch(()=>{});return p;};
 const key=async()=>{let k=await storage('read','key');if(!k){k=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);await storage('write','key',k);}return k;};
 const seal=async(bytes,aad,k)=>{const iv=crypto.getRandomValues(new Uint8Array(12));return {iv,data:await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode(aad)},k,bytes)};};
 const open=(value,aad,k)=>crypto.subtle.decrypt({name:'AES-GCM',iv:value.iv,additionalData:encoder.encode(aad)},k,value.data);
 return {
  owner(value){owner=String(value||'');generation++;},
  save(expected,draft,file,kind){const epoch=generation;return enqueue(async()=>{
   if(!crypto?.subtle||owner!==expected||epoch!==generation)return;
   const k=await key();if(!k)return;let attachment=null;
   if(file){if(file.size>25*1024*1024)throw new Error('Story recovery media exceeds 25 MB.');let cached=media.get(file);if(cached?.owner!==expected){const id=crypto.randomUUID();cached={owner:expected,id,sealed:await seal(await file.arrayBuffer(),expected+':'+id,k)};media.set(file,cached);}attachment=cached;}
   const at=now(),safe=Object.fromEntries(Object.entries(draft).filter(([name,value])=>!/(password|credential|token|csrf)/i.test(name)&&['string','number','boolean'].includes(typeof value)));
   const data=await seal(encoder.encode(JSON.stringify({draft:safe,kind,file:file?{name:file.name,type:file.type}:null,mediaId:attachment?.id||null})),expected+':'+at,k);
   if(owner===expected&&epoch===generation)await storage('write','story:'+expected,{owner:expected,at,data,attachment});
  });},
  load(expected){const epoch=generation;return enqueue(async()=>{
   if(!crypto?.subtle||owner!==expected)return null;const row=await storage('read','story:'+expected),k=await storage('read','key');
   if(!row||!k||row.owner!==expected)return null;if(!Number.isFinite(row.at)||now()-row.at>21600000||row.at>now()+60000){await storage('write','story:'+expected,null);return null;}
   try{const value=JSON.parse(decoder.decode(await open(row.data,expected+':'+row.at,k)));let file=null;if(row.attachment&&value.mediaId===row.attachment.id){const a=row.attachment,bytes=await open(a.sealed,expected+':'+a.id,k);file=new File([bytes],value.file?.name||'story-media',{type:value.file?.type||''});}return owner===expected&&epoch===generation?{...value,file}:null;}catch{return null;}
  });},
  remove(expected){return enqueue(()=>storage('write','story:'+expected,null));},
  clear(){owner='';generation++;media=new WeakMap();return enqueue(()=>storage('clear'));}
 };
}
export const storyDrafts=createSocialDraftStore();
export const clearSocialDrafts=()=>storyDrafts.clear().catch(()=>{});
