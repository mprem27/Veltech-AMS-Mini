import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {harness,member,clearCollections} from './support/social-harness.js';
import {registerCommunityReview,CommunitySubmission,CommunityPolicy} from '../services/community-review.js';
import {registerMediaSocial} from '../routes/media-social.js';
import {registerSocial} from '../routes/social.js';
import {CampusMedia,mediaUrl,canAccessMedia} from '../services/media-store.js';
import {CampusPost,Audit} from '../models.js';
import Story from '../../models/Story.js';
import User from '../../models/User.js';
import {processModerationJobs} from '../services/moderation-worker.js';
import {defaultModerationThresholds} from '../../../../shared/moderation-policy.mjs';
let app,student,other,admin,limited,runtimeConfig;
before(async()=>{app=await harness('publishing_v124',(router,config)=>{runtimeConfig=config;registerCommunityReview(router,config);registerMediaSocial(router,config);registerSocial(router,config);},{reviewPublication:null});});
after(async()=>app.close());
beforeEach(async()=>{delete runtimeConfig.moderationUrl;delete runtimeConfig.moderationKey;await clearCollections();student=await member('student',{role:'student'});other=await member('other');admin=await member('owner_admin',{role:'admin'});limited=await member('limited',{role:'admin',isAdminOwner:false,adminPermissions:['moderation'],adminActionPermissions:{moderation:['view']}});});
const call=(path,user=student,method='GET',body)=>app.call(path,{user,method,body});
const asset=(kind='image',extra={})=>CampusMedia.create({owner:student._id,key:'a'.repeat(48),kind,mime:kind==='image'?'image/png':'video/mp4',size:10,durationSeconds:kind==='video'?1:undefined,screeningState:'pending',...extra});
const screening=(user,enabled)=>call('/admin/moderation-policy',user,'PUT',{thresholds:defaultModerationThresholds,autoReject:false,screeningEnabled:enabled});
test('stories and their zoom/stickers publish directly, with no asset or admin review queue',async()=>{
 const image=await asset();assert.equal(await canAccessMedia(other,image),false);
 const result=await call('/stories',student,'POST',{type:'image',mediaId:image.id,text:'Campus',mediaScale:2,mediaX:.4,mediaY:-.2,textStickers:[{id:'welcome',text:'Welcome'}]});assert.equal(result.status,201);assert.equal(await CommunitySubmission.countDocuments(),0);
 const story=await Story.findById(result.body.id);assert.equal(story.mediaScale,2);assert.equal(story.mediaX,.4);assert.equal(await canAccessMedia(other,await CampusMedia.findById(image.id)),true);
 const feed=(await call('/stories',other)).body[0];assert.equal(feed.mediaY,-.2);
 const archived=await call('/stories/'+story.id+'/archive',student,'POST',{});const history=(await call('/stories/archive',student)).body.find(row=>row.id===archived.body.id);assert.equal(history.mediaScale,2);
});
test('only an administrator with moderation update access can disable model screening',async()=>{
 assert.equal((await screening(student,false)).status,403);assert.equal((await screening(limited,false)).status,403);assert.equal((await screening(admin,false)).status,200);assert.equal((await CommunityPolicy.findOne()).screeningEnabled,false);assert.ok(await Audit.exists({action:'community.screening-policy'}));
 const result=await call('/feed',student,'POST',{text:'Campus event'});assert.equal(result.status,201);assert.equal(await CampusPost.countDocuments(),1);assert.equal(await CommunitySubmission.countDocuments(),0);
});
test('students cannot disable checks in a post payload and missing checks are private failures',async()=>{
 const result=await call('/feed',student,'POST',{text:'Campus day',screeningEnabled:false,reviewRequired:false});assert.equal(result.status,202);assert.equal(result.body.status,'failed');assert.equal(await CampusPost.countDocuments(),0);
 assert.equal((await call('/admin/community-submissions',admin)).body.items.length,0);assert.equal((await call('/admin/community-submissions?state=failed',admin)).body.items.length,1);
 assert.equal((await call('/admin/community-submissions/'+result.body.id+'/approve',admin,'POST',{reason:'This failed check cannot be approved'})).status,409);
 assert.equal((await call('/community/submissions/'+result.body.id+'/retry',other,'POST',{})).status,503);assert.equal((await call('/community/submissions/'+result.body.id+'/retry',student,'POST',{})).status,503);runtimeConfig.moderationUrl='http://moderation:8010';runtimeConfig.moderationKey='fixture-key-'.repeat(4);assert.equal((await call('/community/submissions/'+result.body.id+'/retry',other,'POST',{})).status,409);assert.equal((await call('/community/submissions/'+result.body.id+'/retry',student,'POST',{})).status,200);
});
test('turning screening off can release an unscanned queue without model access',async()=>{
 const result=await call('/feed',student,'POST',{text:'Saved workshop post'});assert.equal(result.status,202);await screening(admin,false);assert.equal(await processModerationJobs({}),1);assert.equal(await CampusPost.countDocuments(),1);assert.equal((await CommunitySubmission.findById(result.body.id)).state,'approved');
});
test('known quarantined media stays restricted even for stories or disabled screening',async()=>{
 const image=await asset('image',{moderationRestricted:true});await screening(admin,false);
 assert.equal((await call('/stories',student,'POST',{type:'image',mediaId:image.id})).status,403);assert.equal((await call('/feed',student,'POST',{text:'Cannot release',image:mediaUrl(image.id)})).status,403);assert.equal((await CampusMedia.findById(image.id)).screeningState,'pending');
});
test('pan and zoom reject nonfinite or out-of-range values without publishing',async()=>{
 for(const patch of [{mediaScale:0},{mediaScale:5},{mediaX:2},{mediaY:-2}])assert.equal((await call('/stories',student,'POST',{type:'text',text:'Campus',...patch})).status,400);assert.equal(await Story.countDocuments(),0);
});

test('a broken direct queue item backs off without starving other saved submissions',async()=>{
 const first=await call('/feed',student,'POST',{text:'First saved post'}),second=await call('/feed',other,'POST',{text:'Another saved post'});
 await screening(admin,false);await CommunitySubmission.updateOne({_id:first.body.id},{$set:{scanNextAt:new Date(0)}});await User.updateOne({_id:student._id},{$set:{isActive:false}});
 assert.equal(await processModerationJobs({}),1);const broken=await CommunitySubmission.findById(first.body.id);assert.equal(broken.scanState,'failed');assert.ok(+broken.scanNextAt>Date.now());
 assert.equal(await processModerationJobs({}),1);assert.equal((await CommunitySubmission.findById(second.body.id)).state,'approved');
});
