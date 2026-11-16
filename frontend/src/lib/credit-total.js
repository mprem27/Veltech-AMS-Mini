const number=value=>value!==null&&value!==undefined&&String(value).trim()!==''&&Number.isFinite(Number(value))?Number(value):null;
// Do not add course, category and semester summaries: they describe the same credits.
export function earnedCreditTotal(rows=[],summary=[]){
 const published=summary.filter(r=>/^(?:total\s+(?:credits?\s+earned|earned\s+credits?)|credits?\s+earned|earned\s+credits?)$/i.test(String(r.label||'').trim())).map(r=>number(r.value)).filter(v=>v!==null&&v>=0);
 const unique=[...new Set(published)];if(unique.length===1)return {value:unique[0],source:'Published AMS total'};
 if(unique.length>1)return {value:null,source:'Conflicting published totals · check source'};
 const courses=rows.filter(r=>r.courseCode&&(!r.rowType||r.rowType==='course')),seen=new Map();
 for(const row of courses){const value=number(row.earnedCredits);if(value===null||value<0)return {value:null,source:'A complete earned-credit total was not supplied'};const key=String(row.courseCode).toUpperCase();if(seen.has(key)&&seen.get(key)!==value)return {value:null,source:'Repeated course credit values need review'};seen.set(key,value);}
 return seen.size?{value:[...seen.values()].reduce((a,b)=>a+b,0),source:'Sum of available unique course records'}:{value:null,source:'An earned-credit total was not supplied'};
}
