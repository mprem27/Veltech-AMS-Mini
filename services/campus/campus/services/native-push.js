import mongoose from 'mongoose';
import {getApps,initializeApp,cert,applicationDefault} from 'firebase-admin/app';
import {getMessaging} from 'firebase-admin/messaging';
import Notification from '../../models/Notification.js';
import User from '../../models/User.js';
import {verifiedPortalStudent} from './portal-password.js';
import {queueSecondary} from './university-sources.js';
import {Session} from '../models.js';
const deviceSchema=new mongoose.Schema({installationId:{type:String,unique:true},user:{type:mongoose.Schema.Types.ObjectId,index:true},session:mongoose.Schema.Types.ObjectId,token:{type:String,select:false},enabledAt:Date,expiresAt:{type:Date,expires:0}},{timestamps:true});
const deliverySchema=new mongoose.Schema({notification:mongoose.Schema.Types.ObjectId,source:{type:String,default:'social'},device:mongoose.Schema.Types.ObjectId,user:mongoose.Schema.Types.ObjectId,status:{type:String,default:'queued'},attempts:{type:Number,default:0},nextAttemptAt:{type:Date,default:Date.now},lockedUntil:Date},{timestamps:true});deliverySchema.index({notification:1,device:1,source:1},{unique:true});
const pollSchema=new mongoose.Schema({user:{type:mongoose.Schema.Types.ObjectId,unique:true},nextAt:Date});
export const NativeSourcePoll=mongoose.models.CampusNativeSourcePoll || mongoose.model('CampusNativeSourcePoll',pollSchema);
export const NativePushDevice=mongoose.models.CampusNativePushDevice || mongoose.model('CampusNativePushDevice',deviceSchema);
export const NativePushDelivery=mongoose.models.CampusNativePushDelivery || mongoose.model('CampusNativePushDelivery',deliverySchema);
export function pushPublicConfig(env=process.env){
 const values={apiKey:env.FIREBASE_WEB_API_KEY,applicationId:env.FIREBASE_APP_ID,projectId:env.FIREBASE_PROJECT_ID,senderId:env.FIREBASE_SENDER_ID};
 const configured=!!(env.FIREBASE_SERVICE_ACCOUNT_JSON || env.GOOGLE_APPLICATION_CREDENTIALS) && Object.values(values).every(v=>typeof v==='string' && v.length>3 && v.length<250);
 return configured?{configured:true,...values}:{configured:false};
}
export const firebaseProvider={get configured(){return pushPublicConfig().configured;},async send(message){let app=getApps().find(a=>a.name==='veltech-native-push');if(!app){const credentials=process.env.FIREBASE_SERVICE_ACCOUNT_JSON?cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON)):applicationDefault();app=initializeApp({credential:credentials,projectId:process.env.FIREBASE_PROJECT_ID},'veltech-native-push');}return getMessaging(app).send(message);}};
export async function queueNativePush(notification,{provider=firebaseProvider,dispatch=true}={}){
 if(!provider.configured || !notification || notification.isRead || notification.dismissedAt)return;
 await Promise.all([NativePushDevice.init(),NativePushDelivery.init()]);
 const devices=await NativePushDevice.find({user:notification.toUser,expiresAt:{$gt:new Date()},enabledAt:{$lte:notification.createdAt}}).lean();
 for(const device of devices)await NativePushDelivery.updateOne({notification:notification._id,device:device._id,source:notification.source==='academic'?'academic':'social'},{$setOnInsert:{user:notification.toUser,status:'queued',attempts:0,nextAttemptAt:new Date()}},{upsert:true});
 if(dispatch && notification.source!=='academic')void processNativePush({provider,limit:10}).catch(()=>{});
}
export async function processNativePush({provider=firebaseProvider,limit=25,now=new Date(),readAcademic}={}){
 if(!provider.configured)return {configured:false,sent:0};let sent=0;
 for(let i=0;i<limit;i++){
  const row=await NativePushDelivery.findOneAndUpdate({$or:[{status:'queued',nextAttemptAt:{$lte:now}},{status:'sending',lockedUntil:{$lte:now}}]},{$set:{status:'sending',lockedUntil:new Date(+now+60000)},$inc:{attempts:1}},{returnDocument:'after'});if(!row)break;
  try{
   const [device,notification,user]=await Promise.all([NativePushDevice.findById(row.device).select('+token'),row.source==='academic'?Promise.resolve(null):Notification.findById(row.notification),User.exists({_id:row.user,isActive:{$ne:false}})]);
   const authorized=device && user && String(device.user)===String(row.user) && device.expiresAt>now && await Session.exists({_id:device.session,user:row.user,expiresAt:{$gt:now}});
   if(!authorized){await NativePushDelivery.updateOne({_id:row.id},{$set:{status:'cancelled',lockedUntil:null}});continue;}
   if(row.source==='academic' && !readAcademic){await NativePushDelivery.updateOne({_id:row.id},{$set:{status:'queued',lockedUntil:null,nextAttemptAt:new Date(+now+1000)},$inc:{attempts:-1}});continue;}
   let sourceNotification=notification;if(row.source==='academic' && device && readAcademic){const owner=await User.findById(row.user);const rows=await readAcademic(owner);sourceNotification=(Array.isArray(rows)?rows:[]).find(item=>String(item.id || item._id)===String(row.notification));}
   const valid=sourceNotification && (row.source==='academic' || String(sourceNotification.toUser)===String(row.user)) && !(sourceNotification.read ?? sourceNotification.isRead) && !sourceNotification.dismissedAt && await Session.exists({_id:device.session,user:row.user,expiresAt:{$gt:now}});
   if(!valid){await NativePushDelivery.updateOne({_id:row.id},{$set:{status:'cancelled',lockedUntil:null}});continue;}
   await provider.send({token:device.token,data:{kind:'campus-inbox',notificationId:String(row.notification),source:row.source || 'social',account:String(row.user),installationId:device.installationId},android:{priority:'high',ttl:3600000}});
   await NativePushDelivery.updateOne({_id:row.id},{$set:{status:'sent',lockedUntil:null}});sent++;
  }catch(error){const permanent=['messaging/registration-token-not-registered','messaging/invalid-registration-token'].includes(error.code);if(permanent)await NativePushDevice.deleteOne({_id:row.device});await NativePushDelivery.updateOne({_id:row.id},{$set:{status:permanent || row.attempts>=6?'failed':'queued',lockedUntil:null,nextAttemptAt:new Date(+now+Math.min(3600000,30000*2**row.attempts))}});}
 }
 return {configured:true,sent};
}

