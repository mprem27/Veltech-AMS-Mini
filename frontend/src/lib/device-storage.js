import {visibleAcademicRows} from './academic-source.js';
const encoder=new TextEncoder(),decoder=new TextDecoder(),STORE='snapshots',DB='unievecampus:private:v1';
const text=value=>typeof value==='string'?value.slice(0,180):typeof value==='number' && Number.isFinite(value)?value:null;
const select=(item,keys)=>Object.fromEntries(keys.filter(key=>text(item?.[key])!==null).map(key=>[key,text(item[key])]));
export const offlineSections={
 subjects:{label:'Attendance totals',fields:{code:'Course code',name:'Subject',present:'Present',total:'Recorded classes',percentage:'Attendance %'}},
 records:{label:'Daily attendance',fields:{subjectCode:'Course code',subjectName:'Subject',date:'Date',period:'Period',startTime:'Start',endTime:'End',status:'Attendance'}},
 timetable:{label:'Timetable',fields:{subjectCode:'Course code',subjectName:'Subject',day:'Day',period:'Period',startTime:'Start',endTime:'End',room:'Room',faculty:'Faculty'}},
 courses:{label:'Registered courses',fields:{code:'Course code',name:'Course',credits:'Credits',category:'Category',faculty:'Faculty',slot:'Slot',room:'Room'}},
 results:{label:'Results & grades',fields:{courseCode:'Course code',courseName:'Course',semester:'Semester',grade:'Grade',credits:'Credits',gradePoints:'Grade points',gpa:'Reported GPA',cgpa:'Reported CGPA',status:'Status'}},
 examinations:{label:'Examinations',fields:{name:'Examination',courseCode:'Course code',courseName:'Course',date:'Date',time:'Time',room:'Room'}}
};
export const defaultOfflineSections=Object.keys(offlineSections);
export function createDeviceSnapshot(data,mode,selectedSections=defaultOfflineSections) {
 const selected=defaultOfflineSections.filter(key=>Array.isArray(selectedSections) && selectedSections.includes(key));
 const lists=(items,keys,limit)=>Array.isArray(items)?items.slice(0,limit).map(item=>select(item,keys)).filter(item=>Object.keys(item).length):[];
 const sourceKeys=['source','sourceUpdatedAt'];
 const snapshot={version:3,source:mode==='demo'?'Fictional demo':'Saved connected academic data',selectedSections:selected,academic:{},lastSyncedAt:data.lastSyncedAt || null};
 for(const key of selected){
  const fields=Object.keys(offlineSections[key].fields),items=['courses','results','examinations'].includes(key)?visibleAcademicRows(data.academic,key,mode):key==='timetable'?(data.timetable?.length?data.timetable:data.classes):data[key];
  const rows=lists(items,[...fields,...sourceKeys,...(key==='subjects'?['percent']:[]),...(key==='results'?['gradePoint']:[])],key==='records'?20000:2000).map(item=>{
   if(key==='subjects'){const reported=item.percent ?? item.percentage,percentage=reported ?? (item.total>0 && item.present>=0 && item.present<=item.total?Math.round(item.present/item.total*1000)/10:null);delete item.percent;return {...item,...(percentage!==null?{percentage}:{})};}
   if(key==='results' && item.gradePoints===undefined && item.gradePoint!==undefined){item.gradePoints=item.gradePoint;delete item.gradePoint;}
   return item;
  });
  if(['courses','results','examinations'].includes(key))snapshot.academic[key]=rows;else snapshot[key]=rows;
 }
 return snapshot;
}

function encode(buffer){
 const bytes=new Uint8Array(buffer);let text='';
 for(let offset=0;offset<bytes.length;offset+=16384)text+=String.fromCharCode(...bytes.subarray(offset,offset+16384));
 return btoa(text);
}
const decode=value=>Uint8Array.from(atob(value),char=>char.charCodeAt(0));
const aad=envelope=>encoder.encode(JSON.stringify({version:1,createdAt:envelope.createdAt,expiresAt:envelope.expiresAt}));
async function keyFor(passphrase,salt) {
 if(typeof passphrase!=='string' || passphrase.length<10 || passphrase.length>200)throw new Error('Use a device passphrase with 10–200 characters.');
 const material=await crypto.subtle.importKey('raw',encoder.encode(passphrase),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:210000,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
export async function sealSnapshot(snapshot,passphrase,days=1,now=Date.now()) {
 if(!crypto?.subtle)throw new Error('Encrypted device storage requires HTTPS or localhost.');
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const envelope={version:1,createdAt:now,expiresAt:now+([1,7].includes(days)?days:1)*86400000,salt:encode(salt),iv:encode(iv)};
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(envelope)},await keyFor(passphrase,salt),encoder.encode(JSON.stringify(snapshot)));
 return {...envelope,ciphertext:encode(ciphertext)};
}
export async function openSnapshot(envelope,passphrase,now=Date.now()) {
 if(envelope?.version!==1 || !Number.isFinite(envelope.expiresAt) || now>=envelope.expiresAt)throw new Error('This device snapshot has expired. Remove it and save a fresh snapshot.');
 try {return JSON.parse(decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(envelope.iv),additionalData:aad(envelope)},await keyFor(passphrase,decode(envelope.salt)),decode(envelope.ciphertext))));}
 catch {throw new Error('Could not unlock the snapshot. Check your passphrase; altered data cannot be unlocked.');}
}
async function database() {return new Promise((resolve,reject)=>{const request=indexedDB.open(DB,1);request.onupgradeneeded=()=>request.result.createObjectStore(STORE);request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(new Error('This browser could not open encrypted device storage.'));});}
async function transact(action,value) {
 const db=await database();return new Promise((resolve,reject)=>{const transaction=db.transaction(STORE,action==='get'?'readonly':'readwrite'),store=transaction.objectStore(STORE);const request=action==='get'?store.get('current'):action==='put'?store.put(value,'current'):store.delete('current');let result;request.onsuccess=()=>{result=request.result;};transaction.oncomplete=()=>{db.close();resolve(result);};transaction.onerror=()=>{db.close();reject(new Error(transaction.error?.name==='QuotaExceededError'?'Device storage is full. Remove an older snapshot or free browser space, then retry.':'Device storage failed. Check browser storage permissions and free space.'));};});
}
export const readDeviceSnapshot=()=>transact('get');
export const saveDeviceSnapshot=envelope=>transact('put',envelope);
export const clearDeviceSnapshot=()=>transact('delete');


