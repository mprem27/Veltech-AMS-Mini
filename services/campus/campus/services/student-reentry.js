import crypto from 'node:crypto';
import mongoose from 'mongoose';
import User from '../../models/User.js';
import {Audit} from '../models.js';
import {fail,duplicateKey} from '../security.js';
import {hasAdminAction} from '../../../../shared/admin-access.mjs';
import {sameDepartment,departmentQuery} from '../../../../shared/publishing-directory.mjs';

const schema=new mongoose.Schema({
 principalKey:{type:String,unique:true,required:true,select:false},
 state:{type:String,enum:['cleanup_pending','awaiting_verification','pending','approved','rejected','active'],required:true},
 generation:{type:Number,default:0},cleanupVerified:{type:Boolean,default:false},mode:{type:String,enum:['deleted','deactivated']},
 targetUser:mongoose.Schema.Types.ObjectId,principal:String,name:String,department:String,
 academicId:String,sourceNode:String,requestCount:{type:Number,default:0},requestedAt:Date,lastRequestedAt:Date,
 reviewedBy:mongoose.Schema.Types.ObjectId,reviewedAt:Date,note:{type:String,maxlength:500}
},{timestamps:true});
schema.index({state:1,requestedAt:-1});
export const StudentReentry=mongoose.models.CampusStudentReentry || mongoose.model('CampusStudentReentry',schema);
const verifiedStudent=user=>user?.role==='student' && user.portalPrincipalVerifiedAt && /^vtu[0-9]{3,12}$/i.test(user.portalPrincipal || '');
function principalKey(principal,config){
 if(!/^[a-f0-9]{64}$/i.test(config.linkKey || ''))fail(503,'The account approval service is not configured. Contact the administrator.');
 return crypto.createHmac('sha256',config.linkKey).update('student-reentry:'+principal.trim().toLowerCase()).digest('hex');
}
export const canReviewStudentReentry=user=>!!user && user.isActive!==false &&
 (hasAdminAction(user,'accounts','update') || user.role==='faculty' && user.canReviewStudentReentry===true && !!user.department?.trim());
const inScope=(actor,row)=>hasAdminAction(actor,'accounts','update') || sameDepartment(actor.department,row.department);

// Permanent deletion keeps an opaque re-entry marker, not the erased profile,
// password, university principal or academic records. Fresh AMS proof is needed
// before any identifiable approval request may be submitted again.
export async function markStudentRemoval(target,config,{permanent=false}={}){
 if(!verifiedStudent(target))return null;
 await StudentReentry.init();
 const key=principalKey(target.portalPrincipal,config);
 const update={$set:{state:permanent?'cleanup_pending':'awaiting_verification',mode:permanent?'deleted':'deactivated',targetUser:target._id},
  $inc:{generation:1},$unset:{cleanupVerified:1,principal:1,name:1,department:1,academicId:1,sourceNode:1,reviewedBy:1,reviewedAt:1,note:1,requestedAt:1,lastRequestedAt:1}};
 let row;
 try{row=await StudentReentry.findOneAndUpdate({principalKey:key},update,{upsert:true,returnDocument:'after'});}
 catch(error){if(!duplicateKey(error))throw error;row=await StudentReentry.findOneAndUpdate({principalKey:key},update,{returnDocument:'after'});}
 return {id:row.id,generation:row.generation};
}
export async function verifyStudentCleanup(marker){
 if(marker)await StudentReentry.updateOne({_id:marker.id,generation:marker.generation,state:'cleanup_pending'},{$set:{cleanupVerified:true}});
}
export async function finishStudentRemoval(marker){
 if(marker)await StudentReentry.updateOne({_id:marker.id,generation:marker.generation,state:'cleanup_pending'},{$set:{state:'awaiting_verification'}});
}
export async function acknowledgeStudentActivation(user,config){
 if(!verifiedStudent(user))return;
 await StudentReentry.updateOne({principalKey:principalKey(user.portalPrincipal,config),targetUser:user._id,state:{$ne:'cleanup_pending'}},
  {$set:{state:'active'},$unset:{principal:1,name:1,department:1,note:1}});
}

