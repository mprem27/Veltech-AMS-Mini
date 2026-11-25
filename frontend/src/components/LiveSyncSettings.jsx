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
   const feedback=syncMutationFeedback(result,'University check requested.');if(feedback.type==='error')setError(feedback.text);else setMessage(feedback.text);
  }catch(e){setError(e?.message || 'The university sync could not start.');}
  finally{setBusy(false);}
 }
 return <div className="live-sync-settings">
  <section className="panel settings-section">
   <SectionTitle title="University data refresh"/>
   <p className="muted">Your college records update automatically while this app is open and connected. The last successful update is always shown.</p>
   <p className="muted">When the college portal is unavailable, keep using your saved records. Complete verification here when the college asks you to reconnect.</p>
   <SourceSyncStatus detailed/>
   <Field label="Automatic record updates"><ChoiceSelect value={preferences.refreshSeconds>0?'on':'off'} onChange={e=>update({refreshSeconds:e.target.value==='on'?120:0})} disabled={mode!=='connected'}><option value="on">On</option><option value="off">Off</option></ChoiceSelect></Field>
   {preferences.refreshSeconds>0?<Field label="Refresh frequency">
    <ChoiceSelect value={preferences.refreshSeconds} onChange={e=>update({refreshSeconds:Number(e.target.value)})} disabled={mode!=='connected'}>
     {INTERVALS.filter(option=>option.value>0).map(option=><option key={option.value} value={option.value}>{option.label}</option>)}
    </ChoiceSelect>
   </Field>:null}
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
