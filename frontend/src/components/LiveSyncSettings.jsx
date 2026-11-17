import ChoiceSelect from './ChoiceSelect';
import {useState} from 'react';
import {RefreshCw} from 'lucide-react';
import {useCampus} from '../context/CampusContext';
import {useAppPreferences} from '../context/AppPreferences';
import {Field,Button,Feedback,SectionTitle} from './UI';
import SourceSyncStatus from './SourceSyncStatus';
import {syncMutationFeedback} from '../lib/sync-feedback';
import '../live-sync.css';

const INTERVALS=[
 {label:'Manual only',value:0},
 {label:'Every 2 minutes',value:120},
 {label:'Every 5 minutes',value:300},
 {label:'Every 10 minutes',value:600},
];

export default function LiveSyncSettings(){
 const {mode,refreshUniversity}=useCampus();
 const {preferences,update}=useAppPreferences();
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
 async function manualSync(){
  if(busy || mode!=='connected')return;
  setBusy(true);setError('');setMessage('');
  try{
   const result=await refreshUniversity();
   setMessage(syncMutationFeedback(result,'University check requested.').text);
  }catch(e){setError(e?.message || 'The university sync could not start.');}
  finally{setBusy(false);}
 }
 return <div className="live-sync-settings">
  <section className="panel settings-section">
   <SectionTitle title="University data refresh"/>
   <p className="muted">AMS records refresh through your verified university session. Sync progress is checked every second while a refresh is running. New requests are limited to one every two minutes so the app does not overload the university portal.</p>
   <p className="muted">A valid AMS session syncs without CAPTCHA. If it expires, your remembered encrypted password is tried automatically. When the university asks for verification, use Reconnect AMS; repeated automatic login attempts stop until you complete it.</p>
   <SourceSyncStatus detailed/>
   <Field label="Automatic AMS refresh">
    <ChoiceSelect value={preferences.refreshSeconds} onChange={e=>update({refreshSeconds:Number(e.target.value)})} disabled={mode!=='connected'}>
     {INTERVALS.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
    </ChoiceSelect>
   </Field>
   {preferences.refreshSeconds===0?<p className="muted">Automatic requests are off. Use the button below when you want to fetch new records.</p>:null}
   <Button variant="secondary" busy={busy} disabled={mode!=='connected' || busy} onClick={manualSync}>
    <RefreshCw size={15}/>Sync university records now
   </Button>
   <Feedback error={error} success={message}/>
  </section>
  <section className="panel settings-section">
   <SectionTitle title="What refreshes"/>
   <dl className="academic-source-key">
    <div><dt>University records</dt><dd>Attendance, results and other records available from the AMS account linked to this workspace.</dd></div>
    <div><dt>Visible and online</dt><dd>Automatic checks pause when this app is hidden or offline. They resume when you return or reconnect.</dd></div>
    <div><dt>Saved data</dt><dd>The latest successful records remain available if AMS is slow, temporarily unavailable or asks you to sign in again.</dd></div>
   </dl>
  </section>
 </div>;
}
