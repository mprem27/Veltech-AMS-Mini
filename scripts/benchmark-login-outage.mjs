// Local controlled outage benchmark. No real university credentials or requests.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {academicClient} from '../services/campus/campus/services/academic.js';
if(!process.argv[2])throw new Error('Pass the previous release academic.js file for comparison.');
const baseline=await import(pathToFileURL(path.resolve(process.argv[2])));
let requests=0;
const server=http.createServer((_req,res)=>{requests++;setTimeout(()=>{res.writeHead(502,{'Content-Type':'application/json'});res.end(JSON.stringify({detail:'Synthetic unavailable college connection'}));},100);}).listen(0,'127.0.0.1');
await new Promise(resolve=>server.once('listening',resolve));
async function run(factory){
 const client=factory('http://127.0.0.1:'+server.address().port,'synthetic-key',{now:()=>1000}),start=performance.now(),before=requests;
 for(let attempt=0;attempt<6;attempt++){try{await client.internal('/campus/portal-login/session',{owner:'synthetic-'+attempt});}catch(error){if(![502,503].includes(error.status))throw error;}}
 return {upstreamCalls:requests-before,elapsedMs:Math.round((performance.now()-start)*100)/100};
}
try{
 const result={scenario:'Six sequential logins to a local synthetic 502 service with a 100ms response delay and fixed circuit clock inside its cooldown; not live AMS latency, device FPS or a production load test',before:await run(baseline.academicClient),after:await run(academicClient),academicLoginDeadlineSeconds:{before:null,after:35},campusLoginTransportSeconds:{before:165,after:45}};
 if(result.before.upstreamCalls!==6 || result.after.upstreamCalls!==1)throw new Error('Outage suppression regression.');
 const output=fileURLToPath(new URL('../docs/evidence/v1.1.3/performance.json',import.meta.url));await fs.mkdir(path.dirname(output),{recursive:true});await fs.writeFile(output,JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result));
}finally{await new Promise(resolve=>server.close(resolve));}
