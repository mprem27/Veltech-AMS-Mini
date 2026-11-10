import {APP_LOGO} from '../lib/branding.js';
import {useEffect,useRef,useState} from 'react';
import {useAppPreferences} from '../context/AppPreferences';
import HybridLogo from './HybridLogo';
import '../veltech-splash.css';

export default function AppLaunch({children,onDone}){
 const {preferences}=useAppPreferences();
 const [pending,setPending]=useState(true),[phase,setPhase]=useState('arriving');
 const active=useRef(true);
 const enabled=preferences.openingAnimation!=='off'&&preferences.openingAnimation!==false;
 const reduced=preferences.motion==='reduced'||globalThis.matchMedia?.('(prefers-reduced-motion:reduce)')?.matches===true;
 const visible=pending&&enabled;

 useEffect(()=>{
  if(!pending)return;
  if(!enabled){
   // Skip animation – show briefly then dismiss
   const t=setTimeout(()=>{active.current=false;setPending(false);onDone?.();},300);
   return()=>clearTimeout(t);
  }
  const timers=[];
  if(!reduced){
   // Phase 1: cap drops (0-650ms) → settled
   timers.push(setTimeout(()=>setPhase('settled'),650));
   // Phase 2: swooshes + centre (650-1400ms) → start leave at 2600ms
   timers.push(setTimeout(()=>setPhase('leaving'),2600));
  }
  // Total splash duration: 3000ms full / 180ms reduced
  timers.push(setTimeout(()=>{active.current=false;setPending(false);onDone?.();},reduced?180:3000));
  return()=>timers.forEach(clearTimeout);
 },[pending,enabled,reduced]); // eslint-disable-line react-hooks/exhaustive-deps

 useEffect(()=>{
  const target=globalThis.window;
  if(!target?.addEventListener)return;
  const resume=event=>{
   const detail=event.detail;
   if(!enabled||active.current||!detail||detail.externalAction||typeof detail.backgroundMs!=='number'||!Number.isFinite(detail.backgroundMs)||detail.backgroundMs<30000)return;
   active.current=true;setPhase('arriving');setPending(true);
  };
  target.addEventListener('veltech:native-resume',resume);
  return()=>target.removeEventListener('veltech:native-resume',resume);
 },[enabled]);

 return(
  <>
   <div className="app-launch-content" inert={visible||undefined} aria-hidden={visible||undefined}>
    {children}
   </div>
   {visible&&(
    <div
     className="veltech-splash app-launch"
     role="status"
     aria-label="Opening Veltech Mini AMS"
     data-motion={reduced?'reduced':'full'}
     data-phase={phase}
     data-transition={phase==='leaving'?'leaving':'arriving'}
    >
     <div className="app-launch-mark" aria-hidden="true">
      {reduced
       ?<img className="app-launch-static" src={APP_LOGO} alt=""/>
       :<HybridLogo mode="splash"/>
      }
     </div>
     <strong className="splash-title">Veltech Mini AMS</strong>
     <span className="splash-footer">Developed by Vel Tech Students</span>
    </div>
   )}
  </>
 );
}
