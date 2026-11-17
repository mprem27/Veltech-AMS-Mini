import test from 'node:test';
import assert from 'node:assert/strict';
import {captchaImage,readableCaptcha} from '../src/lib/captcha.js';
import {publishedResultSummary,compareAcademicTerms,resultReportGroups} from '../src/lib/academic-results.js';
import {selectMarks} from '../src/lib/academic-marks.js';
test('CAPTCHA supports private raster data and visible text without accepting active or foreign URLs',()=>{
 const image='data:image/png;base64,aGVsbG8=';
 assert.equal(captchaImage(image),image);assert.equal(readableCaptcha({requiresCaptcha:true,image}),true);
 assert.equal(readableCaptcha({requiresCaptcha:true,display:'A7BC2D'}),true);
 assert.equal(readableCaptcha({requiresCaptcha:true}),false);
 for(const image of ['https://foreign.test/code.png','data:image/svg+xml;base64,AAAA','javascript:alert(1)'])assert.equal(captchaImage(image),null);
});
test('additional numbered marks reach the relevant report rather than disappearing',()=>{
 const row={courseCode:'CS101',resultType:'Test marks',semester:'SS2324',testMark4:'18',assignmentMark2:'9',labMark3:'24'};
 for(const [division,field] of [['unit','testMark4'],['internal','assignmentMark2'],['lab','labMark3']]){const selected=selectMarks([row],{division});assert.equal(selected.rows.length,1);assert.ok(selected.fields.includes(field));}
});
test('published percentage punctuation and chronological report sessions remain accurate',()=>{
 assert.deepEqual(publishedResultSummary([{label:'C.G.P.A.:',value:'8.40'},{label:'Overall percentage :',value:'84.25 %'}]),{cgpa:8.4,percentage:84.25});
 assert.deepEqual(['May.2025','Nov.2023','May.2024','Nov.2024'].sort(compareAcademicTerms),['Nov.2023','May.2024','Nov.2024','May.2025']);
 const rows=['1','100'].map(sourceSelection=>({courseCode:'CS101',semester:'SS2324',sourceSelection,testMark1:10}));
 assert.equal(resultReportGroups(rows).length,2);
});
