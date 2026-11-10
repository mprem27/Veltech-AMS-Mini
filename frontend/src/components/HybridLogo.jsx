import '../veltech-splash.css';

/**
 * HybridLogo
 * mode="splash"  → animated parts layout used on the splash screen
 * mode="inline"  → compact single-image logo for nav/headers (default)
 */
export default function HybridLogo({mode='inline',className=''}){
 if(mode==='splash'){
  return(
   <div className={`hybrid-logo-parts${className?' '+className:''}`} aria-hidden="true">
    <img className="splash-cap"    src="/assets/logo/cap.png"    alt="" decoding="sync" width="120" height="120"/>
    <img className="splash-left"   src="/assets/logo/left.png"   alt="" decoding="sync" width="90"  height="90"/>
    <img className="splash-right"  src="/assets/logo/right.png"  alt="" decoding="sync" width="90"  height="90"/>
    <img className="splash-centre" src="/assets/logo/centre.png" alt="" decoding="sync" width="72"  height="72"/>
   </div>
  );
 }
 // inline mode – single combined logo image
 return(
  <img
   className={`hybrid-logo-inline${className?' '+className:''}`}
   src="/assets/logo/centre.png"
   alt="Veltech"
   decoding="async"
   width="40"
   height="40"
  />
 );
}
