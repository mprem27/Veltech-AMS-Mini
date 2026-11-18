import {isNativeShell,getNativeRuntime} from '../lib/native-app.js';
import {APP_LOGO} from '../lib/branding.js';
import {useEffect,useState} from 'react';
import {useAppPreferences} from '../context/AppPreferences';
import HybridLogo from './HybridLogo';
import CampusBackdrop from './CampusBackdrop';

export default function AppLaunch({children,onDone}){
 const {preferences}=useAppPreferences();
 const native=isNativeShell();
 const [checked,setChecked]=useState(!native),[pending,setPending]=useState(()=>{if(native)return true;try{const key='campus:opening:tab:v111',seen=sessionStorage.getItem(key);sessionStorage.setItem(key,'seen');return !seen;}catch{return true;}}),[phase,setPhase]=useState('arriving');
 const enabled=preferences.openingAnimation!=='off'&&preferences.openingAnimation!==false;
 const reduced=preferences.motion==='reduced' || globalThis.matchMedia?.('(prefers-reduced-motion:reduce)')?.matches===true;
 const visible=pending && enabled;
 useEffect(()=>{if(checked&&!visible)globalThis.window?.dispatchEvent(new Event('campus:launch-ready'));},[checked,visible]);

 useEffect(()=>{if(!native)return;let current=true;getNativeRuntime().then(info=>{if(current){if(info?.coldStart===false)setPending(false);setChecked(true);}}).catch(()=>{if(current){setPending(false);setChecked(true);}});return()=>{current=false;};},[]);
 useEffect(()=>{
  if(!pending||!checked)return;
  if(!enabled){setPending(false);onDone?.();return;}
  const timers=[];
  if(!reduced){
   timers.push(setTimeout(()=>setPhase('settled'),1000));
   timers.push(setTimeout(()=>setPhase('leaving'),2900));
  }
  timers.push(setTimeout(()=>{setPending(false);onDone?.();},reduced?180:3200));
  return()=>timers.forEach(clearTimeout);
 },[pending,enabled,reduced,checked]);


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
