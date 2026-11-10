import {useLiveSync} from '../hooks/useLiveSync';
import {useCampus} from '../context/CampusContext';
import '../live-sync.css';

function timeAgo(date){
 if(!date)return null;
 const secs=Math.floor((Date.now()-date.getTime())/1000);
 if(secs<10)return 'Just now';
 if(secs<60)return `${secs}s ago`;
 const mins=Math.floor(secs/60);
 if(mins<60)return `${mins}m ago`;
 return `${Math.floor(mins/60)}h ago`;
}

export default function LiveSyncBadge({interval=5000}){
 const {mode}=useCampus();
 const {lastSync,syncing,error}=useLiveSync({interval,enabled:mode==='connected'});
 if(mode!=='connected')return null;
 return(
  <div className={`live-sync-badge ${syncing?'live-sync-active':''} ${error?'live-sync-error':''}`} role="status" aria-live="polite">
   <span className="live-sync-dot" aria-hidden="true"/>
   <span className="live-sync-label">
    {syncing?'Syncing…':error?'Sync error':lastSync?`Synced ${timeAgo(lastSync)}`:'Connecting…'}
   </span>
  </div>
 );
}
