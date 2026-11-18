import LegacyPost from '../../models/Post.js';
import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import fs from 'node:fs/promises';
import {createCampusApp} from '../server.js';
import User from '../../models/User.js';
import Reel from '../../models/Reel.js';
import Follow from '../../models/Follow.js';
import Notification from '../../models/Notification.js';
import {Session,CampusPost} from '../models.js';
import {CommunityReport} from '../models/community-report.js';
import {CampusMedia,canAccessMedia,mediaUrl} from '../services/media-store.js';
import {newToken,hashToken} from '../security.js';
const origin='http://localhost:5173';let server,base,admin,student,privateAuthor;
async function member(username,more={}){const user=await User.create({username,email:username+'@example.test',password:'fictional-hash',name:username,...more}),token=newToken(),csrf=newToken();await Session.create({user:user._id,tokenHash:hashToken(token),csrfToken:csrf,expiresAt:new Date(Date.now()+600000)});return {user,cookie:'campus_session='+token,csrf};}
async function call(path,{as=student,method='GET',body}={}){const start=performance.now(),r=await fetch(base+path,{method,headers:{Origin:origin,Cookie:as.cookie,'X-CSRF-Token':as.csrf,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined}),text=await r.text();return {status:r.status,body:JSON.parse(text),bytes:Buffer.byteLength(text),ms:performance.now()-start};}
before(async()=>{await mongoose.connect('mongodb://127.0.0.1:27017/campus_test_community_v221_'+process.pid);await Promise.all([User.init(),Session.init(),CommunityReport.init()]);server=createCampusApp({reviewPublication:async()=>({decision:'approved'}),videoProbe:async()=>1,origins:[origin],loginLimit:10000}).listen(0);await new Promise(r=>server.once('listening',r));base=`http://127.0.0.1:${server.address().port}/api/campus`;});
after(async()=>{await new Promise(r=>server.close(r));await mongoose.connection.dropDatabase();await mongoose.disconnect();});
beforeEach(async()=>{for(const c of Object.values(mongoose.connection.collections))await c.deleteMany({});admin=await member('admin',{role:'admin',isPrivate:true});student=await member('student');privateAuthor=await member('private',{isPrivate:true});});
test('cursor pages are stable, deduplicate append boundaries and never expose private profiles',async()=>{
 const at=new Date('2026-01-01T12:00:00Z');await CampusPost.insertMany(Array.from({length:31},(_,i)=>({user:student.user._id,text:'Fixture '+i,createdAt:new Date(+at-i*1000),updatedAt:at})));await CampusPost.create({user:privateAuthor.user._id,text:'private fixture'});
 const seen=[];let cursor;do{const value=await call('/community/feed-page?limit=12'+(cursor?'&cursor='+cursor:''));assert.equal(value.status,200);assert.ok(value.body.items.length<=12);for(const row of value.body.items){assert.notEqual(row.item.text,'private fixture');seen.push(row.item.id);}cursor=value.body.nextCursor;}while(cursor);
 assert.equal(seen.length,31);assert.equal(new Set(seen).size,31);assert.equal((await call('/community/feed-page?limit=9999')).status,400);
 const first=await call('/community/feed-page?limit=12');assert.equal((await call('/community/reels-page?cursor='+first.body.nextCursor)).status,400);
});
test('authorized official publications and all album attachments are visible without following a private admin',async()=>{
 const assets=await CampusMedia.insertMany([1,2].map(i=>({owner:admin.user._id,key:'fixture-'+i,mime:'image/png',kind:'image',size:100})));
 const created=await call('/feed',{as:admin,method:'POST',body:{text:'Official fictional campus announcement',campusAnnouncement:true,visibility:'account',image:mediaUrl(assets[0]._id),images:assets.map(mediaUrl),filter:'warm',filterIntensity:.5,textAlign:'left',textWidth:75,mediaAspect:'portrait',mediaRotation:90,mediaFit:'cover'}});assert.equal(created.status,201);
 const page=await call('/community/feed-page');assert.equal(page.body.items.length,1);assert.equal(page.body.items[0].item.images.length,2);assert.equal(page.body.items[0].item.filterIntensity,.5);assert.equal(page.body.items[0].item.mediaRotation,90);assert.equal(page.body.items[0].item.mediaFit,'cover');assert.equal(await canAccessMedia(student.user,assets[1]),true);
 assert.equal((await call('/feed',{method:'POST',body:{text:'spoof',campusAnnouncement:true}})).status,403);
 await call('/feed',{as:admin,method:'POST',body:{text:'Private admin note',visibility:'private',campusAnnouncement:false}});assert.equal((await call('/community/feed-page')).body.items.length,1);
 assert.equal((await call('/feed',{as:admin,method:'POST',body:{text:'Invalid filter',filterIntensity:5}})).status,400);
});
test('album posting checks every attachment owner and cannot combine a video with photos',async()=>{
 const own=await CampusMedia.create({owner:student.user._id,key:'own',mime:'image/png',kind:'image',size:42}),other=await CampusMedia.create({owner:privateAuthor.user._id,key:'other',mime:'image/png',kind:'image',size:42});
 assert.equal((await call('/feed',{method:'POST',body:{text:'Invalid album',image:mediaUrl(own._id),images:[mediaUrl(own._id),mediaUrl(other._id)]}})).status,403);
 assert.equal((await call('/feed',{method:'POST',body:{text:'Too many',images:Array.from({length:11},(_,i)=>mediaUrl(new mongoose.Types.ObjectId()))}})).status,400);
});
test('summary pages keep exact counts and omit full comment threads while detail endpoints remain intact',async()=>{
 const p=await CampusPost.create({user:student.user._id,text:'Sample',likes:[admin.user._id],comments:[{user:admin.user._id,text:'Private-thread fixture',createdAt:new Date()}]});
 const page=await call('/community/feed-page');assert.equal(page.body.items[0].item.commentCount,1);assert.deepEqual(page.body.items[0].item.comments,[]);assert.equal(page.body.items[0].item.likes,1);assert.equal((await call('/feed/'+p.id)).body.comments.length,1);
});
test('report queue filters, private context and one-time review notify only the reporter',async()=>{
 const post=await CampusPost.create({user:student.user._id,text:'Reported fictional caption'});const report=(await call('/community/reports',{method:'POST',body:{targetType:'post',targetId:post.id,reason:'spam',details:'Fictional test report'}})).body;
 assert.equal((await call('/community/reports/admin?paged=true',{as:student})).status,403);
 const queue=await call('/community/reports/admin?paged=true&status=pending&type=post&reason=spam',{as:admin});assert.equal(queue.body.totals.pending,1);assert.equal(queue.body.reports.length,1);
 const context=await call('/community/reports/admin/'+report.id+'/context',{as:admin});assert.equal(context.body.target.text,'Reported fictional caption');assert.equal(context.body.target.email,undefined);
 assert.equal((await call('/community/reports/admin/'+report.id,{as:admin,method:'PATCH',body:{status:'reviewed',reviewNote:'Internal-only fictional note'}})).status,200);
 assert.equal((await call('/community/reports/admin/'+report.id,{as:admin,method:'PATCH',body:{status:'dismissed'}})).status,409);
 const mine=await call('/community/reports/mine');assert.equal(mine.body.reports[0].status,'reviewed');assert.equal(mine.body.reports[0].reviewNote,undefined);const notices=await Notification.find({toUser:student.user._id});assert.equal(notices.length,1);assert.doesNotMatch(notices[0].message,/Internal-only/);
 assert.equal((await call('/community/reports/admin?paged=true&from=2026-02-31',{as:admin})).status,400);
});
test('fictional payload benchmark compares the previous two lists against one first page',async()=>{
 const comments=Array.from({length:20},()=>({user:student.user._id,text:'Fictional benchmark comment '.repeat(8),createdAt:new Date()}));
 await CampusPost.insertMany(Array.from({length:100},(_,i)=>({user:student.user._id,text:'Fictional post '+i,comments})));await Reel.insertMany(Array.from({length:100},(_,i)=>({user:student.user._id,caption:'Fictional reel '+i,video:'/fixture-not-played.mp4'})));
 const oldFeed=await call('/feed'),oldReels=await call('/reels'),page=await call('/community/feed-page');assert.equal(page.status,200);assert.equal(page.body.items.length,12);assert.ok(page.bytes<(oldFeed.bytes+oldReels.bytes)/5);
 const evidence={scenario:'100 fictional posts with 20 comments each and 100 reels; serialized JSON, not phone frame timing',baselineItems:oldFeed.body.length+oldReels.body.length,firstPageItems:page.body.items.length,baselineBytes:oldFeed.bytes+oldReels.bytes,firstPageBytes:page.bytes,reductionPercent:Number((100*(1-page.bytes/(oldFeed.bytes+oldReels.bytes))).toFixed(2))};
 if(process.env.COMMUNITY_BENCHMARK_OUTPUT)await fs.writeFile(process.env.COMMUNITY_BENCHMARK_OUTPUT,JSON.stringify(evidence,null,2)+'\n');
});

test('moderation media filters distinguish legacy photos, text posts and reels',async()=>{await CampusPost.create({user:student.user._id,text:'Text fixture'});await CampusPost.create({user:student.user._id,text:'Photo fixture',image:'/fictional.png'});await LegacyPost.create({user:student.user._id,caption:'Legacy photo fixture',type:'image',media:'/legacy.png'});await Reel.create({user:student.user._id,caption:'Reel fixture',video:'/fictional.mp4',thumbnail:'/poster.png'});const text=await call('/admin/community?media=text',{as:admin});assert.equal(text.status,200);assert.deepEqual(text.body.items.map(r=>r.text),['Text fixture']);const photos=await call('/admin/community?media=image',{as:admin});assert.equal(photos.body.items.length,2);assert.ok(photos.body.items.every(r=>r.type==='post'));assert.equal((await call('/admin/community?type=reel&media=video',{as:admin})).body.items.length,1);});
test('hidden and inactive authors do not consume a page or appear in subsequent cursors',async()=>{
 const hidden=await member('inactive',{isActive:false});
 await CampusPost.create({user:student.user._id,text:'Visible older update',createdAt:new Date('2025-01-01')});
 await CampusPost.insertMany(Array.from({length:30},(_,i)=>({user:i%2?privateAuthor.user._id:hidden.user._id,text:'Hidden '+i})));
 const page=await call('/community/feed-page?limit=1');assert.equal(page.status,200);
 assert.deepEqual(page.body.items.map(x=>x.item.text),['Visible older update']);assert.equal(page.body.nextCursor,null);
});
test('album authorization canonicalizes alternate IDs and moderation restricts every attachment',async()=>{
 const assets=await CampusMedia.insertMany(['cover','second'].map(key=>({owner:student.user._id,key,kind:'image',mime:'image/png',size:32})));
 const urls=assets.map(mediaUrl),duplicate=await call('/feed',{method:'POST',body:{text:'Duplicate',images:[urls[0],assets[0].id.toUpperCase()]}});
 assert.equal(duplicate.status,400);
 const published=await call('/feed',{method:'POST',body:{text:'Fictional album',images:urls}});assert.equal(published.status,201);
 const report=await call('/community/reports',{method:'POST',body:{targetType:'post',targetId:published.body.id,reason:'other'}});
 const context=await call('/community/reports/admin/'+report.body.id+'/context',{as:admin});assert.deepEqual(context.body.target.images,urls);
 const removed=await call('/admin/community/post/'+published.body.id,{as:admin,method:'DELETE',body:{reason:'Fictional album moderation test'}});assert.equal(removed.status,200);
 assert.equal(await CampusMedia.countDocuments({orphanedAt:{$type:'date'}}),2);
 assert.equal(await canAccessMedia(privateAuthor.user,assets[1]),false);
});

test('personalized page order never skips or duplicates the chronological window',async()=>{
 const at=new Date('2026-01-01T12:00:00Z');await CampusPost.insertMany(Array.from({length:31},(_,i)=>({user:student.user._id,text:'Engineering '+i,createdAt:new Date(+at-i*1000),updatedAt:at})));
 const ids=[];let cursor;
 do{const value=await call('/community/feed-page?limit=7'+(cursor?'&cursor='+cursor:'&refreshKey=seed-for-v124'));assert.equal(value.status,200);ids.push(...value.body.items.map(row=>row.item.id));cursor=value.body.nextCursor;}while(cursor);
 assert.equal(ids.length,31);assert.equal(new Set(ids).size,31);
});
