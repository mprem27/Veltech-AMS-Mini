import {useEffect,useState} from 'react';
import {getNativeRuntime,isNativeShell,nativeRequest} from '../lib/native-app';
import {Button,Feedback} from './UI';

function grouped(rows, label) {
 const counts=new Map();
 for(const row of rows || []) {
  const title=String(label(row) || 'Unspecified').slice(0,100);
  counts.set(title,(counts.get(title) || 0)+1);
 }
 return [...counts].map(([title,total])=>({title,detail:total+' '+(total===1?'record':'records')}));
}

export default function PhoneAcademicSummary({data,mode}) {
 const [available,setAvailable]=useState(false),[error,setError]=useState('');
 useEffect(()=>{
  if(!isNativeShell())return;
  let active=true;
  getNativeRuntime().then(runtime=>{if(active)setAvailable(runtime?.capabilities.academicReader===true);}).catch(()=>{});
  return ()=>{active=false;};
 },[]);
 if(!available || mode==='demo')return null;
 async function open() {
  setError('');
  const records=data.records || [];
  const attendance=grouped(records,r=>r.subjectName || r.subjectCode);
  const results=grouped(data.academic?.results,r=>r.semester ? 'Semester '+r.semester : r.examinationSession);
  const classes=grouped(data.timetable,r=>r.day || r.dayOfWeek || r.subjectName || r.subjectCode);
  const stamp=Date.parse(data.lastSyncedAt);
  try {
   await nativeRequest('openAcademicReader',{verified:Number.isFinite(stamp)?new Date(stamp).toLocaleString():'',attendance,results,classes});
  } catch(e){setError(e.message);}
 }
 return <><Button variant="secondary" onClick={open}>Open academic summary on this phone</Button><Feedback error={error}/></>;
}
