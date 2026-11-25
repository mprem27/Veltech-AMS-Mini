import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import {createCampusApp} from '../server.js';
import User from '../../models/User.js';
import {Session,AcademicLink} from '../models.js';
import {StudentReentry} from '../services/student-reentry.js';
const password='Fictional-password-42',principal='vtu70001',origin='http://localhost:5173';
let server,base,owner,faculty,unassigned,academicId,sourceCalls;
process.env.CAMPUS_API_RATE_LIMIT='10000';process.env.CAMPUS_PORTAL_RATE_LIMIT='1000';
before(async()=>{
 await mongoose.connect('mongodb://127.0.0.1:27017/campus_test_reentry_v127_'+process.pid);
 await Promise.all([User.init(),Session.init(),AcademicLink.init(),StudentReentry.init()]);
 const academic={request:async(...args)=>{sourceCalls.push(args);return {};},internal:async(path,body)=>{
  if(path.endsWith('purge-account'))return {deleted:true};
  if(!body.challengeId)return {verificationRequired:true,challenge:{challengeId:'f'.repeat(32),requiresCaptcha:true,display:'FICTIONAL'}};
  return {token:'fictional-source-token',portalPrincipal:principal,user:{id:academicId,name:'Fictional Student',email:'reentry-fixture@portal.invalid'},profile:{branch:'Computer Science & Engineering'},sourceNode:'owned-source'};
 }};
 server=createCampusApp({origins:[origin],linkKey:'d'.repeat(64),academic,loginLimit:1000}).listen(0);await new Promise(r=>server.once('listening',r));base='http://127.0.0.1:'+server.address().port+'/api/campus';
});
after(async()=>{await new Promise(r=>server.close(r));await mongoose.connection.dropDatabase();await mongoose.disconnect();});
beforeEach(async()=>{
 for(const collection of Object.values(mongoose.connection.collections))await collection.deleteMany({});
 sourceCalls=[];academicId=new mongoose.Types.ObjectId().toHexString();const hash=await bcrypt.hash(password,4);
 owner=await User.create({username:'owner',email:'owner@example.test',name:'Owner',role:'admin',password:hash});
 faculty=await User.create({username:'faculty',email:'faculty@example.test',name:'Faculty',role:'faculty',department:'Computer Science & Engineering',canReviewStudentReentry:true,password:hash});
 unassigned=await User.create({username:'unassigned',email:'unassigned@example.test',role:'faculty',department:'Computer Science & Engineering',password:hash});
});
async function call(path,method='GET',body,auth){
 const response=await fetch(base+path,{method,headers:{Origin:origin,...(body?{'Content-Type':'application/json'}:{}),...(auth?.cookie?{Cookie:auth.cookie,...(auth.body?.csrfToken?{'X-CSRF-Token':auth.body.csrfToken}:{})}:{})},body:body?JSON.stringify(body):undefined});
 return {status:response.status,body:await response.json(),cookie:response.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ')};
}
const staff=user=>call('/login','POST',{identity:user.email,password});
async function student(identity=principal,extra={}){const first=await call('/portal/sign-in','POST',{identity,password});if(!first.body.verificationRequired)return first;return call('/portal/sign-in','POST',{identity,password,challengeId:first.body.challenge.challengeId,answer:'entered-by-user',...extra},first);}
async function deactivate(){const signed=await student();assert.equal(signed.status,200,JSON.stringify(signed.body));const auth=await staff(owner);const removed=await call('/management/users/'+signed.body.user.id,'DELETE',{},auth);assert.equal(removed.status,200);return {signed,auth};}
test('deactivated students can repeatedly submit one verified request without receiving a session',async()=>{
 const {signed,auth}=await deactivate();
 for(let n=0;n<3;n++){const next=await student();assert.equal(next.status,202,JSON.stringify(next.body));assert.equal(next.body.approvalRequired,true);assert.equal(next.body.csrfToken,undefined);}
 assert.equal(await Session.countDocuments({user:signed.body.user.id}),0);assert.equal(await StudentReentry.countDocuments({state:'pending'}),1);
 const listed=await call('/management/student-reentry','GET',undefined,auth);assert.equal(listed.body.requests.length,1);assert.equal(listed.body.requests[0].requestCount,3);assert.doesNotMatch(JSON.stringify(listed.body),/principalKey|token|password/);
 assert.ok(sourceCalls.filter(args=>args[1]==='/campus/ams/logout').length>=3);
});
test('approved inactive student signs in with the same workspace and account',async()=>{
 const {signed,auth}=await deactivate();await student();const row=await StudentReentry.findOne({state:'pending'});
 assert.equal((await call('/management/student-reentry/'+row.id+'/decision','POST',{decision:'approve'},auth)).status,200);
 const restored=await student();assert.equal(restored.status,200,JSON.stringify(restored.body));assert.equal(restored.body.user.id,signed.body.user.id);assert.equal((await StudentReentry.findById(row.id)).state,'active');
 assert.equal((await call('/session','GET',undefined,restored)).status,200);
});
test('permanently deleted student needs approval and gets a new account, without restoring deleted content',async()=>{
 const signed=await student(),auth=await staff(owner),old=signed.body.user.id;
 assert.equal((await call('/management/users/'+old+'/permanent-delete','POST',{confirmation:signed.body.user.username,password},auth)).status,200);
 const marker=await StudentReentry.findOne({state:'awaiting_verification'}).lean();assert.equal(marker.principal,undefined);assert.equal(marker.name,undefined);
 academicId=new mongoose.Types.ObjectId().toHexString();assert.equal((await student()).status,202);assert.equal(await User.countDocuments({portalPrincipal:principal}),0);
 const pending=await StudentReentry.findOne({state:'pending'});await call('/management/student-reentry/'+pending.id+'/decision','POST',{decision:'approve'},auth);
 const next=await student();assert.equal(next.status,200,JSON.stringify(next.body));assert.notEqual(next.body.user.id,old);assert.equal(await AcademicLink.countDocuments({user:old}),0);
 assert.equal((await student()).status,200);
});
test('assigned faculty review only their department and unassigned users cannot review',async()=>{
 await deactivate();await student();const pending=await StudentReentry.findOne({state:'pending'});
 assert.equal((await call('/management/student-reentry','GET',undefined,await staff(unassigned))).status,403);
 await User.updateOne({_id:faculty._id},{$set:{department:'Mechanical Engineering'}});const foreign=await staff(faculty);
 assert.deepEqual((await call('/management/student-reentry','GET',undefined,foreign)).body.requests,[]);
 assert.equal((await call('/management/student-reentry/'+pending.id+'/decision','POST',{decision:'approve'},foreign)).status,403);
 await User.updateOne({_id:faculty._id},{$set:{department:'Computer Science & Engineering'}});const authorized=await staff(faculty);
 assert.equal((await call('/management/student-reentry/'+pending.id+'/decision','POST',{decision:'approve'},authorized)).status,200);
});
test('declined requests do not activate accounts and can be requested again after cooldown',async()=>{
 const {signed,auth}=await deactivate();await student();const row=await StudentReentry.findOne({state:'pending'});await call('/management/student-reentry/'+row.id+'/decision','POST',{decision:'reject'},auth);
 const denied=await student();assert.equal(denied.status,202);assert.equal(denied.body.approvalStatus,'rejected');assert.equal((await User.findById(signed.body.user.id)).isActive,false);
 await StudentReentry.updateOne({_id:row._id},{$set:{lastRequestedAt:new Date(Date.now()-61000)}});assert.equal((await student()).body.approvalStatus,'pending');
});
test('approval is invalidated when the account is deleted again',async()=>{
 const {signed,auth}=await deactivate();await student();const row=await StudentReentry.findOne({state:'pending'});await call('/management/student-reentry/'+row.id+'/decision','POST',{decision:'approve'},auth);
 await call('/management/users/'+signed.body.user.id,'DELETE',{},auth);const next=await student();assert.equal(next.status,202);assert.equal((await StudentReentry.findById(row.id)).state,'pending');
});
test('the existing administrator Activate action also approves a retained account',async()=>{
 const {signed,auth}=await deactivate();await student();await call('/management/users/'+signed.body.user.id+'/status','PATCH',{active:true},auth);assert.equal((await student()).status,200);
});
test('faculty reviewer grants require an administrator and no privilege is inferred from a student field',async()=>{
 const auth=await staff(owner),body={campusRole:'student',accountRole:'faculty',department:'Computer Science & Engineering',canReviewStudentReentry:true};
 assert.equal((await call('/management/users/'+unassigned.id,'PATCH',body,await staff(unassigned))).status,403);
 assert.equal((await call('/management/users/'+unassigned.id,'PATCH',body,auth)).status,200);
 assert.equal((await call('/session','GET',undefined,await staff(unassigned))).body.user.canReviewStudentReentry,true);
});

test('returning inactive students can request approval through their known social username',async()=>{
 const {signed}=await deactivate();await User.updateOne({_id:signed.body.user.id},{$set:{campusRole:'department_coordinator'}});const request=await student(signed.body.user.username);
 assert.equal(request.status,202,JSON.stringify(request.body));assert.equal(request.body.approvalRequired,true);
 assert.equal(await Session.countDocuments({user:signed.body.user.id}),0);
});
test('a crash after verified cleanup and identity removal can recover the opaque re-entry marker',async()=>{
 const {signed}=await deactivate();const row=await StudentReentry.findOne();
 await StudentReentry.updateOne({_id:row._id},{$set:{state:'cleanup_pending',cleanupVerified:true}});
 await User.deleteOne({_id:signed.body.user.id});academicId=new mongoose.Types.ObjectId().toHexString();
 const request=await student();assert.equal(request.status,202,JSON.stringify(request.body));
 assert.equal((await StudentReentry.findById(row.id)).state,'pending');
});
test('unconfirmed permanent cleanup cannot be bypassed by another university login',async()=>{
 const {signed}=await deactivate();const row=await StudentReentry.findOne();
 await StudentReentry.updateOne({_id:row._id},{$set:{state:'cleanup_pending',cleanupVerified:false}});
 await User.deleteOne({_id:signed.body.user.id});
 const request=await student();assert.equal(request.status,409);assert.equal(await User.countDocuments({portalPrincipal:principal}),0);
 assert.ok(sourceCalls.some(args=>args[1]==='/campus/ams/logout'));
});

test('a returning student can regain access again after a second removal and approval',async()=>{
 const {signed,auth}=await deactivate();
 let restored=signed;
 for(let cycle=0;cycle<2;cycle++){
  if(cycle)assert.equal((await call('/management/users/'+restored.body.user.id,'DELETE',{},auth)).status,200);
  const pending=await student();
  assert.equal(pending.status,202);
  assert.equal(pending.body.csrfToken,undefined);
  const row=await StudentReentry.findOne({state:'pending'});
  assert.equal((await call('/management/student-reentry/'+row.id+'/decision','POST',{decision:'approve'},auth)).status,200);
  restored=await student();
  assert.equal(restored.status,200);
  assert.equal(restored.body.user.id,signed.body.user.id);
 }
});

test('global Community pause blocks student reads and preserves sign-in and staff controls',async()=>{
 const user=await student(),auth=await staff(owner);
 const set=communityEnabled=>call('/admin/community-policy','PUT',{communityEnabled,postsEnabled:true,reelsEnabled:true,maxReelSeconds:90},auth);
 assert.equal((await set(false)).status,200);
 for(const endpoint of ['/community/feed-page','/stories','/reels','/recommendations/members']){
  const result=await call(endpoint,'GET',undefined,user);
  assert.equal(result.status,503,endpoint);
  assert.match(result.body.message,/Community is paused/);
 }
 assert.equal((await call('/session','GET',undefined,user)).status,200);
 assert.equal((await call('/admin/community-policy','GET',undefined,auth)).status,200);
 assert.equal((await set(true)).status,200);
 assert.equal((await call('/community/feed-page','GET',undefined,user)).status,200);
});
