import {registerMediaSocial} from '../routes/media-social.js';
import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {harness,member,clearCollections} from './support/social-harness.js';
import {registerCommunityReview,reviewPublication,queueComment,withdrawSubmissions,CommunitySubmission,CommunityPolicy} from '../services/community-review.js';
import {processModerationJobs,serviceUrl} from '../services/moderation-worker.js';
import {registerCommunityReports} from '../routes/community-reports.js';
import {CommunityReport} from '../models/community-report.js';
import {CampusMedia,canAccessMedia,mediaUrl} from '../services/media-store.js';
import {CampusPost} from '../models.js';
import Story from '../../models/Story.js';
import {defaultModerationThresholds,moderationModels,checkedScanReport,moderationDecision,checkedThresholds} from '../../../../shared/moderation-policy.mjs';
const report=(patch={})=>({scores:{sexual:.01,graphic_violence:.01,toxicity:.01,severe_toxicity:.01,profanity:.01,threat:.01,insult:.01,hate:.01},models:structuredClone(moderationModels),coverage:{text:true,images:true,frames:true,audio:true,ocr:true},flags:[],segments:[],...patch});
let app,student,other,admin,limited,config,root,nextScan;
before(async()=>{root=await fs.mkdtemp(path.join(os.tmpdir(),'campus-v122-'));app=await harness('moderation_v122',(router,c)=>{config=c;registerCommunityReview(router,c);registerMediaSocial(router,c);registerCommunityReports(router,c);},{reviewPublication:null,moderationUrl:'http://moderation:8010',moderationKey:'test-private-key-'.repeat(4),mediaDirectory:root,moderationScan:input=>nextScan(input)});});
after(async()=>{await app.close();await fs.rm(root,{recursive:true,force:true});});
beforeEach(async()=>{await clearCollections();student=await member('student',{role:'student'});other=await member('other',{role:'student'});admin=await member('admin',{role:'admin'});limited=await member('limited',{role:'admin',isAdminOwner:false,adminPermissions:['moderation'],adminActionPermissions:{moderation:['view','update']}});nextScan=async()=>report();});
const call=(route,user=student,method='GET',body)=>app.call(route,{user,method,body});
const submit=(payload={text:'University robotics exhibition'},kind='post',owner=student)=>reviewPublication(owner,kind,payload,config);
async function asset(kind='image'){const bytes=Buffer.from('trusted decoder fixture '+crypto.randomUUID()),key=crypto.randomBytes(24).toString('hex');await fs.writeFile(path.join(root,key),bytes);return CampusMedia.create({owner:student._id,key,size:bytes.length,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),mime:kind==='video'?'video/mp4':'image/png',kind,durationSeconds:kind==='video'?30:undefined,screeningState:'pending'});}

