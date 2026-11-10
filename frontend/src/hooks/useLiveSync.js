// Polls /academics/overview every {interval}ms when the AMS session is active
// to get fresh attendance data. Respects visibility, online state and sync preferences.
import {useEffect,useRef,useState,useCallback} from 'react';
import {request} from '../lib/api';
import {useCampus} from '../context/CampusContext';

export function useLiveSync({interval=5000,enabled=true}={}){
 const {mode,refreshUniversity}=useCampus();
 const [lastSync,setLastSync]=useState(null);
 const [syncing,setSyncing]=useState(false);
 const [error,setError]=useState(null);
 const timerRef=useRef(null),workingRef=useRef(false),mountedRef=useRef(true);

 const poll=useCallback(async()=>{
  if(!enabled||mode!=='connected'||workingRef.current||document.visibilityState==='hidden'||navigator.onLine===false)return;
  workingRef.current=true;setSyncing(true);
  try{
   await request('/academics/overview');
   if(mountedRef.current){setLastSync(new Date());setError(null);}
  }catch(e){
   if(mountedRef.current)setError(e?.message||'Sync failed');
  }finally{
   workingRef.current=false;
   if(mountedRef.current)setSyncing(false);
  }
 },[enabled,mode]);

 useEffect(()=>{
  mountedRef.current=true;
  if(!enabled||mode!=='connected')return;
  const onVisible=()=>{if(document.visibilityState==='visible')void poll();};
  const onOnline=()=>{void poll();};
  document.addEventListener('visibilitychange',onVisible);
  window.addEventListener('online',onOnline);
  timerRef.current=setInterval(()=>void poll(),interval);
  void poll();
  return()=>{
   mountedRef.current=false;
   clearInterval(timerRef.current);
   document.removeEventListener('visibilitychange',onVisible);
   window.removeEventListener('online',onOnline);
  };
 },[poll,enabled,mode,interval]);

 return {lastSync,syncing,error};
}

export default useLiveSync;
