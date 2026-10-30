import {officialStudentProfile} from './social-profile.js';

const unavailable=/^(?:n\/?a|not (?:provided|available|set)|unknown|null|undefined|[-–—]+)$/i;
function collegeValue(value){
 const text=typeof value==='string'?value.trim().replace(/\s+/g,' '):typeof value==='number'&&Number.isFinite(value)?String(value):'';
 return unavailable.test(text)?'':text;
}

// This view-model reads the official record only. Account names and social photos
// must never fill gaps in an unavailable university record, including offline.
export function homeStudentIdentity(profile={},mode='connected'){
 const source=officialStudentProfile(profile || {},mode),official=source&&typeof source==='object'&&!Array.isArray(source)?source:{};
 const name=collegeValue(official.name),universityId=collegeValue(official.vtuNumber)||collegeValue(official.studentId)||collegeValue(official.rollNumber);
 const facts=[
  ['Department',collegeValue(official.department)||collegeValue(official.branch)],
  ['Degree',collegeValue(official.degree)||collegeValue(official.programme)||collegeValue(official.program)],
  ['Semester',collegeValue(official.semester)],
  ['Section',collegeValue(official.section)],
  ['Batch',collegeValue(official.batch)],
  ['Mentor',collegeValue(official.mentor)||collegeValue(official.mentorName)],
  ['Year',collegeValue(official.year)],
  ['Roll number',collegeValue(official.rollNumber)],
 ].filter(([,value])=>value).slice(0,6);
 return {name,universityId,title:name||universityId||'Student overview',photo:collegeValue(official.photo)||collegeValue(official.image),facts};
}
