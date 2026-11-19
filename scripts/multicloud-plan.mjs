import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import https from 'node:https';
const host=/^(?=.{1,253}$)[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i;
function origin(value){const url=new URL(value);if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/'||url.port||(!host.test(url.hostname)||url.hostname.split('.').some(label=>!label||label.length>63||!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label))))throw new Error('Use an HTTPS hostname at port 443, with no path, credentials or query.');return url;}
export function validatePlan(input){
 const publicUrl=origin(input.publicUrl),names=new Set();if(!Array.isArray(input.clouds)||input.clouds.length!==2)throw new Error('Configure AWS and Azure origins.');
 const clouds=input.clouds.map(row=>{if(!['aws','azure'].includes(row.name)||names.has(row.name))throw new Error('Each cloud must appear exactly once.');names.add(row.name);const url=origin(row.url);if(url.hostname===publicUrl.hostname)throw new Error('Origins must resolve directly; using the public load-balanced hostname creates a routing loop.');if(!Number.isInteger(row.weight)||row.weight<1||row.weight>100)throw new Error('Cloud weights must be integers from 1 to 100.');return {...row,url:url.origin,hostname:url.hostname};});
 if(clouds[0].hostname===clouds[1].hostname)throw new Error('Use distinct cloud origins.');
 for(const key of ['database','secrets','media','academicRouting'])if(input.sharedStateConfirmed?.[key]!==true)throw new Error('Confirm shared '+key+' before generating a multi-cloud rollout.');
 return {publicUrl:publicUrl.origin,publicHost:publicUrl.hostname,clouds};
}
export function allocation(plan,health){const active=plan.clouds.filter(row=>health[row.name]===true),sum=active.reduce((n,row)=>n+row.weight,0);return Object.fromEntries(plan.clouds.map(row=>[row.name,active.includes(row)?row.weight/sum:0]));}
export function haproxyConfig(plan){return `# Generated reviewable edge configuration. Supply your certificate outside Git.
# No automatic replay of writes: retry policy is deliberately disabled.
global
  log stdout format raw local0
  maxconn 2048
defaults
  mode http
  log global
  log-format "%ci:%cp [%t] %ft %b/%s %ST %B"
  timeout connect 5s
  timeout client 300s
  timeout server 300s
  timeout http-request 15s
  retries 0
frontend campus_https
  bind :8443 ssl crt /etc/haproxy/tls/site.pem
  acl correct_host hdr(host) -i ${plan.publicHost} ${plan.publicHost}:443
  http-request deny deny_status 400 unless correct_host
  http-request del-header Forwarded
  http-request set-header X-Forwarded-For %[src]
  http-request set-header X-Forwarded-Proto https
  http-request set-header X-Forwarded-Host ${plan.publicHost}
  default_backend campus_clouds
backend campus_clouds
  balance roundrobin
  cookie CAMPUS_ORIGIN insert indirect nocache secure httponly attr SameSite=Lax
  option httpchk
  http-check send meth GET uri /api/campus/health ver HTTP/1.1 hdr Host ${plan.publicHost}
  http-check expect status 200
${plan.clouds.map(row=>`  server ${row.name} ${row.hostname}:443 weight ${row.weight} cookie ${row.name} ssl verify required verifyhost ${plan.publicHost} sni str(${plan.publicHost}) check check-sni ${plan.publicHost} ca-file /etc/ssl/certs/ca-certificates.crt inter 5s fall 3 rise 2`).join('\n')}
`;}
export async function probeClouds(plan){return Object.fromEntries(await Promise.all(plan.clouds.map(row=>new Promise(resolve=>{
 let finished=false;const done=value=>{if(!finished){finished=true;resolve([row.name,value]);}};
 const request=https.get(row.url+'/api/campus/health',{servername:plan.publicHost,headers:{Host:plan.publicHost,Accept:'application/json'}},response=>{let size=0,body='';response.setEncoding('utf8');response.on('data',chunk=>{size+=Buffer.byteLength(chunk);if(size>16384){request.destroy();done(false);}else body+=chunk;});response.on('error',()=>done(false));response.on('end',()=>{try{const value=JSON.parse(body);done(response.statusCode===200&&value.status==='ok'&&value.database==='connected');}catch{done(false);}});});
 request.setTimeout(5000,()=>{request.destroy();done(false);});request.on('error',()=>done(false));
}))));}

async function main(){const file=process.argv[2],out=process.argv[3];if(!file||!out)throw new Error('Usage: node scripts/multicloud-plan.mjs config.json output-directory [--probe]');const plan=validatePlan(JSON.parse(await readFile(file,'utf8')));await mkdir(resolve(out),{recursive:true});await writeFile(resolve(out,'haproxy.cfg'),haproxyConfig(plan));console.log('Created the free-software HAProxy plan; no paid service, infrastructure or DNS was changed.');if(process.argv.includes('--probe')){const health=await probeClouds(plan);console.log(JSON.stringify({health,expectedHealthyTrafficShare:allocation(plan,health)}));}}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(error=>{console.error(error.message);process.exitCode=1;});
