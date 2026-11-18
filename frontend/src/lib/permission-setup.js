import {nativeRequest} from './native-app.js';
export const PERMISSION_SETUP_KEY='veltech:device-permission-setup:v1';
export function permissionSetupSeen(storage=globalThis.localStorage){try{return storage?.getItem(PERMISSION_SETUP_KEY)==='seen';}catch{return false;}}
export function rememberPermissionSetup(storage=globalThis.localStorage){try{storage?.setItem(PERMISSION_SETUP_KEY,'seen');}catch{}}
export async function requestSetupPermissions(selected,{native=nativeRequest,media=globalThis.navigator?.mediaDevices,geo=globalThis.navigator?.geolocation,isCurrent=()=>true,onResult=()=>{}}={}){
 const report=(name,state)=>{if(isCurrent())onResult(name,state);};
 if(selected.notifications&&isCurrent()){try{const value=await native('notificationPermission',{}, {timeout:180000});report('notifications',value?.granted?'Allowed':'Not allowed');}catch{report('notifications','Not allowed');}}
 // Request separately: denying microphone must not misreport an allowed camera.
 for(const name of ['camera','microphone'])if(selected[name]&&isCurrent()){
  try{if(!media?.getUserMedia)throw new Error();const stream=await media.getUserMedia({video:name==='camera'?{width:{ideal:640},height:{ideal:480}}:false,audio:name==='microphone'});stream.getTracks().forEach(track=>track.stop());report(name,'Allowed');}
  catch{report(name,'Not allowed');}
 }
 if(selected.location&&isCurrent()){
  try{if(!geo?.getCurrentPosition)throw new Error();await new Promise((resolve,reject)=>geo.getCurrentPosition(()=>resolve(),reject,{enableHighAccuracy:false,timeout:15000,maximumAge:0}));report('location','Allowed');}catch{report('location','Not allowed');}
 }
}
