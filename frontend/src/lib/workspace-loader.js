// Apply independent sections as they arrive; an old account never receives them.
export async function loadWorkspace(paths,read,{isCurrent,onValue,onFailure=()=>{}}){
 return Promise.allSettled(paths.map(async path=>{
  try{const value=await read(path);if(isCurrent())onValue(path,value);return value;}
  catch(error){if(isCurrent())onFailure(path,error);throw error;}
 }));
}

// Share only an active read for the same owner. No resolved private data is cached.
export function createWorkspaceReader(read){
 let pending=null;
 return (owner,options={})=>{
  if(pending?.owner===owner && !pending.signal?.aborted)return pending.promise;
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
