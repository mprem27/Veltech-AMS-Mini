import {useCampus} from '../context/CampusContext';
import {useLiveResource} from '../hooks/useLiveResource';
export default function MyCommunityReports(){
 const {mode}=useCampus(),resource=useLiveResource('/community/reports/mine',mode==='connected'),rows=resource.value?.reports || [];
 if(!rows.length)return null;
 return <section className="panel settings-section"><h2>Your community reports</h2><p className="muted">Report outcomes are private to your account. Moderators' internal notes are not shared.</p>{rows.slice(0,10).map(row=><div key={row.id} className="my-report-status"><span>{row.targetType} · {row.reason.replaceAll('_',' ')}</span><strong>{row.status==='pending'?'Awaiting review':row.status==='dismissed'?'Reviewed · closed without action':'Reviewed'}</strong><small>{new Date(row.createdAt).toLocaleDateString('en-IN')}</small></div>)}</section>;
}
