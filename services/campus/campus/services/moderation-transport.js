const reasons={configuration_missing:'Content checking is not configured on the Campus service.',invalid_address:'The private checker address is invalid.',authentication_failed:'The Campus and checker service keys do not match.',worker_upgrade_required:'Update the checker service with the matching backend release.',unreachable:'Campus cannot reach the private checker. Check the Compose service and private network.',models_loading:'Models are loading. Saved checks will resume when ready.',models_missing:'Download the pinned models into the checker model volume.',model_load_failed:'The checker could not load its pinned models. Inspect its server logs.',model_revision_mismatch:'The installed model revisions do not match this release.',model_checksum_mismatch:'A model checksum failed. Re-download the pinned models.',missing_ffmpeg:'Install FFmpeg in the checker image.',missing_ffprobe:'Install ffprobe in the checker image.',missing_tesseract:'Install Tesseract in the checker image.',missing_ocr_languages:'Install the English, Tamil and Hindi OCR language packs.',media_unavailable:'The checker media directory is unavailable. Share the same Campus media volume read-only.',not_ready:'The checker is not ready. Inspect the private service logs.'};
export function serviceUrl(config,endpoint){
 const url=new URL(config.moderationUrl);
 if(url.username||url.password||url.search||url.hash||!['http:','https:'].includes(url.protocol)||url.protocol==='http:'&&!['moderation','localhost','127.0.0.1','[::1]'].includes(url.hostname))throw new Error('invalid_checker_address');
 url.pathname=endpoint;return url;
}
export async function jsonResponse(response){
 if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw Object.assign(new Error('local_screening_unavailable'),{busy:response.status===429,status:response.status});
 const reader=response.body.getReader();let size=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>131072)throw new Error('screening_response_limit');chunks.push(value);}}finally{await reader.cancel().catch(()=>{});}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export async function moderationHealth(config){
 const result=(code,extra={})=>({configured:code!=='configuration_missing',ready:code==='ready',code,message:code==='ready'?'Private screening is ready.':reasons[code]||reasons.not_ready,...extra});
 if(!config.moderationUrl||typeof config.moderationKey!=='string'||config.moderationKey.length<32)return result('configuration_missing');
 let url;try{url=serviceUrl(config,'/ready');}catch{return result('invalid_address');}
 try{const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(3000),headers:{'X-Moderation-Key':config.moderationKey}});if(response.status===401||response.status===403)return result('authentication_failed');if(response.status===404)return result('worker_upgrade_required');const value=await jsonResponse(response);return result(value.status==='ready'?'ready':Object.hasOwn(reasons,value.reasonCode)?value.reasonCode:'not_ready',{localInference:value.localInference===true});}catch{return result('unreachable');}
}
