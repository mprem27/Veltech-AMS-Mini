import test,{before,after,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {harness,member,clearCollections} from './support/social-harness.js';
import {AcademicLink} from '../models.js';
import {queueSecondary,UniversitySource,secondarySource} from '../services/university-sources.js';
let app,user,calls;const id='123456789012345678901234';
before(async()=>{app=await harness('secondary_affinity_v123',()=>{});});after(async()=>app.close());
beforeEach(async()=>{await clearCollections();calls=[];await UniversitySource.create({key:'secondary-results',enabled:true});user=await member('source_owner',{portalPrincipal:'vtu5566777',portalAcademicId:id});});
const config={academic:{internal:async(...args)=>{calls.push(args);return {queued:true};}}};
test('secondary checks use the immutable student link and saved academic server',async()=>{await AcademicLink.create({user:user._id,academicId:id,sourceNode:'owned-academic-node'});await queueSecondary(user,config);assert.deepEqual(calls,[['/campus/bridge/secondary-results',{academicId:id,principal:'vtu5566777',loginUrl:'https://results.veltech.edu.in/Stulogin/Parent/Login.htm'},{nodeId:'owned-academic-node'}]]);});
test('missing and conflicting links cannot dispatch a source request to the default server',async()=>{await assert.rejects(()=>queueSecondary(user,config),e=>e.status===409);await AcademicLink.create({user:user._id,academicId:'abcdefabcdefabcdefabcdef',sourceNode:'foreign'});await assert.rejects(()=>queueSecondary(user,config),e=>e.status===409);assert.equal(calls.length,0);});
test('administrator-disabled result source is respected before any university request',async()=>{await UniversitySource.updateOne({key:'secondary-results'},{$set:{enabled:false}});await assert.rejects(()=>queueSecondary(user,config),e=>e.status===409);assert.equal(calls.length,0);});

test('a fresh deployment leaves the optional results source off until an administrator enables it',async()=>{await UniversitySource.deleteMany({});assert.equal((await secondarySource()).enabled,false);await assert.rejects(()=>queueSecondary(user,config),e=>e.status===409);assert.equal(calls.length,0);});
