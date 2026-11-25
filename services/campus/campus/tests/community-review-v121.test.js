import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import {harness,member,clearCollections} from './support/social-harness.js';
import {registerCommunityReview,CommunityPolicy,CommunityRestriction,CommunitySubmission,deliverReviewNotifications} from '../services/community-review.js';
import Notification from '../../models/Notification.js';
import User from '../../models/User.js';
import {registerSocial} from '../routes/social.js';
import {registerMediaSocial} from '../routes/media-social.js';
import {CampusPost} from '../models.js';
import {CampusMedia,mediaUrl,canAccessMedia,createMediaStore} from '../services/media-store.js';
import Reel from '../../models/Reel.js';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
let app,student,other,admin,reader;
before(async()=>{app=await harness('review_v121',(router,config)=>{registerCommunityReview(router,config);registerSocial(router,config);registerMediaSocial(router,config);},{reviewPublication:null});await Promise.all([CommunityPolicy.init(),CommunityRestriction.init(),CommunitySubmission.init()]);});
after(async()=>app.close());
beforeEach(async()=>{await clearCollections();student=await member('student');other=await member('other');admin=await member('admin',{role:'admin'});reader=await member('reader',{role:'admin',isAdminOwner:false,adminPermissions:['moderation'],adminActionPermissions:{moderation:['view']}});});
// These regressions exercise a known flagged/legacy review queue. Missing-model
// failures and clean/direct publication are tested separately in publishing-v124.
const call=async(route,user=student,method='GET',body)=>{const result=await app.call(route,{user,method,body});if(result.status===202&&result.body.id)await CommunitySubmission.updateOne({_id:result.body.id},{$set:{scanState:'legacy',reviewReady:true}});return result;};
const submit=()=>call('/feed',student,'POST',{text:'Our robotics exhibition',category:'project'});
const decide=(id,action='approve',user=admin,reason='Reviewed for campus suitability.')=>call(`/admin/community-submissions/${id}/${action}`,user,'POST',{reason});
async function video(seconds=30){return CampusMedia.create({owner:student._id,key:'a'.repeat(48),kind:'video',mime:'video/mp4',size:100,durationSeconds:seconds});}

test('student post stays unpublished until an authorized review and cannot be approved twice',async()=>{
 const result=await submit();assert.equal(result.status,202);assert.equal(result.body.pendingReview,true);assert.equal(await CampusPost.countDocuments(),0);
 assert.equal((await call('/admin/community-submissions',student)).status,403);
 assert.equal((await decide(result.body.id,'approve',reader)).status,403);
 assert.equal((await decide(result.body.id)).status,200);assert.equal(await CampusPost.countDocuments(),1);
 assert.equal((await decide(result.body.id)).status,409);assert.equal(await CampusPost.countDocuments(),1);
 assert.equal((await call('/community/submissions',other)).body.items.length,0);
 assert.equal((await call('/community/submissions')).body.items[0].state,'approved');
});
test('rejection needs a reason, does not publish, and never leaks owner media to another student',async()=>{
 const asset=await video();const result=await call('/reels',student,'POST',{videoId:asset.id,caption:'Robotics demonstration'});assert.equal(result.status,202);
 assert.equal(await canAccessMedia(other,asset),false);assert.equal(await canAccessMedia(admin,asset),true);
 assert.equal((await decide(result.body.id,'reject',admin,'bad')).status,400);
 assert.equal((await decide(result.body.id,'reject',admin,'Contains unsuitable material')).status,200);assert.equal(await Reel.countDocuments(),0);
 assert.equal((await decide(result.body.id)).status,409);
});
test('global and per-student posting switches are enforced on the server',async()=>{
 assert.equal((await call('/admin/community-policy',reader,'PUT',{postsEnabled:false,reelsEnabled:false,maxReelSeconds:90})).status,403);
 assert.equal((await call('/admin/community-policy',admin,'PUT',{postsEnabled:false,reelsEnabled:true,maxReelSeconds:90})).status,200);
 assert.equal((await submit()).status,403);
 await call('/admin/community-policy',admin,'PUT',{postsEnabled:true,reelsEnabled:true,maxReelSeconds:90});
 assert.equal((await call('/admin/community-students/'+student.id,admin,'PUT',{postsBlocked:true,reelsBlocked:true,reason:'Repeated inappropriate uploads'})).status,200);
 assert.equal((await submit()).status,403);
 assert.equal((await call('/community/publishing-policy')).body.postsBlocked,true);
});
test('video duration and ownership are rechecked when approving queued content',async()=>{
 const asset=await video(80),result=await call('/reels',student,'POST',{videoId:asset.id,caption:'Workshop'});assert.equal(result.status,202);
 await call('/admin/community-policy',admin,'PUT',{postsEnabled:true,reelsEnabled:true,maxReelSeconds:60});
 assert.equal((await decide(result.body.id)).status,413);assert.equal(await Reel.countDocuments(),0);
 await CampusMedia.updateOne({_id:asset._id},{$set:{durationSeconds:50,owner:other._id}});
 assert.equal((await decide(result.body.id)).status,403);assert.equal(await Reel.countDocuments(),0);
});
test('adult captions remain private and missing video duration prevents publication',async()=>{
 assert.equal((await call('/feed',student,'POST',{text:'xxx pornography'})).status,202);
 assert.equal((await call('/feed',student,'POST',{text:'18+ material'})).status,202);
 const asset=await video();await CampusMedia.updateOne({_id:asset._id},{$unset:{durationSeconds:1}});
 assert.equal((await call('/reels',student,'POST',{videoId:asset.id,caption:'Workshop'})).status,409);
 assert.equal(await Reel.countDocuments(),0);
});
test('editing a student post keeps the approved caption until the new review is approved',async()=>{
 const post=await CampusPost.create({user:student._id,text:'Approved original'});
 const result=await call('/feed/'+post.id,student,'PATCH',{text:'New robotics project'});assert.equal(result.status,202);
 assert.equal((await CampusPost.findById(post.id)).text,'Approved original');
 assert.equal((await decide(result.body.id)).status,200);assert.equal((await CampusPost.findById(post.id)).text,'New robotics project');
});
test('recovery after publication is idempotent and rejection cannot contradict an applied publication',async()=>{
 const queued=await submit(),row=await CommunitySubmission.findById(queued.body.id).select('+payload');
 await CampusPost.create({_id:row.target,user:student._id,...row.payload,reviewSubmissionId:row._id});
 assert.equal((await decide(row.id,'reject',admin,'Please reject after a crash')).status,409);
 assert.equal((await decide(row.id)).status,200);assert.equal(await CampusPost.countDocuments(),1);
});
test('duration limit is enforced at the private file store and rejected files are removed',async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'campus-duration-'));
 try{const bytes=Buffer.alloc(32);bytes.writeUInt32BE(32);bytes.write('ftypisom',4);
  const store=createMediaStore({mediaDirectory:dir,videoProbe:async()=>91});
  await assert.rejects(store.put(student,bytes),e=>e.status===413);assert.deepEqual(await fs.readdir(dir),[]);
  const accepted=await createMediaStore({mediaDirectory:dir,videoProbe:async()=>90}).put(student,bytes);assert.equal(accepted.durationSeconds,90);
 }finally{await fs.rm(dir,{recursive:true,force:true});}
});
test('review outcomes retry from durable pending state without duplicate notifications',async()=>{
 const queued=await submit();
 await CommunitySubmission.updateOne({_id:queued.body.id},{$set:{state:'rejected',reviewedBy:admin._id,reason:'Please use appropriate campus material.',notificationPending:true}});
 await deliverReviewNotifications(student._id);await deliverReviewNotifications(student._id);
 assert.equal(await Notification.countDocuments({toUser:student._id,eventKey:'community-review:'+queued.body.id}),1);
 assert.equal((await CommunitySubmission.findById(queued.body.id)).notificationPending,false);
});

