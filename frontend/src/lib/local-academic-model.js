import {offlineSections} from './device-storage.js';
import {resultAssessmentFields} from './academic-results.js';

export const maxImportBytes=4*1024*1024;
const maxRows=4000;
export const localSections={
 ...offlineSections,
 subjects:{...offlineSections.subjects,fields:{...offlineSections.subjects.fields,semester:'Semester'}},
 courses:{...offlineSections.courses,fields:{...offlineSections.courses.fields,semester:'Semester'}},
 results:{label:'Marks & results',fields:{...offlineSections.results.fields,...resultAssessmentFields,examinationSession:'Exam session',resultType:'Report'}}
};

const keys={
 subjects:['code','semester'],
 records:['subjectCode','date','period'],
 timetable:['subjectCode','day','startTime','period'],
 courses:['code','semester'],
 results:['courseCode','semester','examinationSession','resultType'],
 examinations:['name','courseCode','date','time'],
};
const names={summary:'subjects',attendance:'subjects',subjects:'subjects',records:'records',timetable:'timetable',courses:'courses',results:'results',examinations:'examinations'};
const required={subjects:['code','present','total'],records:['subjectCode','date','period','status'],timetable:['subjectCode','day','startTime'],courses:['code'],results:['courseCode','semester'],examinations:['name','date']};
const numeric=new Set(['present','total','percentage','credits','gradePoints','gpa','cgpa']);
const recordKey=(kind,row)=>JSON.stringify(keys[kind].map(key=>row[key] ?? ''));
const ownRecord=value=>value && typeof value==='object' && !Array.isArray(value);

function rowFor(kind,row,source){
 if(!ownRecord(row) || !Object.hasOwn(localSections,kind))throw new Error('The file contains an unsupported academic row.');
 const fields=Object.keys(localSections[kind].fields);
 const clean={};
 for(const key of fields){
  const value=row[key] ?? (key==='code'?row.subjectCode:key==='name'?row.subjectName:key==='percentage'?row.percent:key==='gradePoints'?row.gradePoint:null);
  if(value===null || value===undefined || value==='')continue;
  if(!['string','number'].includes(typeof value) || !String(value).trim())continue;
  const text=String(value).trim();
  if(text.length>180 || /[\u0000-\u001f\u007f]/.test(text))throw new Error('An academic field exceeds the text limit.');
  if(numeric.has(key)){
   if(!/^\d+(?:\.\d+)?$/.test(text) || !Number.isFinite(Number(text)))throw new Error('Check the numeric values in the academic file.');
   clean[key]=Number(text);
  }else clean[key]=text;
 }
 if(required[kind].some(key=>!Object.hasOwn(clean,key)))throw new Error('Complete the required fields for '+localSections[kind].label+'.');
 if(kind==='subjects' && (!Number.isSafeInteger(clean.present) || !Number.isSafeInteger(clean.total) ||
    clean.present>clean.total || clean.total>100000 || (clean.percentage!==undefined && clean.percentage>100))){
  throw new Error('Attendance needs valid whole-number counts and a percentage from 0 to 100.');
 }
 if(clean.date){
  const date=new Date(clean.date+'T00:00:00Z');
  if(!/^\d{4}-\d{2}-\d{2}$/.test(clean.date) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0,10)!==clean.date)throw new Error('Use valid dates in YYYY-MM-DD format.');
 }
 if([clean.startTime,clean.endTime].some(value=>value && !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value)))throw new Error('Use 24-hour class times in HH:MM format.');
 const sources=['manual','imported','saved-export'];
 return {...clean,source:sources.includes(source)?source:'imported'};
}

function csvRows(text){
 const rows=[];let row=[],cell='',state='start';
 function pushCell(){if(row.length>=80 || cell.length>500)throw new Error('The CSV has too many columns or an oversized field.');row.push(cell);cell='';state='start';}
 function pushRow(){pushCell();if(row.some(value=>value.trim()))rows.push(row);row=[];if(rows.length>maxRows+1)throw new Error('Import up to 4,000 academic rows.');}
 for(let i=0;i<text.length;i++){
  const char=text[i];
  if(state==='quoted'){
   if(char!=='"')cell+=char;
   else if(text[i+1]==='"'){cell+='"';i++;}
   else state='closed';
   continue;
  }
  if(char===','){pushCell();continue;}
  if(char==='\r' || char==='\n'){if(char==='\r' && text[i+1]==='\n')i++;pushRow();continue;}
  if(char==='"' && state==='start'){state='quoted';continue;}
  if(char==='"' || state==='closed')throw new Error('The CSV has an invalid quoted field.');
  state='plain';cell+=char;
 }
 if(state==='quoted')throw new Error('The CSV has an unclosed quote.');
 if(row.length || cell || state==='closed')pushRow();
 const headers=(rows.shift() || []).map(value=>value.trim());
 if(!headers.includes('kind') || new Set(headers).size!==headers.length)throw new Error('CSV needs unique column headers and a kind column.');
 return rows.map(values=>{
  if(values.length!==headers.length)throw new Error('Every CSV row must match the header.');
  return Object.fromEntries(headers.map((key,index)=>[key,values[index]]));
 });
}

