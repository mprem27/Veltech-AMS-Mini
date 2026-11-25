import {COLLEGE_ACCESS_MESSAGE} from '../../../../shared/college-connection.mjs';
import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from '../../models/User.js';
import {Session} from '../models.js';
import {PortalRecovery} from '../services/portal-recovery.js';
import {createCampusApp} from '../server.js';
const origin='http://localhost:5173',password='Synthetic-fixture-pass-42';
let server,base,user,status,upstreamCalls,refused,retryAfter;
before(async()=>{
 await mongoose.connect('mongodb://127.0.0.1:27017/campus_test_outage_v113_'+process.pid);
 await Promise.all([User.init(),Session.init(),PortalRecovery.init()]);
 server=createCampusApp({origins:[origin],linkKey:'f'.repeat(64),loginLimit:1000,academic:{internal:async()=>{upstreamCalls++;throw Object.assign(new Error(refused?COLLEGE_ACCESS_MESSAGE:'College connection unavailable'),{status,...(retryAfter?{retryAfter}:{})});}}}).listen(0);
 await new Promise(resolve=>server.once('listening',resolve));base='http://127.0.0.1:'+server.address().port+'/api/campus';
});
after(async()=>{await new Promise(resolve=>server.close(resolve));await mongoose.connection.dropDatabase();await mongoose.disconnect();});
beforeEach(async()=>{
 await Promise.all([User.deleteMany({}),Session.deleteMany({}),PortalRecovery.deleteMany({})]);status=502;upstreamCalls=0;refused=false;retryAfter=0;
 user=await User.create({username:'fixture_vtu00001',email:'vtu00001@veltech.edu.in',name:'Fictional Student',password:await bcrypt.hash(password,4),role:'student',portalOnly:true,portalPrincipal:'vtu00001',portalAcademicId:'123456789012345678901234',portalPrincipalVerifiedAt:new Date(),portalPasswordSetAt:new Date()});
});
async function call(body,cookie='',path='/portal/sign-in',method='POST',csrf=''){
 const response=await fetch(base+path,{method,headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie,...(csrf?{'X-CSRF-Token':csrf}:{})},...(method==='GET'?{}:{body:JSON.stringify(body)})});
 return {status:response.status,body:await response.json(),cookies:response.headers.getSetCookie(),cookie:response.headers.getSetCookie().map(v=>v.split(';')[0]).join('; ')};
}
const start=()=>call({identity:user.portalPrincipal,password});
const answer=first=>({identity:user.portalPrincipal,password,challengeId:first.body.challenge.challengeId,answer:first.body.challenge.display});
test('outage recovery requires a fresh browser-bound code, then issues bounded app access only',async()=>{
 const first=await start();assert.equal(first.status,200);assert.equal(first.body.challenge.recovery,true);assert.equal(await Session.countDocuments(),0);
 const raw=await PortalRecovery.findOne().select('+answerHash');assert.doesNotMatch(JSON.stringify(raw),new RegExp(password+'|'+first.body.challenge.display));
 assert.equal((await call(answer(first))).status,409);
 const signed=await call(answer(first),first.cookie);assert.equal(signed.status,200);assert.equal(signed.body.limitedConnection,true);assert.ok(signed.body.csrfToken);
 const session=await Session.findOne();assert.equal(session.authMethod,'portal-outage');assert.equal(+session.expiresAt,+session.maxExpiresAt);assert.ok(session.expiresAt-Date.now()<=12*3600000);
 assert.match(signed.cookies.find(v=>v.startsWith('campus_session=')),/Max-Age=43200/);
 const resumed=await call({},signed.cookie,'/session','GET');assert.equal(resumed.status,200);assert.equal(resumed.cookies.length,0);assert.equal(+(await Session.findById(session.id)).expiresAt,+session.expiresAt);
 assert.equal((await call(answer(first),first.cookie)).status,401);
 assert.equal((await call({},signed.cookie,'/logout','POST',signed.body.csrfToken)).status,200);
 assert.equal((await call({},signed.cookie,'/session','GET')).status,401);
});
test('wrong answers consume recovery verification; attempts cannot be replayed',async()=>{
 const first=await start();assert.equal((await call({...answer(first),answer:'WRONG'},first.cookie)).status,400);assert.equal((await call(answer(first),first.cookie)).status,401);assert.equal(await Session.countDocuments(),0);
});
test('password changes, disabled accounts and expired codes fence recovery',async()=>{
 for(const change of ['password','disabled','expired']){
  const first=await start();
  if(change==='password')await User.updateOne({_id:user._id},{$set:{password:await bcrypt.hash('Different-password',4),portalPasswordSetAt:new Date(Date.now()+1000)}});
  if(change==='disabled')await User.updateOne({_id:user._id},{$set:{isActive:false}});
  if(change==='expired')await PortalRecovery.updateMany({},{$set:{expiresAt:new Date(0)}});
  assert.equal((await call(answer(first),first.cookie)).status,401);assert.equal(await Session.countDocuments(),0);
  await User.updateOne({_id:user._id},{$set:{password:await bcrypt.hash(password,4),portalPasswordSetAt:new Date(),isActive:true}});
 }
});
test('wrong passwords, unverified students and stale verifiers never gain outage access',async()=>{
 assert.equal((await call({identity:user.portalPrincipal,password:'Wrong-password'})).status,502);
 await User.updateOne({_id:user._id},{$unset:{portalPrincipalVerifiedAt:1}});assert.equal((await start()).status,502);
 await User.updateOne({_id:user._id},{$set:{portalPrincipalVerifiedAt:new Date(),portalPasswordSetAt:new Date(Date.now()-8*86400000)}});assert.equal((await start()).status,502);
 assert.equal(await Session.countDocuments(),0);assert.equal(await PortalRecovery.countDocuments(),0);
});
test('university authentication rejection never becomes application recovery',async()=>{
 for(const rejected of [400,401,403,409]){status=rejected;assert.equal((await start()).status,rejected);}
 assert.equal(await PortalRecovery.countDocuments(),0);assert.equal(await Session.countDocuments(),0);
});
test('two Campus replicas share and atomically consume recovery verification',async()=>{
 const first=await start();const other=createCampusApp({origins:[origin],linkKey:'f'.repeat(64),loginLimit:1000,academic:{internal:async()=>{throw Object.assign(new Error('Unavailable'),{status:502});}}}).listen(0);
 await new Promise(resolve=>other.once('listening',resolve));const original=base;
 try{base='http://127.0.0.1:'+other.address().port+'/api/campus';const values=await Promise.all([call(answer(first),first.cookie),call(answer(first),first.cookie)]);assert.deepEqual(values.map(v=>v.status).sort(),[200,401]);assert.equal(await Session.countDocuments(),1);}
 finally{base=original;await new Promise(resolve=>other.close(resolve));}
});

