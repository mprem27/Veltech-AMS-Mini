import {useAppPreferences} from '../context/AppPreferences';
import {homeLayout} from '../lib/home-layout';
import {syncMutationFeedback} from '../lib/sync-feedback';
import LiveReminderHub from '../components/LiveReminderHub';
import {lazy,Suspense,useState} from 'react';
import {ChevronRight,RefreshCw,CalendarDays,BookOpen,ChartNoAxesColumn,ClipboardList} from 'lucide-react';
import {useCampus} from '../context/CampusContext';
import {displayDate} from '../lib/attendance';
import {PageHeader,SectionTitle,EventCard,EmptyState,Avatar,Dialog} from '../components/UI';
import StudentBand from '../components/StudentBand';
import {homeStudentIdentity} from '../lib/student-identity';
import AttendanceOverview from '../components/AttendanceOverview';
import ClassTimeline from '../components/ClassTimeline';
import SourceSyncStatus from '../components/SourceSyncStatus';
import HomeReels from '../components/HomeReels';
import LiveSyncBadge from '../components/LiveSyncBadge';
const Stories=lazy(()=>import('../components/Stories'));
const HomeCustomize=lazy(()=>import('../components/HomeCustomize'));
const AmsConnection=lazy(()=>import('../components/AmsConnection'));

export default function Home({navigate,openEvent,openNotice}){
 const {data,today,mode,loading,notify,refreshUniversity}=useCampus();
 const {preferences}=useAppPreferences(),layout=homeLayout(preferences.homeLayout);
 const [customize,setCustomize]=useState(false),[syncing,setSyncing]=useState(false),[syncMessage,setSyncMessage]=useState(''),[reconnect,setReconnect]=useState(false);
 const identity=homeStudentIdentity(data.profile,mode);
 const sync=async()=>{
  if(mode==='demo'){notify('Preview records are fictional.');return;}
  if(syncing || data.syncStatus?.state==='syncing')return;
  setSyncing(true);setSyncMessage('Requesting your latest AMS records…');
  try{const value=await refreshUniversity();const feedback=syncMutationFeedback(value,'Sync started. Records update here as each section finishes.');setSyncMessage(feedback.text);if(feedback.type==='error')notify(feedback.text,'error');}
  catch(error){setSyncMessage(error.message || 'Unable to start AMS sync. Try again.');if([401,403,409].includes(error.status) || /sign in.*(?:university|source)|university.*sign in|expired/i.test(error.message || ''))setReconnect(true);notify(error.message || 'Unable to start AMS sync.','error');}
  finally{setSyncing(false);}
 };
 return <div className="clarity-home student-home-v234 customizable-home">{customize?<Suspense fallback={<p role="status">Opening Home settings…</p>}><HomeCustomize onClose={()=>setCustomize(false)}/></Suspense>:null}<button type="button" className="text-button home-customize-trigger" onClick={()=>setCustomize(true)}>Customize Home</button>
  {reconnect?<Dialog title="Reconnect AMS to sync" onClose={()=>setReconnect(false)}><Suspense fallback={<p role="status">Opening university connection…</p>}><AmsConnection initialReconnect onConnected={()=>setReconnect(false)}/></Suspense></Dialog>:null}
  <section className="panel student-home-identity" aria-label="Official student overview">
   <div className="home-sync-toolbar"><LiveSyncBadge/><button className="clarity-sync-button" type="button" disabled={syncing || data.syncStatus?.state==='syncing'} onClick={sync} aria-label="Sync university records"><RefreshCw size={17} className={loading || syncing || data.syncStatus?.state==='syncing'?'spin':''}/><span>{syncing?'Starting…':data.syncStatus?.state==='syncing'?'Syncing…':'Sync now'}</span></button></div>
   <div className="student-home-heading"><button type="button" className="student-home-photo" onClick={()=>navigate('profile')} aria-label="Open student details"><Avatar name={identity.name||identity.universityId} src={identity.photo} size="large"/></button><PageHeader className="home-heading" title={identity.title} description={identity.universityId&&identity.universityId!==identity.title?identity.universityId:'University student record'}/></div>
   {syncMessage?<p role="status" className="muted">{syncMessage}</p>:null}
   <StudentBand identity={identity} compact/>
  </section>
  <div className="home-user-sections">{!layout.hidden.includes('reminders')?<div className="home-user-section" style={{order:layout.order.indexOf('reminders')}} key="reminders"><LiveReminderHub navigate={navigate} openNotice={openNotice}/></div>:null}{!layout.hidden.includes('classes')?<div className="home-user-section" style={{order:layout.order.indexOf('classes')}} key="classes"><div className="home-day-grid"><section className="panel home-subjects-panel"><AttendanceOverview subjects={data.subjects} onNavigate={navigate} embedded showOverall={false} title="Attendance by subject" onReconnect={()=>setReconnect(true)}/></section><ClassTimeline classes={data.classes} onNavigate={navigate}/></div></div>:null}{!layout.hidden.includes('shortcuts')?<div className="home-user-section" style={{order:layout.order.indexOf('shortcuts')}} key="shortcuts"><section className="clarity-home-shortcuts"><SectionTitle title="Quick access" action="Academics" onAction={()=>navigate('academics')}/><div className="home-simple-links">{[['attendance','Attendance',ChartNoAxesColumn],['academics','Results',BookOpen],['marks','Marks',ClipboardList],['timetable','Weekly timetable',CalendarDays]].map(([page,label,Icon])=><button type="button" key={page} onClick={()=>navigate(page==='marks'?'academics':page,page==='marks'?'marks':page==='academics'?'results':undefined)}><Icon size={20}/><span>{label}</span><ChevronRight size={16}/></button>)}</div></section></div>:null}{!layout.hidden.includes('notices')?<div className="home-user-section" style={{order:layout.order.indexOf('notices')}} key="notices">{data.notices.length?<section className="clarity-college-updates"><SectionTitle title="College updates" action="View inbox" onAction={()=>navigate('notifications')}/><div className="panel clarity-link-list">{data.notices.slice(0,2).map(notice=><button type="button" key={notice.id||notice._id} onClick={()=>openNotice(notice)}><span><strong>{notice.title}</strong><small>{notice.category||'College update'}</small></span><ChevronRight size={17}/></button>)}</div></section>:null}</div>:null}{!layout.hidden.includes('reels')&&preferences.showHomeReels?<div className="home-user-section" style={{order:layout.order.indexOf('reels')}} key="reels"><HomeReels/></div>:null}{!layout.hidden.includes('events')?<div className="home-user-section" style={{order:layout.order.indexOf('events')}} key="events"><section className="clarity-home-events"><SectionTitle title="Campus events" action="View all" onAction={()=>navigate('events')}/>{data.events.length?<div className="home-event-grid">{data.events.slice(0,2).map(event=><EventCard compact key={event.id||event._id} event={event} onOpen={openEvent}/>)}</div>:<EmptyState title="No published events" description="College events will appear here when organizers publish them."/>}</section></div>:null}{!layout.hidden.includes('stories')?<div className="home-user-section" style={{order:layout.order.indexOf('stories')}} key="stories"><Suspense fallback={<p role="status">Loading stories…</p>}><Stories/></Suspense></div>:null}</div>
  <div className="clarity-home-sync"><SourceSyncStatus/><button className="text-button" onClick={()=>setReconnect(true)}>Link or reconnect AMS<ChevronRight size={14}/></button><span className="clarity-home-date">{displayDate(today,{weekday:'long',year:undefined,month:'long'})}</span></div>
 </div>;
}