test('thresholds and exact pinned revisions reject malformed scores and incomplete results',()=>{
 assert.deepEqual(checkedThresholds(defaultModerationThresholds),defaultModerationThresholds);
 for(const patch of [{sexual:{review:0,reject:1}},{sexual:{review:.8,reject:.5}}])assert.throws(()=>checkedThresholds({...defaultModerationThresholds,...patch}));
 assert.throws(()=>checkedScanReport(report({scores:{sexual:NaN}})));assert.throws(()=>checkedScanReport(report({models:{}})));
 assert.equal(moderationDecision(checkedScanReport(report())).decision,'approved');
 assert.equal(moderationDecision(checkedScanReport(report({coverage:{text:true,images:true,frames:false,audio:true,ocr:true}}))).decision,'deferred');
 assert.equal(moderationDecision(checkedScanReport(report({flags:['unsupported_language']}))).decision,'deferred');
 assert.equal(moderationDecision(checkedScanReport(report({scores:{sexual:.999}})),{autoReject:true}).decision,'rejected');
 assert.equal(moderationDecision(checkedScanReport(report({scores:{graphic_violence:.999}})),{autoReject:true}).decision,'review');
});
test('moderation endpoint never sends credentials to plain HTTP outside the private allowlist',()=>{assert.throws(()=>serviceUrl({moderationUrl:'http://evil.example'},'/analyze'));assert.throws(()=>serviceUrl({moderationUrl:'https://user:pass@host/'},'/analyze'));assert.equal(serviceUrl(config,'/analyze').pathname,'/analyze');});
test('clean student and admin content publish automatically exactly once',async()=>{
 for(const user of [student,admin]){const q=await submit(undefined,'post',user);assert.equal(q.status,'checking');assert.equal(await CampusPost.countDocuments(),user===student?0:1);assert.equal(await processModerationJobs(config),1);assert.equal((await CommunitySubmission.findById(q.id)).state,'approved');}
 assert.equal(await processModerationJobs(config),0);assert.equal(await CampusPost.countDocuments(),2);
});
test('every carousel image is sent to screening and pending files cannot leak to other students',async()=>{
 const assets=await Promise.all([asset(),asset(),asset()]);const q=await submit({text:'Workshop photos',images:assets.map(a=>mediaUrl(a._id))});assert.equal(await canAccessMedia(other,assets[0]),false);
 nextScan=async input=>{assert.equal(input.assets.length,3);return report({scores:{...report().scores,sexual:.9}});};await processModerationJobs(config);assert.equal(await CampusPost.countDocuments(),0);assert.equal((await CommunitySubmission.findById(q.id)).reviewReady,true);assert.equal(await canAccessMedia(other,assets[0]),false);
});
test('clean media becomes public only when approved content references it',async()=>{const image=await asset();await submit({text:'Workshop photograph',image:mediaUrl(image._id)});await processModerationJobs(config);assert.equal(await canAccessMedia(other,await CampusMedia.findById(image._id)),true);});
test('missing scores, model failures and repeated timeouts stay private for retry',async()=>{
 const q=await submit();nextScan=async()=>report({scores:{}});
 for(let i=0;i<3;i++){await CommunitySubmission.updateOne({_id:q.id},{$set:{scanNextAt:new Date(0)}});await processModerationJobs(config);}
 const row=await CommunitySubmission.findById(q.id);assert.equal(row.scanState,'failed');assert.equal(row.reviewReady,false);assert.equal(await CampusPost.countDocuments(),0);
});
test('busy worker responses do not consume failure attempts',async()=>{const q=await submit();nextScan=async()=>{throw Object.assign(new Error('busy'),{busy:true});};await processModerationJobs(config);assert.equal((await CommunitySubmission.findById(q.id)).scanAttempts,0);});
test('concurrent workers claim a submission once and stale inference is fenced',async()=>{const q=await submit();let scans=0;nextScan=async()=>{scans++;await new Promise(r=>setTimeout(r,40));return report();};await Promise.all([processModerationJobs(config),processModerationJobs(config)]);assert.equal(scans,1);assert.equal(await CampusPost.countDocuments(),1);
 const late=await submit();nextScan=async()=>{await CommunitySubmission.updateOne({_id:late.id},{$set:{scanLease:'replacement'}});return report();};await processModerationJobs(config);assert.equal((await CommunitySubmission.findById(late.id)).state,'pending');assert.equal(await CampusPost.countDocuments(),1);
});
test('persisted scan completion resumes safely after a worker restart',async()=>{const q=await submit();await CommunitySubmission.updateOne({_id:q.id},{$set:{scanState:'complete',reviewReady:false,moderationDetails:report()}});await processModerationJobs(config);assert.equal(await CampusPost.countDocuments(),1);assert.equal((await CommunitySubmission.findById(q.id)).state,'approved');});
test('posting restrictions are rechecked after inference before publication',async()=>{const q=await submit();nextScan=async()=>{await CommunityPolicy.create({key:'global',postsEnabled:false});return report();};await processModerationJobs(config);assert.equal(await CampusPost.countDocuments(),0);assert.equal((await CommunitySubmission.findById(q.id)).reviewReady,false);});
test('text comments stay private until clean then publish without losing the parent',async()=>{const parent=await CampusPost.create({user:other._id,text:'Workshop discussion'});const q=await queueComment(student,{parentId:parent.id,targetType:'post',legacy:false,text:'Well done everyone'},config);assert.equal((await CampusPost.findById(parent.id)).comments.length,0);await processModerationJobs(config);assert.equal((await CampusPost.findById(parent.id)).comments[0].text,'Well done everyone');assert.equal((await CommunitySubmission.findById(q.id)).state,'approved');});
test('comment edits retain approved text until screening and protect against stale overwrites',async()=>{const parent=await CampusPost.create({user:other._id,text:'Discussion',comments:[{user:student._id,text:'Original'}]});const id=parent.comments[0]._id;await queueComment(student,{parentId:parent.id,targetType:'post',legacy:false,text:'Reviewed replacement',baseText:'Original'},config,{editTarget:id});assert.equal((await CampusPost.findById(parent.id)).comments[0].text,'Original');await processModerationJobs(config);assert.equal((await CampusPost.findById(parent.id)).comments[0].text,'Reviewed replacement');});
test('stories publish immediately without a model job or administrator review',async()=>{const created=await call('/stories',student,'POST',{type:'text',text:'Campus fair tomorrow'});assert.equal(created.status,201);const story=await Story.findOne();assert.ok(story.expiresAt>Date.now()+86000000);assert.equal(await CommunitySubmission.countDocuments(),0);});
test('owner status excludes internal scores and cannot be inspected by another account',async()=>{const q=await submit();nextScan=async()=>report({scores:{...report().scores,toxicity:.9}});await processModerationJobs(config);const mine=await call('/community/submissions/'+q.id);assert.equal(mine.status,200);assert.equal(mine.body.moderationDetails,undefined);assert.equal(mine.body.payload,undefined);assert.equal((await call('/community/submissions/'+q.id,other)).status,404);});
test('rejection appeals return privately to the staff queue and require an owner explanation',async()=>{const q=await submit();nextScan=async()=>report({scores:{...report().scores,profanity:.9}});await processModerationJobs(config);assert.equal((await call('/admin/community-submissions/'+q.id+'/reject',admin,'POST',{reason:'Unsuitable for campus publication'})).status,200);assert.equal((await call('/community/submissions/'+q.id+'/appeal',other,'POST',{reason:'Please review the educational context'})).status,409);assert.equal((await call('/community/submissions/'+q.id+'/appeal',student,'POST',{reason:'Please review the educational context'})).status,200);assert.equal((await call('/admin/community-submissions?state=appeals',admin)).body.items.length,1);});
test('child safety signals are restricted to explicitly authorized specialist staff',async()=>{const image=await asset();const q=await submit({text:'Please review this concern',image:mediaUrl(image._id)});nextScan=async()=>report({flags:['child_safety_concern']});await processModerationJobs(config);assert.equal((await call('/admin/community-submissions?state=restricted',limited)).status,403);assert.equal((await call('/admin/community-submissions?state=pending',limited)).body.items.length,0);assert.equal((await call('/admin/community-submissions?state=restricted',admin)).body.items.length,1);assert.equal(await canAccessMedia(limited,await CampusMedia.findById(image._id)),false);assert.equal((await call('/admin/community-submissions/'+q.id+'/approve',limited,'POST',{reason:'Please allow this content'})).status,403);});
test('child safety reports quarantine public content and exclude ordinary reviewers',async()=>{const image=await asset();await CampusMedia.updateOne({_id:image._id},{$set:{screeningState:'approved'}});const post=await CampusPost.create({user:student._id,text:'Reported fixture',image:mediaUrl(image._id)});const result=await call('/community/reports',other,'POST',{targetType:'post',targetId:post.id,reason:'child_safety'});assert.equal(result.status,201);assert.equal((await CampusPost.findById(post.id)).moderationLocked,true);assert.equal((await call('/community/reports/admin',limited)).body.length,0);assert.equal((await call('/community/reports/admin/'+result.body.id+'/context',limited)).status,403);assert.equal(await canAccessMedia(limited,await CampusMedia.findById(image._id)),false);assert.equal((await CommunityReport.findById(result.body.id)).restricted,true);});
test('policy updates are authorized and category thresholds are validated server-side',async()=>{assert.equal((await call('/admin/moderation-policy',student,'PUT',{thresholds:defaultModerationThresholds,autoReject:false})).status,403);assert.equal((await call('/admin/moderation-policy',admin,'PUT',{thresholds:{},autoReject:false})).status,400);assert.equal((await call('/admin/moderation-policy',admin,'PUT',{thresholds:defaultModerationThresholds,autoReject:false})).status,200);});

