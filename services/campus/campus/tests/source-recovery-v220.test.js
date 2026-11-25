import {COLLEGE_ACCESS_MESSAGE} from '../../../../shared/college-connection.mjs';
import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import User from '../../models/User.js';
import {Session,AcademicLink} from '../models.js';
import {encryptToken,decryptToken} from '../security.js';
import {renewRememberedSource,refreshUniversityRecords} from '../services/source-refresh.js';
let user,session,link,calls,config;const key='e'.repeat(64),sid='123456789012345678901234';
before(async()=>{await mongoose.connect('mongodb://127.0.0.1:27017/campus_test_recovery_v220_'+process.pid);await Promise.all([User.init(),Session.init(),AcademicLink.init()]);});
after(async()=>{await mongoose.connection.dropDatabase();await mongoose.disconnect();});
beforeEach(async()=>{
 for(const c of Object.values(mongoose.connection.collections))await c.deleteMany({});
 user=await User.create({username:'fixture',email:'fixture@example.test',password:'not-a-real-password-hash',role:'student',portalOnly:true,portalPrincipal:'vtu00000',portalAcademicId:sid,portalPrincipalVerifiedAt:new Date(),portalPasswordSetAt:new Date()});
 session=await Session.create({user:user._id,tokenHash:'fictional-token',csrfToken:'fictional-csrf',expiresAt:new Date(Date.now()+60000)});
 link=await AcademicLink.create({user:user._id,academicId:sid,email:user.email,sealedToken:encryptToken('old-source-token',key),sealedPortalPassword:encryptToken(JSON.stringify({userId:user.id,principal:user.portalPrincipal,password:'fictional-AMS-secret'}),key)});
 calls=[];config={linkKey:key,academic:{request:async(_token,path)=>{if(path==='/campus/ams/refresh')throw Object.assign(new Error('Expired'),{status:401});return {};},internal:async(path,body)=>{calls.push({path,body});return {token:'renewed-source-token',portalPrincipal:user.portalPrincipal,user:{id:sid},syncPending:true,refreshAvailable:true,syncStatus:{state:'syncing'}};}}};
});
const renew=()=>renewRememberedSource(user,config,{sessionId:session._id});
test('expired AMS quietly renews the same source owner without issuing a new app session',async()=>{
 const result=await refreshUniversityRecords(user,config,{sessionId:session._id});assert.equal(result.renewed,true);assert.equal(result.queued,true);assert.equal(calls[0].path,'/campus/portal-login/session');assert.equal(calls[0].body.username,user.portalPrincipal);assert.equal(calls[0].body.password,'fictional-AMS-secret');assert.equal(calls[0].body.answer,'');assert.doesNotMatch(JSON.stringify(result),/fictional-AMS-secret|renewed-source-token/);assert.equal(await Session.countDocuments(),1);assert.equal(decryptToken((await AcademicLink.findById(link.id).select('+sealedToken')).sealedToken,key),'renewed-source-token');
});
test('a valid source session performs no remembered-password login',async()=>{config.academic.request=async()=>({queued:true});assert.equal((await refreshUniversityRecords(user,config,{sessionId:session._id})).queued,true);assert.equal(calls.length,0);});
test('a university CAPTCHA stops repeated silent attempts until manual reconnection resets the state',async()=>{
 config.academic.internal=async()=>{calls.push(1);return {verificationRequired:true,challenge:{requiresCaptcha:true}};};assert.equal(await renew(),null);await AcademicLink.updateOne({_id:link.id},{$set:{'sourceRenewal.nextAt':new Date(0)}});assert.equal(await renew(),null);assert.equal(calls.length,1);await AcademicLink.updateOne({_id:link.id},{$set:{sourceRenewal:{}}});await renew();assert.equal(calls.length,2);
});
test('concurrent source expiry admits only one automatic login',async()=>{
 let release;const original=config.academic.internal;config.academic.internal=async(...args)=>{await new Promise(r=>{release=r;});return original(...args);};const first=renew();while(!release)await new Promise(r=>setImmediate(r));assert.equal((await renew()).retryAfter>0,true);release();assert.equal((await first).renewed,true);assert.equal(calls.length,1);
});
test('wrong source identity cannot replace the stored token',async()=>{config.academic.internal=async()=>({token:'wrong-owner-token',user:{id:sid},portalPrincipal:'vtu99999'});assert.equal(await renew(),null);assert.equal(decryptToken((await AcademicLink.findById(link.id).select('+sealedToken')).sealedToken,key),'old-source-token');});
test('logout during source authentication prevents committing its response',async()=>{config.academic.internal=async()=>{await Session.deleteOne({_id:session.id});return {token:'new-token',portalPrincipal:user.portalPrincipal,user:{id:sid}};};assert.equal(await renew(),null);assert.equal(decryptToken((await AcademicLink.findById(link.id).select('+sealedToken')).sealedToken,key),'old-source-token');});
test('removing remembered credentials during authentication fences a late response',async()=>{config.academic.internal=async()=>{await AcademicLink.updateOne({_id:link.id},{$unset:{sealedPortalPassword:1}});return {token:'new-token',portalPrincipal:user.portalPrincipal,user:{id:sid}};};assert.equal(await renew(),null);assert.equal(decryptToken((await AcademicLink.findById(link.id).select('+sealedToken')).sealedToken,key),'old-source-token');});
test('outages back off while rejected credentials stop automatic retries',async()=>{
 for(const status of [503,400]){await AcademicLink.updateOne({_id:link.id},{$set:{sourceRenewal:{}}});let count=0;config.academic.internal=async()=>{count++;throw Object.assign(new Error('Upstream'),{status});};await renew();await renew();assert.equal(count,1);assert.equal((await AcademicLink.findById(link.id)).sourceRenewal.state,status===400?'password_required':'waiting');}
});
test('expired app sessions and mismatched credential owners cannot call the university',async()=>{await Session.deleteMany({});assert.equal(await renew(),null);assert.equal(calls.length,0);});

test('an explicit source refusal pauses repeated source requests without replacing records or tokens',async()=>{
 config.academic.internal=async()=>{calls.push(1);throw Object.assign(new Error(COLLEGE_ACCESS_MESSAGE),{status:503,retryAfter:60});};
 const first=await renew();assert.equal(first.accessRestricted,true);assert.equal(first.queued,false);assert.equal((await AcademicLink.findById(link.id)).sourceRenewal.state,'access_restricted');
 for(let n=0;n<5;n++)assert.equal((await refreshUniversityRecords(user,config,{sessionId:session._id})).accessRestricted,true);
 assert.equal(calls.length,1);assert.equal(decryptToken((await AcademicLink.findById(link.id).select('+sealedToken')).sealedToken,key),'old-source-token');assert.equal(await Session.countDocuments(),1);
 await AcademicLink.updateOne({_id:link.id},{$set:{sourceRenewal:{}}});
 config.academic.internal=async()=>({token:'renewed-source-token',portalPrincipal:user.portalPrincipal,user:{id:sid},syncPending:true});
 assert.equal((await renew()).renewed,true);
});