export function validateAcademicSections(sections,source){
 if(!ownRecord(sections))throw new Error('Choose a supported academic export.');
 const validated={};let count=0;
 for(const kind of Object.keys(localSections)){
  const rows=sections[kind];
  if(rows===undefined)continue;
  if(!Array.isArray(rows))throw new Error('The file contains an invalid academic section.');
  count+=rows.length;
  if(count>maxRows)throw new Error('This workspace supports up to 4,000 academic rows. Keep older records in an encrypted backup.');
  if(rows.length)validated[kind]=rows.map(row=>rowFor(kind,row,source ?? row?.source));
 }
 return validated;
}

export function parseAcademicImport(text,format){
 if(typeof text!=='string' || text.length>maxImportBytes || new TextEncoder().encode(text).length>maxImportBytes)throw new Error('Choose a file under 4 MB.');
 const sections={};
 if(format==='csv'){
  for(const row of csvRows(text.replace(/^\uFEFF/,''))){
   const kind=String(row.kind || '').trim().toLowerCase();
   if(!Object.hasOwn(names,kind))throw new Error('Choose a supported CSV record kind.');
   (sections[names[kind]] ||= []).push(row);
  }
 }else if(format==='json'){
  let data;
  try{data=JSON.parse(text.replace(/^\uFEFF/,''));}catch{throw new Error('The JSON file is invalid.');}
  if(!ownRecord(data))throw new Error('Choose a supported academic export.');
  for(const kind of Object.keys(localSections)){
   const rows=data[kind] ?? data.academic?.[kind] ?? (kind==='subjects'?data.summary:undefined);
   if(rows!==undefined)sections[kind]=rows;
  }
 }else throw new Error('Choose a CSV, JSON or encrypted .vams backup.');
 const result=validateAcademicSections(sections,'imported');
 if(!Object.keys(result).length)throw new Error('The file has no supported academic records.');
 return result;
}

export function makeLocalAcademicProfile(label='My academics'){
 const name=String(label ?? '').trim() || 'My academics';
 if(name.length>80 || /[\u0000-\u001f\u007f]/.test(name))throw new Error('Use a workspace name up to 80 characters.');
 return {version:1,label:name,updatedAt:null,sections:{}};
}

export function validateLocalProfile(data){
 if(!ownRecord(data) || data.version!==1 || typeof data.label!=='string')throw new Error('This encrypted workspace has an unsupported format.');
 const profile=makeLocalAcademicProfile(data.label);
 const stamp=data.updatedAt;
 return {...profile,sections:validateAcademicSections(data.sections),updatedAt:typeof stamp==='string' && Number.isFinite(Date.parse(stamp))?new Date(stamp).toISOString():null};
}

export function mergeLocalRecords(current,sections,{replace=false,source,now=new Date()}={}){
 const updates=validateAcademicSections(sections,source),next=replace?{}:{...current.sections};
 for(const [kind,rows] of Object.entries(updates)){
  const records=new Map((next[kind] || []).map(row=>[recordKey(kind,row),row]));
  for(const row of rows){
   const key=recordKey(kind,row);
   records.set(key,{...records.get(key),...row});
  }
  next[kind]=[...records.values()];
 }
 return {...current,sections:validateAcademicSections(next),updatedAt:now.toISOString()};
}

export function legacyLibrarySections(value){
 if(!ownRecord(value) || value.version!==3 || value.source!=='Saved connected academic data')throw new Error('Choose a saved library with actual academic records.');
 const sections={};
 for(const kind of Object.keys(localSections)){
  const rows=value[kind] ?? value.academic?.[kind];
  if(rows===undefined)continue;
  if(!Array.isArray(rows))throw new Error('The saved library contains an invalid section.');
  // Older libraries allowed incomplete rows. Preserve those only in the original library.
  const complete=rows.filter(row=>required[kind].every(field=>row?.[field]!==undefined && row[field]!==null && row[field]!==''));
  if(complete.length)sections[kind]=complete;
 }
 const parsed=validateAcademicSections(sections,'saved-export');
 if(!Object.keys(parsed).length)throw new Error('The saved library has no supported records.');
 return parsed;
}
