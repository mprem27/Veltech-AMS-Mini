import {useState} from 'react';
import {RefreshCw,Clock,WifiOff,CheckCircle2} from 'lucide-react';
import {useCampus} from '../context/CampusContext';
import {useLiveSync} from '../hooks/useLiveSync';
import {Field,Button,SectionTitle} from './UI';
import '../live-sync.css';

const INTERVALS=[
 {label:'Every 5 seconds (live)',value:5000},
 {label:'Every 30 seconds',value:30000},
 {label:'Every minute',value:60000},
 {label:'Manual only',value:0},
];

function timeAgo(date){
 if(!date)return 'Never';
 const secs=Math.floor((Date.now()-date.getTime())/1000);
 if(secs<10)return 'Just now';
 if(secs<60)return `${secs} seconds ago`;
 const mins=Math.floor(secs/60);
 if(mins<60)return `${mins} minute${mins===1?'':'s'} ago`;
 return `${Math.floor(mins/60)} hour${Math.floor(mins/60)===1?'':'s'} ago`;
}

export default function LiveSyncSettings(){
 const {mode,refreshUniversity,notify}=useCampus();
 const [interval,setIntervalMs]=useState(5000);
 const [busy,setBusy]=useState(false);
 const {lastSync,syncing,error}=useLiveSync({interval,enabled:mode==='connected'&&interval>0});

 async function manualSync(){
  if(busy)return;
  setBusy(true);
  try{await refreshUniversity();notify('University records synced.');}
  catch(e){notify(e.message||'Sync failed','error');}
  finally{setBusy(false);}
 }

 return(
  <div className="live-sync-settings">
   <section className="panel settings-section">
    <SectionTitle title="Live AMS Sync"/>
    <p className="muted">Control how often this app checks for new attendance and academic data from AMS while you are connected.</p>
    <div className="live-sync-status-row">
     {syncing?<><RefreshCw size={15} className="spin"/><span>Syncing now…</span></>
      :error?<><WifiOff size={15}/><span className="live-sync-error-text">{error}</span></>
      :lastSync?<><CheckCircle2 size={15} style={{color:'#16a34a'}}/><span>Last live check: {timeAgo(lastSync)}</span></>
      :<><Clock size={15}/><span>Auto-sync pending…</span></>}
    </div>
    <Field label="Auto-sync interval">
     <select value={interval} onChange={e=>setIntervalMs(Number(e.target.value))} disabled={mode!=='connected'}>
      {INTERVALS.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
     </select>
    </Field>
    {interval===0&&<p className="muted">Auto-sync is off. Use the button below to sync manually.</p>}
    <Button variant="secondary" busy={busy||syncing} disabled={mode!=='connected'} onClick={manualSync}>
     <RefreshCw size={15}/>Sync university records now
    </Button>
   </section>
   <section className="panel settings-section">
    <SectionTitle title="How live sync works"/>
    <dl className="academic-source-key">
     <div><dt>Auto polling</dt><dd>The app reads your AMS data at the chosen interval while this tab is active and you are online.</dd></div>
     <div><dt>No new login needed</dt><dd>Your active AMS session is reused. If it expires, the Connections page will prompt you to sign in again.</dd></div>
     <div><dt>Battery &amp; data friendly</dt><dd>Polling pauses when the page is hidden or you go offline, resuming when you return.</dd></div>
    </dl>
   </section>
  </div>
 );
}
