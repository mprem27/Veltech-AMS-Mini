import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {academicClient,academicNodes} from '../services/academic.js';
import {safeServiceMessage} from '../../../../shared/service-errors.mjs';
test('new owner challenges have deterministic routing and retained sessions stay pinned after pool growth',async()=>{
 const calls=[];const servers=await Promise.all(['one','two','three'].map(async name=>{const server=http.createServer((req,res)=>{calls.push([name,req.url]);res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({node:name,verificationRequired:false}));}).listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));return server;}));
 const urls=servers.map(server=>'http://127.0.0.1:'+server.address().port);
 try{
  const client=academicClient(urls.slice(0,2),'synthetic-key'),body={owner:'synthetic-owner'};
  const first=await client.internal('/campus/portal-login/session',body),again=await client.internal('/campus/portal-login/session',body);assert.equal(first.sourceNode,again.sourceNode);
  const expanded=academicClient(urls,'synthetic-key');const read=await expanded.request('synthetic-token','/campus/ams/refresh','POST',{},{nodeId:first.sourceNode});assert.equal(read.node,first.node);
  const before=calls.length;await assert.rejects(()=>expanded.request('token','/profile','GET',undefined,{nodeId:'removed-node'}),error=>error.status===503);assert.equal(calls.length,before);
 }finally{await Promise.all(servers.map(server=>new Promise(resolve=>server.close(resolve))));}
});
test('node configuration rejects secrets, redirects in configuration and unexpected URL schemes',()=>{
 for(const value of ['file:///etc/passwd','https://name:secret@example.test/api','https://example.test/api?token=secret','https://example.test/api#fragment'])assert.throws(()=>academicNodes(value));
 assert.equal(academicNodes(['https://example.test/api/','https://example.test/api']).length,1);
});
test('implementation details and HTML error pages are not presented as user errors',()=>{
 for(const value of ['Traceback: source.py line 42','<html>Cloudflare failure</html>','Error at run (/app/module.js:12:4)','password=synthetic-secret','SELECT password FROM users'])assert.equal(safeServiceMessage(value,'Safe message'),'Safe message');
 assert.equal(safeServiceMessage('Enter the verification code.'),'Enter the verification code.');
});
test('a college outage briefly skips repeated login calls and probes again after cooldown',async()=>{
 let calls=0,clock=1000,status=502;
 const server=http.createServer((_req,res)=>{calls++;res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(status===200?{verificationRequired:true}:{detail:'College connection unavailable'}));}).listen(0,'127.0.0.1');
 await new Promise(resolve=>server.once('listening',resolve));
 try{
  const client=academicClient('http://127.0.0.1:'+server.address().port,'synthetic-key',{now:()=>clock});
  await assert.rejects(()=>client.internal('/campus/portal-login/session',{}),error=>error.status===502);
  for(let i=0;i<5;i++)await assert.rejects(()=>client.internal('/campus/portal-login/session',{}),error=>error.status===503);
  assert.equal(calls,1);clock+=15001;status=200;assert.equal((await client.internal('/campus/portal-login/session',{})).verificationRequired,true);assert.equal(calls,2);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
