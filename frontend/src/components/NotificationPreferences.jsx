import ChoiceSelect from './ChoiceSelect';
import PhoneDeliveryStatus from './PhoneDeliveryStatus';
import {APP_ICON_192} from '../lib/branding.js';
import {useEffect,useRef,useState} from 'react';
import {Bell,Volume2,Save} from 'lucide-react';
import {useCampus} from '../context/CampusContext';
import {useAppPreferences} from '../context/AppPreferences';
import {request} from '../lib/api';
import {isNativeShell,nativeRequest} from '../lib/native-app.js';
import {notificationTones,notificationChanges,notificationLink,readAlertPreferences,saveAlertPreferences,shouldPlayForegroundSound,isQuietHours,playForegroundSound} from '../lib/notifications';
import {Button,Field,Feedback,SectionTitle} from './UI';
import '../pages/notifications.css';

const preferenceEvent='campus:notification-alert-preferences';
const accountKey=(mode,profile)=>`${mode}:${profile.id || profile.email || 'preview'}`;
export default function NotificationPreferences(){
 const {mode,data,refresh}=useCampus(),{preferences,update}=useAppPreferences(),account=accountKey(mode,data.profile),native=isNativeShell();
 const [alerts,setAlerts]=useState(()=>readAlertPreferences(account)),[absent,setAbsent]=useState(data.profile.absentAlertsEnabled===true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 useEffect(()=>{setAlerts(readAlertPreferences(account));setAbsent(data.profile.absentAlertsEnabled===true);setError('');setMessage('');},[account,data.profile.absentAlertsEnabled]);
 const change=(key,value)=>setAlerts(previous=>({...previous,[key]:value}));
 async function save(){
  setBusy(true);setError('');setMessage('');
  try{
   const saved=saveAlertPreferences(account,alerts);setAlerts(saved);window.dispatchEvent(new CustomEvent(preferenceEvent,{detail:{account}}));
   if(mode==='connected' && absent!==(data.profile.absentAlertsEnabled===true)){await request('/academics/preferences',{method:'PATCH',body:{absentAlertsEnabled:absent}});await refresh();}
   let pushUpdated=false;
   if(native && mode==='connected')await nativeRequest('backgroundNotifications',{enabled:preferences.browserAlerts,account:String(data.profile.id),seen:(data.notifications || []).map(item=>`${item.source || 'academic'}:${item.id || item._id}`).slice(-2000),preferences:saved});
   if(!native && mode==='connected' && 'serviceWorker' in navigator){
    const registration=await navigator.serviceWorker.getRegistration(),subscription=await registration?.pushManager?.getSubscription();
    if(subscription){await request('/academics/push/preferences',{method:'PATCH',body:{endpoint:subscription.endpoint,preferences:saved}});pushUpdated=true;}
   }
   setMessage(`Alert preferences saved on this device.${pushUpdated?' This device\'s existing push subscription was updated.':''}`);
  }catch(e){setError(`${e.message} Sound preferences were saved on this device; retry to update ${native?'account':'account or push'} preferences.`);}finally{setBusy(false);}
 }
 async function browserAlerts(){
  setError('');setMessage('');
  if(preferences.browserAlerts){update({browserAlerts:false});setMessage(`${native?'System':'Browser'} alerts turned off.`);return;}
  if(native){
   try{const result=await nativeRequest('notificationPermission'),granted=result?.granted===true;update({browserAlerts:granted});setMessage(granted?'System alerts enabled. Android checks your inbox periodically after you close the app. Choose the alert sound in Android notification settings.':'System alerts remain off. You can change notification permission in Android settings.');}catch(e){setError(e.message);}
   return;
  }
  if(!('Notification' in window)){setError('System notifications are unavailable in this browser. Your inbox remains available.');return;}
  try{const permission=await Notification.requestPermission();update({browserAlerts:permission==='granted'});setMessage(permission==='granted'?'Browser alerts enabled while the app is open. Use Academic alerts to subscribe for background push.':'Browser alerts remain off. You can change notification permission in browser settings.');}catch(e){setError(e.message);}
 }
 return <section className="panel settings-section notification-preferences"><SectionTitle title="Notification preferences"/><p className="body-copy">Choose alerts and sounds for this device.</p>
  <fieldset className="notification-setting-group"><legend>Delivery</legend><div className="notification-delivery-controls"><div><strong>{native?'Phone notifications':'Browser notifications'}</strong><p>{preferences.browserAlerts?'Alerts are enabled on this device.':'Allow notifications to receive campus updates.'}</p></div><Button variant="secondary" onClick={browserAlerts}>{preferences.browserAlerts?'Turn off alerts':'Enable alerts'}</Button></div>{native?<Button variant="secondary" onClick={()=>nativeRequest('notificationSettings').catch(e=>setError(e.message))}>Android notification settings</Button>:null}<Field label="New absence alerts"><ChoiceSelect aria-label="New absence alerts" value={absent?'on':'off'} disabled={mode!=='connected'} onChange={e=>setAbsent(e.target.value==='on')}><option value="off">Off</option><option value="on">Notify me of new absences</option></ChoiceSelect></Field></fieldset>
  <fieldset className="notification-setting-group"><legend>Sound</legend><Field label="Alert sounds"><ChoiceSelect aria-label="Alert sounds" value={alerts.soundEnabled?'on':'off'} onChange={e=>change('soundEnabled',e.target.value==='on')}><option value="off">Off</option><option value="on">On</option></ChoiceSelect></Field><div className="notification-tone-grid" role="radiogroup" aria-label="Alert tone">{notificationTones.map(tone=><button type="button" role="radio" key={tone.id} aria-checked={alerts.sound===tone.id} aria-label={`${tone.label} tone; tap to preview`} onClick={async()=>{change('sound',tone.id);setError('');try{if(!await playForegroundSound({...alerts,sound:tone.id}))setError('Sound preview is unavailable. Check your device audio settings.');}catch{setError('Sound preview could not start. Check your device audio settings.');}}}><Volume2 size={17}/><span>{tone.label}</span></button>)}</div><div className="notification-volume-heading"><label htmlFor="notification-volume">In-app volume</label><output>{alerts.volume}%</output></div><input id="notification-volume" type="range" min="0" max="100" value={alerts.volume} aria-label="In-app sound volume" onChange={e=>change('volume',Number(e.target.value))}/><p className="notification-help">{native?'Save to use this tone for phone alerts too. Android controls background alert volume and can override channel sounds.':'Tap a tone to preview it. Browser background notification sounds are controlled by your browser and operating system.'}</p></fieldset>
  <fieldset className="notification-setting-group"><legend>Quiet time</legend><Field label="Silent mode"><ChoiceSelect aria-label="Silent mode" value={alerts.silent?'on':'off'} onChange={e=>change('silent',e.target.value==='on')}><option value="off">Off</option><option value="on">Mute alert sounds</option></ChoiceSelect></Field><Field label="Quiet hours"><ChoiceSelect aria-label="Quiet hours" value={alerts.quietHoursEnabled?'on':'off'} onChange={e=>change('quietHoursEnabled',e.target.value==='on')}><option value="off">Off</option><option value="on">Scheduled</option></ChoiceSelect></Field>{alerts.quietHoursEnabled?<><div className="device-settings-grid"><Field label="Start time"><input type="time" value={alerts.quietHoursStart} onChange={e=>change('quietHoursStart',e.target.value)}/></Field><Field label="End time"><input type="time" value={alerts.quietHoursEnd} onChange={e=>change('quietHoursEnd',e.target.value)}/></Field></div><Field label="Time zone"><ChoiceSelect aria-label="Quiet hours time zone" value={alerts.timeZone} onChange={e=>change('timeZone',e.target.value)}>{[...new Set([alerts.timeZone,'Asia/Kolkata','UTC'])].map(zone=><option key={zone} value={zone}>{zone}</option>)}</ChoiceSelect></Field></>:null}</fieldset>
  <div className="notification-save-actions"><Button busy={busy} onClick={save}><Save size={16}/>Save preferences</Button><Button variant="secondary" onClick={async()=>{setError('');try{setMessage(await playForegroundSound(alerts)?'Preview played. Quiet hours and silent mode still apply to alerts.':'Sound is unavailable. Check your device audio settings.');}catch{setError('Sound preview could not start.');}}}><Volume2 size={16}/>Preview sound</Button></div><Feedback error={error} success={message}/><details className="notification-help"><summary>About notification delivery</summary><p>{native?'Immediate closed-app alerts need campus phone delivery to be configured. Android also permits periodic inbox checks, usually about every 15 minutes. Force-stopping the app pauses checks until you reopen it.':'Background web push needs a subscription and a configured delivery provider. Your inbox remains available when system alerts are off.'}</p><p>Absence alerts apply to new records after you opt in. {mode==='demo'?'Preview preferences apply to this device only.':''}</p></details></section>
}

// Mount once inside both providers. Initial loads and account changes set a baseline.
export function NotificationAlertBridge(){
 const {mode,data,sessionState,offlineSnapshot}=useCampus(),{preferences}=useAppPreferences(),account=accountKey(mode,data.profile),history=useRef(null),sourceBaseline=useRef(null),pushLinked=useRef(''),activeAccount=useRef(account);
 activeAccount.current=account;
 useEffect(()=>{
  if(!isNativeShell() || sessionState==='checking' || sessionState==='error' || offlineSnapshot)return;
  const configure=()=>{
   const enabled=mode==='connected' && preferences.browserAlerts && !!data.profile.id;
   const seen=(data.notifications || []).map(item=>`${item.source || 'academic'}:${item.id || item._id}`).slice(-2000);
   void nativeRequest('backgroundNotifications',{enabled,account:String(data.profile.id || ''),seen,preferences:readAlertPreferences(account)}).then(async()=>{if(!enabled){pushLinked.current='';if(mode==='connected')await request('/push/devices',{method:'DELETE',body:{}});return;}if(pushLinked.current===account)return;const device=await nativeRequest('pushToken');if(activeAccount.current!==account || !device.configured || !device.token)return;await request('/push/devices',{method:'PUT',body:{installationId:device.installationId,token:device.token}});if(activeAccount.current===account)pushLinked.current=account;}).catch(()=>{});
  };
  configure();window.addEventListener(preferenceEvent,configure);
  return()=>window.removeEventListener(preferenceEvent,configure);
 },[mode,sessionState,offlineSnapshot,data.profile.id,data.notifications,account,preferences.browserAlerts]);

 useEffect(()=>{
  if(mode!=='connected' || !data.notificationReady?.academic || !data.notificationReady?.social){history.current=null;sourceBaseline.current=null;return;}
  const sources=sourceBaseline.current?.account===account?sourceBaseline.current:{account,academic:false,social:false};
  sourceBaseline.current={account,academic:sources.academic || data.notificationReady.academic===true,social:sources.social || data.notificationReady.social===true};
  const previous=history.current,change=notificationChanges(previous,account,data.notifications);history.current=change.state;
  if(!change.newUnread.length)return;
  const fresh=data.notifications.filter(item=>sources[item.source==='social'?'social':'academic'] && change.newUnread.includes(item.id || item._id) && !(item.read ?? item.isRead) && !previous?.ids.has(`${item.source || 'academic'}:${item.id || item._id}`));
  if(!fresh.length)return;
  const alerts=readAlertPreferences(account),visible=document.visibilityState==='visible';
  if(isNativeShell() && preferences.browserAlerts){
   const item=fresh[0];
   if(activeAccount.current===account)void nativeRequest('notify',{title:'New campus notification',body:'Open your campus inbox to read the update.',tag:`campus:${item.source || 'academic'}:${item.id || item._id}`,url:'/#'+notificationLink(item),silent:!shouldPlayForegroundSound(alerts,{visible})}).catch(()=>{});
   return;
  }
  if(shouldPlayForegroundSound(alerts,{visible}))void playForegroundSound(alerts).catch(()=>{});
  if(isNativeShell())return;
  if(!preferences.browserAlerts || !('Notification' in window) || Notification.permission!=='granted')return;
  const show=async()=>{try{
   const item=fresh[0],options={body:'Open your campus inbox to read the update.',icon:APP_ICON_192,tag:`campus:${item.source || 'academic'}:${item.id || item._id}`,silent:visible || !alerts.soundEnabled || alerts.silent || isQuietHours(alerts),data:{url:'/#'+notificationLink(item)}},registration=await navigator.serviceWorker?.getRegistration();
   if(activeAccount.current!==account)return;
   if(registration)await registration.showNotification('New campus notification',options);
   else{const notification=new Notification('New campus notification',options);notification.onclick=()=>{if(activeAccount.current!==account)return;window.location.hash=notificationLink(item);window.focus();notification.close();};}
  }catch{}};void show();
 },[mode,account,data.notifications,data.notificationReady?.academic,data.notificationReady?.social,preferences.browserAlerts]);
 return null;
}
