import axios from 'axios';
import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {fail} from '../security.js';
import {COLLEGE_ACCESS_MESSAGE} from '../../../../shared/college-connection.mjs';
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
   const key=routing.routingKey||body?.owner;
   const session=path==='/campus/portal-login/session';
   const challenge=path==='/campus/portal-login/challenge';
   const login=path.startsWith('/campus/portal-login/');
   let nodeId=routing.nodeId;
   const tag=(id,raw)=>createHmac('sha256',serviceKey).update(JSON.stringify([key,id,raw])).digest('hex').slice(0,24);
   // The challenge cookie authenticates the browser. This signed reference also
   // keeps the answer on the academic process that owns its HTTP session.
   if(session && typeof body?.challengeId==='string' && body.challengeId.includes('.')){
    const [id,raw,signature,...rest]=body.challengeId.split('.');
    if(rest.length || !/^[a-f0-9]{20}$/.test(id) || !/^[A-Za-z0-9_-]{20,50}$/.test(raw) ||
       !/^[a-f0-9]{24}$/.test(signature || '') || !timingSafeEqual(Buffer.from(signature),Buffer.from(tag(id,raw))))
     fail(409,'Reload the university CAPTCHA and try again.');
    nodeId=id;body={...body,challengeId:raw};
   } else if(session && body?.challengeId && nodes.length>1 && !nodeId) {
    fail(409,'Reload the university CAPTCHA and try again.');
   }
   const node=select({nodeId,routingKey:key});
   // Only a NEW challenge can move clouds. Never replay a CAPTCHA login, refresh,
   // authenticated read or other operation onto a different session-owning node.
   const fresh=(challenge || session && !body?.challengeId) && !nodeId;
   const order=fresh?[node,...nodes.filter(other=>other!==node).sort((a,b)=>createHash('sha256').update(String(key)+':'+b.id).digest('hex').localeCompare(createHash('sha256').update(String(key)+':'+a.id).digest('hex')))]:[node];
   let last;const deadline=performance.now()+45000;
   for(const candidate of order){
    if(fresh&&performance.now()>=deadline)break;
    if(fresh && candidate.sourceBlockedUntil>now()) {
     // An explicit institutional refusal is not a failed server to route around.
     throw Object.assign(new Error(COLLEGE_ACCESS_MESSAGE),{status:503,retryAfter:Math.ceil((candidate.sourceBlockedUntil-now())/1000)});
    }
    if(fresh&&candidate.unavailableUntil>now()){last=Object.assign(new Error('Academic node cooling down'),{response:{status:503}});continue;}
    try{
     const data=(await candidate.client.post(path,body,{headers:{'X-Campus-Service-Key':serviceKey},...(path==='/campus/bridge/exams/planning-parse'?{timeout:270000,maxBodyLength:60*1024*1024}:path==='/campus/bridge/exams/parse'?{timeout:165000}:path==='/campus/portal-login/session'?{timeout:fresh?Math.max(1,Math.min(15000,Math.ceil(deadline-performance.now()))):45000}:{})})).data;
     if(login)candidate.unavailableUntil=0;
     const prepared=challenge?data:data?.verificationRequired?data.challenge:null;
     if(prepared && /^[A-Za-z0-9_-]{20,50}$/.test(prepared.challengeId)){
      const raw=prepared.challengeId;
      prepared.challengeId=[candidate.id,raw,tag(candidate.id,raw)].join('.');
     }
     return session?{...data,sourceNode:candidate.id}:data;
    }catch(error){
     if(fresh && error.response?.status===503 && error.response.data?.detail===COLLEGE_ACCESS_MESSAGE) {
      const retry=Number(error.response.headers?.['retry-after']);
      if(Number.isInteger(retry) && retry>0 && retry<=300)candidate.sourceBlockedUntil=now()+retry*1000;
      last=error;
      break;
     }
     const status=error.response?.status||502,transient=[502,503,504,520,521,522,523,524].includes(status)&&!error.response?.headers?.['retry-after'];
     if(login&&transient)candidate.unavailableUntil=now()+15000;
     last=error;if(!fresh||!transient)break;
    }
   }
   upstreamFailure(last,last?.response?.status||502,'The college connection is temporarily unavailable. Please try again shortly.');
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
