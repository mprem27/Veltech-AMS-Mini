import test from 'node:test';
import assert from 'node:assert/strict';
import {attendanceFromPeriods,normalizeAcademic} from '../src/lib/attendance.js';
import {selectMarks} from '../src/lib/academic-marks.js';
import {workspaceSnapshot} from '../src/lib/workspace-cache.js';
const row=(period,status)=>({subjectCode:'CS101',date:'2026-10-15',period:String(period),status});
test('matrix-only attendance renders labelled period totals with registered names',()=>{
 const data=normalizeAcademic({academic:{courses:[{courseCode:'CS101',courseName:'Computing'}]},records:[row(1,'present'),row(2,'absent'),row(3,'on-duty')]});
 assert.equal(data.records.length,3);assert.equal(data.subjects.length,1);assert.equal(data.subjects[0].name,'Computing');assert.equal(data.subjects[0].percent,50);assert.equal(data.subjects[0].excludedCount,1);assert.equal(data.subjects[0].calculated,true);
 assert.equal(data.subjects[0].source,'period-records');
 assert.equal(attendanceFromPeriods([{...row(1,'present'),source:'student-import'}],[],[],'2026-10-16')[0].source,'student-import');
});
test('duplicate and conflicting periods never inflate derived attendance',()=>{
 const derived=attendanceFromPeriods([row(1,'present'),row(1,'present'),row(2,'present'),row(2,'absent'),row(2,'present'),row(3,'absent')],[],[],'2026-10-16');
 assert.equal(derived[0].total,2);assert.equal(derived[0].present,1);assert.equal(derived[0].excludedCount,1);
});
test('official summary wins and invalid or future dates create no totals',()=>{
 assert.deepEqual(attendanceFromPeriods([row(1,'present')],[],[{code:'CS101'}],'2026-10-16'),[]);
 assert.deepEqual(attendanceFromPeriods([{...row(1,'present'),date:'2026-02-30'},{...row(2,'present'),date:'2026-10-17'},{...row(3,'present'),period:''}],[],[],'2026-10-16'),[]);
});
test('model and ordinary lab marks both render and survive the cache projection',()=>{
 const rows=[{courseCode:'CS101',semester:'6',resultType:'Model lab marks',modelLabMark:'18',modelLabMarkMax:'20'},{courseCode:'CS101',semester:'6',resultType:'Lab marks',labMark:'35'}];
 const result=selectMarks(rows,{division:'lab'});assert.equal(result.rows.length,2);assert.ok(result.fields.includes('modelLabMark'));
 const cached=workspaceSnapshot({profile:{id:'a'},academic:{results:rows},subjects:[{code:'CS101',calculated:true,basis:'available-period-records',firstRecordDate:'2026-10-15',lastRecordDate:'2026-10-16',excludedCount:1}]},'a');
 assert.equal(cached.academic.results[0].modelLabMark,'18');assert.equal(cached.academic.results[0].modelLabMarkMax,'20');assert.equal(cached.subjects[0].calculated,true);
});

test('offline campus listings retain dates and descriptions but exclude registration data and credentials',()=>{
 const data=workspaceSnapshot({profile:{id:'member'},events:[{id:'event',title:'Science fair',date:'2026-11-25',participants:['private'],ticket:'private'}],notices:[{title:'Room change',body:'Visit the new lab',token:'private'}]},'member');
 assert.deepEqual(data.events,[{id:'event',title:'Science fair',date:'2026-11-25'}]);
 assert.deepEqual(data.notices,[{title:'Room change',body:'Visit the new lab'}]);
});
