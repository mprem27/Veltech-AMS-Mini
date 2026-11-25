import {useCampus} from '../context/CampusContext';
import '../live-sync.css';

export default function LiveSyncBadge(){
 const {mode,data,offlineSnapshot}=useCampus();
 const status=data.syncStatus || data.academic?.syncStatus;
 const restricted=data.sourceRefresh?.state==='access_restricted';
 const syncing=status?.state==='syncing' || ['requesting','queued'].includes(data.sourceRefresh?.state);
 const reconnect=status?.sourceSession?.refreshAvailable===false || data.sourceRefresh?.state==='reconnect_required';
 const stamp=status?.lastSuccessAt || data.lastSyncedAt;
 const label=mode==='demo'?'Sample data':offlineSnapshot?'Saved copy':restricted?'Saved records · College connection restricted':syncing?(status?.source==='results-portal' || data.sourceRefresh?.secondary?'Checking published results':'Updating university records'):reconnect?'Reconnect to AMS':stamp?`AMS updated ${new Date(stamp).toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit'})}`:'Waiting for AMS sync';
 if(mode!=='connected')return null;
 return(
  <div className={`live-sync-badge ${syncing?'live-sync-active':''} ${reconnect?'live-sync-error':''}`} role="status" aria-live="polite">
   <span className="live-sync-dot" aria-hidden="true"/>
   <span className="live-sync-label">{label}</span>
  </div>
 );
}
