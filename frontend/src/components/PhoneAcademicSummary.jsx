import {useEffect,useState} from 'react';
import {getNativeRuntime,isNativeShell,nativeRequest} from '../lib/native-app';
import {subjectAttendance} from '../lib/attendance-tools';
import {hasResultMark,semesterToYearLabel} from '../lib/academic-results';
import {visibleAcademicRows} from '../lib/academic-source';
import {Button,Feedback} from './UI';

const label = (value,fallback) => String(value || fallback).slice(0,100);
const course = row => label(row.courseName || row.subjectName || row.name || row.courseCode || row.subjectCode || row.code,'Course');
function academicSummary(data,mode) {
 const attendance=(data.subjects || []).filter(row=>subjectAttendance(row).valid).slice(0,100).map(row=>{
  const {present,total,percent}=subjectAttendance(row);
  return {title:course(row),detail:row.calculated===true?`${present} of ${total} classes · Calculated from saved records`:
   `${present} of ${total} classes${percent===null?'':` · ${percent}%`}`};
 });
 const results=visibleAcademicRows(data.academic,'results',mode)
  .filter(row=>hasResultMark(row,'grade') || hasResultMark(row,'internalMark')).slice(-80).reverse().map(row=>{
   const details=[semesterToYearLabel(row.semester),hasResultMark(row,'grade') && `Grade ${row.grade}`,
    hasResultMark(row,'internalMark') && `Internal ${row.internalMark}`].filter(Boolean).join(' · ');
   return {title:course(row),detail:label(details,'Result')};
  });
 const classes=(data.classes || []).slice(0,25).map(row=>({
  title:course(row),detail:label([row.startTime,row.room].filter(Boolean).join(' · '),"Today's class"),
 }));
 return {attendance,results,classes};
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
  const stamp=Date.parse(data.lastSyncedAt);
  try {
   await nativeRequest('openAcademicReader',{verified:Number.isFinite(stamp)?new Date(stamp).toLocaleString():'',...academicSummary(data,mode)});
  } catch(e){setError(e.message);}
 }
 return <><Button variant="secondary" onClick={open}>Open academic summary on this phone</Button><Feedback error={error}/></>;
}