test('a source access refusal with Retry-After allows only bounded previously verified app access',async()=>{
 status=503;refused=true;retryAfter=60;
 const first=await start();assert.equal(first.status,200);assert.equal(first.body.challenge.recovery,true);assert.equal(first.body.challenge.sourceState,'access_restricted');
 assert.match(first.body.message,/does not sign in to the college portal/);
 const signed=await call(answer(first),first.cookie);assert.equal(signed.status,200);assert.equal(signed.body.accessRestricted,true);assert.equal(signed.body.limitedConnection,true);assert.equal(signed.body.refreshAvailable,undefined);
 assert.equal(upstreamCalls,1);assert.equal((await Session.findOne()).authMethod,'portal-outage');
});
test('a busy service with Retry-After does not trigger recovery or permit a new account',async()=>{
 status=503;retryAfter=3;assert.equal((await start()).status,503);assert.equal(await PortalRecovery.countDocuments(),0);
 refused=true;retryAfter=60;
 assert.equal((await call({identity:'vtu99999',password})).status,503);
 assert.equal(await User.countDocuments(),1);assert.equal(await Session.countDocuments(),0);
});
test('source restrictions never override a wrong password, disabled account or stale verification',async()=>{
 status=503;refused=true;retryAfter=60;
 assert.equal((await call({identity:user.portalPrincipal,password:'Wrong-password'})).status,503);
 await User.updateOne({_id:user._id},{$set:{isActive:false}});assert.equal((await start()).status,503);
 await User.updateOne({_id:user._id},{$set:{isActive:true,portalPasswordSetAt:new Date(Date.now()-8*86400000)}});assert.equal((await start()).status,503);
 assert.equal(await Session.countDocuments(),0);assert.equal(await PortalRecovery.countDocuments(),0);
});
