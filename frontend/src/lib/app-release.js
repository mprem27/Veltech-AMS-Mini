export function androidInstallation({referrer='',search='',packageId=''}={}){
 let origin;try{origin=new URL(referrer);}catch{}
 const params=new URLSearchParams(search),claimed=params.get('androidPackage'),code=Number(params.get('androidVersionCode'));
 const trusted=origin?.protocol==='android-app:' && (!packageId || origin.hostname===packageId);
 return {installed:!!trusted,versionCode:trusted && claimed===origin.hostname && Number.isInteger(code) && code>0?code:null};
}
export function androidReleaseState(release,installation){
 if(!release?.available)return installation.installed?'Installed · release unavailable':'Android release not available';
 if(!installation.installed)return 'Android download available';
 if(!installation.versionCode)return 'Installed · version unknown';
 return release.versionCode>installation.versionCode?'Update available':'Installed · up to date';
}
