import {APP_LOGO} from '../lib/branding.js';

export default function HybridLogo({mode='mark',className=''}){
 if(mode==='splash'){
  return(
   <div className={`hybrid-logo-parts${className?' '+className:''}`} aria-hidden="true">
    <img className="splash-cap"    src="/assets/logo/cap.png"    alt="" decoding="sync" width="120" height="120"/>
    <img className="splash-left"   src="/assets/logo/left.png"   alt="" decoding="sync" width="90"  height="90"/>
    <img className="splash-right"  src="/assets/logo/right.png"  alt="" decoding="sync" width="90"  height="90"/>
    <img className="splash-centre" src="/assets/logo/centre.png" alt="" decoding="sync" width="72"  height="72"/>
    <img className="splash-emblem" src="/assets/logo/emblem.png" alt="" decoding="sync" width="512" height="512"/>
    <img className="splash-complete" src={APP_LOGO} alt="" decoding="sync" width="512" height="512"/>
   </div>
  );
 }
 return <img className={`hybrid-logo-mark${className?' '+className:''}`} src={APP_LOGO} alt="" decoding="sync"/>;
}
