import mongoose from 'mongoose';
import crypto from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import User from '../../models/User.js';
import Reel from '../../models/Reel.js';
import {CampusPost,Audit} from '../models.js';
import {fail} from '../security.js';
import {requireAdminAction} from './admin-access.js';
import {createNotification} from './notifications.js';
const {Schema}=mongoose,run=promisify(execFile);
let activeProbes=0;
const model=(name,schema)=>mongoose.models[name] || mongoose.model(name,schema);
export const CommunityPolicy=model('CampusCommunityPolicy',new Schema({key:{type:String,unique:true},postsEnabled:{type:Boolean,default:true},reelsEnabled:{type:Boolean,default:true},maxReelSeconds:{type:Number,default:90,min:15,max:180},updatedBy:Schema.Types.ObjectId},{timestamps:true}));
export const CommunityRestriction=model('CampusCommunityRestriction',new Schema({user:{type:Schema.Types.ObjectId,unique:true},postsBlocked:Boolean,reelsBlocked:Boolean,reason:String,updatedBy:Schema.Types.ObjectId},{timestamps:true}));
export const CommunitySubmission=model('CampusCommunitySubmission',new Schema({owner:{type:Schema.Types.ObjectId,ref:'User',index:true},kind:{type:String,enum:['post','reel']},operation:{type:String,enum:['create','edit'],default:'create'},target:Schema.Types.ObjectId,payload:{type:Schema.Types.Mixed,select:false},mediaIds:[Schema.Types.ObjectId],state:{type:String,enum:['pending','approving','approved','rejected'],default:'pending',index:true},reviewedBy:Schema.Types.ObjectId,reason:String,notificationPending:{type:Boolean,default:false},lease:String,leaseUntil:Date},{timestamps:true}));
export async function communityPolicy(){const row=await CommunityPolicy.findOne({key:'global'}).lean();return {postsEnabled:row?.postsEnabled!==false,reelsEnabled:row?.reelsEnabled!==false,maxReelSeconds:row?.maxReelSeconds || 90};}
export async function postingAllowed(user,kind){
 const policy=await communityPolicy();
 if(user?.role==='student'){
  const block=await CommunityRestriction.findOne({user:user._id}).lean();
  if(policy[kind==='reel'?'reelsEnabled':'postsEnabled']===false || block?.[kind==='reel'?'reelsBlocked':'postsBlocked'])fail(403,`Student ${kind==='reel'?'reel':'post'} publishing is paused. Contact campus support.`);
 }
 return policy;
}
export async function probeVideo(filename,config={}){
 if(config.videoProbe)return config.videoProbe(filename);
 if(activeProbes>=2)fail(503,'Video checking is busy. Please try uploading again shortly.');
 activeProbes++;
 try{
  const {stdout}=await run(process.env.CAMPUS_FFPROBE || 'ffprobe',['-v','error','-protocol_whitelist','file,pipe','-show_entries','format=duration:stream=codec_type,duration','-of','json',filename],{timeout:15000,maxBuffer:65536,windowsHide:true});
  const info=JSON.parse(stdout),video=(info.streams || []).filter(row=>row.codec_type==='video');
  const durations=[info.format?.duration,...video.map(row=>row.duration)].map(Number).filter(Number.isFinite);
  if(!video.length || !durations.length || Math.max(...durations)<=0)fail(400,'This video has no readable duration. Export it as a standard MP4 and try again.');
  return Math.max(...durations);
 }catch(error){if(error.status)throw error;if(error.code==='ENOENT')fail(503,'Video checking is unavailable. Ask the administrator to enable the video validator.');fail(400,'This video could not be checked. Export it as a standard MP4 and try again.');}
 finally{activeProbes--;}
}
function textAllowed(payload){
 const text=[payload.text,payload.caption,payload.overlayText,...(payload.hashtags || [])].filter(Boolean).join(' ').normalize('NFKC');
 if(/\b(?:porn(?:ography)?|xxx|nudes?|onlyfans|sex\s*tape|hardcore\s*sex)\b|\b18\s*\+(?!\w)/i.test(text))fail(422,'This content is not suitable for the campus community.');
}
export async function validatePublicationMedia(user,kind,payload){
 const policy=await postingAllowed(user,kind);textAllowed(payload);
 const {CampusMedia,mediaId}=await import('./media-store.js');
 const ids=[...new Set([payload.image,payload.video,payload.thumbnail,...(payload.images || [])].map(mediaId).filter(Boolean))];
 const assets=await CampusMedia.find({_id:{$in:ids},owner:user._id}).lean();
 if(assets.length!==ids.length)fail(403,'Attach only your own uploaded files.');
 for(const asset of assets.filter(row=>row.kind==='video')){
  if(!Number.isFinite(asset.durationSeconds) || asset.durationSeconds<=0)fail(409,'Re-upload this video so its duration can be checked.');
  if(asset.durationSeconds>policy.maxReelSeconds)fail(413,`Videos are limited to ${policy.maxReelSeconds} seconds.`);
 }
 return {assets,ids};
}
export async function reviewPublication(user,kind,payload,config,{editTarget,legacy=false}={}){
 if(editTarget && !legacy){
  const Model=kind==='reel'?Reel:CampusPost;
  const original=await Model.findOne({_id:editTarget,user:user._id,moderationLocked:{$ne:true},isArchived:{$ne:true}}).select('image images video thumbnail').lean();
  if(!original)fail(409,'The original content is no longer available for editing.');
  payload={...Object.fromEntries(['image','images','video','thumbnail'].filter(key=>original[key]).map(key=>[key,original[key]])),...payload};
 }
 const {assets,ids}=await validatePublicationMedia(user,kind,payload);
 // This hook is a trusted server/operator integration, never a request flag.
 // No classifier is pretended when it is absent: student content is quarantined.
 const verdict=config.reviewPublication?await config.reviewPublication({user,kind,payload,assets}):null;
 if(verdict?.decision==='rejected')fail(422,'This content was rejected by campus content screening.');
 if(user.role!=='student' || verdict?.decision==='approved')return null;
 if(legacy)fail(409,'This older post cannot be edited through campus review. Create a new post for review instead.');
 if(await CommunitySubmission.countDocuments({owner:user._id,state:{$in:['pending','approving']}})>=10)fail(429,'You have ten submissions awaiting review. Wait for campus review before adding more.');
 const row=await CommunitySubmission.create({owner:user._id,kind,operation:editTarget?'edit':'create',target:editTarget || new mongoose.Types.ObjectId(),payload,mediaIds:ids});
 return {pendingReview:true,id:String(row._id),message:'Submitted for campus review. It will be visible only after approval.'};
}
export async function deliverReviewNotifications(owner){
 const rows=await CommunitySubmission.find({owner,notificationPending:true,state:{$in:['approved','rejected']}}).limit(20);
 for(const row of rows){
  await createNotification({toUser:row.owner,fromUser:row.reviewedBy,eventKey:'community-review:'+row.id,type:'moderation',title:row.state==='approved'?'Your community submission was approved':'Your community submission needs changes',message:row.reason || (row.state==='approved'?'Your content is now available in Community.':'Your submission was not published.'),link:'/community',category:'community'});
  await CommunitySubmission.updateOne({_id:row._id,state:row.state,notificationPending:true},{$set:{notificationPending:false}},{timestamps:false});
 }
}
export function registerCommunityReview(router,config){
 router.get('/community/publishing-policy',config.auth,async(req,res)=>{const policy=await communityPolicy(),block=await CommunityRestriction.findOne({user:req.user._id}).lean();res.json({...policy,postsBlocked:!!block?.postsBlocked,reelsBlocked:!!block?.reelsBlocked,reviewRequired:req.user.role==='student'});});
 router.get('/community/submissions',config.auth,async(req,res)=>res.json({items:await CommunitySubmission.find({owner:req.user._id}).sort({createdAt:-1}).limit(50).select('kind state reason createdAt updatedAt').lean()}));
 router.get('/admin/community-policy',config.auth,async(req,res)=>{requireAdminAction(req.user,'moderation','view');res.json(await communityPolicy());});
 router.put('/admin/community-policy',config.auth,async(req,res)=>{
  requireAdminAction(req.user,'moderation','update');const b=req.body || {};
  if(typeof b.postsEnabled!=='boolean' || typeof b.reelsEnabled!=='boolean' || !Number.isInteger(b.maxReelSeconds) || b.maxReelSeconds<15 || b.maxReelSeconds>180)fail(400,'Choose posting switches and a duration between 15 and 180 seconds.');
  await CommunityPolicy.findOneAndUpdate({key:'global'},{$set:{postsEnabled:b.postsEnabled,reelsEnabled:b.reelsEnabled,maxReelSeconds:b.maxReelSeconds,updatedBy:req.user._id}},{upsert:true});
  await Audit.create({actor:req.user._id,action:'community.policy',details:JSON.stringify(b)});res.json(await communityPolicy());
 });
 router.get('/admin/community-students/:id',config.auth,async(req,res)=>{
  requireAdminAction(req.user,'moderation','view');const key=String(req.params.id).toLowerCase();if(!/^[a-z0-9_.-]{3,50}$/.test(key))fail(400,'Enter a student username or VTU.');
  const user=await User.findOne({role:'student',$or:[...(mongoose.isValidObjectId(key)?[{_id:key}]:[]),{username:key},{portalPrincipal:key},{portalPrincipal:key.toUpperCase()}]}).select('name username');if(!user)fail(404,'Student not found.');
  const rule=await CommunityRestriction.findOne({user:user._id}).lean();res.json({id:user.id,name:user.name,username:user.username,postsBlocked:!!rule?.postsBlocked,reelsBlocked:!!rule?.reelsBlocked,reason:rule?.reason || ''});
 });
 router.put('/admin/community-students/:id',config.auth,async(req,res)=>{
  requireAdminAction(req.user,'moderation','update');if(!mongoose.isValidObjectId(req.params.id))fail(400,'Choose a student.');
  const student=await User.findOne({_id:req.params.id,role:'student'});if(!student)fail(404,'Student not found.');
  const b=req.body || {};if(typeof b.postsBlocked!=='boolean' || typeof b.reelsBlocked!=='boolean' || typeof b.reason!=='string' || b.reason.length>500)fail(400,'Choose the student posting restrictions and a short reason.');
  await CommunityRestriction.findOneAndUpdate({user:student._id},{$set:{postsBlocked:b.postsBlocked,reelsBlocked:b.reelsBlocked,reason:b.reason.trim(),updatedBy:req.user._id}},{upsert:true});
  await Audit.create({actor:req.user._id,action:'community.student-restriction',target:student.id,details:JSON.stringify(b)});res.json({updated:true});
 });
 router.get('/admin/community-submissions',config.auth,async(req,res)=>{
  requireAdminAction(req.user,'moderation','view');const state=['pending','approved','rejected'].includes(req.query.state)?req.query.state:'pending';
  const rows=await CommunitySubmission.find(state==='pending'?{state:{$in:['pending','approving']}}:{state}).select('+payload').sort({createdAt:1}).limit(100).populate('owner','name username');res.json({items:rows});
 });
 router.post('/admin/community-submissions/:id/:action',config.auth,async(req,res)=>{
  requireAdminAction(req.user,'moderation','update');if(!mongoose.isValidObjectId(req.params.id) || !['approve','reject'].includes(req.params.action))fail(400,'Choose a review action.');
  const reason=typeof req.body?.reason==='string'?req.body.reason.trim().slice(0,500):'';if(req.params.action==='reject' && reason.length<8)fail(400,'Explain why this content is unsuitable.');
  // An in-flight reviewer is never automatically replaced on a wall-clock timeout.
  // A slow worker must not publish after a second worker has rejected its item.
  const lease=crypto.randomBytes(16).toString('hex'),now=new Date();
  const row=await CommunitySubmission.findOneAndUpdate({_id:req.params.id,state:'pending'},{$set:{state:'approving',lease,leaseUntil:new Date(+now+60000)}},{returnDocument:'after'}).select('+payload');
  if(!row)fail(409,'This submission was already reviewed or is being reviewed.');
  const fence={_id:row._id,state:'approving',lease};
  try{
   const Model=row.kind==='reel'?Reel:CampusPost;
   const applied=await Model.exists({_id:row.target,user:row.owner,reviewSubmissionId:row._id});
   if(applied && req.params.action==='reject')fail(409,'This submission has already been published. Complete approval, then remove it with moderation if needed.');
   if(req.params.action==='approve'){
    const owner=await User.findOne({_id:row.owner,isActive:{$ne:false}});if(!owner)fail(409,'The author account is no longer active.');
    if(!applied){
     await validatePublicationMedia(owner,row.kind,row.payload);
     if(row.operation==='edit'){
      const result=await Model.updateOne({_id:row.target,user:row.owner,moderationLocked:{$ne:true},isArchived:{$ne:true}},{$set:{...row.payload,reviewSubmissionId:row._id}},{runValidators:true});if(!result.matchedCount)fail(409,'The original content is no longer available for editing.');
     }else await Model.create({_id:row.target,...row.payload,user:row.owner,reviewSubmissionId:row._id});
    }
   }
   await CommunitySubmission.updateOne(fence,{$set:{state:req.params.action==='approve'?'approved':'rejected',reviewedBy:req.user._id,reason,notificationPending:true},$unset:{lease:1,leaseUntil:1}});
   await Audit.create({actor:req.user._id,action:'community.review.'+req.params.action,target:row.id,details:reason});
   // The durable flag is retried when the owner checks their notification inbox.
   await deliverReviewNotifications(row.owner).catch(()=>{});
   res.json({reviewed:true,state:req.params.action==='approve'?'approved':'rejected'});
  }catch(error){await CommunitySubmission.updateOne(fence,{$set:{state:'pending'},$unset:{lease:1,leaseUntil:1}});throw error;}
 });
}