test('publication recovery never recreates content withdrawn by its owner',async()=>{const q=await submit();await CommunitySubmission.updateOne({_id:q.id},{$set:{scanState:'complete',reviewReady:false,moderationDetails:report()}});const row=await CommunitySubmission.findById(q.id);await withdrawSubmissions(row.target,student._id);await processModerationJobs(config);assert.equal(await CampusPost.countDocuments(),0);assert.equal((await CommunitySubmission.findById(q.id)).notificationPending,false);});

test('story stickers publish directly without any screening inference',async()=>{
 const textStickers=[{id:'greeting',text:'Welcome students 🎓',textX:.25,textY:.7}];nextScan=async()=>{throw new Error('Story must not be scanned');};const created=await call('/stories',student,'POST',{type:'text',text:'Campus day',textStickers});assert.equal(created.status,201);assert.equal(await CommunitySubmission.countDocuments(),0);const story=await Story.findOne();assert.equal(story.textStickers[0].textY,.7);
});
test('flagged post sticker content goes to staff review and stays private',async()=>{
 const queued=await submit({text:'Campus',textStickers:[{id:'overlay',text:'Synthetic flagged overlay'}]},'post');nextScan=async input=>{assert.ok(input.texts.includes('Synthetic flagged overlay'));return report({scores:{...report().scores,toxicity:.9}});};await processModerationJobs(config);
 assert.equal(await CampusPost.countDocuments(),0);assert.equal((await CommunitySubmission.findById(queued.id)).reviewReady,true);
});

test('maximum sticker and hashtag counts stay within the moderation request text limit',async()=>{
 const textStickers=Array.from({length:8},(_,i)=>({id:'s'+i,text:'Campus '+i}));await submit({text:'Campus day',overlayText:'Welcome',textStickers,hashtags:Array.from({length:20},(_,i)=>'campus'+i)},'post');
 nextScan=async input=>{assert.ok(input.texts.length<=24);for(let i=0;i<8;i++)assert.ok(input.texts.some(text=>text.includes('Campus '+i)));return report();};await processModerationJobs(config);assert.equal(await CampusPost.countDocuments(),1);
});

test('a media quarantine appearing during inference prevents automatic public creation',async()=>{const image=await asset(),q=await submit({text:'Campus workshop',image:mediaUrl(image._id)});nextScan=async()=>{await CampusMedia.updateOne({_id:image._id},{$set:{moderationRestricted:true}});return report();};await processModerationJobs(config);const saved=await CommunitySubmission.findById(q.id);assert.equal(saved.restricted,true);assert.equal(saved.reviewReady,true);assert.equal(await CampusPost.countDocuments(),0);assert.equal(await canAccessMedia(other,await CampusMedia.findById(image.id)),false);});
