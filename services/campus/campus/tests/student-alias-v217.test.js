import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import User from '../../models/User.js';
import {AcademicLink} from '../models.js';
import {ensureStudentAlias,repairStudentAliases} from '../services/student-alias.js';
import {publicUser} from '../policy.js';
before(async()=>{await mongoose.connect('mongodb://127.0.0.1:27017/campus_test_alias_v217_'+process.pid);await Promise.all([User.init(),AcademicLink.init()]);});
after(async()=>{await mongoose.connection.dropDatabase();await mongoose.disconnect();});
let sequence=0;
beforeEach(async()=>{sequence=0;await User.deleteMany({});await AcademicLink.deleteMany({});});
const student=(extra={})=>User.create({username:'ams_'+new mongoose.Types.ObjectId(),name:'Fictional Student',email:'ams-'+new mongoose.Types.ObjectId()+'@portal.invalid',password:'unused-hash',role:'student',portalOnly:true,portalPrincipal:'vtu'+String(sequence++).padStart(5,'0'),portalAcademicId:String(new mongoose.Types.ObjectId()),portalPrincipalVerifiedAt:new Date(),...extra});
test('generated alias repair retains principal, credentials, owner id and AcademicLink binding',async()=>{
 const user=await student(),link=await AcademicLink.create({user:user.id,email:user.email,academicId:user.portalAcademicId,sealedToken:'unchanged'}),updated=await ensureStudentAlias(user);
 assert.equal(updated.username,'fictional_vtu00000');assert.equal(updated.id,user.id);assert.equal(updated.email,user.email);assert.equal(updated.password,user.password);assert.equal((await AcademicLink.findById(link.id)).email,user.email);assert.equal(publicUser(updated).email,'vtu00000@veltech.edu.in');
});
test('startup alias repair preserves custom handles and excludes unverified or staff accounts',async()=>{
 const a=await student(),custom=await student({username:'chosen_handle'}),unverified=await student({portalPrincipalVerifiedAt:null}),staff=await student({role:'faculty'});await repairStudentAliases();assert.equal((await User.findById(a.id)).username,'fictional_vtu00000');for(const user of [custom,unverified,staff])assert.equal((await User.findById(user.id)).username,user.username);
});
test('an occupied alias receives a unique suffix without merging owners',async()=>{
 await User.create({username:'fictional_vtu00000',email:'other@example.test',name:'Other',password:'hash'});const user=await student(),updated=await ensureStudentAlias(user);assert.match(updated.username,/^fictional_vtu00000_[a-f0-9]{4}$/);assert.equal(await User.countDocuments(),2);
});

test('legacy uppercase verified principal is displayed consistently and its binding remains unchanged',async()=>{
 const row=await student({portalPrincipal:'VTU00000'}),updated=await ensureStudentAlias(row);assert.equal(updated.username,'fictional_vtu00000');assert.equal(updated.portalPrincipal,'VTU00000');assert.equal(publicUser(updated).email,'vtu00000@veltech.edu.in');
});
