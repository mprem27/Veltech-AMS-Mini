import {randomBytes,createHmac} from 'node:crypto';
import User from '../../models/User.js';
import {AcademicLink,Session} from '../models.js';
import {encryptToken,decryptToken,fail} from '../security.js';
import {verifiedPortalStudent} from './portal-password.js';
import {academicLinks} from './academic-links.js';
import {queueSecondary} from './university-sources.js';
import {isCollegeAccessRestricted,SAVED_COLLEGE_MESSAGE} from '../../../../shared/college-connection.mjs';

const restrictedResult=()=>({queued:false,accessRestricted:true,partial:true,refreshAvailable:false,reconnectRequired:true,message:SAVED_COLLEGE_MESSAGE});

// The remembered password is used only with the fixed, authenticated academic
// bridge. A challenge stops automatic login attempts until manual verification.
export async function renewRememberedSource(user,config,{sessionId}={}){
 if(!sessionId || !config.linkKey || !verifiedPortalStudent(user))return null;
 const authorized=async()=>!!(await Session.exists({_id:sessionId,user:user._id,expiresAt:{$gt:new Date()}}) && await User.exists({_id:user._id,isActive:{$ne:false},portalPrincipal:user.portalPrincipal,portalAcademicId:user.portalAcademicId}));
 if(!await authorized())return null;
 const link=await AcademicLink.findOne({user:user._id}).select('+sealedPortalPassword');
 if(!link?.sealedPortalPassword || link.academicId!==user.portalAcademicId || link.email!==user.email)return null;
 if(link.sourceRenewal?.state==='access_restricted')return restrictedResult();
 let saved;
 try{saved=JSON.parse(decryptToken(link.sealedPortalPassword,config.linkKey));}catch{return null;}
 if(saved.userId!==String(user._id) || saved.principal!==user.portalPrincipal || typeof saved.password!=='string' || !saved.password)return null;
 const lease=randomBytes(24).toString('hex'),now=new Date();
 const held=await AcademicLink.findOneAndUpdate({_id:link._id,sealedPortalPassword:link.sealedPortalPassword,'sourceRenewal.state':{$nin:['verification_required','password_required','access_restricted']},$or:[{'sourceRenewal.nextAt':{$lte:now}},{'sourceRenewal.nextAt':null}]},{$set:{sourceRenewal:{state:'checking',lease,nextAt:new Date(+now+300000)}}},{returnDocument:'after'});
 if(!held)return ['checking','waiting'].includes(link.sourceRenewal?.state) && link.sourceRenewal.nextAt>now?{queued:false,retryAfter:Math.min(300,Math.max(1,Math.ceil((link.sourceRenewal.nextAt-now)/1000))),message:'University reconnection is waiting. Saved records remain available.'}:null;
 const fence={_id:link._id,sealedPortalPassword:link.sealedPortalPassword,'sourceRenewal.lease':lease};
 const mark=state=>AcademicLink.updateOne(fence,{$set:{'sourceRenewal.state':state}});
 let result;
 try{
  result=await config.academic.internal('/campus/portal-login/session',{owner:createHmac('sha256',config.linkKey).update('renew:'+String(user._id)+':'+lease).digest('hex'),username:saved.principal,password:saved.password,answer:''});
  if(result.verificationRequired){await mark('verification_required');return null;}
  if(result.portalPrincipal!==user.portalPrincipal || result.user?.id!==user.portalAcademicId || typeof result.token!=='string' || !result.token)throw Object.assign(new Error('Source identity mismatch'),{status:403});
  if(!await authorized())throw Object.assign(new Error('Session changed'),{status:403});
  const committed=await AcademicLink.updateOne(fence,{$set:{sealedToken:encryptToken(result.token,config.linkKey),managed:false,...(result.sourceNode?{sourceNode:result.sourceNode}:{}),linkedAt:new Date(),'sourceRenewal.state':'renewed'}});
  if(!committed.modifiedCount)throw Object.assign(new Error('Connection changed'),{status:409});
  return {queued:result.syncPending===true || result.syncStatus?.state==='syncing',renewed:true,partial:!!result.partial,refreshAvailable:!!result.refreshAvailable,syncStatus:result.syncStatus,message:'University connection renewed. Records update as each section finishes.'};
 }catch(error){
  if(result?.token)try{await config.academic.request(result.token,'/campus/ams/logout','POST',{},{nodeId:result.sourceNode});}catch{}
  if(!await authorized() || !await AcademicLink.exists(fence))return null;
  if(isCollegeAccessRestricted(error)){await mark('access_restricted');return restrictedResult();}
  await mark([400,401,403].includes(error.status)?'password_required':'waiting');
  return [400,401,403].includes(error.status)?null:{queued:false,retryAfter:300,message:'University reconnection is waiting. Saved records remain available.'};
 }finally{saved.password='';}
}

export async function refreshUniversityRecords(user,config,options={}){
 if(verifiedPortalStudent(user) && await AcademicLink.exists({user:user._id,academicId:user.portalAcademicId,'sourceRenewal.state':'access_restricted'}))return restrictedResult();
 try{return await academicLinks(config).read(user,'/campus/ams/refresh','POST',{});}
 catch(error){
  let recovery;
  if([401,409].includes(error.status)){
   recovery=await renewRememberedSource(user,config,options);if(recovery?.renewed || recovery?.accessRestricted)return recovery;
  }
  if([401,409,502,503].includes(error.status) && verifiedPortalStudent(user)){
   try{const fallback=await queueSecondary(user,config);if(fallback.queued===true || fallback.retryAfter)return {...fallback,secondary:true,partial:true,refreshAvailable:false,reconnectRequired:true,notes:['Checking available published results. Reconnect your college account to update attendance, timetable and internal marks.']};}catch{}
  }
  if(recovery)return recovery;
  if(error.status===401)fail(409,'Sign in to the university source again to refresh your records. Your app account stays signed in.');
  throw error;
 }
}
