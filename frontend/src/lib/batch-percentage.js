export const normalizeBatch=value=>String(value || '').trim().replace(/[–—]/g,'-').replace(/\s/g,'');
export function normalizeProgramme(value){const s=String(value || '').toLowerCase().replace(/[^a-z]/g,'');if(s.startsWith('btech')||s.startsWith('bacheloroftechnology'))return 'btech';if(s.startsWith('mtech')||s.startsWith('masteroftechnology'))return 'mtech';return s;}
export function batchPercentage(overall,profile={},policies=[]){
 if(overall.percentageSource==='published' && Number.isFinite(overall.percentage))return {value:overall.percentage,source:'published',rule:null};
 const matches=policies.filter(row=>row.verifiedAt && Number.isFinite(Date.parse(row.verifiedAt)) && normalizeBatch(row.batch)===normalizeBatch(profile.batch) && normalizeProgramme(row.programme)===normalizeProgramme(profile.degree));
 const unavailable={value:null,source:'unavailable',rule:null};if(matches.length>1)return unavailable;
 const rule=matches[0] || {factor:10,offset:0.5,regulation:'CGPA conversion',sourceUrl:'',sourceClause:''},factor=Number(rule.factor),offset=Number(rule.offset),cgpa=overall.cgpa;
 if(typeof cgpa!=='number'||!Number.isFinite(cgpa)||cgpa<0||cgpa>10||!Number.isFinite(factor)||factor<=0||factor>100||!Number.isFinite(offset)||Math.abs(offset)>10)return unavailable;
 const value=(cgpa-offset)*factor;
 return value>=0 && value<=100?{value,source:matches.length?'batch-rule':'project-rule',rule}:unavailable;
}