const vaultPrefix='privateAcademic:';
const vaultId=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const maxVaultPlaintext=4*1024*1024;
const maxVaultCiphertext=Math.ceil((maxVaultPlaintext+16)/3)*4;
export const maxAcademicBackupBytes=maxVaultCiphertext+2048;
const vaultAAD=data=>encoder.encode(JSON.stringify([2,'veltech-academics',data.id,data.salt]));
const vaultSlot=id=>{
 if(typeof id!=='string' || !vaultId.test(id))throw new Error('Choose a valid academic workspace.');
 return vaultPrefix+id;
};

export function validateAcademicEnvelope(value){
 if(value?.version!==2 || value.kind!=='veltech-academics' || typeof value.id!=='string' || !vaultId.test(value.id) ||
    typeof value.salt!=='string' || !/^[A-Za-z0-9+/]{22}==$/.test(value.salt) ||
    typeof value.iv!=='string' || !/^[A-Za-z0-9+/]{16}$/.test(value.iv) ||
    typeof value.ciphertext!=='string' || value.ciphertext.length<24 || value.ciphertext.length>maxVaultCiphertext ||
    value.ciphertext.length%4!==0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(value.ciphertext)){
  throw new Error('Choose a valid encrypted .vams backup.');
 }
 return {version:2,kind:'veltech-academics',id:value.id,salt:value.salt,iv:value.iv,ciphertext:value.ciphertext};
}

export async function createAcademicVaultKey(passphrase){
 if(!globalThis.crypto?.subtle)throw new Error('Use the secure HTTPS site or localhost for encrypted academic storage.');
 const salt=crypto.getRandomValues(new Uint8Array(16));
 return {key:await keyFor(passphrase,salt),salt:encode(salt)};
}

export async function sealAcademicVault(id,data,unlocked){
 vaultSlot(id);
 const bytes=encoder.encode(JSON.stringify(data));
 if(bytes.length>maxVaultPlaintext)throw new Error('This workspace is too large. Keep older records in a separate backup.');
 const nonce=crypto.getRandomValues(new Uint8Array(12));
 const envelope={version:2,kind:'veltech-academics',id,salt:unlocked.salt,iv:encode(nonce)};
 const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce,additionalData:vaultAAD(envelope)},unlocked.key,bytes);
 return {...envelope,ciphertext:encode(ciphertext)};
}

export async function unlockAcademicVault(input,passphrase){
 const envelope=validateAcademicEnvelope(input);
 try{
  const key=await keyFor(passphrase,decode(envelope.salt));
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(envelope.iv),additionalData:vaultAAD(envelope)},key,decode(envelope.ciphertext));
  return {data:JSON.parse(decoder.decode(bytes)),key,salt:envelope.salt};
 }catch{throw new Error('Could not unlock these records. Check the passphrase and backup file.');}
}

async function vaultTransaction(mode,perform){
 if(!globalThis.indexedDB)throw new Error('Persistent browser storage is unavailable. Use a temporary session.');
 const db=await database();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction(STORE,mode),store=tx.objectStore(STORE);let result,error;
  tx.oncomplete=()=>{db.close();resolve(result);};
  tx.onabort=()=>{db.close();reject(error || new Error(tx.error?.name==='QuotaExceededError'?'Browser storage is full. Export a backup or free space.':'Could not save to browser storage.'));};
  try{
   perform(store,value=>{result=value;},reason=>{error=reason;tx.abort();});
  }catch(reason){error=reason;tx.abort();}
 });
}

export function listAcademicVaults(){
 return vaultTransaction('readonly',(store,done)=>{
  const result=store.getAllKeys();
  result.onsuccess=()=>done(result.result.filter(key=>typeof key==='string' && key.startsWith(vaultPrefix) && vaultId.test(key.slice(vaultPrefix.length))).map(key=>key.slice(vaultPrefix.length)));
 });
}

export const readAcademicVault=id=>vaultTransaction('readonly',(store,done)=>{
 const request=store.get(vaultSlot(id));request.onsuccess=()=>done(request.result);
});

export function commitAcademicVault(id,expected,envelope){
 const slot=vaultSlot(id);
 const verified=envelope?validateAcademicEnvelope(envelope):null;
 if(verified && verified.id!==id)throw new Error('This backup belongs to another workspace.');
 return vaultTransaction('readwrite',(store,_done,cancel)=>{
  const previous=store.get(slot);
  previous.onsuccess=()=>{
   if((previous.result?.iv ?? null)!==expected){
    cancel(new Error('This workspace changed in another tab. Reopen it before trying again.'));return;
   }
   if(verified)store.put(verified,slot);
   else store.delete(slot);
  };
 });
}
