import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcrypt';
import {harness,member,clearCollections} from './support/social-harness.js';
import {registerManagement} from '../routes/management.js';
import User from '../../models/User.js';
import {Session,AcademicLink,CampusPost,Audit} from '../models.js';
let app,owner,student,staff,upstream,failUpstream=false;
before(async()=>{app=await harness('permanent_v213',(router,config)=>registerManagement(router,{...config,academic:{internal:async(path,body)=>{if(failUpstream)throw Object.assign(new Error('Fictional academic outage'),{status:503});upstream.push({path,body});return {deleted:true};}}}));});
after(async()=>app.close());
beforeEach(async()=>{await clearCollections();upstream=[];failUpstream=false;owner=await member('owner',{role:'admin',isAdminOwner:true,password:await bcrypt.hash('Fictional-admin-42',4)});student=await member('student');staff=await member('staff',{role:'admin',adminRole:'limited',adminPermissions:['accounts']});});
const remove=(actor,id,more={})=>app.call('/management/users/'+id+'/permanent-delete',{user:actor,method:'POST',body:{confirmation:'student',password:'Fictional-admin-42',...more}});
test('permanent deletion requires owner, exact target and password, and protects owner accounts',async()=>{
 assert.equal((await remove(staff,student.id)).status,403);
 assert.equal((await remove(owner,owner.id,{confirmation:'owner'})).status,409);
 assert.equal((await remove(owner,student.id,{confirmation:'other'})).status,400);
 assert.equal((await remove(owner,student.id,{password:'wrong'})).status,403);
 assert.ok(await User.exists({_id:student._id}));
});
test('deleting a fictional account removes its sessions, posts and bound academic link while preserving other users',async()=>{
 await Session.create({user:student._id,tokenHash:'fixture',csrfToken:'csrf',expiresAt:new Date(Date.now()+10000)});
 await AcademicLink.create({user:student._id,academicId:'123456789012345678901234'});
 await CampusPost.create({user:student._id,text:'Owned'});await CampusPost.create({user:owner._id,text:'Retained official record'});
 const result=await remove(owner,student.id);assert.equal(result.status,200,JSON.stringify(result.body));
 assert.equal(await User.exists({_id:student._id}),null);assert.equal(await Session.countDocuments({user:student._id}),0);
 assert.equal(await AcademicLink.countDocuments({user:student._id}),0);assert.equal(await CampusPost.countDocuments({user:owner._id}),1);
 assert.equal(upstream[0].body.campusId,student.id);assert.equal(await Audit.countDocuments({action:'account.permanently-deleted'}),1);
});

test('failed academic cleanup disables access and preserves the identity/link for an explicit retry',async()=>{
 await AcademicLink.create({user:student._id,academicId:'123456789012345678901234'});
 failUpstream=true;assert.equal((await remove(owner,student.id)).status,503);
 assert.equal((await User.findById(student._id)).isActive,false);
 assert.equal(await AcademicLink.countDocuments({user:student._id}),1);
 failUpstream=false;assert.equal((await remove(owner,student.id)).status,200);
});
