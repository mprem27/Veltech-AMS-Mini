export const moderationCategories={sexual:'Sexual content',toxicity:'Toxicity',severe_toxicity:'Severe toxicity',profanity:'Explicit language',threat:'Threats',insult:'Targeted insults',hate:'Identity hate',graphic_violence:'Graphic violence triage',spam:'Spam / scam patterns'};
export const defaultModerationThresholds=Object.fromEntries(Object.entries({sexual:.65,toxicity:.8,severe_toxicity:.6,profanity:.8,threat:.4,insult:.8,hate:.5,graphic_violence:.75,spam:.85}).map(([key,review])=>[key,{review,reject:.99}]));
export const moderationModels={
 image:{name:'Falconsai/nsfw_image_detection',revision:'96cb0d0342c7afb80cab76ecc58b265fa44da256'},
 text:{name:'unitary/toxic-bert',revision:'4d6c22e74ba2fdd26bc4f7238f50766b045a0d94'},
 violence:{name:'google/siglip-base-patch16-224',revision:'7fd15f0689c79d79e38b1c2e2e2370a7bf2761ed'},
 asr:{name:'Systran/faster-whisper-tiny',revision:'d90ca5fe260221311c53c58e660288d3deb8d356'},
};
export function checkedThresholds(value){
 if(!value || typeof value!=='object' || Array.isArray(value) || Object.keys(value).some(key=>!Object.hasOwn(moderationCategories,key)))throw new Error('Choose supported moderation categories.');
 const output={};
 for(const key of Object.keys(moderationCategories)){
  const row=value[key];if(!row || !Number.isFinite(row.review) || !Number.isFinite(row.reject) || row.review<.05 || row.review>1 || row.reject<row.review || row.reject>1)throw new Error('Each category needs review and rejection thresholds between 0.05 and 1.');
  output[key]={review:row.review,reject:row.reject};
 }
 return output;
}
export function checkedScanReport(input){
 if(!input || !input.scores || !input.models || !input.coverage || !Array.isArray(input.flags))throw new Error('Screening response is incomplete.');
 for(const [key,value] of Object.entries(moderationModels))if(input.models[key]?.name!==value.name || input.models[key]?.revision!==value.revision)throw new Error('Screening model revisions do not match this release.');
 const scores={};for(const [key,value] of Object.entries(input.scores)){if(!Object.hasOwn(moderationCategories,key) || !Number.isFinite(value) || value<0 || value>1)throw new Error('Invalid screening score.');scores[key]=value;}
 const flags=input.flags.filter(value=>typeof value==='string' && /^[a-z_]{1,60}$/.test(value)).slice(0,30);if(flags.length!==input.flags.length)throw new Error('Invalid screening flags.');
 const coverage={};for(const key of ['text','images','frames','audio','ocr']){if(typeof input.coverage[key]!=='boolean')throw new Error('Missing screening coverage.');coverage[key]=input.coverage[key];}
 const segments=(input.segments || []).slice(0,160).map(row=>({start:Number.isFinite(row.start)?Math.max(0,Math.min(180,row.start)):null,source:['frame','audio','ocr'].includes(row.source)?row.source:'frame',categories:(row.categories || []).filter(key=>Object.hasOwn(moderationCategories,key)).slice(0,9)}));
 return {scores,flags,coverage,segments,models:structuredClone(moderationModels),languages:(input.languages || []).filter(value=>typeof value==='string' && /^[a-z-]{2,12}$/.test(value)).slice(0,20),sampledFrames:Math.min(2000,Math.max(0,Number(input.sampledFrames)||0))};
}
export function moderationDecision(report,policy={}){
 const thresholds=policy.thresholds || defaultModerationThresholds,categories=Object.keys(report.scores).filter(key=>report.scores[key]>=thresholds[key].review);
 const restricted=report.flags.includes('child_safety_concern');
 if(restricted)return {decision:'review',categories,restricted};
 if(policy.autoReject===true && categories.some(key=>key!=='graphic_violence' && report.scores[key]>=thresholds[key].reject))return {decision:'rejected',categories,restricted:false};
 if(categories.length)return {decision:'review',categories,restricted:false};
 if(report.flags.length || Object.values(report.coverage).some(value=>!value))return {decision:'deferred',categories,restricted:false};
 return {decision:'approved',categories,restricted:false};
}
