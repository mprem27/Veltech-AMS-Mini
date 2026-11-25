import {defaultModerationThresholds,checkedThresholds} from '../../../../shared/moderation-policy.mjs';
import {publishSubmission,submissionApplied} from './moderation-publication.js';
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
export const CommunityPolicy=model('CampusCommunityPolicy',new Schema({key:{type:String,unique:true},communityEnabled:{type:Boolean,default:true},screeningEnabled:{type:Boolean,default:true},postsEnabled:{type:Boolean,default:true},reelsEnabled:{type:Boolean,default:true},maxReelSeconds:{type:Number,default:90,min:15,max:180},thresholds:{type:Schema.Types.Mixed,default:()=>structuredClone(defaultModerationThresholds)},autoReject:{type:Boolean,default:false},updatedBy:Schema.Types.ObjectId},{timestamps:true}));
export const CommunityRestriction=model('CampusCommunityRestriction',new Schema({user:{type:Schema.Types.ObjectId,unique:true},postsBlocked:Boolean,reelsBlocked:Boolean,reason:String,updatedBy:Schema.Types.ObjectId},{timestamps:true}));
export const CommunitySubmission=model('CampusCommunitySubmission',new Schema({owner:{type:Schema.Types.ObjectId,ref:'User',index:true},kind:{type:String,enum:['post','reel','comment','asset','story']},operation:{type:String,enum:['create','edit'],default:'create'},target:Schema.Types.ObjectId,payload:{type:Schema.Types.Mixed,select:false},mediaIds:[Schema.Types.ObjectId],state:{type:String,enum:['pending','approving','approved','rejected'],default:'pending',index:true},reviewedBy:Schema.Types.ObjectId,reason:String,notificationPending:{type:Boolean,default:false},withdrawnAt:Date,scanState:{type:String,default:'legacy'},scanAttempts:{type:Number,default:0},scanNextAt:Date,scanLease:String,scanLeaseUntil:Date,moderationDetails:{type:Schema.Types.Mixed,select:false},reviewReady:{type:Boolean,default:true},restricted:{type:Boolean,default:false},appeal:{type:Schema.Types.Mixed},lease:String,leaseUntil:Date},{timestamps:true}));
CommunitySubmission.schema.index({state:1,scanState:1,scanNextAt:1});
CommunitySubmission.schema.index({state:1,kind:1,scanState:1});
CommunitySubmission.schema.index({owner:1,kind:1,state:1});
export async function communityPolicy(){const row=await CommunityPolicy.findOne({key:'global'}).lean();return {communityEnabled:row?.communityEnabled!==false,screeningEnabled:row?.screeningEnabled!==false,storiesRequireReview:false,postsEnabled:row?.postsEnabled!==false,reelsEnabled:row?.reelsEnabled!==false,maxReelSeconds:row?.maxReelSeconds || 90,thresholds:row?.thresholds || structuredClone(defaultModerationThresholds),autoReject:row?.autoReject===true};}
export async function postingAllowed(user,kind){
 const policy=await communityPolicy();
 if(!policy.communityEnabled && ['post','reel','story','comment'].includes(kind))fail(503,'Community is paused by campus administration.');
 if(user?.role==='student' && !['asset','comment'].includes(kind)){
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
export async function validatePublicationMedia(user,kind,payload){
 const policy=await postingAllowed(user,kind);
 const {CampusMedia,mediaId}=await import('./media-store.js');
 const ids=[...new Set([payload.image,payload.video,payload.media,payload.thumbnail,...(payload.images || [])].map(mediaId).filter(Boolean))];
 const assets=await CampusMedia.find({_id:{$in:ids},owner:user._id}).lean();
 if(assets.length!==ids.length)fail(403,'Attach only your own uploaded files.');
 for(const asset of assets.filter(row=>row.kind==='video')){
  if(!Number.isFinite(asset.durationSeconds) || asset.durationSeconds<=0)fail(409,'Re-upload this video so its duration can be checked.');
  if(asset.durationSeconds>policy.maxReelSeconds)fail(413,`Videos are limited to ${policy.maxReelSeconds} seconds.`);
 }
 return {assets,ids,policy};
}
export async function approveDirectMedia(user,assets,ids){
 const {CampusMedia}=await import('./media-store.js');
 if(assets.some(item=>item.moderationRestricted)||await CommunitySubmission.exists({mediaIds:{$in:ids},restricted:true,state:{$in:['pending','approving','rejected']}}))throw Object.assign(new Error('This file is restricted and cannot be published.'),{status:403,restrictedMedia:true});
 if(ids.length)await CampusMedia.updateMany({_id:{$in:ids},owner:user._id,moderationRestricted:{$ne:true}},{$set:{screeningState:'approved',screenedAt:new Date()}});
}
export async function reviewPublication(user,kind,payload,config,{editTarget,legacy=false,targetId}={}){
 if(editTarget && !legacy){
  const Model=kind==='reel'?Reel:CampusPost;
  const original=await Model.findOne({_id:editTarget,user:user._id,moderationLocked:{$ne:true},isArchived:{$ne:true}}).select('image images video thumbnail').lean();
  if(!original)fail(409,'The original content is no longer available for editing.');
  payload={...Object.fromEntries(['image','images','video','thumbnail'].filter(key=>original[key]).map(key=>[key,original[key]])),...payload};
 }
 const {assets,ids,policy}=await validatePublicationMedia(user,kind,payload);
 // Stories are immediate. Only the persisted admin policy can disable post/reel screening.
 if(kind==='story' || policy.screeningEnabled===false){await approveDirectMedia(user,assets,ids);return null;}
 // An explicit server-constructor hook remains available for trusted integration tests.
 const verdict=config.reviewPublication?await config.reviewPublication({user,kind,payload,assets}):null;
 if(verdict?.decision==='rejected')fail(422,'This content was rejected by campus content screening.');
 if(verdict?.decision==='approved')return null;
 // Missing model configuration is a private failed check, not proof of bad content.
 if(legacy)fail(409,'This older post cannot be edited through campus review. Create a new post for review instead.');
 if(await CommunitySubmission.countDocuments({owner:user._id,kind:{$ne:'asset'},state:{$in:['pending','approving']}})>=20)fail(429,'You have twenty submissions being checked. Wait for checking to finish before adding more.');
 const configured=!!config.moderationUrl && typeof config.moderationKey==='string' && config.moderationKey.length>=32;
 const restricted=assets.some(item=>item.moderationRestricted);
 const row=await CommunitySubmission.create({restricted,owner:user._id,kind,operation:editTarget?'edit':'create',target:targetId || editTarget || new mongoose.Types.ObjectId(),payload,mediaIds:ids,scanState:restricted?'complete':configured?'queued':'failed',scanNextAt:new Date(),reviewReady:restricted,moderationDetails:restricted?{flags:['child_safety_concern']}:configured?undefined:{flags:['screening_not_configured']}});
 return {pendingReview:true,id:String(row._id),status:restricted?'review':configured?'checking':'failed',message:restricted?'This content needs campus review.':configured?'Your content is being checked before publishing.':'Your submission is saved privately. Content checking will retry automatically when the service is ready.'};
}
export async function queueComment(user,payload,config,{editTarget}={}){
 const verdict=config.reviewPublication?await config.reviewPublication({user,kind:'comment',payload,assets:[]}):null;
 if(verdict?.decision==='approved')return null;
 if(verdict?.decision==='rejected')fail(422,'This comment was rejected by campus screening.');
 if(await CommunitySubmission.countDocuments({owner:user._id,kind:'comment',state:{$in:['pending','approving']}})>=20)fail(429,'Wait for your earlier comments to finish checking.');
 const configured=!!config.moderationUrl && typeof config.moderationKey==='string' && config.moderationKey.length>=32;
 const row=await CommunitySubmission.create({owner:user._id,kind:'comment',operation:editTarget?'edit':'create',target:editTarget || new mongoose.Types.ObjectId(),payload,mediaIds:[],scanState:configured?'queued':'failed',scanNextAt:new Date(),reviewReady:!configured});
 return {pendingReview:true,id:row.id,status:configured?'checking':'review',message:configured?'Your comment is being checked before publishing.':'Your comment is under review.'};
}
export const submissionStatus=row=>row.state==='approved'?'published':row.state==='rejected'?'rejected':row.state==='approving'?'publishing':row.scanState==='queued' || row.scanState==='processing'?'checking':row.scanState==='failed'?'failed':'review';
export async function finalizeSubmission(row,actor,{approve=true,reason=''}={}){
 const fence={_id:row._id,state:'approving',lease:row.lease};
 try{
  if(!approve && row.kind==='asset'){const {CampusMedia}=await import('./media-store.js');await CampusMedia.updateOne({_id:row.target,owner:row.owner},{$set:{screeningState:'rejected'}});}
  let removed=false;
  if(approve){
   const owner=await User.findOne({_id:row.owner,isActive:{$ne:false}});if(!owner)fail(409,'The author account is no longer active.');
   const {assets,ids}=await validatePublicationMedia(owner,row.kind,row.payload);if(!actor)await approveDirectMedia(owner,assets,ids);removed=(await publishSubmission(row,owner))?.removed===true;
  }
  await CommunitySubmission.updateOne(fence,{$set:{state:approve?'approved':'rejected',reviewedBy:actor?._id,reason,notificationPending:!removed && !['asset','comment'].includes(row.kind),...(row.appeal?.status==='open'?{'appeal.status':'resolved'}:{})},$unset:{lease:1,leaseUntil:1}});
  await Audit.create({actor:actor?._id,action:actor?'community.review.'+(approve?'approve':'reject'):'community.scan.'+(approve?'approve':'reject'),target:row.id,details:reason});
  await deliverReviewNotifications(row.owner).catch(()=>{});
  return {reviewed:true,state:approve?'approved':'rejected'};
 }catch(error){await CommunitySubmission.updateOne(fence,{$set:{state:'pending',reviewReady:!!actor||!!error.restrictedMedia,...(actor?{}:error.restrictedMedia?{scanState:'complete',restricted:true,'moderationDetails.flags':['child_safety_concern']}:{scanState:'failed','moderationDetails.flags':['publication_failed'],'moderationDetails.errorCode':'publication_failed'})},$unset:{lease:1,leaseUntil:1}});throw error;}
}

export async function deliverReviewNotifications(owner){
 const rows=await CommunitySubmission.find({owner,notificationPending:true,state:{$in:['approved','rejected']}}).limit(20);
 for(const row of rows){
  await createNotification({toUser:row.owner,fromUser:row.reviewedBy,eventKey:'community-review:'+row.id,type:'moderation',title:row.state==='approved'?'Your community submission was approved':'Your community submission needs changes',message:row.reason || (row.state==='approved'?'Your content is now available in Community.':'Your submission was not published.'),link:'/community',category:'community'});
  await CommunitySubmission.updateOne({_id:row._id,state:row.state,notificationPending:true},{$set:{notificationPending:false}},{timestamps:false});
 }
}
export function registerCommunityReview(router,config){
 router.get('/community/publishing-policy',config.auth,async(req,res)=>{const policy=await communityPolicy(),block=await CommunityRestriction.findOne({user:req.user._id}).lean();res.json({...policy,postsBlocked:!!block?.postsBlocked,reelsBlocked:!!block?.reelsBlocked,reviewRequired:policy.screeningEnabled,automaticChecking:policy.screeningEnabled && !!config.moderationUrl && typeof config.moderationKey==='string' && config.moderationKey.length>=32});});
 router.get('/community/submissions',config.auth,async(req,res)=>{const rows=await CommunitySubmission.find({owner:req.user._id,kind:{$ne:'asset'}}).sort({createdAt:-1}).limit(50).select('kind state scanState reason appeal createdAt updatedAt').lean();res.json({items:rows.map(row=>({...row,status:submissionStatus(row)}))});});
 router.get('/community/submissions/:id',config.auth,async(req,res)=>{if(!mongoose.isValidObjectId(req.params.id))fail(404,'Submission not found.');const row=await CommunitySubmission.findOne({_id:req.params.id,owner:req.user._id}).select('kind state scanState reason appeal createdAt updatedAt').lean();if(!row)fail(404,'Submission not found.');res.json({...row,status:submissionStatus(row)});});
 router.post('/community/submissions/:id/appeal',config.auth,async(req,res)=>{if(!mongoose.isValidObjectId(req.params.id))fail(404,'Submission not found.');const reason=req.body?.reason;if(typeof reason!=='string' || reason.trim().length<10 || reason.length>1000)fail(400,'Explain your appeal in 10 to 1,000 characters.');const row=await CommunitySubmission.findOneAndUpdate({_id:req.params.id,owner:req.user._id,state:'rejected','appeal.status':{$ne:'open'}},{$set:{state:'pending',reviewReady:true,appeal:{status:'open',reason:reason.trim(),createdAt:new Date()}}},{returnDocument:'after'});if(!row)fail(409,'This submission cannot be appealed right now.');await Audit.create({actor:req.user._id,action:'community.appeal',target:row.id});res.json({received:true,status:'review'});});
 router.put('/admin/moderation-policy',config.auth,async(req,res)=>{requireAdminAction(req.user,'moderation','update');let thresholds;try{thresholds=checkedThresholds(req.body?.thresholds);}catch(e){fail(400,e.message);}if(typeof req.body?.autoReject!=='boolean')fail(400,'Choose the automatic rejection setting.');if(req.body.screeningEnabled!==undefined&&typeof req.body.screeningEnabled!=='boolean')fail(400,'Choose the screening switch.');await CommunityPolicy.findOneAndUpdate({key:'global'},{$set:{thresholds,autoReject:req.body.autoReject,...(req.body.screeningEnabled!==undefined?{screeningEnabled:req.body.screeningEnabled}:{}),updatedBy:req.user._id}},{upsert:true});await Audit.create({actor:req.user._id,action:'community.screening-policy',details:JSON.stringify({screeningEnabled:req.body.screeningEnabled,autoReject:req.body.autoReject})});res.json(await communityPolicy());});

 router.get('/admin/community-policy',config.auth,async(req,res)=>{requireAdminAction(req.user,'moderation','view');res.json(await communityPolicy());});
 router.put('/admin/community-policy',config.auth,async(req,res)=>{
  requireAdminAction(req.user,'moderation','update');const b=req.body || {};
  if(typeof b.postsEnabled!=='boolean' || typeof b.reelsEnabled!=='boolean' || !Number.isInteger(b.maxReelSeconds) || b.maxReelSeconds<15 || b.maxReelSeconds>180)fail(400,'Choose posting switches and a duration between 15 and 180 seconds.');
  if(b.communityEnabled!==undefined && typeof b.communityEnabled!=='boolean')fail(400,'Choose an availability setting.');
  await CommunityPolicy.findOneAndUpdate({key:'global'},{$set:{...(b.communityEnabled===undefined?{}:{communityEnabled:b.communityEnabled}),postsEnabled:b.postsEnabled,reelsEnabled:b.reelsEnabled,maxReelSeconds:b.maxReelSeconds,updatedBy:req.user._id}},{upsert:true});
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
  requireAdminAction(req.user,'moderation','view');const state=['pending','approved','rejected','checking','failed','appeals','restricted'].includes(req.query.state)?req.query.state:'pending';
  const query=state==='pending'?{state:{$in:['pending','approving']},reviewReady:{$ne:false}}:state==='checking'?{state:{$in:['pending','approving']},reviewReady:false}:state==='failed'?{state:'pending',scanState:'failed'}:state==='appeals'?{'appeal.status':'open'}:state==='restricted'?{restricted:true}:{state};
  if(state==='restricted')requireAdminAction(req.user,'moderation.sensitive','view');else query.restricted={$ne:true};
  const rows=await CommunitySubmission.find(query).select('+payload +moderationDetails').sort({createdAt:1}).limit(100).populate('owner','name username');res.json({items:rows});
 });
 for(const [scope,base] of [['community','/community/submissions'],['admin','/admin/community-submissions']])router.post(base+'/:id/retry',config.auth,async(req,res)=>{
  if(scope==='admin')requireAdminAction(req.user,'moderation','update');if(!mongoose.isValidObjectId(req.params.id))fail(404,'Submission not found.');const policy=await communityPolicy();if(policy.screeningEnabled!==false&&(!config.moderationUrl||typeof config.moderationKey!=='string'||config.moderationKey.length<32))fail(503,'Content checking is unavailable. Your saved submission stays private. Contact campus support.');
  const row=await CommunitySubmission.findOneAndUpdate({_id:req.params.id,...(scope==='community'?{owner:req.user._id}:{}),state:'pending',scanState:'failed',restricted:{$ne:true}},{$set:{scanState:'queued',scanAttempts:0,scanNextAt:new Date(),reviewReady:false}},{returnDocument:'after'});
  if(!row)fail(409,'This failed check cannot be retried now.');await Audit.create({actor:req.user._id,action:'community.scan.retry-requested',target:row.id});res.json({queued:true,status:'checking'});
 });
 router.post('/admin/community-submissions/:id/:action',config.auth,async(req,res)=>{
  requireAdminAction(req.user,'moderation','update');if(!mongoose.isValidObjectId(req.params.id) || !['approve','reject'].includes(req.params.action))fail(400,'Choose a review action.');
  const reason=typeof req.body?.reason==='string'?req.body.reason.trim().slice(0,500):'';if(req.params.action==='reject' && reason.length<8)fail(400,'Explain why this content is unsuitable.');
  const current=await CommunitySubmission.findById(req.params.id);if(current?.restricted)requireAdminAction(req.user,'moderation.sensitive','update');
  const lease=crypto.randomBytes(16).toString('hex');
  const row=await CommunitySubmission.findOneAndUpdate({_id:req.params.id,state:'pending',reviewReady:{$ne:false},$or:[{scanState:{$ne:'failed'}},{restricted:true}]},{$set:{state:'approving',lease,leaseUntil:new Date(Date.now()+60000)}},{returnDocument:'after'}).select('+payload');
  if(!row)fail(409,'This submission was already reviewed or is still being checked.');
  if(req.params.action==='reject'){
   if(await submissionApplied(row)){
    await CommunitySubmission.updateOne({_id:row._id,lease},{$set:{state:'pending'},$unset:{lease:1,leaseUntil:1}});fail(409,'This content was already published. Approve this recovery, then use moderation removal if needed.');
   }
  }
  res.json(await finalizeSubmission(row,req.user,{approve:req.params.action==='approve',reason}));

 });
}

export async function withdrawSubmissions(target,owner){await CommunitySubmission.updateMany({target,owner},{$set:{withdrawnAt:new Date()}},{timestamps:false});}
