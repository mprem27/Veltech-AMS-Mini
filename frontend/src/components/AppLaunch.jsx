import {APP_LOGO} from '../lib/branding.js';
import {useEffect,useRef,useState} from 'react';
import {useAppPreferences} from '../context/AppPreferences';
import HybridLogo from './HybridLogo';
import CampusBackdrop from './CampusBackdrop';

export default function AppLaunch({children,onDone}){
 const {preferences}=useAppPreferences();
 const [pending,setPending]=useState(true),[phase,setPhase]=useState('arriving');
 const active=useRef(true),enabled=preferences.openingAnimation!=='off'&&preferences.openingAnimation!==false;
 const reduced=preferences.motion==='reduced' || globalThis.matchMedia?.('(prefers-reduced-motion:reduce)')?.matches===true;
 const visible=pending && enabled;

 useEffect(()=>{
  if(!pending)return;
  if(!enabled){active.current=false;setPending(false);onDone?.();return;}
  const timers=[];
  if(!reduced){
   timers.push(setTimeout(()=>setPhase('settled'),1000));
   timers.push(setTimeout(()=>setPhase('leaving'),2900));
  }
  timers.push(setTimeout(()=>{active.current=false;setPending(false);onDone?.();},reduced?180:3200));
  return()=>timers.forEach(clearTimeout);
 },[pending,enabled,reduced]);

 useEffect(()=>{
  const target=globalThis.window;
  if(!target?.addEventListener)return;
  const resume=event=>{
   const detail=event.detail;
   if(!enabled || active.current || !detail || detail.externalAction || typeof detail.backgroundMs!=='number' || !Number.isFinite(detail.backgroundMs) || detail.backgroundMs<30000)return;
   active.current=true;setPhase('arriving');setPending(true);
  };
  target.addEventListener('veltech:native-resume',resume);
  return()=>target.removeEventListener('veltech:native-resume',resume);
 },[enabled]);

 return(
  <>
   <div className="app-launch-content" inert={visible} aria-hidden={visible||undefined}>
    {children}
   </div>
   {visible?(
    <div
     className="veltech-splash app-launch"
     role="status"
     aria-label="Opening Veltech mini"
     data-motion={reduced?'reduced':'full'}
     data-phase={phase}
     data-transition={phase==='leaving'?'leaving':'arriving'}
    >
     <CampusBackdrop/>
     <div className="app-launch-mark" aria-hidden="true">
      {reduced?<img className="app-launch-static" src={APP_LOGO} alt=""/>:<HybridLogo mode="splash"/>}
     </div>
     <strong className="splash-title">Veltech Mini Ams</strong>
     {reduced?null:<div className="app-launch-progress" aria-hidden="true"><span/></div>}
     <span className="splash-footer">Developed by Vel Tech Students</span>
    </div>
   ):null}
  </>
 );
}
