import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {CommunitySubmission,communityPolicy,finalizeSubmission,validatePublicationMedia,approveDirectMedia} from './community-review.js';
import User from '../../models/User.js';
import {CampusMedia} from './media-store.js';
import {checkedScanReport,moderationDecision} from '../../../../shared/moderation-policy.mjs';
import {createNotification} from './notifications.js';
import {Audit} from '../models.js';

import {serviceUrl,jsonResponse,moderationHealth} from './moderation-transport.js';
export {serviceUrl,moderationHealth} from './moderation-transport.js';
const recoveryHealth=new WeakMap();
async function checkerReady(config){
 let health=recoveryHealth.get(config);if(!health||health.until<Date.now()){const value=config.moderationScan?{ready:true}:await moderationHealth(config);health={...value,until:Date.now()+15000};recoveryHealth.set(config,health);}return health.ready;
}
async function recoverSavedCheck(config){
 const row=await CommunitySubmission.findOne({state:'pending',scanState:'failed',restricted:{$ne:true},'moderationDetails.flags':{$in:['screening_not_configured','screening_failed']},'moderationDetails.errorCode':{$nin:['media_unavailable','invalid_media','media_changed']},$or:[{scanNextAt:{$lte:new Date()}},{scanNextAt:{$exists:false}}]}).select('_id');
 if(!row)return;
 if(!await checkerReady(config))return;
 const updated=await CommunitySubmission.updateOne({_id:row._id,state:'pending',scanState:'failed',restricted:{$ne:true}},{$set:{scanState:'queued',scanAttempts:0,scanNextAt:new Date(),reviewReady:false}});
 if(updated.modifiedCount)await Audit.create({action:'community.scan.recovered',target:String(row._id),details:'Saved content automatically queued after checker recovery.'});
}
async function assetsFor(row,config){
 const root=path.resolve(config.mediaDirectory || config.mediaDir || process.env.CAMPUS_MEDIA_DIR || '.campus-media');
 const items=await CampusMedia.find({_id:{$in:row.mediaIds},owner:row.owner}).lean();
 if(items.length!==(row.mediaIds || []).length)throw new Error('media_missing');
 const assets=[];
 for(const item of items){
  if(!/^[a-f0-9]{48}$/.test(item.key) || item.size>25*1024*1024)throw new Error('invalid_media');
  const filename=path.join(root,item.key),info=await fs.lstat(filename);if(!info.isFile() || info.isSymbolicLink() || info.size!==item.size)throw new Error('media_changed');
  const bytes=await fs.readFile(filename),sha256=crypto.createHash('sha256').update(bytes).digest('hex');
  if(item.sha256 && item.sha256!==sha256)throw new Error('media_changed');
  assets.push({key:item.key,sha256,size:item.size,kind:item.kind,mime:item.mime});
 }
 return assets.sort((a,b)=>a.key.localeCompare(b.key));
}
export async function processModerationJobs(config){
 const currentPolicy=await communityPolicy();
 if(!currentPolicy.communityEnabled)return 0;
 const direct=await CommunitySubmission.findOne({state:'pending',restricted:{$ne:true},kind:{$in:currentPolicy.screeningEnabled===false?['story','post','reel','asset']:['story']},scanState:{$in:['queued','failed','legacy','complete']},$and:[{$or:[{kind:'story'},{reviewReady:{$ne:true}},{scanState:'failed'}]},{$or:[{scanNextAt:{$exists:false}},{scanNextAt:{$lte:new Date()}}]}]}).sort({scanNextAt:1,_id:1}).select('+payload');
 if(direct){
  const lease=crypto.randomBytes(16).toString('hex'),row=await CommunitySubmission.findOneAndUpdate({_id:direct._id,state:'pending',scanState:direct.scanState,restricted:{$ne:true}},{$set:{state:'approving',lease}},{returnDocument:'after'}).select('+payload');
  if(!row)return 0;
  try{await assetsFor(row,config);const owner=await User.findOne({_id:row.owner,isActive:{$ne:false}});if(!owner)throw new Error('owner_unavailable');const {assets,ids,policy}=await validatePublicationMedia(owner,row.kind,row.payload);if(row.kind!=='story'&&policy.screeningEnabled!==false)throw new Error('policy_changed');await approveDirectMedia(owner,assets,ids);await finalizeSubmission(row,null,{approve:true,reason:row.kind==='story'?'Story published directly.':'Published under administrator-disabled screening.'});}
  catch{await CommunitySubmission.updateOne({_id:row._id,state:'approving',lease},{$set:{state:'pending',scanState:'failed',reviewReady:false,scanNextAt:new Date(Date.now()+300000)},$unset:{lease:1}});}
  return 1;
 }
 if(!config.moderationUrl || typeof config.moderationKey!=='string' || config.moderationKey.length<32)return 0;
 await recoverSavedCheck(config);
 // Resume a crash between persisted scan results and publication. Never reclaim an active publication.
 const completed=await CommunitySubmission.findOne({state:'pending',scanState:'complete',reviewReady:false}).select('+payload +moderationDetails');
 if(completed){
  const publicationLease=crypto.randomBytes(16).toString('hex');
  const ready=await CommunitySubmission.findOneAndUpdate({_id:completed._id,state:'pending',scanState:'complete',reviewReady:false},{$set:{state:'approving',lease:publicationLease}},{returnDocument:'after'}).select('+payload +moderationDetails');
  if(!ready)return 0;
  try{
   const report=checkedScanReport(ready.moderationDetails),decision=moderationDecision(report,await communityPolicy());
   await assetsFor(ready,config);
   if(decision.decision==='review'||decision.decision==='deferred')await CommunitySubmission.updateOne({_id:ready._id,state:'approving',lease:publicationLease},{$set:{state:'pending',reviewReady:decision.decision==='review',restricted:decision.restricted,...(decision.decision==='deferred'?{scanState:'failed'}:{})},$unset:{lease:1}});
   else await finalizeSubmission(ready,null,{approve:decision.decision==='approved',reason:decision.decision==='approved'?'Approved by local campus screening.':'Content did not meet the configured community guidelines.'});
  }catch{await CommunitySubmission.updateOne({_id:ready._id,state:'approving',lease:publicationLease},{$set:{state:'pending',reviewReady:false,scanState:'failed'},$unset:{lease:1}});}
  return 1;
 }
 // Wait through cold starts/outages without spending a submission's attempts.
 if(!await checkerReady(config))return 0;
 const now=new Date(),lease=crypto.randomBytes(20).toString('hex');
 // Only inference leases may be reclaimed: inference never publishes or writes media.
 // Every returned result is fenced to this exact claim before a publication claim.
 const row=await CommunitySubmission.findOneAndUpdate({state:'pending',$or:[{scanState:'queued',scanNextAt:{$lte:now}},{scanState:'processing',scanLeaseUntil:{$lte:now}}]},{$set:{scanState:'processing',scanLease:lease,scanLeaseUntil:new Date(+now+900000)},$inc:{scanAttempts:1}},{returnDocument:'after',sort:{createdAt:1}}).select('+payload');
 if(!row)return 0;
 const fence={_id:row._id,state:'pending',scanState:'processing',scanLease:lease};
 try{
  const assets=await assetsFor(row,config),texts=[row.payload.text,row.payload.caption,row.payload.overlayText,(row.payload.textStickers||[]).map(row=>row.text).join('\n'),...(row.payload.hashtags || [])].filter(value=>typeof value==='string' && value.trim());
  const raw=config.moderationScan?await config.moderationScan({texts,assets}):await jsonResponse(await fetch(serviceUrl(config,'/analyze'),{method:'POST',redirect:'error',signal:AbortSignal.timeout(660000),headers:{'Content-Type':'application/json','X-Moderation-Key':config.moderationKey},body:JSON.stringify({texts,assets})}));
  const report=checkedScanReport(raw);
  if(!report.flags.includes('child_safety_concern') && texts.length && ['toxicity','severe_toxicity','profanity','threat','insult','hate'].some(key=>!Object.hasOwn(report.scores,key)))throw new Error('missing_text_scores');
  if(!report.flags.includes('child_safety_concern') && assets.length && ['sexual','graphic_violence'].some(key=>!Object.hasOwn(report.scores,key)))throw new Error('missing_image_scores');
  const policy=await communityPolicy(),decision=moderationDecision(report,policy);
  // Recheck immutable files after the potentially long model operation.
  const after=await assetsFor(row,config);if(JSON.stringify(after)!==JSON.stringify(assets))throw new Error('media_changed');
  const updated=await CommunitySubmission.findOneAndUpdate(fence,{$set:{scanState:decision.decision==='deferred'?'failed':'complete',reviewReady:decision.decision==='review',restricted:decision.restricted,moderationDetails:{...report,...decision,checkedAt:new Date(),policy:policy.thresholds}},$unset:{scanLease:1,scanLeaseUntil:1}},{returnDocument:'after'}).select('+payload');
  if(!updated)return 0;
  if(decision.restricted)await CampusMedia.updateMany({_id:{$in:row.mediaIds},owner:row.owner},{$set:{moderationRestricted:true}});
  await Audit.create({action:'community.scan.complete',target:row.id,details:JSON.stringify({decision:decision.decision,categories:decision.categories,restricted:decision.restricted})});
  if(decision.decision==='review'||decision.decision==='deferred')return 1;
  const publicationLease=crypto.randomBytes(16).toString('hex');
  const ready=await CommunitySubmission.findOneAndUpdate({_id:row._id,state:'pending',scanState:'complete',reviewReady:false},{$set:{state:'approving',lease:publicationLease}},{returnDocument:'after'}).select('+payload');
  if(ready)await finalizeSubmission(ready,null,{approve:decision.decision==='approved',reason:decision.decision==='approved'?'Approved by local campus screening.':'Content did not meet the configured community guidelines.'});
  return 1;
 }catch(error){
  const permanent=['media_missing','invalid_media','media_changed'].includes(error.message),errorCode=permanent?'media_unavailable':'local_screening_failed';
  const attempts=error.busy?Math.max(0,(row.scanAttempts || 1)-1):row.scanAttempts || 1,failed=!error.busy && attempts>=3;
  await CommunitySubmission.updateOne(fence,{$set:{scanAttempts:attempts,scanState:failed?'failed':'queued',reviewReady:false,scanNextAt:new Date(Date.now()+Math.min(300000,15000*2**attempts)),moderationDetails:{flags:['screening_failed'],errorCode,checkedAt:new Date()}},$unset:{scanLease:1,scanLeaseUntil:1}});
  await Audit.create({action:'community.scan.retry',target:row.id,details:JSON.stringify({attempts,heldForReview:false,awaitingScreeningRecovery:failed})});return 1;
 }
}
