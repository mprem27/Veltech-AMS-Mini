const targets=new WeakMap();
export function registerNativeBack(target,handle,priority=0){
 if(!target?.addEventListener)return()=>{};
 let entry=targets.get(target);
 if(!entry){entry={handlers:new Map()};entry.listener=event=>{const next=[...entry.handlers.values()].sort((a,b)=>b.priority-a.priority || b.order-a.order)[0];if(next){event.preventDefault();next.handle();}};targets.set(target,entry);target.addEventListener('veltech:native-back',entry.listener);}
 const key=Symbol(),order=entry.order=(entry.order || 0)+1;entry.handlers.set(key,{handle,priority,order});
 return()=>{entry.handlers.delete(key);if(!entry.handlers.size){target.removeEventListener('veltech:native-back',entry.listener);targets.delete(target);}};
}
