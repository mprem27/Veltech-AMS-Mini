import {checkStudentReentry,consumeStudentReentry} from '../services/student-reentry.js';
import {isCollegeAccessRestricted} from '../../../../shared/college-connection.mjs';
import {studentDefaultUsername} from '../services/student-display.js';
import {refreshUniversityRecords} from '../services/source-refresh.js';
import {duplicateKey} from '../security.js';
import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import User from '../../models/User.js';
import {AcademicLink} from '../models.js';
import {createRecovery,takeRecovery,isRecoveryChallenge,recoveryLifetime,sourceUnavailable} from '../services/portal-recovery.js';
import {queueSecondary} from '../services/university-sources.js';
import {publicUser,campusRole} from '../policy.js';
import {encryptToken,decryptToken,newToken,fail} from '../security.js';
import {issueSession} from '../services/sessions.js';
import {verifiedPortalStudent,requiresUniversitySignIn} from '../services/portal-password.js';
const cookieName='campus_portal_browser';
const cookiePath='/api/campus/portal';
function browserOwner(req,config){
 const token=(req.headers.cookie || '').split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieName+'='))?.slice(cookieName.length+1);
 if(!/^[a-f0-9]{64}$/.test(token || ''))fail(409,'Load a fresh AMS challenge in this browser.');
 return crypto.createHmac('sha256',config.linkKey).update(token).digest('hex');
}
export async function resolveCampusPortal(result){
 const principal=result.portalPrincipal;
 if(typeof principal!=='string' || !principal.trim() || principal.length>100 || !/^[a-f0-9]{24}$/i.test(result.user?.id || '') || typeof result.token!=='string' || !result.user?.email)fail(502,'AMS did not confirm a supported student identity.');
 let user=await User.findOne({portalPrincipal:principal});
 if(user){
  if(user.role!=='student' || campusRole(user)==='admin' || user.isActive===false || !user.portalPrincipalVerifiedAt || user.portalAcademicId!==result.user.id)fail(403,'Use campus password sign-in for this account, or contact the administrator.');
  if(/^ams_[a-f0-9]{24}$/i.test(user.username||'')){const preferred=studentDefaultUsername(user.name,principal);if(preferred&&!await User.exists({username:preferred,_id:{$ne:user._id}})){await User.updateOne({_id:user._id,username:user.username},{$set:{username:preferred}});user=await User.findById(user._id);}}
  return user;
 }
 let preferred=studentDefaultUsername(result.user.name,principal)||'student_'+newToken().slice(0,12);if(await User.exists({username:preferred}))preferred=preferred.slice(0,23)+'_'+newToken().slice(0,6);
 try{user=await User.create({username:preferred,email:result.user.email,password:await bcrypt.hash(newToken(),12),name:String(result.user.name || 'Student').slice(0,120),role:'student',isActive:true,portalOnly:true,portalPrincipal:principal,portalAcademicId:result.user.id,portalPrincipalVerifiedAt:new Date()});}
 catch(error){if(!duplicateKey(error))throw error;user=await User.findOne({portalPrincipal:principal});if(!user || user.role!=='student' || campusRole(user)==='admin' || user.isActive===false || !user.portalPrincipalVerifiedAt || user.portalAcademicId!==result.user.id)fail(409,'An existing campus identity needs a verified migration. No account was merged by email.');}
 return user;
}
export function registerPortalLogin(router,config){
 router.post('/academics/ams/refresh',config.auth,async(req,res)=>res.json(await refreshUniversityRecords(req.user,config,{sessionId:req.session._id})));
 router.post('/portal/challenge',async(req,res)=>{
  if(!config.linkKey)fail(503,'Configure the persistent academic encryption key before AMS sign-in.');
  const browser=newToken(),owner=crypto.createHmac('sha256',config.linkKey).update(browser).digest('hex');
  const result=await config.academic.internal('/campus/portal-login/challenge',{owner});
  res.cookie(cookieName,browser,{httpOnly:true,sameSite:'strict',secure:config.cookieSecure,maxAge:5*60000,path:cookiePath});
  res.json(result);
 });
 const portalSignIn=async(req,res,{fresh=true}={})=>{
  if(!config.linkKey)fail(503,'Configure the persistent academic encryption key before AMS sign-in.');
  const {username,password,challengeId,answer=''}=req.body || {};
  if(typeof username!=='string' || !username.trim() || username.length>100 || typeof password!=='string' || !password || password.length>200 || (challengeId!==undefined && (typeof challengeId!=='string' || challengeId.length<20 || challengeId.length>100)) || typeof answer!=='string' || answer.length>30)fail(400,'Enter your AMS username and password, and the verification answer if requested.');
  let owner;
  if(challengeId)owner=browserOwner(req,config);
  else {
   const browser=newToken();owner=crypto.createHmac('sha256',config.linkKey).update(browser).digest('hex');
   res.cookie(cookieName,browser,{httpOnly:true,sameSite:'strict',secure:config.cookieSecure,maxAge:5*60000,path:cookiePath});
  }
  let result;
  const principal=username.trim().toLowerCase();
  if(isRecoveryChallenge(challengeId)){
   if(config.outageLoginEnabled===false)fail(503,'College verification is temporarily unavailable. Please try again shortly.');
   const user=await User.findOne({portalPrincipal:principal});
   const recovery=await takeRecovery(user,password,owner,config.linkKey,challengeId,answer,{includeState:true});
   if(req.user && String(req.user._id)!==String(user._id))fail(403,'Sign out before switching accounts.');
   const {csrfToken}=await issueSession(user,res,config,{maxAge:recoveryLifetime,authMethod:'portal-outage'});
   // Published results do not require an invented AMS session. Failures retain saved records.
   void queueSecondary(user,config).catch(()=>{});
   res.clearCookie(cookieName,{httpOnly:true,sameSite:'strict',secure:config.cookieSecure,path:cookiePath});
   return res.json({user:publicUser(user),csrfToken,limitedConnection:true,partial:true,accessRestricted:recovery.accessRestricted,message:recovery.accessRestricted?'College connection restricted. You can use your app account and saved records; fresh AMS data is unavailable.':'College connection unavailable. Saved records remain available; new records will appear when the college service recovers.'});
  }
  try{result=await config.academic.internal('/campus/portal-login/session',{owner,username:principal,password,...(challengeId?{challengeId}:{}),answer,requireChallenge:fresh});}
  catch(error){
   if(fresh && config.outageLoginEnabled!==false && sourceUnavailable(error)){
    const user=await User.findOne({portalPrincipal:principal});
    if(!req.user || String(req.user._id)===String(user?._id)){
     const recovery=await createRecovery(user,password,owner,config.linkKey,{accessRestricted:isCollegeAccessRestricted(error)});
     if(recovery)return res.json(recovery);
    }
   }
   throw error;
  }
  if(result.verificationRequired){
   const challenge=result.challenge;
   if(!challenge || typeof challenge.challengeId!=='string' || challenge.requiresCaptcha!==true)fail(502,'AMS requested unsupported verification. Retry when the portal is available.');
   return res.json({verificationRequired:true,challenge});
  }
  if(req.user && (req.user.portalPrincipal!==result.portalPrincipal || req.user.portalAcademicId!==result.user?.id)){
   try{await config.academic.request(result.token,'/campus/ams/logout','POST',{},{nodeId:result.sourceNode});}catch{}
   fail(403,'Sign in with the AMS account already linked to this workspace. Sign out before switching accounts.');
  }
  if(typeof result.portalPrincipal!=='string' || result.portalPrincipal.trim().toLowerCase()!==username.trim().toLowerCase()){
   try{if(result.token)await config.academic.request(result.token,'/campus/ams/logout','POST',{},{nodeId:result.sourceNode});}catch{}
   fail(502,'AMS returned a different student identity. No workspace was linked.');
  }
  if(!/^[a-f0-9]{24}$/i.test(result.user?.id || '') || typeof result.token!=='string' || !result.user?.email)fail(502,'The college portal did not confirm your student record. Please retry.');
  let reentry;
  try{reentry=await checkStudentReentry(result,config);}
  catch(error){
   try{await config.academic.request(result.token,'/campus/ams/logout','POST',{},{nodeId:result.sourceNode});}catch{}
   throw error;
  }
  if(reentry?.approvalRequired){
   try{await config.academic.request(result.token,'/campus/ams/logout','POST',{},{nodeId:result.sourceNode});}catch{}
   res.clearCookie(cookieName,{httpOnly:true,sameSite:'strict',secure:config.cookieSecure,path:cookiePath});
   return res.status(202).json(reentry);
  }
  const user=await resolveCampusPortal(result);
  await consumeStudentReentry(reentry,user);
  // Only an exact, upstream-verified portal-only student binding may acquire
  // an application verifier. bcrypt must never silently truncate credentials.
  if(verifiedPortalStudent(user)){
   const supported=Buffer.byteLength(password,'utf8')<=72;
   user.password=await bcrypt.hash(supported?password:newToken(),12);user.portalPasswordSetAt=supported?new Date():undefined;await user.save();
  }
  await AcademicLink.findOneAndUpdate({user:user._id},{$set:{academicId:result.user.id,email:user.email,sealedToken:encryptToken(result.token,config.linkKey),managed:false,...(result.sourceNode?{sourceNode:result.sourceNode}:{}),sourceRenewal:{},linkedAt:new Date(),...(req.body.rememberPassword===true?{sealedPortalPassword:encryptToken(JSON.stringify({userId:String(user._id),principal:result.portalPrincipal,password}),config.linkKey),portalPasswordUpdatedAt:new Date()}:{})},...(req.body.rememberPassword===false?{$unset:{sealedPortalPassword:1,portalPasswordUpdatedAt:1}}:{})},{upsert:true});
  const current=await User.findById(user._id).select('+permanentDeletionPending');
  if(!current || current.isActive===false || current.permanentDeletionPending)fail(409,'Your account changed during sign-in. Sign in again after staff approval.');
  const {csrfToken}=await issueSession(current,res,config);
  res.clearCookie(cookieName,{httpOnly:true,sameSite:'strict',secure:config.cookieSecure,path:cookiePath});
  res.json({user:publicUser(user),csrfToken,partial:!!result.partial,syncPending:!!result.syncPending,notes:result.notes || [],syncStatus:result.syncStatus,refreshAvailable:!!result.refreshAvailable,amsSessionExpiresIn:result.amsSessionExpiresIn || 0,source:'ams-manual-login'});
 };
 router.get('/portal/connection',config.auth,async(req,res)=>{
  const link=await AcademicLink.findOne({user:req.user._id}).select('+sealedPortalPassword');
  res.json({username:req.user.portalPrincipal || '',savedPasswordAvailable:!!link?.sealedPortalPassword && verifiedPortalStudent(req.user)});
 });
 router.delete('/portal/connection',config.auth,async(req,res)=>{await AcademicLink.updateOne({user:req.user._id},{$unset:{sealedPortalPassword:1,portalPasswordUpdatedAt:1,sourceRenewal:1}});res.json({removed:true});});
 router.post('/portal/reconnect',config.auth,async(req,res)=>{
  if(!verifiedPortalStudent(req.user))fail(403,'Only your verified student account can reconnect to AMS.');
  let password=req.body?.password;
  if(!password){
   const link=await AcademicLink.findOne({user:req.user._id}).select('+sealedPortalPassword');
   if(link?.sealedPortalPassword && config.linkKey){try{const saved=JSON.parse(decryptToken(link.sealedPortalPassword,config.linkKey));if(saved.userId===String(req.user._id) && saved.principal===req.user.portalPrincipal)password=saved.password;}catch{}}
  }
  if(typeof password!=='string' || !password)return res.json({passwordRequired:true,username:req.user.portalPrincipal,message:'Enter your current AMS password to link this connection.'});
  req.body={username:req.user.portalPrincipal,password,challengeId:req.body?.challengeId,answer:req.body?.answer || '',rememberPassword:req.body?.rememberPassword!==false};
  try{await portalSignIn(req,res,{fresh:false});}catch(error){if(error.status===400)return res.status(400).json({verificationRetryRequired:true,message:'AMS did not accept the verification. Reload the CAPTCHA and retry. Use a different password only if your university password changed.'});throw error;}
 });
 router.post('/portal/login',(req,res)=>portalSignIn(req,res));
 router.post('/portal/sign-in',async(req,res)=>{
  const {identity,password,verifyUniversity}=req.body || {};
  if(typeof identity!=='string' || !identity.trim() || identity.length>200 || typeof password!=='string' || !password || password.length>200 || (verifyUniversity!==undefined && typeof verifyUniversity!=='boolean'))fail(400,'Enter your username or email and password.');
  const clean=identity.trim().toLowerCase();
  const mailbox=/^(vtu[0-9]{3,12})(?:@veltech\.edu\.in)?$/.exec(clean);
  const user=await User.findOne({$or:[{email:clean},{username:clean},{recoveryEmail:clean,recoveryEmailVerifiedAt:{$type:'date'}},...(mailbox?[{portalPrincipal:mailbox[1]}]:[])]});
  const returningStudent=user?.role==='student' && user.portalOnly===true && campusRole(user)!=='admin' && user.portalPrincipalVerifiedAt && /^vtu[0-9]{3,12}$/i.test(user.portalPrincipal || '') && /^[a-f0-9]{24}$/i.test(user.portalAcademicId || '');
  if(user?.isActive===false && !returningStudent)fail(401,'Incorrect username or password.');

  if(user && !requiresUniversitySignIn(user) && Buffer.byteLength(password,'utf8')<=72 && await bcrypt.compare(password,user.password)){
   const {csrfToken}=await issueSession(user,res,config);return res.json({user:publicUser(user),csrfToken});
  }
  // A known staff member's password must never be sent to AMS.
  if(user && (user.role!=='student' || campusRole(user)==='admin' || !user.portalOnly && campusRole(user)!=='student'))fail(401,'Incorrect username or password.');
  const portalIdentity=mailbox?.[1] || (verifiedPortalStudent(user) || returningStudent?user.portalPrincipal:'');
  if(!portalIdentity)fail(401,'Incorrect username or password.');
  req.body={username:portalIdentity,password,rememberPassword:req.body.rememberPassword===true,...(req.body.challengeId?{challengeId:req.body.challengeId,answer:req.body.answer}:{})};
  await portalSignIn(req,res);
 });
}
