import User from '../../models/User.js';
import {duplicateKey} from '../security.js';
import {verifiedStudentPrincipal,defaultStudentUsername} from '../../../../shared/student-alias.mjs';
export async function ensureStudentAlias(user){
 const principal=verifiedStudentPrincipal(user);if(!principal||!/^ams_[a-f0-9]{24}$/i.test(user.username||''))return user;
 const base=defaultStudentUsername(user.name,principal);
 for(let i=0;i<4;i++){
  const suffix=i?`_${String(user._id).slice(-4)}${i===1?'':i}`:'',username=base.slice(0,30-suffix.length)+suffix;
  try{const updated=await User.findOneAndUpdate({_id:user._id,username:user.username,portalPrincipal:user.portalPrincipal},{$set:{username}},{returnDocument:'after',runValidators:true});return updated||await User.findById(user._id)||user;}catch(error){if(!duplicateKey(error))throw error;}
 }
 throw new Error('Unable to allocate a unique student handle.');
}
export async function repairStudentAliases(){
 let after=null,count=0;
 while(true){const users=await User.find({role:'student',portalOnly:true,portalPrincipalVerifiedAt:{$type:'date'},username:/^ams_[a-f0-9]{24}$/i,...(after?{_id:{$gt:after}}:{})}).sort({_id:1}).limit(100);if(!users.length)break;
  for(const user of users){await ensureStudentAlias(user);after=user._id;count++;}
 }return count;
}
