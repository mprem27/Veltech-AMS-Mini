import {requireAdminAction} from '../services/admin-access.js';
import {BatchRule,migrateBatchRuleIndexes} from '../models/batch-rule.js';
import {Audit} from '../models.js';
import {campusRole} from '../policy.js';
import {duplicateKey,fail,validateId} from '../security.js';
import {normalizeBatch,normalizeProgramme,normalizeRegulation,normalizeDepartment,officialRegulationUrl,validPercentageFormula,legacyPercentagePolicy} from '../../../../shared/percentage-rules.mjs';
const present=row=>({id:String(row._id),batch:row.batch,programme:row.programme,regulation:row.regulation,scopeVersion:row.scopeVersion,departmentScope:row.departmentScope,department:row.department || '',legacy:!!legacyPercentagePolicy(row),gradeScale:row.gradeScale || [],nonCreditGrades:row.nonCreditGrades || [],attendanceMinimum:row.attendanceMinimum,firstTerm:row.firstTerm,factor:row.factor,offset:row.offset,sourceUrl:row.sourceUrl,sourceClause:row.sourceClause,verifiedAt:row.verifiedAt});
const text=(value,max)=>typeof value==='string' && value.trim() && value.length<=max && !/[\u0000-\u001f\u007f]/.test(value)?value.trim():fail(400,'Enter complete academic rule details.');
const admin=user=>{if(campusRole(user)!=='admin')fail(403,'College administrator access is required.');};
export function registerBatchRules(router,config){
 router.get('/academic-rules',config.auth,async(_req,res)=>res.json({rules:(await BatchRule.find({}).sort({batch:-1,programme:1,regulation:1,department:1}).limit(1000).lean()).map(present)}));
 router.post('/academic-rules',config.auth,async(req,res)=>{
  admin(req.user);requireAdminAction(req.user,'academics.rules',req.body?.id?'update':'create');const b=req.body;
  if(!b || typeof b!=='object' || Array.isArray(b) || Object.keys(b).some(key=>!['id','batch','programme','regulation','departmentScope','department','factor','offset','sourceUrl','sourceClause','confirmed','gradeScale','nonCreditGrades','attendanceMinimum','firstTerm'].includes(key)))fail(400,'Use the academic rule fields.');
  const batch=normalizeBatch(text(b.batch,25)),programme=text(b.programme,100),regulation=text(b.regulation,150),sourceClause=text(b.sourceClause,1000),sourceUrl=text(b.sourceUrl,1500);
  const match=batch.match(/^(20\d{2})-(20\d{2})$/);
  if(!match || +match[2]<=+match[1] || +match[2]-+match[1]>6)fail(400,'Enter the full admission–completion batch, such as 2023-2027.');
  if(!validPercentageFormula(b))fail(400,'Enter a valid numeric multiplier and offset.');
  const url=officialRegulationUrl(sourceUrl);
  if(!url || b.confirmed!==true)fail(400,'Confirm the formula and its scope against the official Vel Tech source.');
  if(!['all','department'].includes(b.departmentScope))fail(400,'Choose the department scope recorded in the official source.');
  let department='';
  if(b.departmentScope==='department')department=text(b.department,120);
  else if(b.department!==undefined && (typeof b.department!=='string' || b.department.trim()))fail(400,'An all-departments rule cannot name a specific department.');
  const programmeKey=normalizeProgramme(programme),regulationKey=normalizeRegulation(regulation),departmentKey=b.departmentScope==='all'?'*':normalizeDepartment(department);
  if(!programmeKey || !regulationKey || !departmentKey)fail(400,'Enter a valid programme, regulation and department scope.');
  const extra={};
  if(b.gradeScale!==undefined){
   if(!Array.isArray(b.gradeScale) || b.gradeScale.length>30)fail(400,'Enter up to 30 grade definitions.');
   const seen=new Set();extra.gradeScale=b.gradeScale.map(row=>{
    if(!row || typeof row.grade!=='string' || !/^[A-Z][A-Z0-9+_-]{0,9}$/.test(row.grade) || seen.has(row.grade) || typeof row.points!=='number' || !Number.isFinite(row.points) || row.points<0 || row.points>10)fail(400,'Use unique grade letters and numeric points from 0 to 10.');
    seen.add(row.grade);const value={grade:row.grade,points:row.points};
    if(row.min!==undefined || row.max!==undefined){if(typeof row.min!=='number' || typeof row.max!=='number' || row.min<0 || row.max>100 || row.min>row.max || !Number.isFinite(row.min+row.max))fail(400,'Grade ranges must be between 0 and 100.');value.min=row.min;value.max=row.max;}return value;
   });
   const ranges=extra.gradeScale.filter(row=>row.min!==undefined).sort((a,b)=>a.min-b.min);for(let i=1;i<ranges.length;i++)if(ranges[i].min<=ranges[i-1].max)fail(400,'Grade mark ranges must not overlap.');
  }
  if(b.nonCreditGrades!==undefined){if(!Array.isArray(b.nonCreditGrades) || b.nonCreditGrades.length>20 || b.nonCreditGrades.some(v=>typeof v!=='string' || !/^[A-Z][A-Z0-9+_-]{0,9}$/.test(v)))fail(400,'Use valid non-credit grade letters.');extra.nonCreditGrades=[...new Set(b.nonCreditGrades)];}
  if(b.attendanceMinimum!==undefined && b.attendanceMinimum!==null){if(typeof b.attendanceMinimum!=='number' || !Number.isFinite(b.attendanceMinimum) || b.attendanceMinimum<0 || b.attendanceMinimum>100)fail(400,'Attendance minimum must be from 0 to 100.');extra.attendanceMinimum=b.attendanceMinimum;}
  if(b.firstTerm){if(!['Winter','Summer'].includes(b.firstTerm))fail(400,'Choose Winter or Summer for the first semester.');extra.firstTerm=b.firstTerm;}
  const id=b.id===undefined?null:validateId(b.id);
  if(id && !await BatchRule.exists({_id:id}))fail(404,'Academic rule not found.');
  let indexState;
  try{indexState=await migrateBatchRuleIndexes();}catch{fail(503,'Academic rule indexes need administrator review before a policy can be saved. Existing rules remain readable.');}
  let saved;
  try{
   saved=await BatchRule.findOneAndUpdate(id?{_id:id}:{batch,programmeKey,regulationKey,departmentKey,scopeVersion:2},{$set:{batch,programme,programmeKey,regulation,regulationKey,scopeVersion:2,departmentScope:b.departmentScope,department,departmentKey,factor:b.factor,offset:b.offset,sourceUrl:url,sourceClause,verifiedAt:new Date(),verifiedBy:req.user._id,...extra}},{upsert:!id,returnDocument:'after',runValidators:true});
  }catch(error){
   if(duplicateKey(error))fail(409,indexState.legacyIndexPresent?'The legacy batch/programme index blocks this additional scope. Ask the deployment administrator to run the documented index migration; existing rules were retained.':'An academic rule already exists for that exact scope. Edit the existing rule.');
   throw error;
  }
  if(!saved)fail(404,'Academic rule not found.');
  await Audit.create({actor:req.user._id,action:'academic-rule.save',target:saved.id,details:`${batch} ${programme} ${regulation} ${b.departmentScope==='all'?'all departments':department}`});res.json(present(saved));
 });
 router.delete('/academic-rules/:id',config.auth,async(req,res)=>{admin(req.user);requireAdminAction(req.user,'academics.rules','delete');const row=await BatchRule.findByIdAndDelete(validateId(req.params.id));if(!row)fail(404,'Academic rule not found.');await Audit.create({actor:req.user._id,action:'academic-rule.delete',target:row.id});res.json({deleted:true});});
}
