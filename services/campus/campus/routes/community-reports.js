import {CampusPost,Audit} from '../models.js';
import Post from '../../models/Post.js';
import Reel from '../../models/Reel.js';
import User from '../../models/User.js';
import {CommunityReport,REPORT_REASONS} from '../models/community-report.js';
import {AUTHOR_FIELDS,acceptedAuthors,canReadContent} from '../services/community-policy.js';
import {campusRole} from '../policy.js';
import {fail,validateId} from '../security.js';
import {requireAdminAction} from '../services/admin-access.js';
import {CampusMedia,mediaId} from '../services/media-store.js';
import {hasAdminAction} from '../../../../shared/admin-access.mjs';
import {createNotification} from '../services/notifications.js';

async function reportable(type,id,user) {
  validateId(id);
  if(type==='user'){
    if(!await User.exists({_id:id,isActive:{$ne:false}}))fail(404,'Member not found');return;
  }
  let item=type==='reel'?await Reel.findOne({_id:id,isArchived:{$ne:true}}).populate('user',AUTHOR_FIELDS):await CampusPost.findOne({_id:id,isArchived:{$ne:true}}).populate('user',AUTHOR_FIELDS);
  if(type==='post'&&!item)item=await Post.findOne({_id:id,isArchived:{$ne:true}}).populate('user',AUTHOR_FIELDS);
  if(!item?.user)fail(404,'Content not found');
  if(!canReadContent(item,user,await acceptedAuthors(user)))fail(403,'This content is private');
  return item;
}
const admin=(req,_res,next)=>{if(campusRole(req.user)!=='admin'||req.user.isActive===false)fail(403,'Administrator access required');next();};
const adminView=report=>({id:String(report._id),reporterId:String(report.reporter),targetType:report.targetType,targetId:String(report.targetId),reason:report.reason,details:report.details,status:report.status,createdAt:report.createdAt,reviewedAt:report.reviewedAt,reviewedBy:report.reviewedBy?String(report.reviewedBy):null,reviewNote:report.reviewNote});
export function registerCommunityReports(router,config) {
  router.post('/community/reports',config.auth,async(req,res)=>{
    const {targetType,targetId,reason,details=''}=req.body;
    if(!['post','reel','user'].includes(targetType)||!REPORT_REASONS.includes(reason))fail(400,'Choose a report target and reason');
    if(typeof details!=='string'||details.length>1000)fail(400,'Report details must be at most 1,000 characters');
    const target=await reportable(targetType,targetId,req.user);
    const report=await CommunityReport.create({reporter:req.user._id,targetType,targetId,reason,restricted:reason==='child_safety',details:details.trim()});
    if(reason==='child_safety' && target){
      target.isArchived=true;target.moderationLocked=true;await target.save();
      const ids=[target.image,target.media,target.video,target.thumbnail,...(target.images || [])].map(mediaId).filter(Boolean);
      await CampusMedia.updateMany({_id:{$in:ids}},{$set:{moderationRestricted:true}});
      await Audit.create({actor:req.user._id,action:'community.child-safety.hold',target:report.id});
    }
    res.status(201).json({id:report.id,status:report.status});
  });
  router.get('/community/reports/admin',config.auth,admin,async(req,res)=>{
    requireAdminAction(req.user,'moderation','view');
    const status=req.query.status;if(status!==undefined&&!['pending','reviewed','dismissed'].includes(status))fail(400,'Choose a valid report status');
    const sensitive=hasAdminAction(req.user,'moderation.sensitive','view'),base=sensitive?{}:{restricted:{$ne:true}};
    if(req.query.reason==='child_safety')requireAdminAction(req.user,'moderation.sensitive','view');
    if(req.query.type){if(!['post','reel','user'].includes(req.query.type))fail(400,'Choose a report type.');base.targetType=req.query.type;}
    if(req.query.reason){if(!REPORT_REASONS.includes(req.query.reason))fail(400,'Choose a report reason.');base.reason=req.query.reason;}
    for(const key of ['from','to'])if(req.query[key]){const value=req.query[key];if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)fail(400,'Choose valid report dates.');base.createdAt={...base.createdAt,[key==='from'?'$gte':'$lte']:new Date(value+(key==='to'?'T23:59:59.999Z':'T00:00:00Z'))};}
    if(req.query.from && req.query.to && req.query.from>req.query.to)fail(400,'Report dates must be ordered.');
    if(req.query.q){if(typeof req.query.q!=='string'||req.query.q.length>100)fail(400,'Search is too long.');base.details={$regex:req.query.q.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),$options:'i'};}
    const before=req.query.before?{_id:{$lt:validateId(req.query.before)}}:{};
    const reports=await CommunityReport.find({...base,...(status?{status}:{}),...before}).sort({_id:-1}).limit(req.query.paged==='true'?26:100).lean();
    // Reviewers receive report metadata, never a copied private post or official student record.
    if(req.query.paged==='true'){
      const totals=Object.fromEntries(await Promise.all(['pending','reviewed','dismissed'].map(async status=>[status,await CommunityReport.countDocuments({...base,status})])));
      res.json({reports:reports.slice(0,25).map(adminView),totals,nextBefore:reports.length>25?String(reports[24]._id):null});
    }else res.json(reports.map(adminView));
  });
  router.get('/community/reports/mine',config.auth,async(req,res)=>{const rows=await CommunityReport.find({reporter:req.user._id}).sort({_id:-1}).limit(30).lean();res.json({reports:rows.map(r=>({id:String(r._id),targetType:r.targetType,status:r.status,reason:r.reason,createdAt:r.createdAt,reviewedAt:r.reviewedAt}))});});
  router.get('/community/reports/admin/:id/context',config.auth,admin,async(req,res)=>{
    requireAdminAction(req.user,'moderation','view');const report=await CommunityReport.findById(validateId(req.params.id));if(!report)fail(404,'Report not found.');
    if(report.restricted)requireAdminAction(req.user,'moderation.sensitive','view');
    if(report.targetType==='user'){const target=await User.findById(report.targetId).select('name username image bio isPrivate isActive').lean();return res.json({target:target?{name:target.name,username:target.username,image:target.image,bio:target.bio,private:target.isPrivate}:null});}
    let item=await (report.targetType==='reel'?Reel:CampusPost).findById(report.targetId).populate('user','name username').lean();
    if(!item && report.targetType==='post')item=await Post.findById(report.targetId).populate('user','name username').lean();
    res.json({target:item?{name:item.user?.name,username:item.user?.username,text:item.text || item.caption || '',images:(item.images || []).slice(0,10),image:item.image || item.thumbnail || (item.type==='image'?item.media:''),video:item.video || (item.type==='video'?item.media:''),archived:!!item.isArchived}:null});
  });
  router.patch('/community/reports/admin/:id',config.auth,admin,async(req,res)=>{
    validateId(req.params.id);const {status,reviewNote=''}=req.body;
    if(!['reviewed','dismissed'].includes(status)||typeof reviewNote!=='string'||reviewNote.length>1000)fail(400,'Choose reviewed or dismissed and a note up to 1,000 characters');
    requireAdminAction(req.user,'moderation','update');
    const current=await CommunityReport.findById(req.params.id);if(current?.restricted)requireAdminAction(req.user,'moderation.sensitive','update');
    const report=await CommunityReport.findOneAndUpdate({_id:req.params.id,status:'pending'},{$set:{status,reviewNote:reviewNote.trim(),reviewedBy:req.user._id,reviewedAt:new Date()}},{returnDocument:'after',runValidators:true});
    if(!report){if(await CommunityReport.exists({_id:req.params.id}))fail(409,'Another administrator already reviewed this report. Reload the queue.');fail(404,'Report not found');}
    await Audit.create({actor:req.user._id,action:'community.report.'+status,target:report.id});
    await createNotification({toUser:report.reporter,fromUser:req.user._id,type:'moderation',eventKey:'report-review:'+report.id,title:'Your community report was reviewed',message:status==='dismissed'?'Campus moderation reviewed your report and closed it without action.':'Campus moderation reviewed your report. Thank you for helping keep the community useful.',link:'/notifications',category:'community'});
    res.json({success:true,report:adminView(report)});
  });
}