export async function checkStudentReentry(result,config){
 const principal=String(result.portalPrincipal || '').trim().toLowerCase();
 if(!/^vtu[0-9]{3,12}$/.test(principal))return null;
 await StudentReentry.init();
 const key=principalKey(principal,config);
 let existing=await User.findOne({portalPrincipal:principal}).select('+permanentDeletionPending');
 let row=await StudentReentry.findOne({principalKey:key});
 if(!row && existing?.isActive===false && verifiedStudent(existing)){
  if(existing.permanentDeletionPending)fail(409,'Account deletion is still being completed. Ask the administrator to finish or retry deletion.');
  await markStudentRemoval(existing,config);row=await StudentReentry.findOne({principalKey:key});
 }
 if(!row || row.state==='active' && existing && existing.isActive!==false)return null;
 if(row.state==='cleanup_pending' && row.cleanupVerified===true && !existing){
  await finishStudentRemoval({id:row.id,generation:row.generation});
  row=await StudentReentry.findById(row._id);
 }
 if(row.state==='cleanup_pending' || existing?.permanentDeletionPending)fail(409,'Account deletion is still being completed. Ask the administrator to finish or retry deletion.');
 if(existing && (!verifiedStudent(existing) || existing.portalAcademicId!==result.user.id))fail(409,'Your account needs staff assistance before it can be restored. No academic workspace was merged.');
 if(row.state==='approved' && row.academicId===result.user.id){
  if(existing?.isActive===false){
   const changed=await User.updateOne({_id:existing._id,isActive:false,role:'student',portalAcademicId:result.user.id,permanentDeletionPending:{$ne:true}},{$set:{isActive:true,campusRole:'student'}});
   if(!changed.modifiedCount)fail(409,'The account changed during approval. Sign in again.');
  }
  return {approved:true,id:row.id,generation:row.generation,academicId:row.academicId};
 }
 // Each request is based on a just-completed AMS authentication, never email,
 // a caller-supplied profile, an outage verifier or an old application session.
 if(row.state==='rejected' && row.lastRequestedAt && Date.now()-row.lastRequestedAt.getTime()<60000)
  return {approvalRequired:true,approvalStatus:'rejected',message:'Your access request was declined. Contact your department or request access again shortly.'};
 const department=String(result.profile?.department || result.profile?.branch || '').trim().slice(0,120);
 const changed=await StudentReentry.findOneAndUpdate({_id:row._id,generation:row.generation,state:row.state},
  {$set:{state:'pending',principal,name:String(result.user.name || 'Student').slice(0,120),department,academicId:result.user.id,sourceNode:result.sourceNode || '',requestedAt:row.state==='pending'?row.requestedAt:new Date(),lastRequestedAt:new Date()},
   $inc:{requestCount:1},$unset:{reviewedBy:1,reviewedAt:1,note:1}},{returnDocument:'after'});
 if(!changed)fail(409,'The account changed while requesting access. Sign in again.');
 return {approvalRequired:true,approvalStatus:'pending',message:'Your verified access request is waiting for an administrator or an assigned faculty reviewer. Sign in again after approval.'};
}
export async function consumeStudentReentry(grant,user){
 if(!grant?.approved)return;
 const changed=await StudentReentry.updateOne({_id:grant.id,generation:grant.generation,state:'approved',academicId:grant.academicId},
  {$set:{state:'active',targetUser:user._id},$unset:{principal:1,name:1,department:1,note:1}});
 if(!changed.modifiedCount){
  const current=await StudentReentry.findById(grant.id);
  if(current?.state!=='active' || current.generation!==grant.generation || String(current.targetUser)!==String(user._id))fail(409,'The account approval changed. Sign in again.');
 }
}
export function registerStudentReentry(router,config){
 router.get('/management/student-reentry',config.auth,async(req,res)=>{
  if(!canReviewStudentReentry(req.user))fail(403,'Assigned student access-review permission is required.');
  const state=['pending','approved','rejected'].includes(req.query.state)?req.query.state:'pending';
  const scope=hasAdminAction(req.user,'accounts','update')?{}:{department:departmentQuery(req.user.department)};
  const rows=await StudentReentry.find({state,...scope}).sort({requestedAt:-1}).limit(200).lean();
  res.set('Cache-Control','private, no-store').json({requests:rows.filter(row=>inScope(req.user,row)).map(row=>({id:String(row._id),name:row.name || 'Student',principal:row.principal || '',department:row.department || '',state:row.state,requestedAt:row.requestedAt,requestCount:row.requestCount,note:row.note || ''}))});
 });
 router.post('/management/student-reentry/:id/decision',config.auth,async(req,res)=>{
  if(!canReviewStudentReentry(req.user))fail(403,'Assigned student access-review permission is required.');
  if(!/^[a-f0-9]{24}$/i.test(req.params.id))fail(400,'Choose a valid access request.');
  const {decision,note=''}=req.body || {};
  if(!['approve','reject'].includes(decision) || typeof note!=='string' || note.length>500)fail(400,'Choose approve or reject and a note within 500 characters.');
  const row=await StudentReentry.findById(req.params.id);if(!row)fail(404,'Access request not found.');
  if(!inScope(req.user,row))fail(403,'Review only access requests from your assigned department.');
  const changed=await StudentReentry.findOneAndUpdate({_id:row._id,generation:row.generation,state:'pending'},{$set:{state:decision==='approve'?'approved':'rejected',reviewedAt:new Date(),reviewedBy:req.user._id,note:note.trim()}},{returnDocument:'after'});
  if(!changed)fail(409,'This access request has already changed. Refresh the list.');
  await Audit.create({actor:req.user._id,action:'student-reentry.'+decision,target:row.id,details:'Verified student access request reviewed.'});
  res.json({id:row.id,state:changed.state});
 });
}
