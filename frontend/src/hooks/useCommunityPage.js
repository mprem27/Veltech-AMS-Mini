import {useCallback,useEffect,useRef,useState} from 'react';
import {request} from '../lib/api';
import {useCampus} from '../context/CampusContext';
import {appendCommunityPage} from '../lib/community-page';
const EMPTY=Object.freeze([]);
export default function useCommunityPage(stream,view='all',refreshKey=''){
 const {mode,data}=useCampus(),owner=`${mode}:${data.profile.id}:${stream}:${view}:${refreshKey}`,current=useRef(owner);current.current=owner;
 const [state,setState]=useState({owner:'',items:[],nextCursor:null,loading:false,error:''}),pending=useRef(null),cursor=useRef(null),sentinel=useRef(null),abort=useRef(null);
 const load=useCallback(async(reset=false)=>{
  if(mode!=='connected' || pending.current?.owner===owner || !reset && !cursor.current)return;
  abort.current?.abort();const controller=new AbortController();abort.current=controller;const run={owner};pending.current=run;
  setState(old=>({...(old.owner===owner?old:{owner,items:[],nextCursor:null}),loading:true,error:''}));
  try{const query=new URLSearchParams({limit:'12',view,...(reset&&refreshKey?{refreshKey}:{}),...(!reset&&cursor.current?{cursor:cursor.current}:{})}),value=await request(`/community/${stream}-page?${query}`,{signal:controller.signal});
   if(current.current!==owner || controller.signal.aborted)return;
   cursor.current=value.nextCursor || null;setState(old=>({owner,items:appendCommunityPage(reset?[]:old.items,value.items || []),nextCursor:cursor.current,loading:false,error:''}));
  }catch(error){if(current.current===owner&&!controller.signal.aborted)setState(old=>({...old,loading:false,error:error.message}));}
  finally{if(pending.current===run)pending.current=null;}
 },[owner,mode,stream,view]);
 useEffect(()=>{cursor.current=null;void load(true);return()=>{abort.current?.abort();pending.current=null;};},[load]);
 useEffect(()=>{const node=sentinel.current;if(!node || !state.nextCursor || state.loading || state.error || !globalThis.IntersectionObserver)return;const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting))void load();},{rootMargin:'600px 0px'});observer.observe(node);return()=>observer.disconnect();},[state.nextCursor,state.loading,state.error,load]);
 return {...(state.owner===owner?state:{items:EMPTY,loading:mode==='connected',error:'',nextCursor:null}),loadMore:()=>load(),retry:()=>load(!cursor.current),sentinel};
}
