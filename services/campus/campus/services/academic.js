import axios from 'axios';
import {createHash} from 'node:crypto';
import {fail} from '../security.js';
import {safeServiceMessage} from '../../../../shared/service-errors.mjs';

function upstreamFailure(error,status,message){
 const failure=Object.assign(new Error(safeServiceMessage(error.response?.data?.detail,message)),{status});
 const retry=Number(error.response?.headers?.['retry-after']);
 if([429,503].includes(status) && Number.isInteger(retry) && retry>0 && retry<=300)failure.retryAfter=retry;
 throw failure;
}
export function academicNodes(baseURL){
 const urls=(Array.isArray(baseURL)?baseURL:String(baseURL).split(',')).map(value=>new URL(value.trim()));
 if(!urls.length || urls.length>8)throw new Error('Configure one to eight academic nodes.');
 return [...new Map(urls.map(url=>{
  if(!['http:','https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)throw new Error('Invalid academic node URL.');
  const base=url.href.replace(/\/$/,'');return [base,{id:createHash('sha256').update(base).digest('hex').slice(0,20),baseURL:base}];
 })).values()];
}
export function academicClient(baseURL,serviceKey='',{now=Date.now}={}) {
 const nodes=academicNodes(baseURL).map(node=>({...node,client:axios.create({baseURL:node.baseURL,timeout:20000,maxRedirects:0})}));
 function select({nodeId,routingKey}={}){
  if(nodeId){const node=nodes.find(value=>value.id===nodeId);if(!node)fail(503,'Your college connection needs to be verified again. Saved records remain available.');return node;}
  if(!routingKey)return nodes[0];
  // Rendezvous selection for new challenges only. Persist the selected node for live source reads.
  return nodes.reduce((best,node)=>{const score=createHash('sha256').update(routingKey+':'+node.id).digest('hex');return !best || score>best.score?{node,score}:best;},null).node;
 }
 return {
  async bootstrap(identity,academicId,routing={}) {
   if(!serviceKey)fail(503,'The academic connection is not available. Contact your administrator.');
   const node=select(routing);
   try{return {...(await node.client.post(academicId?'/campus/bridge/bind':'/campus/bridge/session',{...identity,...(academicId?{academicId}:{})},{headers:{'X-Campus-Service-Key':serviceKey}})).data,sourceNode:node.id};}
   catch(error){upstreamFailure(error,error.response?.status || 502,'The academic workspace is temporarily unavailable. Please try again shortly.');}
  },
  async internal(path,body,routing={}) {
   if(!serviceKey)fail(503,'The academic connection is not available. Contact your administrator.');
   const node=select({...routing,routingKey:routing.routingKey || body?.owner});
   const login=path.startsWith('/campus/portal-login/');
   if(login && node.unavailableUntil>now())fail(503,'The college connection is temporarily unavailable. Please try again shortly.');
   try{
    const data=(await node.client.post(path,body,{headers:{'X-Campus-Service-Key':serviceKey},...(path==='/campus/bridge/exams/planning-parse'?{timeout:270000,maxBodyLength:60*1024*1024}:path==='/campus/bridge/exams/parse'?{timeout:165000}:path==='/campus/portal-login/session'?{timeout:45000}:{})})).data;
    if(login)node.unavailableUntil=0;
    return path==='/campus/portal-login/session'?{...data,sourceNode:node.id}:data;
   }catch(error){
    const status=error.response?.status || 502;
    // A short circuit avoids repeatedly waiting on an unavailable college service.
    // Authentication errors and explicit admission cooldowns never open it.
    if(login && [502,503,504,520,521,522,523,524].includes(status) && !error.response?.headers?.['retry-after'])node.unavailableUntil=now()+15000;
    upstreamFailure(error,status,'The college connection is temporarily unavailable. Please try again shortly.');
   }
  },
  async login(email,password){
   const client=nodes[0].client,{data}=await client.post('/auth/login',{email,password});
   const token=data.accessToken,me=await client.get('/auth/me',{headers:{Authorization:`Bearer ${token}`}});
   return {token,user:me.data};
  },
  async request(token,path,method='GET',body,routing={}) {
   const node=select(routing);
   try{return (await node.client.request({url:path,method,data:body,headers:{Authorization:`Bearer ${token}`},...(path==='/campus/ams/refresh'?{timeout:45000}:{})})).data;}
   catch(error){
    const status=error.response?.status;
    if(status===401)fail(401,'Academic session expired. Reconnect your academic account.');
    if(status===403)fail(403,'The linked academic account cannot access this resource.');
    upstreamFailure(error,status && (status<500 || status===503)?status:502,'The college connection is temporarily unavailable. Saved records remain available.');
   }
  }
 };
}
