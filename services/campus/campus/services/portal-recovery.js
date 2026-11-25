import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import {canUsePortalPassword} from './portal-password.js';
import {fail,newToken} from '../security.js';
import {isCollegeAccessRestricted} from '../../../../shared/college-connection.mjs';

const schema=new mongoose.Schema({
 tokenHash:{type:String,unique:true},owner:{type:String,required:true},user:{type:mongoose.Schema.Types.ObjectId,required:true},
 answerHash:{type:String,required:true,select:false},verifiedAt:{type:Date,required:true},sourceState:{type:String,enum:['unavailable','access_restricted'],default:'unavailable'},expiresAt:{type:Date,required:true,index:{expires:0}}
});
export const PortalRecovery=mongoose.models.CampusPortalRecovery || mongoose.model('CampusPortalRecovery',schema);
export const recoveryLifetime=12*60*60*1000;
const verifierLifetime=7*86400000;
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');
const answerDigest=(key,token,answer)=>crypto.createHmac('sha256',key).update(token+':'+answer.trim().toUpperCase()).digest('hex');
export const isRecoveryChallenge=id=>typeof id==='string' && /^recovery_[a-f0-9]{64}$/.test(id);
export const sourceUnavailable=error=>isCollegeAccessRestricted(error) || [502,503,504,520,521,522,523,524].includes(error?.status) && !error?.retryAfter;
export async function eligibleRecovery(user,password,now=Date.now()){
 const verified=new Date(user?.portalPasswordSetAt).getTime();
 return canUsePortalPassword(user) && Number.isFinite(verified) && verified<=now && verified>now-verifierLifetime
  && typeof password==='string' && Buffer.byteLength(password,'utf8')<=72 && await bcrypt.compare(password,user.password);
}
export async function createRecovery(user,password,owner,key,{accessRestricted=false}={}){
 if(!await eligibleRecovery(user,password))return null;
 const token=newToken(),alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 const answer=Array.from({length:6},()=>alphabet[crypto.randomInt(alphabet.length)]).join('');
 // Only hashes and the already verified identity are shared across Campus replicas.
 // No password, plaintext answer or university cookie is retained here.
 await PortalRecovery.deleteMany({user:user._id,owner});
 await PortalRecovery.create({tokenHash:digest(token),owner,user:user._id,answerHash:answerDigest(key,token,answer),verifiedAt:user.portalPasswordSetAt,sourceState:accessRestricted?'access_restricted':'unavailable',expiresAt:new Date(Date.now()+120000)});
 return {verificationRequired:true,challenge:{challengeId:'recovery_'+token,requiresCaptcha:true,display:answer,recovery:true,sourceState:accessRestricted?'access_restricted':'unavailable'},message:'Verify this app access code to open your previously verified workspace. This does not sign in to the college portal or fetch new AMS records.'};
}
export async function takeRecovery(user,password,owner,key,challengeId,answer,{includeState=false}={}){
 if(!isRecoveryChallenge(challengeId))fail(400,'Reload verification and try again.');
 // Atomic consume precedes comparison: wrong answers, replay and parallel requests cannot reuse a challenge.
 const token=challengeId.slice(9);
 const row=await PortalRecovery.findOneAndDelete({tokenHash:digest(token),owner,user:user?._id,expiresAt:{$gt:new Date()}}).select('+answerHash');
 if(!row || String(row.verifiedAt?.getTime())!==String(user?.portalPasswordSetAt?.getTime()) || !await eligibleRecovery(user,password))fail(401,'Sign-in could not be verified. Start again with your current password.');
 const actual=Buffer.from(answerDigest(key,token,answer)),expected=Buffer.from(row.answerHash);
 if(actual.length!==expected.length || !crypto.timingSafeEqual(actual,expected))fail(400,'The verification code was not accepted. Start again for a fresh code.');
 return includeState?{accessRestricted:row.sourceState==='access_restricted'}:true;
}