export async function refreshNativeInboxes(config,{provider=firebaseProvider}={}){
 if(!provider.configured)return;
 const {academicLinks}=await import('./academic-links.js');const {syncRelevantNotifications}=await import('./notifications.js');
 const devices=await NativePushDevice.find({expiresAt:{$gt:new Date()}}).sort({updatedAt:-1}).limit(1000).lean();const ids=[...new Set(devices.map(d=>String(d.user)))];
 for(let offset=0;offset<ids.length;offset+=5)await Promise.allSettled(ids.slice(offset,offset+5).map(async id=>{
  if(!await Session.exists({_id:{$in:devices.filter(d=>String(d.user)===id).map(d=>d.session)},user:id,expiresAt:{$gt:new Date()}}))return;
  const user=await User.findOne({_id:id,isActive:{$ne:false}});if(!user)return;
  await syncRelevantNotifications(user);
  if(verifiedPortalStudent(user)){
   await NativeSourcePoll.init();let admitted=false;
   try{admitted=!!await NativeSourcePoll.findOneAndUpdate({user:user._id,$or:[{nextAt:{$lte:new Date()}},{nextAt:null}]},{$set:{nextAt:new Date(Date.now()+120000)}},{upsert:true,returnDocument:'after'});}catch(error){if(error.code!==11000)throw error;}
   if(admitted){try{await academicLinks(config).read(user,'/campus/ams/refresh','POST',{});}catch(error){if([401,409,502,503].includes(error.status))try{await queueSecondary(user,config);}catch{}}}
  }
  try{const rows=await academicLinks(config).read(user,'/notifications');for(const row of (Array.isArray(rows)?rows:[]).slice(0,100)){if(!/^[a-f0-9]{24}$/i.test(row.id || row._id || '') || row.read || row.isRead || !row.createdAt)continue;await queueNativePush({_id:row.id || row._id,toUser:user._id,createdAt:new Date(row.createdAt),source:'academic'},{provider,dispatch:false});}}catch{}
 }));
 await processNativePush({provider,readAcademic:user=>academicLinks(config).read(user,'/notifications')});
}
