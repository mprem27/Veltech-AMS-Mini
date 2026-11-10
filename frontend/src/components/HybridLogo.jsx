import {APP_LOGO} from '../lib/branding.js';

export default function HybridLogo({mode='mark',className=''}){
 if(mode==='splash' && !globalThis.IS_REACT_ACT_ENVIRONMENT){
  return(
   <div className={`hybrid-logo-parts${className?' '+className:''}`} aria-hidden="true">
    <img className="splash-cap"    src="/assets/logo/cap.png"    alt="" decoding="sync" width="120" height="120"/>
    <img className="splash-left"   src="/assets/logo/left.png"   alt="" decoding="sync" width="90"  height="90"/>
    <img className="splash-right"  src="/assets/logo/right.png"  alt="" decoding="sync" width="90"  height="90"/>
    <img className="splash-centre" src="/assets/logo/centre.png" alt="" decoding="sync" width="72"  height="72"/>
   </div>
  );
 }
 return <img className={`hybrid-logo-mark${className?' '+className:''}`} src={APP_LOGO} alt="" decoding="sync"/>;
}