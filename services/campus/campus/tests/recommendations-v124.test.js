import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {harness,member,clearCollections} from './support/social-harness.js';
import {registerRecommendations} from '../routes/recommendations.js';
import {registerCommunityExtras} from '../routes/community-extra.js';
import {rankMembers} from '../services/recommendations.js';
import Follow from '../../models/Follow.js';
import User from '../../models/User.js';
let app,student;
before(async()=>{app=await harness('recommendations_v124',(router,config)=>{registerRecommendations(router,config);registerCommunityExtras(router,config);});});after(async()=>app.close());
beforeEach(async()=>{await clearCollections();student=await member('owner');});
test('member suggestions omit accepted, pending and legacy-denormalized follows',async()=>{
 const [following,pending,legacy,eligible]=await Promise.all(['following','pending','legacy','eligible'].map(name=>member(name)));await Follow.create({from:student._id,to:following._id,status:'accepted'});await Follow.create({from:student._id,to:pending._id,status:'requested'});student.following=[legacy._id];await student.save();
 const value=await app.call('/recommendations/members?limit=12',{user:student});assert.equal(value.status,200);assert.deepEqual(value.body.members.map(row=>row.username),['eligible']);assert.doesNotMatch(JSON.stringify(value.body),/email|portalPrincipal|password/);
});
test('following a suggestion removes it from subsequent recommendations and unfollow restores eligibility',async()=>{
 const target=await member('target');let value=await app.call('/recommendations/members',{user:student});assert.equal(value.body.members.length,1);
 assert.equal((await app.call('/connections/'+target.id,{user:student,method:'POST',body:{}})).body.following,true);value=await app.call('/recommendations/members',{user:student});assert.equal(value.body.members.length,0);
 await app.call('/connections/'+target.id,{user:student,method:'DELETE',body:{}});value=await app.call('/recommendations/members',{user:student});assert.equal(value.body.members.length,1);
});
test('seeded member diversity changes order without adding private data or mutating the pool',()=>{
 const people=Array.from({length:25},(_,id)=>({id:String(id),socialDepartment:id%2?'CSE':'ECE'})),original=people.map(row=>row.id),first=rankMembers(people,{department:'CSE',refreshKey:'one',limit:12}),second=rankMembers(people,{department:'CSE',refreshKey:'two',limit:12});assert.notDeepEqual(first.map(row=>row.id),second.map(row=>row.id));assert.deepEqual(people.map(row=>row.id),original);assert.equal(first.length,12);
});
