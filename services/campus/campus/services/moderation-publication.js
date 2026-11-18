import mongoose from 'mongoose';
import Reel from '../../models/Reel.js';
import Story from '../../models/Story.js';
import StoryArchive from '../../models/StoryArchive.js';
import User from '../../models/User.js';
import Comment from '../../models/Comment.js';
import LegacyPost from '../../models/Post.js';
import {CampusPost} from '../models.js';
import {CampusMedia} from './media-store.js';
import {canReadContent,acceptedAuthors,AUTHOR_FIELDS} from './community-policy.js';
import {notifyComment,notifyMentions} from './notifications.js';
import {fail} from '../security.js';

export async function publishSubmission(row,owner){
 const {CommunitySubmission}=await import('./community-review.js');
 if(await CommunitySubmission.exists({_id:row._id,withdrawnAt:{$exists:true}}) || row.kind==='story' && await StoryArchive.exists({originalStory:row.target}))return {removed:true};
 if(row.kind==='asset'){
  const item=await CampusMedia.findOne({_id:row.target,owner:row.owner});if(!item)fail(409,'The uploaded file is no longer available.');
  await CampusMedia.updateOne({_id:item._id,owner:row.owner},{$set:{screeningState:'approved',screenedAt:new Date(),screeningSubmissionId:row._id}});return;
 }
 if(row.kind==='comment')return publishComment(row,owner);
 const Model=row.kind==='reel'?Reel:row.kind==='story'?Story:CampusPost;
 const existing=await Model.findOne({_id:row.target,user:row.owner,reviewSubmissionId:row._id}).select('isArchived moderationLocked');
 if(existing?.isArchived || existing?.moderationLocked)return {removed:true};
 if(!existing){
  if(row.operation==='edit'){
   const result=await Model.updateOne({_id:row.target,user:row.owner,moderationLocked:{$ne:true},isArchived:{$ne:true}},{$set:{...row.payload,reviewSubmissionId:row._id}},{runValidators:true});
   if(!result.matchedCount)fail(409,'The original content is no longer available for editing.');
  }else await Model.create({_id:row.target,...row.payload,user:row.owner,reviewSubmissionId:row._id,...(row.kind==='story'?{expiresAt:new Date(Date.now()+86400000)}:{})});
 }
 if(row.kind!=='story' && row.operation!=='edit')await notifyMentions({actor:owner,content:{...row.payload,user:owner},[row.kind==='reel'?'reel':'post']:row.target});

 if(row.mediaIds?.length)await CampusMedia.updateMany({_id:{$in:row.mediaIds},owner:row.owner},{$set:{screeningState:'approved',screenedAt:new Date()}});
}

async function publishComment(row,owner){
 const {parentId,targetType,legacy,text,parentComment,baseText}=row.payload;
 const Model=targetType==='reel'?Reel:legacy?LegacyPost:CampusPost;
 const parent=await Model.findOne({_id:parentId,isArchived:{$ne:true}}).populate('user',AUTHOR_FIELDS);
 if(!parent || !canReadContent(parent,owner,await acceptedAuthors(owner)))fail(409,'The conversation is no longer available.');
 let reply=null;
 if(parentComment){reply=targetType==='reel' || legacy?await Comment.findOne({_id:parentComment,targetId:parent._id,targetType}):parent.comments.id(parentComment);if(!reply)fail(409,'The original comment was removed.');}
 const separate=targetType==='reel' || legacy;
 if(row.operation==='edit'){
  if(separate){
   const result=await Comment.updateOne({_id:row.target,user:row.owner,targetId:parent._id,text:baseText},{$set:{text,editedAt:new Date(),reviewSubmissionId:row._id}});if(!result.matchedCount && !await Comment.exists({_id:row.target,reviewSubmissionId:row._id}))fail(409,'This comment changed before review finished.');
  }else{
   const result=await CampusPost.updateOne({_id:parent._id,comments:{$elemMatch:{_id:row.target,user:row.owner,text:baseText}}},{$set:{'comments.$.text':text,'comments.$.editedAt':new Date(),'comments.$.reviewSubmissionId':row._id}});if(!result.matchedCount && !await CampusPost.exists({_id:parent._id,'comments.reviewSubmissionId':row._id}))fail(409,'This comment changed before review finished.');
  }
  return;
 }
 let created;
 if(separate){
  created=await Comment.findById(row.target);
  if(!created)created=await Comment.create({_id:row.target,user:row.owner,text,targetId:parent._id,targetType,[targetType==='reel'?'reel':'post']:parent._id,parentComment:parentComment || null,reviewSubmissionId:row._id});
  await Model.updateOne({_id:parent._id,isArchived:{$ne:true}},{$addToSet:{comments:created._id}});
 }else{
  created={_id:row.target,user:row.owner,text,parentComment:parentComment || null,createdAt:new Date(),reviewSubmissionId:row._id};
  await CampusPost.updateOne({_id:parent._id,'comments._id':{$ne:row.target},isArchived:{$ne:true}},{$push:{comments:created}});
 }
 await notifyComment({actor:owner,content:parent,[targetType==='reel'?'reel':'post']:parent._id,comment:created,parent:reply});
}

export async function submissionApplied(row){
 if(row.kind==='asset')return !!await CampusMedia.exists({_id:row.target,owner:row.owner,screeningSubmissionId:row._id});
 if(row.kind==='comment')return row.payload?.legacy || row.payload?.targetType==='reel'?!!await Comment.exists({_id:row.target,reviewSubmissionId:row._id}):!!await CampusPost.exists({_id:row.payload?.parentId,'comments.reviewSubmissionId':row._id});
 return !!await (row.kind==='reel'?Reel:row.kind==='story'?Story:CampusPost).exists({_id:row.target,user:row.owner,reviewSubmissionId:row._id});
}