test('student restrictions can locate uppercase verified VTU identities without exposing email or credentials',async()=>{
 await User.updateOne({_id:student._id},{$set:{portalPrincipal:'VTU00001'}});
 const result=await call('/admin/community-students/vtu00001',admin);
 assert.equal(result.status,200);assert.equal(result.body.id,student.id);assert.equal(result.body.username,'student');
 assert.equal(result.body.password,undefined);assert.equal(result.body.email,undefined);
});

test('concurrent decisions have one winner and an in-flight reviewer cannot be replaced by a timeout',async()=>{
 const queued=await submit();
 const decisions=await Promise.all([decide(queued.body.id),decide(queued.body.id,'reject',admin,'Not appropriate for campus')]);
 assert.deepEqual(decisions.map(row=>row.status).sort(),[200,409]);
 const row=await CommunitySubmission.findById(queued.body.id);assert.equal(await CampusPost.countDocuments(),row.state==='approved'?1:0);
 const second=await submit();await CommunitySubmission.updateOne({_id:second.body.id},{$set:{state:'approving',lease:'other-worker',leaseUntil:new Date(0)}});
 assert.equal((await decide(second.body.id)).status,409);
 assert.ok((await call('/admin/community-submissions',admin)).body.items.some(row=>row._id===second.body.id));
});

test('moderator can approve flagged content without entering a note',async()=>{
 const submission=await submit();
 await CommunitySubmission.updateOne({_id:submission.body.id},{$set:{scanState:'complete',reviewReady:true}});
 assert.equal((await decide(submission.body.id,'approve',admin,'')).status,200);
 assert.equal(await CampusPost.countDocuments(),1);
});
test('global pause persists and blocks both stories and posts until resumed',async()=>{
 const settings={communityEnabled:false,postsEnabled:true,reelsEnabled:true,maxReelSeconds:90};
 assert.equal((await call('/admin/community-policy',reader,'PUT',settings)).status,403);
 assert.equal((await call('/admin/community-policy',admin,'PUT',settings)).body.communityEnabled,false);
 assert.equal((await submit()).status,503);
 assert.equal((await call('/community/publishing-policy')).body.communityEnabled,false);
 await call('/admin/community-policy',admin,'PUT',{...settings,communityEnabled:true});
 assert.equal((await submit()).status,202);
});
