import {CampusPost} from '../models.js';
import Post from '../../models/Post.js';
import Reel from '../../models/Reel.js';
import User from '../../models/User.js';
import Follow from '../../models/Follow.js';
import {randomBytes} from 'node:crypto';
import {acceptedAuthors,canReadContent,hasId,AUTHOR_FIELDS,authorView} from '../services/community-policy.js';
import {RECOMMENDATION_MODEL,RECOMMENDATION_DESCRIPTION,rankCandidates,rankMembers,contentTokens,refreshKeyQuery} from '../services/recommendations.js';
import {postView} from './community-extra.js';
import {reelView} from './media-social.js';
import {fail,validateId} from '../security.js';

export async function suggestedMembers(user,{limit=8,refreshKey=''}={}){
 const relations=await Follow.find({from:user._id,status:{$in:['accepted','requested']}}).select('to').lean();
 const query={_id:{$nin:[user._id,...relations.map(row=>row.to),...(user.following||[])]},isPrivate:{$ne:true},isActive:{$ne:false}};
 let people;
 try{people=await User.aggregate([{$match:query},{$sample:{size:120}},{$project:{_id:1,...Object.fromEntries(AUTHOR_FIELDS.split(' ').map(field=>[field,1]))}}]);}
 catch(error){if(![168,40324].includes(error.code)&&!/sample.*(?:not implemented|unsupported)|(?:unrecognized|unsupported).*sample/i.test(error.message||''))throw error;people=await User.find(query).select(AUTHOR_FIELDS).sort({createdAt:-1}).limit(120).lean();}
 const key=refreshKey||randomBytes(12).toString('hex');
 return rankMembers(people,{department:user.socialDepartment,refreshKey:key,limit}).map(person=>({...authorView(person),following:false,requestStatus:null,reasons:[user.socialDepartment&&person.socialDepartment===user.socialDepartment?'Shared social profile department':'Discover a campus member']}));
}
export function registerRecommendations(router,config) {
  router.get('/recommendations/members',config.auth,async(req,res)=>{
    if(Object.keys(req.query).some(key=>!['limit','refreshKey'].includes(key)))fail(400,'Choose supported member filters.');
    const limit=req.query.limit===undefined?8:Number(req.query.limit);if(!Number.isInteger(limit)||limit<1||limit>12)fail(400,'Choose up to 12 member suggestions.');
    const refreshKey=refreshKeyQuery(req.query);
    res.json({model:RECOMMENDATION_MODEL,members:await suggestedMembers(req.user,{limit,refreshKey})});
  });

  router.get('/recommendations',config.auth,async(req,res)=>{
    const refreshKey=refreshKeyQuery(req.query);
    const kind=req.query.kind;if(kind && !['post','reel'].includes(kind))fail(400,'Choose post or reel recommendations');
    const limit=req.query.limit===undefined?30:Number(req.query.limit);if(!Number.isInteger(limit)||limit<1||limit>50)fail(400,'Choose a recommendation limit from 1 to 50');
    const eventId=req.query.eventId;if(eventId)validateId(eventId);
    const following=await acceptedAuthors(req.user);
    const [campus,legacy,reels]=await Promise.all([
      kind==='reel'||eventId?[]:CampusPost.find({isArchived:{$ne:true}}).sort({createdAt:-1}).limit(200).populate('user',AUTHOR_FIELDS).populate('comments.user',AUTHOR_FIELDS),
      kind==='reel'||eventId?[]:Post.find({isArchived:{$ne:true}}).sort({createdAt:-1}).limit(200).populate('user',AUTHOR_FIELDS).populate({path:'comments',populate:{path:'user',select:AUTHOR_FIELDS}}),
      kind==='post'?[]:Reel.find({isArchived:{$ne:true},...(eventId?{eventId}:{})}).sort({createdAt:-1}).limit(200).populate('user',AUTHOR_FIELDS).populate({path:'comments',populate:{path:'user',select:AUTHOR_FIELDS}})
    ]);
    const candidates=[],interests=new Set();
    for(const [type,items,isLegacy] of [['post',campus,false],['post',legacy,true],['reel',reels,false]])for(const source of items) {
      if(!canReadContent(source,req.user,following))continue;
      const text=source.text || source.caption || '',tokens=contentTokens(`${text} ${source.category || ''} ${(source.hashtags || []).join(' ')}`);
      const liked=hasId(source.likes,req.user._id),saved=type==='reel'?hasId(req.user.savedReels,source._id):isLegacy?hasId(req.user.savedPosts,source._id):hasId(source.savedBy,req.user._id);
      if(liked||saved)for(const token of tokens)interests.add(token);
      candidates.push({kind:type,item:type==='reel'?reelView(source,req.user):postView(source,req.user,{legacy:isLegacy}),authorId:String(source.user._id),department:source.user.socialDepartment || '',tokens,createdAt:source.createdAt,likes:source.likes?.length || 0,comments:source.comments?.length || 0,views:type==='reel'?source.views:source.views?.length || 0,viewed:hasId(source.viewedBy || source.views,req.user._id)});
    }
    const items=rankCandidates(candidates,{userId:req.user.id,following,interests,department:req.user.socialDepartment,limit,refreshKey});
    res.json({model:RECOMMENDATION_MODEL,description:RECOMMENDATION_DESCRIPTION,items,suggestedMembers:await suggestedMembers(req.user,{limit:6,refreshKey})});
  });
}
