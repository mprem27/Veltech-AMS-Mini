import {uniqueExaminationSessions,examinationUpdatedAt} from '../../../shared/examination-records.mjs';
const DAY=86400000;
const istDate=stamp=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(stamp));
function dateStamp(date,time='00:00'){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time || ''))return NaN;
 const value=Date.parse(`${date}T${time}:00+05:30`);
 return Number.isFinite(value) && istDate(value)===date?value:NaN;
}
const recentlyUpdated=(row,now)=>{const updated=examinationUpdatedAt(row);return updated>0 && updated<=now && now-updated<DAY;};
export function buildAcademicReminders({examinations=[],seating=[],policies=[],schedules=[],now=Date.now(),limit=5}={}){
 const stamp=now instanceof Date?+now:typeof now==='string'?Date.parse(now):now;if(!Number.isFinite(stamp))return [];
 const today=istDate(stamp),tomorrow=istDate(stamp+DAY),rows=[];
 for(const item of uniqueExaminationSessions(examinations)){
  const date=item.date,start=dateStamp(date,item.startTime || '00:00'),end=dateStamp(date,item.endTime || '23:59');if(!Number.isFinite(start) || !Number.isFinite(end) || end<=stamp)continue;
  if(start-stamp>3*DAY && !recentlyUpdated(item,stamp))continue;
  const urgency=start<=stamp && item.startTime?'in-progress':date===today?'today':date===tomorrow?'tomorrow':start-stamp<=3*DAY?'upcoming':'new';
  const seat=seating.find(s=>s.exam?.id && item.id?s.exam.id===item.id:s.exam?.date===date && s.exam?.courseCode===item.courseCode && s.exam?.startTime===item.startTime && s.exam?.endTime===item.endTime);
  rows.push({kind:'exam',key:'exam:'+item.id,date,sortTime:start,item,seat,urgency});
 }
 for(const item of policies){const day=dateStamp(item.date);if(!Number.isFinite(day) || item.date<today || day-stamp>7*DAY || !['holiday','follow-day','special'].includes(item.mode))continue;rows.push({kind:'calendar',key:'calendar:'+item.id,date:item.date,sortTime:day,item,urgency:item.date===today?'today':'upcoming'});}
 for(const item of schedules){const first=dateStamp(item.validFrom),last=dateStamp(item.validTo,'23:59');if(!Number.isFinite(first) || !Number.isFinite(last) || last<stamp)continue;const near=first>=dateStamp(today) && first-stamp<=3*DAY;if(!near && !recentlyUpdated(item,stamp))continue;rows.push({kind:'schedule',key:'schedule:'+item.id,date:item.validFrom<today?today:item.validFrom,sortTime:Math.max(dateStamp(today),first),item,urgency:recentlyUpdated(item,stamp)?'new':'upcoming'});}
 return rows.sort((a,b)=>a.date.localeCompare(b.date) || a.sortTime-b.sortTime || a.key.localeCompare(b.key)).slice(0,Math.max(0,Math.min(10,limit)));
}
