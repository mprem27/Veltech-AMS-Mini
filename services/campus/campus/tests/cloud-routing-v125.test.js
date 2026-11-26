import test from 'node:test';import assert from 'node:assert/strict';import http from 'node:http';import {academicClient,academicNodes} from '../services/academic.js';
async function origin(status){let hits=0;const server=http.createServer((req,res)=>{hits++;res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(status===200?{challengeId:'fixture-challenge'}:{detail:'Unavailable'}));});server.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));return {url:`http://127.0.0.1:${server.address().port}/api/v1`,hits:()=>hits,close:()=>new Promise(resolve=>server.close(resolve))};}
test('new university challenges fail over clouds and return the actual owner node',async()=>{const aws=await origin(503),azure=await origin(200);try{const client=academicClient([aws.url,azure.url],'fixture-service-key');const value=await client.internal('/campus/portal-login/session',{});assert.equal(value.sourceNode,academicNodes(azure.url)[0].id);assert.equal(aws.hits(),1);assert.equal(azure.hits(),1);}finally{await aws.close();await azure.close();}});
test('pinned CAPTCHA answers and refreshes are never replayed on another cloud',async()=>{const aws=await origin(503),azure=await origin(200);try{const client=academicClient([aws.url,azure.url],'fixture-service-key'),nodeId=academicNodes(aws.url)[0].id;await assert.rejects(client.internal('/campus/portal-login/login',{password:'fictional'},{nodeId}),error=>error.status===503);await assert.rejects(client.request('fictional-token','/campus/ams/refresh','POST',{}, {nodeId}),error=>error.status===503);assert.equal(azure.hits(),0);}finally{await aws.close();await azure.close();}});
test('admission and authentication errors do not fan out challenge requests',async()=>{const aws=await origin(429),azure=await origin(200);try{const client=academicClient([aws.url,azure.url],'fixture-service-key');await assert.rejects(client.internal('/campus/portal-login/session',{}),error=>error.status===429);assert.equal(azure.hits(),0);}finally{await aws.close();await azure.close();}});

test('the real challenge and answer endpoints stay together across a node outage',async()=>{
 const seen=[];
 async function node(name){
  const server=http.createServer(async(req,res)=>{
   let raw='';for await(const part of req)raw+=part;
   const body=JSON.parse(raw);seen.push({name,answer:!!body.challengeId});
   const token='a'.repeat(43);
   const status=name==='first'?502:body.challengeId===token?200:body.challengeId?409:200;
   res.writeHead(status,{'Content-Type':'application/json'});
   res.end(JSON.stringify(body.challengeId?{accepted:status===200}:{challengeId:token,requiresCaptcha:true,display:'SAMPLE'}));
  }).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));return server;
 }
 const servers=await Promise.all([node('first'),node('second')]);
 try{
  const urls=servers.map(server=>'http://127.0.0.1:'+server.address().port);
  const client=academicClient(urls,'fixture-secret');
  const prepared=await client.internal('/campus/portal-login/challenge',{});
  const result=await client.internal('/campus/portal-login/session',{challengeId:prepared.challengeId,answer:'fixture'});
  assert.equal(result.accepted,true);
  assert.deepEqual(seen,[{name:'first',answer:false},{name:'second',answer:false},{name:'second',answer:true}]);
  await assert.rejects(client.internal('/campus/portal-login/session',{owner:'different',challengeId:prepared.challengeId}),e=>e.status===409);
  assert.equal(seen.length,3);
 }finally{await Promise.all(servers.map(s=>new Promise(resolve=>s.close(resolve))));}
});

test('institutional refusal cools the current node without bypassing it through alternate nodes',async()=>{
 let clock=0,calls=0;
 const refusal='The college portal is refusing this server connection. Please try again later or contact the app administrator.';
 const rejected=http.createServer((_req,res)=>{
  calls++;
  res.writeHead(503,{'Content-Type':'application/json','Retry-After':'60'});
  res.end(JSON.stringify({detail:refusal}));
 }).listen(0,'127.0.0.1');
 await new Promise(resolve=>rejected.once('listening',resolve));
 const spare=await origin(200);
 try{
  const client=academicClient(['http://127.0.0.1:'+rejected.address().port,spare.url],'fixture-key',{now:()=>clock});
  const request=()=>client.internal('/campus/portal-login/challenge',{});
  for(let n=0;n<3;n++)await assert.rejects(request(),error=>error.status===503 && error.retryAfter===60 && error.message===refusal);
  assert.equal(calls,1);
  assert.equal(spare.hits(),0);
  clock+=60001;
  await assert.rejects(request(),error=>error.status===503);
  assert.equal(calls,2);
 }finally{
  await Promise.all([new Promise(resolve=>rejected.close(resolve)),spare.close()]);
 }
});

test('a challenge issued before a node is added stays pinned to its original owner',async()=>{
 const seen=[];
 async function accept(name){
  const server=http.createServer(async(req,res)=>{
   let raw='';for await(const part of req)raw+=part;
   const body=JSON.parse(raw);seen.push(name);
   res.writeHead(200,{'Content-Type':'application/json'});
   res.end(JSON.stringify(body.challengeId?{accepted:true}:{challengeId:'z'.repeat(43),requiresCaptcha:true,display:'SAMPLE'}));
  }).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));return server;
 }
 const servers=await Promise.all([accept('original'),accept('added')]);
 try{
  const urls=servers.map(server=>'http://127.0.0.1:'+server.address().port);
  const key='fixture-service-key',body={owner:'fixture-owner'};
  const issued=await academicClient(urls[0],key).internal('/campus/portal-login/challenge',body);
  const pool=academicClient(urls,key);
  await assert.rejects(pool.internal('/campus/portal-login/session',{...body,challengeId:'z'.repeat(43)}),e=>e.status===409);
  assert.equal((await pool.internal('/campus/portal-login/session',{...body,challengeId:issued.challengeId,answer:'example'})).accepted,true);
  assert.deepEqual(seen,['original','original']);
 }finally{
  await Promise.all(servers.map(s=>new Promise(resolve=>s.close(resolve))));
 }
});
