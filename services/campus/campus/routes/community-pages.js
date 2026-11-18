import mongoose from 'mongoose';
import {CampusPost} from '../models.js';
import Post from '../../models/Post.js';
import Reel from '../../models/Reel.js';
import User from '../../models/User.js';
import {AUTHOR_FIELDS,acceptedAuthors,canReadContent} from '../services/community-policy.js';
import {postView} from './community-extra.js';
import {reelView} from './media-social.js';
import {fail} from '../security.js';
import {refreshKeyInput,rankCandidates,contentTokens} from '../services/recommendations.js';

export function pageInput(query,stream){
 if(Object.keys(query).some(k=>!['cursor','limit','view','refreshKey'].includes(k)))fail(400,'Unsupported page filter.');
 const limit=query.limit===undefined?12:Number(query.limit),view=query.view || 'all';
 if(!Number.isInteger(limit) || limit<1 || limit>24 || !['all','following','projects','saved'].includes(view))fail(400,'Choose a page of 1–24 items and a valid feed view.');
 let cursor=null;
 if(query.cursor!==undefined){
  if(typeof query.cursor!=='string' || query.cursor.length>400 || !/^[\w-]+$/.test(query.cursor))fail(400,'Invalid page cursor.');
  try{cursor=JSON.parse(Buffer.from(query.cursor,'base64url').toString('utf8'));}catch{fail(400,'Invalid page cursor.');}
  if(cursor?.v!==1 || cursor.stream!==stream || cursor.view!==view || !/^[a-f0-9]{24}$/i.test(cursor.id || '') || typeof cursor.at!=='string' || typeof cursor.asOf!=='string' || !Number.isFinite(Date.parse(cursor.at)) || !Number.isFinite(Date.parse(cursor.asOf)) || cursor.at>cursor.asOf)fail(400,'This page cursor does not match the feed. Refresh the list.');
 }
 const requestedSeed=refreshKeyInput(query.refreshKey),seed=cursor?.seed===undefined||cursor.seed===''?requestedSeed:refreshKeyInput(cursor.seed);
 return {limit,view,cursor,asOf:cursor?.asOf || new Date().toISOString(),seed};
}
const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
export async function communityPage(user,query,stream='feed'){
 const {limit,view,cursor,asOf,seed}=pageInput(query,stream),accepted=await acceptedAuthors(user),ids=[...accepted].map(id=>new mongoose.Types.ObjectId(id));
 // Resolve only candidate authors inside the database. Filtering before the limit
 // keeps older visible posts reachable even when newer candidates are private.
 const authors={$lookup:{from:User.collection.name,let:{authorId:'$user'},pipeline:[
  {$match:{$expr:{$eq:['$_id','$$authorId']},isActive:{$ne:false}}},
  {$project:Object.fromEntries(AUTHOR_FIELDS.split(' ').map(field=>[field,1]))}
 ],as:'pageAuthor'}};
 const access={$or:[{user:user._id},{user:{$in:ids},visibility:{$ne:'private'}},{'pageAuthor.isPrivate':{$ne:true},visibility:{$nin:['private','followers']}},{campusAnnouncement:true,visibility:'account'}]};
 const before=cursor?{$or:[{createdAt:{$lt:new Date(cursor.at)}},{createdAt:new Date(cursor.at),_id:{$lt:new mongoose.Types.ObjectId(cursor.id)}}]}:{};
 const models=stream==='reels'?[[Reel,'reel',false]]:[[CampusPost,'post',false],[Post,'post',true],[Reel,'reel',false]];
 const pages=await Promise.all(models.map(async([model,kind,legacy])=>{
  if(view==='projects' && (kind==='reel' || legacy))return [];
  const restrictions=[{isArchived:{$ne:true},createdAt:{$lte:new Date(asOf)}},before];
  if(view==='following')restrictions.push({user:{$in:ids}});
  if(view==='projects')restrictions.push({category:{$in:['project','achievement']}});
  if(view==='saved')restrictions.push(kind==='reel'?{_id:{$in:user.savedReels || []}}:legacy?{_id:{$in:user.savedPosts || []}}:{savedBy:user._id});
  const rows=await model.aggregate([{$match:{$and:restrictions}},{$sort:{createdAt:-1,_id:-1}},authors,{$unwind:'$pageAuthor'},{$match:access},{$limit:limit+1},{$addFields:{user:'$pageAuthor',commentCount:{$size:{$ifNull:['$comments',[]]}},likeCount:{$size:{$ifNull:['$likes',[]]}},viewerLiked:{$in:[user._id,{$ifNull:['$likes',[]]}]},viewerSaved:kind==='post'&&!legacy?{$in:[user._id,{$ifNull:['$savedBy',[]]}]}:{$in:['$_id',kind==='reel'?user.savedReels || []:user.savedPosts || []]}}},{$project:{pageAuthor:0,comments:0,likes:0,savedBy:0}}]);
  return rows.filter(row=>canReadContent(row,user,accepted)).map(row=>{
   const value=kind==='reel'?reelView({...row,comments:[],likes:[]},user):postView({...row,comments:[],likes:[]},user,{legacy});
   return {kind,item:{...value,author:{...value.author,following:accepted.has(String(row.user._id))},likes:row.likeCount,liked:row.viewerLiked,saved:row.viewerSaved,commentCount:row.commentCount,comments:[]},at:row.createdAt,id:String(row._id)};
  });
 }));
 const all=pages.flat().sort((a,b)=>+new Date(b.at)-+new Date(a.at) || b.id.localeCompare(a.id)),selected=all.slice(0,limit),last=selected.at(-1);
 const interests=new Set();for(const row of selected)if(row.item.liked||row.item.saved)for(const token of contentTokens((row.item.text||row.item.caption||'')+' '+(row.item.hashtags||[]).join(' ')))interests.add(token);
 const items=view==='all'&&seed?rankCandidates(selected.map(row=>({kind:row.kind,item:row.item,authorId:row.item.author.id,department:row.item.author.socialDepartment,tokens:contentTokens((row.item.text||row.item.caption||'')+' '+(row.item.hashtags||[]).join(' ')),createdAt:row.at,likes:row.item.likes,comments:row.item.commentCount,views:row.item.views})),{userId:user._id,following:accepted,department:user.socialDepartment,interests,refreshKey:seed,limit:selected.length}).map(({kind,item,reasons})=>({kind,item,reasons})):selected.map(({kind,item})=>({kind,item}));
 // Rank only the already-selected chronological window. The cursor uses the
 // original oldest boundary, so personalization never skips unseen rows.
 return {items,nextCursor:all.length>limit && last?encode({v:1,stream,view,asOf,at:new Date(last.at).toISOString(),id:last.id,seed}):null,asOf};
}
export function registerCommunityPages(router,config){
 router.get('/community/feed-page',config.auth,async(req,res)=>res.json(await communityPage(req.user,req.query)));
 router.get('/community/reels-page',config.auth,async(req,res)=>res.json(await communityPage(req.user,req.query,'reels')));
}
