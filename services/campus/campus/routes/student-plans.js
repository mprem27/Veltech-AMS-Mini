import mongoose from 'mongoose';
import multer from 'multer';
import path from 'node:path';
import {campusRole} from '../policy.js';
import {hasAdminAction} from '../../../../shared/admin-access.mjs';
import {departmentKey,studentExamAudience,matchesPublicationAudience} from '../services/exam-audience.js';
import {fail,validateId} from '../security.js';
import {Audit} from '../models.js';

const schema=new mongoose.Schema({kind:{type:String,enum:['calendar','training'],required:true},title:String,department:String,semester:String,batch:String,regulation:String,notes:String,lastWorkingDay:String,resumeDate:String,status:{type:String,enum:['draft','published','archived'],default:'draft'},revision:{type:Number,default:1},milestones:[{_id:false,label:String,date:String,mode:{type:String,enum:['milestone','holiday'],default:'milestone'}}],sessions:[{_id:false,date:String,name:String,startTime:String,endTime:String,room:String,trainer:String,batch:String}],assignments:[{_id:false,studentId:String,name:String,department:String,batch:String,mentor:String,internalBatch:String,language:String,session:String}],createdBy:mongoose.Schema.Types.ObjectId,updatedBy:mongoose.Schema.Types.ObjectId},{timestamps:true});
schema.index({kind:1,status:1,department:1});
export const StudentPlan=mongoose.models.CampusStudentPlan || mongoose.model('CampusStudentPlan',schema);
export function canManagePlan(user,kind,action='view'){
 if(!user || user.isActive===false)return false;
 if(campusRole(user)==='admin')return hasAdminAction(user,kind==='training'?'placements':'calendar',action);
 return kind==='training'?campusRole(user)==='placement_officer':campusRole(user)==='department_coordinator' && !!user.department?.trim();
}
function staff(user,kind,action='view'){if(!['calendar','training'].includes(kind))fail(400,'Choose calendar or training.');if(!canManagePlan(user,kind,action))fail(403,'Your assigned role cannot perform this planning action.');return campusRole(user)==='department_coordinator'?{department:user.department}:{};}
const date=value=>typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value+'T12:00:00Z')) && new Date(value+'T12:00:00Z').toISOString().slice(0,10)===value;
const time=value=>typeof value==='string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
function text(value,max=250){if(value===undefined)value='';if(typeof value!=='string' || value.length>max || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value))fail(400,'A plan field is invalid or too long.');return value.trim();}
export function planInput(body,user){
 const keys=['kind','title','department','semester','batch','regulation','notes','lastWorkingDay','resumeDate','status','revision','milestones','sessions','assignments'];
 if(!body || typeof body!=='object' || Array.isArray(body) || Object.keys(body).some(k=>!keys.includes(k)))fail(400,'Use the supported planning fields.');
 staff(user,body.kind,body.revision?'update':'create');const out={kind:body.kind};
 for(const key of ['title','department','semester','batch','regulation','lastWorkingDay','resumeDate','notes'])out[key]=text(body[key],key==='notes'?5000:key==='title'?180:120);
 if(campusRole(user)==='department_coordinator'){if(out.department && departmentKey(out.department)!==departmentKey(user.department))fail(403,'Use your assigned department.');out.department=user.department.trim();}
 if(!out.title)fail(400,'Enter a plan title.');out.status=body.status || 'draft';if(!['draft','published'].includes(out.status))fail(400,'Save a draft or publish the reviewed plan.');
 for(const key of ['lastWorkingDay','resumeDate'])if(out[key] && !date(out[key]))fail(400,'Check the semester calendar dates.');
 if(!!out.lastWorkingDay!==!!out.resumeDate || out.lastWorkingDay && (out.resumeDate<=out.lastWorkingDay || Date.parse(out.resumeDate)-Date.parse(out.lastWorkingDay)>366*86400000))fail(400,'To pause regular classes, enter both the last instructional day and a later class-resumption date within one year.');
 const readRows=(key,max,fields)=>{const rows=body[key] || [];if(!Array.isArray(rows) || rows.length>max)fail(400,`Use at most ${max} ${key}.`);return rows.map(row=>{if(!row || typeof row!=='object' || Array.isArray(row) || Object.keys(row).some(k=>!fields.includes(k)))fail(400,`Check the ${key} columns.`);return Object.fromEntries(fields.map(k=>[k,text(row[k],k==='name'?180:250)]));});};
 out.milestones=readRows('milestones',200,['label','date','mode']);out.sessions=readRows('sessions',500,['date','name','startTime','endTime','room','trainer','batch']);out.assignments=readRows('assignments',2000,['studentId','name','department','batch','mentor','internalBatch','language','session']);
 for(const row of out.milestones){row.mode=row.mode || 'milestone';if(!['milestone','holiday'].includes(row.mode))fail(400,'Choose milestone or holiday for each calendar date.');}
 if(out.milestones.some(r=>!r.label || !date(r.date)))fail(400,'Every calendar milestone needs a label and a valid date.');
 if(out.sessions.some(r=>!r.name || !date(r.date) || !time(r.startTime) || !time(r.endTime) || r.endTime<=r.startTime))fail(400,'Every training class needs a name, date and explicit start/end times in IST.');
 const assigned=new Set();for(const row of out.assignments){row.studentId=row.studentId.replace(/\s/g,'').toUpperCase();if(/^\d{3,12}$/.test(row.studentId))row.studentId='VTU'+row.studentId;if(!/^VTU\d{3,12}$/.test(row.studentId) || assigned.has(row.studentId))fail(400,'Use one exact, distinct VTU identifier per training assignment. Names alone cannot grant access.');assigned.add(row.studentId);}
 if(out.kind==='calendar' && (out.sessions.length || out.assignments.length))fail(400,'Training assignments belong in a training plan.');
 if(out.kind==='training' && (out.lastWorkingDay || out.resumeDate))fail(400,'Set semester closures in a calendar plan.');
 if(out.status==='published' && !(out.milestones.length || out.sessions.length || out.assignments.length || out.lastWorkingDay))fail(400,'Add calendar dates or training records before publishing.');
 return out;
}
function view(row,{manage=false,assignment}={}){const {_id,__v,createdBy,updatedBy,assignments,...safe}=row;return {...safe,id:String(_id),...(manage?{assignments:assignments || []}:assignment?{assignment}:{}),assignmentCount:manage?assignments?.length || 0:undefined};}
export function studentPlanView(row,audience){
 if(!matchesPublicationAudience(row,audience))return null;
 const assignment=(row.assignments || []).find(r=>r.studentId===audience.vtuNumber);
 if(row.kind==='training' && row.assignments?.length && !assignment)return null;
 const result=view(row,{assignment});
 if(row.kind==='training' && assignment)result.sessions=(row.sessions || []).filter(r=>!r.batch || r.batch===assignment.batch || r.batch===assignment.internalBatch);
 return result;
}
export async function studentPlans(user,config){const audience=await studentExamAudience(user,config);return (await StudentPlan.find({status:'published'}).sort({updatedAt:-1}).limit(200).lean()).map(row=>studentPlanView(row,audience)).filter(Boolean);}
export function registerStudentPlans(router,config){
 const parser=multer({storage:multer.memoryStorage(),limits:{fileSize:40*1024*1024,files:1,fields:1,parts:2}}).single('file');
 router.get('/student-plans',config.auth,async(req,res)=>res.json({plans:await studentPlans(req.user,config)}));
 router.get('/student-plans/manage',config.auth,async(req,res)=>{const kind=req.query.kind,scope=staff(req.user,kind);const rows=await StudentPlan.find({kind,...scope}).sort({updatedAt:-1}).limit(200).lean();res.json({plans:rows.map(r=>view(r,{manage:true})),canCreate:canManagePlan(req.user,kind,'create'),canUpdate:canManagePlan(req.user,kind,'update'),canDelete:canManagePlan(req.user,kind,'delete')});});
 router.post('/student-plans/preview',config.auth,(req,res,next)=>{staff(req.user,req.query.kind,'create');parser(req,res,error=>{if(error){error.status=error.code==='LIMIT_FILE_SIZE'?413:400;error.message='Upload one document up to 40 MB.';}next(error);});},async(req,res)=>{if(!req.file)fail(400,'Choose a calendar or training file.');const parsed=await config.academic.internal('/campus/bridge/exams/planning-parse',{filename:path.basename(req.file.originalname).slice(0,180),contentBase64:req.file.buffer.toString('base64'),kind:req.query.kind});res.json(parsed);});
 router.post('/student-plans',config.auth,async(req,res)=>{const value=planInput(req.body,req.user);if(value.status==='published')staff(req.user,value.kind,'update');const row=await StudentPlan.create({...value,createdBy:req.user._id,updatedBy:req.user._id});await Audit.create({actor:req.user._id,action:'plan.create',target:row.id,details:value.kind});res.status(201).json({plan:view(row.toObject(),{manage:true})});});
 router.put('/student-plans/:id',config.auth,async(req,res)=>{const old=await StudentPlan.findById(validateId(req.params.id)).lean();if(!old)fail(404,'Plan not found.');const scope=staff(req.user,old.kind,'update');if(scope.department && departmentKey(old.department)!==departmentKey(scope.department))fail(404,'Plan not found in your department.');if(old.kind!==req.body.kind || old.status==='archived')fail(409,'Archived plans are read-only and plan types cannot change.');if(req.body.revision!==old.revision)fail(409,'This plan changed. Reload before saving.');const value=planInput(req.body,req.user);const row=await StudentPlan.findOneAndUpdate({_id:old._id,revision:old.revision},{$set:{...value,updatedBy:req.user._id},$inc:{revision:1}},{returnDocument:'after'});if(!row)fail(409,'Another staff member updated this plan. Reload it.');await Audit.create({actor:req.user._id,action:'plan.update',target:row.id});res.json({plan:view(row.toObject(),{manage:true})});});
 router.delete('/student-plans/:id',config.auth,async(req,res)=>{const old=await StudentPlan.findById(validateId(req.params.id));if(!old)fail(404,'Plan not found.');const scope=staff(req.user,old.kind,'delete');if(scope.department && departmentKey(old.department)!==departmentKey(scope.department))fail(404,'Plan not found in your department.');if(req.body?.revision!==old.revision)fail(409,'Reload this plan before deleting.');const row=await StudentPlan.findOneAndUpdate({_id:old._id,revision:old.revision},{$set:{status:'archived',updatedBy:req.user._id},$inc:{revision:1}},{returnDocument:'after'});if(!row)fail(409,'The plan changed. Reload it.');await Audit.create({actor:req.user._id,action:'plan.archive',target:row.id});res.json({archived:true});});
}
