import test,{before,after,beforeEach,mock} from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from '../../models/User.js';
import Event from '../../models/Event.js';
import Registration from '../../models/EventRegistration.js';
import {CommunityReport} from '../models/community-report.js';
import {Session,AcademicLink} from '../models.js';
import {newToken,hashToken} from '../security.js';
import {createCampusApp} from '../server.js';
const origin='http://localhost:5173';let server,base,admin,legacy,calls=[];
const challenge={challengeId:'browser-bound-fixture-11200000',requiresCaptcha:true,display:'SAMPLE'};
const academic={request:async()=>[],internal:async(path,body)=>{calls.push({path,body});if(path.endsWith('/challenge'))return challenge;if(body.requireChallenge&&!body.challengeId)return {verificationRequired:true,challenge};return {token:'fixture-upstream-token',portalPrincipal:'vtu00000',user:{id:'a'.repeat(24),email:'opaque@portal.invalid',name:'Sample Student'}};}};
async function auth(user){const token=newToken(),csrf=newToken();await Session.create({user:user.id,tokenHash:hashToken(token),csrfToken:csrf,expiresAt:new Date(Date.now()+86400000)});return {cookie:'campus_session='+token,csrf};}
async function call(path,{method='GET',body,as,headers={}}={}){const response=await fetch(base+path,{method,headers:{Origin:origin,...(body?{'Content-Type':'application/json'}:{}),...(as?{Cookie:as.cookie,'X-CSRF-Token':as.csrf}:{}),...headers},body:body?JSON.stringify(body):undefined});return {status:response.status,data:await response.json(),cookie:response.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ')};}
before(async()=>{await mongoose.connect('mongodb://127.0.0.1:27017/campus_test_security_v112_'+process.pid);await Promise.all([User.init(),Session.init(),AcademicLink.init()]);server=createCampusApp({origins:[origin],linkKey:'b'.repeat(64),academic,loginLimit:1000}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));base='http://127.0.0.1:'+server.address().port+'/api/campus';});
after(async()=>{await new Promise(resolve=>server.close(resolve));await mongoose.connection.dropDatabase();await mongoose.disconnect();});
beforeEach(async()=>{for(const collection of Object.values(mongoose.connection.collections))await collection.deleteMany({});calls=[];const password=await bcrypt.hash('fixture-password',4);admin=await User.create({username:'sample_admin',name:'Admin',email:'admin@example.test',role:'admin',password});legacy=await User.create({username:'legacy_student',name:'Legacy student',email:'vtu00999@veltech.edu.in',role:'student',password});});
test('fresh public student login cannot turn off the university challenge with request fields',async()=>{
 for(const path of ['/portal/sign-in','/portal/login']){
  const result=await call(path,{method:'POST',body:{identity:'vtu00000',username:'vtu00000',password:'fixture-password',requireChallenge:false}});
  assert.equal(result.status,200);assert.equal(result.data.verificationRequired,true);assert.equal(calls.at(-1).body.requireChallenge,true);
 }
 assert.equal(await Session.countDocuments(),0);
});
test('the fresh challenge remains bound to the browser before an application session is issued',async()=>{
 const first=await call('/portal/sign-in',{method:'POST',body:{identity:'vtu00000',password:'fixture-password'}});
 const body={identity:'vtu00000',password:'fixture-password',challengeId:challenge.challengeId,answer:'user-entered',rememberPassword:true};
 assert.equal((await call('/portal/sign-in',{method:'POST',body})).status,409);
 const verified=await call('/portal/sign-in',{method:'POST',body,as:{cookie:first.cookie}});
 assert.equal(verified.status,200);assert.equal(verified.data.user.accountRole,'student');assert.equal(await Session.countDocuments(),1);
 calls=[];
 const resumed=await call('/portal/reconnect',{method:'POST',body:{},as:{cookie:verified.cookie,csrf:verified.data.csrfToken}});
 assert.equal(resumed.status,200);assert.equal(calls[0].body.requireChallenge,false,'authorized reconnect can reuse the existing university flow');
});
test('legacy university accounts cannot bypass AMS through the campus password endpoints',async()=>{
 assert.equal((await call('/login',{method:'POST',body:{identity:legacy.username,password:'fixture-password'}})).status,401);
 const attempt=await call('/portal/sign-in',{method:'POST',body:{identity:legacy.email,password:'fixture-password'}});
 assert.equal(attempt.data.verificationRequired,true);assert.equal(await Session.countDocuments(),0);
});
test('staff sign-in stays local and authenticated cross-site reads are refused',async()=>{
 const signed=await call('/portal/sign-in',{method:'POST',body:{identity:admin.email,password:'fixture-password'}});
 assert.equal(signed.status,200);assert.equal(calls.length,0);
 assert.equal((await call('/session',{as:{cookie:signed.cookie},headers:{'Sec-Fetch-Site':'cross-site'}})).status,403);
 assert.equal((await call('/session',{as:{cookie:signed.cookie},headers:{'Sec-Fetch-Site':'same-origin'}})).status,200);
});
test('assigned operators with university mailboxes keep local staff authentication',async()=>{
 const operator=await User.create({username:'operator',name:'Operator',email:'vtu00444@veltech.edu.in',password:admin.password,role:'student',campusRole:'ams_operator'});
 const signed=await call('/portal/sign-in',{method:'POST',body:{identity:operator.email,password:'fixture-password'}});
 assert.equal(signed.status,200);assert.equal(signed.data.user.campusRole,'ams_operator');assert.equal(calls.length,0);
});
test('overview starts all independent permitted count queries concurrently',async()=>{
 const as=await auth(admin);let entered=0,release,started;
 const gate=new Promise(resolve=>release=resolve),allStarted=new Promise(resolve=>started=resolve),patches=[];
 for(const model of [User,Event,Registration,CommunityReport])patches.push(mock.method(model,'countDocuments',async()=>{entered++;if(entered===8)started();await gate;return 2;}));
 const pending=call('/admin/overview',{as});let timer;
 try{await Promise.race([allStarted,new Promise(resolve=>timer=setTimeout(resolve,1500))]);assert.equal(entered,8,'one sequential count must not delay the other seven');}
 finally{clearTimeout(timer);release();const result=await pending;patches.forEach(patch=>patch.mock.restore());assert.equal(result.status,200);assert.equal(Object.keys(result.data.counts).length,8);assert.ok(Date.parse(result.data.updatedAt));}
});
