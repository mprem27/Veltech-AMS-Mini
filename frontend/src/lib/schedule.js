const validTime=t=>typeof t==='string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(t);
export function scheduleAt(rows,today,time){
 const todayRows=rows.filter(row=>!row.date || row.date===today),known=todayRows.filter(row=>validTime(row.startTime)&&validTime(row.endTime)&&row.endTime>row.startTime).toSorted((a,b)=>a.startTime.localeCompare(b.startTime));
 return {current:known.find(row=>row.startTime<=time&&time<row.endTime)||null,next:known.find(row=>row.startTime>time)||null,ended:known.filter(row=>row.endTime<=time),unknown:todayRows.filter(row=>!known.includes(row))};
}
export function homeFacts(p){return [['Name',p.name],['AMS ID',p.amsUsername || p.portalPrincipal || p.portalUsername],['Roll number',p.rollNumber || p.studentId],['Department',p.department],['Degree',p.degree],['Semester',p.semester],['Year',p.year],['Batch',p.batch],['Section',p.section],['Mentor',p.mentor || p.mentorName]];}
export function minutesUntil(time,now){if(!validTime(time)||!validTime(now))return null;const minutes=t=>Number(t.slice(0,2))*60+Number(t.slice(3));return Math.max(0,minutes(time)-minutes(now));}
