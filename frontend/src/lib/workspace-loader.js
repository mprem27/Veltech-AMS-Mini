// Apply independent sections as they arrive; an old account never receives them.
export async function loadWorkspace(paths,read,{isCurrent,onValue,onFailure=()=>{}}){
 return Promise.allSettled(paths.map(async path=>{
  try{const value=await read(path);if(isCurrent())onValue(path,value);return value;}
  catch(error){if(isCurrent())onFailure(path,error);throw error;}
 }));
}

// Share an active owner read only within the same cancellation lifetime.
// The API transport coalesces independent signals without coupling their aborts.
export function createWorkspaceReader(read){
 let pending=null;
 return (owner,options={})=>{
  if(pending?.owner===owner && pending.signal===options.signal && !pending.signal?.aborted)return pending.promise;
  const promise=Promise.resolve().then(()=>read(options));
  const run={owner,signal:options.signal,promise};pending=run;
  const clear=()=>{if(pending===run)pending=null;};promise.then(clear,clear);
  return promise;
 };
}

// Share active owner-qualified reads across mounted consumers, never results.
export function createResourceReader(read){
 const pending=new Map();
 return (owner,path)=>{
  const key=JSON.stringify([owner,path]);if(pending.has(key))return pending.get(key);
  const promise=Promise.resolve().then(()=>read(path));pending.set(key,promise);
  const clear=()=>{if(pending.get(key)===promise)pending.delete(key);};promise.then(clear,clear);return promise;
 };
}

// AMS advances lastSuccessAt only after committing module data. Progress,
// retries and retained-source errors must not invalidate the full snapshot.
export function academicContentKey(status={}){
 return JSON.stringify((status?.modules || []).filter(row=>row.lastSuccessAt).map(row=>[row.id,row.lastSuccessAt,row.recordCount]).sort((a,b)=>String(a[0]).localeCompare(String(b[0]))));
}
export function mergeWorkspace(previous,patch){
 let next=previous;
 for(const [key,value] of Object.entries(patch)){
  if(previous[key]===value || typeof value==='object' && JSON.stringify(previous[key])===JSON.stringify(value))continue;
  if(next===previous)next={...previous};next[key]=value;
 }
 return next;
}
export function startAcademicRefresh({getSnapshotStatus,initialStatus=getSnapshotStatus(),readStatus,readWorkspace,isCurrent,onStatus,onWorkspace,documentTarget=document,windowTarget=window,schedule=setTimeout,unschedule=clearTimeout,now=Date.now}){
 let stopped=false,working=false,timer,failures=0,next=0,appliedKey=academicContentKey(getSnapshotStatus());
 const later=delay=>{if(!stopped && isCurrent()){unschedule(timer);timer=schedule(poll,delay);}};
 const poll=async()=>{
  if(stopped || working || !isCurrent())return;
  if(documentTarget.visibilityState==='hidden' || globalThis.navigator?.onLine===false || now()<next){later(Math.max(30000,next-now()));return;}
  working=true;let syncing=false;
  try{
   const status=await readStatus();if(stopped || !isCurrent())return;
   syncing=status.state==='syncing';onStatus(status);
   const key=academicContentKey(status),snapshotKey=academicContentKey(getSnapshotStatus());
   // A separately requested full refresh may already have applied this version.
   if(key!==appliedKey && key!==snapshotKey){
    const overview=await readWorkspace();if(stopped || !isCurrent())return;
    if(onWorkspace(overview,status)!==false)appliedKey=key;
   }else appliedKey=key;
   failures=0;next=0;
  }catch{failures++;next=now()+Math.min(120000,10000*2**(failures-1));}
  finally{working=false;}
  later(failures?Math.max(1000,next-now()):syncing?2000:30000);
 };
 const resume=()=>{if(documentTarget.visibilityState!=='hidden' && globalThis.navigator?.onLine!==false && now()>=next){unschedule(timer);void poll();}};
 later(initialStatus?.state==='syncing'?750:30000);
 documentTarget.addEventListener('visibilitychange',resume);windowTarget.addEventListener('focus',resume);windowTarget.addEventListener('online',resume);
 return()=>{stopped=true;unschedule(timer);documentTarget.removeEventListener('visibilitychange',resume);windowTarget.removeEventListener('focus',resume);windowTarget.removeEventListener('online',resume);};
}
