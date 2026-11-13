const pause=(ms,signal)=>new Promise((resolve,reject)=>{
 const abort=()=>{clearTimeout(timer);reject(new DOMException('Cancelled','AbortError'));};
 const timer=setTimeout(()=>{signal?.removeEventListener('abort',abort);resolve();},ms);
 if(signal?.aborted)abort();else signal?.addEventListener('abort',abort,{once:true});
});

export async function watchSecondaryResults({read,refresh,signal,isCurrent=()=>true,wait=pause}){
 let version;
 for(let attempt=0;attempt<60;attempt++){
  if(signal?.aborted || !isCurrent())return null;
  const status=await read();
  if(signal?.aborted || !isCurrent())return null;
  const source=status.secondaryResults;
  const finished=source && source.state!=='syncing';
  if(finished || status.contentVersion && status.contentVersion!==version){await refresh();version=status.contentVersion;}
  if(signal?.aborted || !isCurrent())return null;
  if(finished)return source;
  await wait(1000,signal);
 }
 return {state:'waiting',message:'The results check is still running. Saved records remain available; progress will update when you return.'};
}
