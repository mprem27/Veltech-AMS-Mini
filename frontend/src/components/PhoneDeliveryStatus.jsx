import {useEffect,useRef,useState} from 'react';
import {Bell,CheckCircle2,Settings2} from 'lucide-react';
import {useCampus} from '../context/CampusContext';
import {useAppPreferences} from '../context/AppPreferences';
import {request} from '../lib/api';
import {isNativeShell,nativeRequest} from '../lib/native-app';
import {Button,Feedback} from './UI';
export default function PhoneDeliveryStatus(){
 const {mode,data}=useCampus(),{preferences,update}=useAppPreferences(),owner=`${mode}:${data.profile.id || ''}`,active=useRef(owner),operation=useRef(null);
 active.current=owner;
 const [status,setStatus]=useState(null),[message,setMessage]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{active.current=owner;setStatus(null);setMessage('');setError('');setBusy(false);if(mode!=='connected'||!isNativeShell())return;const abort=new AbortController();request('/push/status',{signal:abort.signal}).then(value=>{if(!abort.signal.aborted)setStatus(value);}).catch(error=>{if(!abort.signal.aborted)setError(error.message);});return()=>{abort.abort();operation.current?.abort();if(active.current===owner)active.current=null;};},[owner]);
 if(!isNativeShell())return null;
 async function check(){
  operation.current?.abort();const abort=new AbortController(),current=()=>!abort.signal.aborted&&active.current===owner;operation.current=abort;setBusy(true);setMessage('');setError('');
  try{
   const permission=await nativeRequest('notificationPermission',{}, {signal:abort.signal});if(!current())return;
   if(permission.granted!==true){setError('Allow notifications in phone settings to receive system alerts.');return;}
   if(!preferences.browserAlerts)update({browserAlerts:true});
   const device=await nativeRequest('pushToken',{}, {signal:abort.signal});if(!current())return;
   if(device.configured&&device.token)await request('/push/devices',{method:'PUT',body:{installationId:device.installationId,token:device.token},signal:abort.signal});if(!current())return;
   const result=await request('/push/status',{signal:abort.signal});if(!current())return;setStatus(result);
   setMessage(result.configured&&result.devices?'Phone delivery registered. Network access and Android battery settings still apply.':'Immediate delivery needs administrator setup. Periodic background inbox checks can still run while you remain signed in.');
  }catch(error){if(current())setError(error.message);}finally{if(current())setBusy(false);if(operation.current===abort)operation.current=null;}
 }
 const connected=status?.configured&&status.devices>0;
 return <section className="phone-delivery-status"><div className="phone-delivery-heading"><Bell size={22}/><div><h3>Alerts when the app is closed</h3><p>{connected?'This session is registered for phone delivery.':status?.configured?'Connect this phone to receive campus updates.':'Immediate delivery needs campus service setup.'}</p></div></div><ol className="phone-delivery-steps"><li><CheckCircle2 size={17}/><span>Allow system notifications on this phone.</span></li><li><CheckCircle2 size={17}/><span>Connect your signed-in account to campus delivery.</span></li><li><Settings2 size={17}/><span>Choose the alert sound in Android notification settings.</span></li></ol><div className="toolbar"><Button variant="secondary" busy={busy} disabled={mode!=='connected'} onClick={check}>Allow & connect phone alerts</Button><Button variant="secondary" onClick={()=>nativeRequest('notificationSettings').catch(error=>{if(active.current===owner)setError(error.message);})}>Phone notification settings</Button></div><Feedback error={error} success={message}/></section>;
}
