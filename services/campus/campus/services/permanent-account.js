import mongoose from 'mongoose';
import fs from 'node:fs/promises';
import bcrypt from 'bcrypt';
import User from '../../models/User.js';
import {Session,AcademicLink,CampusPost,Placement,Audit} from '../models.js';
import {CampusMedia,createMediaStore} from './media-store.js';
import {isAdminOwner} from '../../../../shared/admin-access.mjs';
import {fail,validateId} from '../security.js';

const attempts=new Map();
// Owner-only operation. A failed cleanup leaves a disabled account for retry;
// the identity is removed last, after secrets and owned content are removed.
export async function permanentlyDeleteAccount(actor,targetId,body,config){
 if(!isAdminOwner(actor))fail(403,'Only the owner administrator can permanently delete an account.');
 validateId(targetId);
 const target=await User.findById(targetId);if(!target)fail(404,'Account not found.');
 if(String(actor._id)===targetId || isAdminOwner(target))fail(409,'Owner and signed-in administrator accounts are protected.');
 if(body?.confirmation!==target.username || typeof body.password!=='string' || body.password.length>200)fail(400,'Type the exact username and your administrator password.');
 const ownerKey=String(actor._id),now=Date.now(),recent=(attempts.get(ownerKey)||[]).filter(at=>now-at<300000);if(recent.length>=5)fail(429,'Wait five minutes before another password attempt.');recent.push(now);attempts.set(ownerKey,recent);if(attempts.size>10000)for(const [id,times] of attempts)if(times.at(-1)<now-300000)attempts.delete(id);
 const owner=await User.findById(actor._id).select('+password');
 if(!owner?.password || !await bcrypt.compare(body.password,owner.password))fail(403,'The administrator password is incorrect.');
 attempts.delete(ownerKey);
 const uid=target._id,link=await AcademicLink.findOne({user:uid});
 await User.updateOne({_id:uid},{$set:{isActive:false}});
 await Session.deleteMany({user:uid});
 if(link){if(!config.academic?.internal)fail(503,'Academic cleanup is unavailable. The account is disabled; retry deletion when the academic service is connected.');
  await config.academic.internal('/campus/bridge/purge-account',{campusId:String(uid),academicId:link.academicId});
 }
 const media=await CampusMedia.find({owner:uid}),store=createMediaStore(config);
 for(const item of media){try{await fs.unlink(store.pathFor(item));}catch(error){if(error.code!=='ENOENT')throw error;}}
 await CampusMedia.deleteMany({owner:uid});
 const queries={
  CampusAcademicLink:{user:uid},CampusSession:{user:uid},CampusAdminAccount:{user:uid},
  CampusNativePushDevice:{user:uid},CampusNativePushDelivery:{user:uid},CampusNativeSourcePoll:{user:uid},
  CampusPost:{user:uid},Post:{user:uid},Reel:{user:uid},Story:{user:uid},StoryArchive:{user:uid},Comment:{user:uid},
  Follow:{$or:[{from:uid},{to:uid}]},Notification:{$or:[{toUser:uid},{fromUser:uid}]},
  CampusCommunityReport:{reporter:uid},EventRegistration:{user:uid}
 };
 for(const [name,query] of Object.entries(queries)){const model=mongoose.models[name];if(model)await model.deleteMany(query);}
 await CampusPost.updateMany({},{$pull:{likes:uid,savedBy:uid,comments:{user:uid}}});
 await Placement.updateMany({},{$pull:{savedBy:uid,applications:{user:uid}}});
 for(const name of ['Post','Reel'])if(mongoose.models[name])await mongoose.models[name].updateMany({},{$pull:{likes:uid}});
 await Audit.create({actor:actor._id,action:'account.permanently-deleted',target:targetId,details:'Owner reauthenticated; owned campus content, media and linked academic workspace removed.'});
 await User.deleteOne({_id:uid});
 return {deleted:true,id:targetId};
}
