import {prepareResults,overallResultOverview,mapSourceSemesters} from './academic-results.js';
import {calculationScale} from './result-calculation.js';
import {officialStudentProfile} from './social-profile.js';
import {batchPercentage} from './batch-percentage.js';
import {academicNumber} from './gpa.js';
import {academicRuleContext,officialGradeScale} from '../../../shared/percentage-rules.mjs';

// Home and Results describe the same value and its basis. A generic grade
// estimate must stay visible even when a percentage rule is documented.
export function academicSummaryLabels({overall={},percentage={},estimatedPoints=false,prepared={grades:[]}}={},mode='connected'){
 const estimatedCgpa=overall.cgpaSource==='calculated' && estimatedPoints;
 const converted=prepared.grades.some(row=>row.gradePointSource==='official-regulation');
 const published=mode==='demo'?'Fictional preview value':'Published by AMS';
 const cgpa=estimatedCgpa?'CGPA estimate':'CGPA';
 const cgpaCompact=overall.cgpaSource==='published'?published:overall.cgpaSource==='calculated'?estimatedCgpa?'Project grade estimate':converted?'Calculated · regulation scale':'Calculated · source points':'CGPA unavailable';
 const cgpaDetail=overall.cgpaSource==='published'?published:overall.cgpaSource==='calculated'?estimatedCgpa?'Project estimate · selected 10-point scale · available course credits':converted?'Calculated from available course credits and the documented regulation scale':'Calculated from available source credits and grade points':'Complete source credits and grade points, or a documented grade scale, are required.';
 const percentageEstimated=percentage.source==='project-rule' || estimatedCgpa;
 const percentageCompact=percentage.source==='published'?published:percentage.source==='project-rule'?'Project estimate':percentage.source==='official-rule'?`${percentageEstimated?'Estimate using official':'Official'} conversion`:percentage.source==='legacy-rule'?`${percentageEstimated?'Estimate using administrator':'Administrator'} legacy rule`:percentage.source==='batch-rule'?`${percentageEstimated?'Estimate using administrator':'Administrator'} rule`:'Percentage unavailable';
 const percentageDetail=percentage.source==='published'?published:percentage.source==='project-rule'?`Project estimate · (CGPA − 0.5) × 10. ${percentage.reason?.replace(/^Project estimate only\.\s*/,'') || 'University applicability is unverified.'}`:percentage.rule?`${percentageCompact} · ${percentage.rule.regulation}`:percentage.reason || 'Not available for these records.';
 return {cgpa,cgpaTitle:`Overall ${cgpa}`,cgpaCompact,cgpaDetail,percentageTitle:`Overall percentage${percentageEstimated && percentage.source!=='published'?' estimate':''}`,percentageCompact,percentageDetail};
}

// All academic entry points consume the same source-first summary. The caller's
// detail filters never affect an overall value, and editable profile fields do
// not select a connected student's regulation.
export function academicSummary({results=[],credits=[],gradeScale=[],creditSummary=[],mode='connected',studentProfile={},rules=[],policyStatus='available',calculation={scheme:'sab',percentageFactor:10}}={}){
 const official=officialStudentProfile(studentProfile,mode),sourceCredits=mode==='connected'?credits.filter(row=>row.source==='ams'):credits;
 const missingProgramme=mode==='connected' && !!official.regulation && !(official.degree || official.programme);
 results=mapSourceSemesters(results,official,academicRuleContext(official,{policies:rules}).rule);
 const sourceLetters=new Set(gradeScale.map(row=>String(row.grade || '').trim().toUpperCase()));
 const ruleContext=academicRuleContext(official,{policies:rules});const nonCreditGrades=new Set(ruleContext.rule?.nonCreditGrades || ruleContext.regulation?.nonCreditGrades || []);
 const verifiedScale=officialGradeScale(official,rules).filter(row=>!sourceLetters.has(String(row.grade).trim().toUpperCase()));
 const sourcePrepared=prepareResults(results,sourceCredits,gradeScale);
 // An explicit regulation constrains the available grade definitions. A
 // selected generic scale cannot fill undocumented letters or unknown scope.
 const prepared=prepareResults(results,sourceCredits,[...gradeScale,...verifiedScale],(official.regulation?[]:calculationScale(calculation)).filter(row=>!nonCreditGrades.has(String(row.grade).trim().toUpperCase()) && !sourceLetters.has(String(row.grade).trim().toUpperCase()) && !verifiedScale.some(official=>official.grade===row.grade)));
 const officialLetters=new Set(verifiedScale.map(row=>String(row.grade).trim().toUpperCase()));
 // Preserve the provenance of a documented conversion even when its numeric
 // value happens to equal the selected project scale.
 prepared.grades=prepared.grades.map((row,index)=>row.gradePointSource!=='calculation' && officialLetters.has(String(row.grade).trim().toUpperCase()) && sourcePrepared.grades[index]?.gradePoints===undefined && row.gradePoints!==undefined?{...row,gradePointSource:'official-regulation'}:row);
 prepared.grades=prepared.grades.map(row=>nonCreditGrades.has(String(row.grade).trim().toUpperCase()) && academicNumber(row.credits)>0?{...row,creditClassificationConflict:true}:row);
 const contextIncomplete=missingProgramme && prepared.grades.some(row=>academicNumber(row.gradePoints)===null);
 const creditConflict=prepared.grades.some(row=>row.creditClassificationConflict);
 const overall=overallResultOverview([...prepared.grades,...prepared.publishedRows],creditSummary,{percentageFactor:null});
 const percentage=mode==='connected' && policyStatus!=='available' && overall.percentageSource!=='published'?{value:null,source:'unavailable',rule:null,status:policyStatus==='loading'?'policy-pending':'policy-unavailable',reason:policyStatus==='loading'?'Checking conversion rules…':'Conversion rules could not be checked. Connect to verify your percentage.'}:batchPercentage(overall,official,rules),estimatedPoints=prepared.grades.some(row=>row.gradePointSource==='calculation');
 const summary={prepared,sourcePrepared,overall,percentage,official,estimatedPoints,creditConflict,contextIncomplete};
 return {...summary,termMappedResults:results,semesterRule:ruleContext.rule,labels:academicSummaryLabels(summary,mode)};
}
