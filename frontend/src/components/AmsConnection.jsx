import {captchaImage,readableCaptcha} from '../lib/captcha.js';
import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {ExternalLink,RefreshCw,ArrowRight} from 'lucide-react';
import {useCampus} from '../context/CampusContext';
import {request,setCsrf} from '../lib/api';
import {Button,Field,Feedback,SectionTitle} from './UI';
import SecondaryResults from './SecondaryResults';
import SourceSyncStatus from './SourceSyncStatus';
import {syncMutationFeedback} from '../lib/sync-feedback';

export default function AmsConnection({initialReconnect=false,onConnected}){
 const {data,mode,offlineSnapshot,refreshUniversity,resume}=useCampus(),owner=`${mode}:${data.profile.id || ''}`,generation=useRef(0),pending=useRef(null);
 const [needsLogin,setNeedsLogin]=useState(initialReconnect),[password,setPassword]=useState(''),[passwordRequired,setPasswordRequired]=useState(false),[saved,setSaved]=useState(false),[remember,setRemember]=useState(true),[answer,setAnswer]=useState(''),[challenge,setChallenge]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[success,setSuccess]=useState('');
 const capability=(data.syncStatus || data.academic?.syncStatus)?.sourceSession;
 const expired=data.sourceRefresh?.state==='reconnect_required' || !!capability && (!capability.refreshAvailable || (Number.isFinite(capability.expiresAt)?capability.expiresAt<=Date.now():!(capability.expiresInSeconds>0)));
 const feedback=(value,message)=>{const result=syncMutationFeedback(value,message);if(result.type==='error')setError(result.text);else setSuccess(result.text);};
 const [connectionUsername,setConnectionUsername]=useState('');
 const username=data.profile.portalPrincipal || data.profile.officialProfile?.vtuNumber || connectionUsername;
 async function adopt(result,ticket,signal){
  if(ticket!==generation.current || signal.aborted)return;
  if(result.passwordRequired){setPasswordRequired(true);setNeedsLogin(true);setError(result.message || 'Enter your current AMS password.');return;}
  if(result.verificationRequired && result.challenge?.requiresCaptcha!==true)throw new Error('CAPTCHA could not be loaded. Reload and try again.');
  if(result.verificationRequired){setNeedsLogin(true);setChallenge(result.challenge);setAnswer('');return;}
  setCsrf(result.csrfToken);setPassword('');setAnswer('');setChallenge(null);setNeedsLogin(false);
  const restored=await resume(result);if(ticket===generation.current && restored!==false){feedback(result,'AMS connection verified. Your records update as each section finishes.');onConnected?.();}
 }
 useEffect(()=>{
  const ticket=++generation.current,abort=new AbortController();pending.current?.abort();pending.current=abort;setPassword('');setChallenge(null);setAnswer('');setError('');setSuccess('');setNeedsLogin(initialReconnect);setPasswordRequired(false);
  if(mode==='connected' && !offlineSnapshot){setBusy(true);request('/portal/connection',{signal:abort.signal}).then(async status=>{
   if(ticket!==generation.current || abort.signal.aborted)return;setConnectionUsername(status.username || '');setSaved(status.savedPasswordAvailable===true);setPasswordRequired(!status.savedPasswordAvailable);
   if(initialReconnect)await adopt(await request('/portal/reconnect',{method:'POST',body:{rememberPassword:true},signal:abort.signal}),ticket,abort.signal);
  }).catch(e=>{if(ticket===generation.current && !abort.signal.aborted){setError(e.message);setPasswordRequired(true);}}).finally(()=>{if(ticket===generation.current && !abort.signal.aborted)setBusy(false);});}
  return()=>{generation.current++;abort.abort();pending.current?.abort();};
 },[owner,initialReconnect,offlineSnapshot]);
 async function reconnect(event,fresh=false){
  event?.preventDefault();const ticket=generation.current,abort=new AbortController();pending.current?.abort();pending.current=abort;setBusy(true);setError('');setSuccess('');setNeedsLogin(true);
  try{const result=await request('/portal/reconnect',{method:'POST',body:{...(password?{password}:{}),rememberPassword:remember,...(!fresh && challenge?{challengeId:challenge.challengeId,answer}:{})},signal:abort.signal});await adopt(result,ticket,abort.signal);}
  catch(e){if(ticket===generation.current && !abort.signal.aborted){setError(e.message);if(e.status===400){setChallenge(null);setAnswer('');setPasswordRequired(!saved);}}}
  finally{if(ticket===generation.current && !abort.signal.aborted)setBusy(false);}
 }
 async function sync(){setBusy(true);setError('');try{const value=await refreshUniversity();feedback(value,'Sync started. Records update on this page.');}catch(e){if([401,403,409].includes(e.status) || /sign in|expired/i.test(e.message))await reconnect(null,true);else setError(e.message);}finally{setBusy(false);}}
 async function forget(){setBusy(true);try{await request('/portal/connection',{method:'DELETE',body:{}});setSaved(false);setPasswordRequired(true);setSuccess('Saved AMS password removed. Enter it next time you reconnect.');}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <div className="ams-settings">{!initialReconnect?<SecondaryResults/>:null}<section className="panel settings-section"><SectionTitle title="University records & sync"/><SourceSyncStatus detailed/>
 {mode==='connected'?<><div className="ams-refresh-actions"><Button variant="secondary" busy={busy} disabled={busy || offlineSnapshot || expired} onClick={sync}><RefreshCw size={16}/>Sync university records</Button><button type="button" className="text-button" disabled={busy || offlineSnapshot} onClick={event=>reconnect(event,true)}>Link or reconnect AMS</button></div>
 {needsLogin?<form className="ams-login-inline" onSubmit={reconnect}><h3>{challenge?'Complete AMS verification':'Link your AMS connection'}</h3><p className="muted">Your app account stays signed in. {saved && !passwordRequired?'Your saved AMS password is used securely on the server. Enter only the official CAPTCHA below.':'Enter your current university password. The university may also request CAPTCHA.'}</p><Field label="University ID"><input value={username} readOnly autoComplete="username"/></Field>
 {passwordRequired?<Field label="University password" type="password" autoComplete="current-password" maxLength={200} required disabled={busy || offlineSnapshot} value={password} onChange={e=>setPassword(e.target.value)}/>:<button type="button" className="text-button" onClick={()=>setPasswordRequired(true)}>Use a different AMS password</button>}
 {challenge?.requiresCaptcha?<div className="ams-verification-box"><div className="section-title"><strong>Official AMS CAPTCHA</strong><button type="button" className="text-button" disabled={busy} onClick={event=>reconnect(event,true)}>Reload CAPTCHA</button></div><div className="official-challenge" aria-label="Official AMS verification">{captchaImage(challenge.image)?<img className="captcha-image" src={captchaImage(challenge.image)} alt="University verification code"/>:challenge.display || 'Reload to get a new code.'}</div>{readableCaptcha(challenge)?<Field label="University verification answer" autoComplete="off" maxLength={30} required disabled={busy || offlineSnapshot} value={answer} onChange={e=>setAnswer(e.target.value)}/>:null}</div>:null}
 <label className="login-remember"><input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/>Remember my encrypted AMS connection</label><Button busy={busy} disabled={offlineSnapshot || (challenge?.requiresCaptcha && (!readableCaptcha(challenge) || !answer))} type="submit">Reconnect & sync<ArrowRight size={16}/></Button><Button type="button" variant="ghost" onClick={()=>{generation.current++;pending.current?.abort();setBusy(false);setNeedsLogin(false);setPassword('');setAnswer('');setChallenge(null);}}>Cancel verification</Button></form>:null}
 {saved?<button type="button" className="text-button" disabled={busy} onClick={forget}>Remove saved AMS password</button>:null}</>:<Link className="button secondary" to="/login">Sign in to link AMS</Link>}
 <Feedback error={error} success={success}/><a className="settings-external" href="https://ams.veltech.edu.in/Login.aspx" target="_blank" rel="noreferrer">Open official AMS<ExternalLink size={14}/></a></section></div>;
}
