import LiveReminderHub from '../components/LiveReminderHub';
import {lazy,Suspense,useState} from 'react';
import {ChevronRight,RefreshCw,Wifi} from 'lucide-react';
import {useCampus} from '../context/CampusContext';
import {displayDate,attendancePercent} from '../lib/attendance';
import {PageHeader,SectionTitle,EventCard,EmptyState,Avatar,Dialog} from '../components/UI';
import StudentBand from '../components/StudentBand';
import {homeStudentIdentity} from '../lib/student-identity';
import AttendanceOverview from '../components/AttendanceOverview';
import ClassTimeline from '../components/ClassTimeline';
import SourceSyncStatus from '../components/SourceSyncStatus';
import HomeReels from '../components/HomeReels';
import AcademicQuickAccess,{useStudentSummary} from '../components/AcademicQuickAccess';
import LiveSyncBadge from '../components/LiveSyncBadge';
const AmsConnection=lazy(()=>import('../components/AmsConnection'));

function OverallAttendanceCard({subjects=[]}){
 const marked=subjects.filter(s=>s.present!=null&&s.total!=null);
 const present=marked.reduce((n,s)=>n+Number(s.present||0),0);
 const total=marked.reduce((n,s)=>n+Number(s.total||0),0);
 const pct=total>0?Math.round(present/total*100):null;
 const color=pct===null?'#64748b':pct>=85?'#16a34a':pct>=75?'#d97706':'#dc2626';
 const dash=pct===null?0:Math.round(pct*2.51);// circumference ~251
 return(
  <div className="home-attendance-gauge panel" aria-label="Overall attendance">
   <svg width="80" height="80" viewBox="0 0 80 80" aria-hidden="true">
    <circle cx="40" cy="40" r="34" fill="none" stroke="#e5e7eb" strokeWidth="8"/>
    <circle cx="40" cy="40" r="34" fill="none" stroke={color} strokeWidth="8"
     strokeDasharray={`${dash} 251`} strokeLinecap="round"
     transform="rotate(-90 40 40)" style={{transition:'stroke-dasharray .6s ease'}}/>
   </svg>
   <div className="home-gauge-text">
    <strong style={{color}}>{pct===null?'—':`${pct}%`}</strong>
    <small>Attendance</small>
    {pct!==null&&pct<75&&<span className="home-gauge-warn">Below 75%</span>}
   </div>
  </div>
 );
}

export default function Home({navigate,openEvent,openNotice}){
 const {data,today,mode,loading,notify,refreshUniversity}=useCampus(),summary=useStudentSummary();
 const [syncing,setSyncing]=useState(false),[syncMessage,setSyncMessage]=useState(''),[reconnect,setReconnect]=useState(false);
 const identity=homeStudentIdentity(data.profile,mode);
 const sync=async()=>{
  if(mode==='demo'){notify('Preview records are fictional.');return;}
  if(syncing || data.syncStatus?.state==='syncing')return;
  setSyncing(true);setSyncMessage('Requesting your latest AMS records…');
  try{await refreshUniversity();setSyncMessage('Sync started. Records update here as each section finishes.');}
  catch(error){setSyncMessage(error.message || 'Unable to start AMS sync. Try again.');if([401,403,409].includes(error.status) || /sign in.*(?:university|source)|university.*sign in|expired/i.test(error.message || ''))setReconnect(true);notify(error.message || 'Unable to start AMS sync.','error');}
  finally{setSyncing(false);}
 };
 return <div className="clarity-home student-home-v234">
  {reconnect?<Dialog title="Reconnect AMS to sync" onClose={()=>setReconnect(false)}><Suspense fallback={<p role="status">Opening university connection…</p>}><AmsConnection/></Suspense></Dialog>:null}
  <section className="panel student-home-identity" aria-label="Official student overview">
   <div className="student-home-heading"><button type="button" className="student-home-photo" onClick={()=>navigate('profile')} aria-label="Open student details"><Avatar name={identity.name||identity.universityId} src={identity.photo} size="large"/></button><PageHeader className="home-heading" title={identity.title} description={identity.universityId&&identity.universityId!==identity.title?identity.universityId:'University student record'}><div className="home-topbar-row"><button className="clarity-sync-button" type="button" disabled={syncing || data.syncStatus?.state==='syncing'} onClick={sync} aria-label="Sync university records"><RefreshCw size={17} className={loading || syncing || data.syncStatus?.state==='syncing'?'spin':''}/><span>{syncing?'Starting…':data.syncStatus?.state==='syncing'?'Syncing…':'Sync'}</span></button><LiveSyncBadge/></div></PageHeader></div>
   {syncMessage?<p role="status" className="muted">{syncMessage}</p>:null}
   <StudentBand identity={identity} compact/>
  </section>
  {/* Live attendance gauge + quick stats */}
  <section className="home-live-row" aria-label="Live stats">
   <OverallAttendanceCard subjects={data.subjects}/>
   <div className="home-live-info panel">
    <div className="home-live-heading"><Wifi size={15}/><span>Live data</span></div>
   <p className="home-live-hint">Sync progress updates every second while university records are being refreshed. Automatic requests run at a two-minute minimum.</p>
   <LiveSyncBadge/>
   </div>
  </section>
  <LiveReminderHub navigate={navigate} openNotice={openNotice}/>
  <section className="clarity-home-shortcuts"><div className="section-title"><h2>Quick access</h2><button type="button" className="text-button" onClick={()=>navigate('academics')}>Academics<ChevronRight size={14}/></button></div><AcademicQuickAccess navigate={navigate} summary={summary}/></section>
  <details className="panel clarity-home-disclosure"><summary>Attendance by subject<ChevronRight size={17}/></summary><AttendanceOverview subjects={data.subjects} onNavigate={navigate} embedded/></details>
  <details className="clarity-home-disclosure clarity-day-disclosure"><summary>Today's classes<ChevronRight size={17}/></summary><ClassTimeline classes={data.classes} onNavigate={navigate}/></details>
  {data.notices.length?<section className="clarity-college-updates"><SectionTitle title="College updates" action="View inbox" onAction={()=>navigate('notifications')}/><div className="panel clarity-link-list">{data.notices.slice(0,2).map(notice=><button type="button" key={notice.id||notice._id} onClick={()=>openNotice(notice)}><span><strong>{notice.title}</strong><small>{notice.category||'College update'}</small></span><ChevronRight size={17}/></button>)}</div></section>:null}
  <HomeReels/>
  <section className="clarity-home-events"><SectionTitle title="Campus events" action="View all" onAction={()=>navigate('events')}/>{data.events.length?<div className="home-event-grid">{data.events.slice(0,2).map(event=><EventCard compact key={event.id||event._id} event={event} onOpen={openEvent}/>)}</div>:<EmptyState title="No published events" description="College events will appear here when organizers publish them."/>}</section>
  <div className="clarity-home-sync"><SourceSyncStatus/><button className="text-button" onClick={()=>navigate('settings','connections')}>View sync details<ChevronRight size={14}/></button><span className="clarity-home-date">{displayDate(today,{weekday:'long',year:undefined,month:'long'})}</span></div>
 </div>;
}
