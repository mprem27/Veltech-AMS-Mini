const reserved=new Set(['__proto__','constructor','prototype','password','token','csrf','role','user','userid','owner']);
export function customFields(value=[]){
 if(!Array.isArray(value)||value.length>12)throw new Error('Add up to twelve custom questions.');
 const seen=new Set();return value.map(field=>{
  if(!field||typeof field!=='object'||Array.isArray(field)||Object.keys(field).some(k=>!['id','label','type','required','options'].includes(k)))throw new Error('Use the supported custom question fields.');
  const {id,label,type,required=false,options=[]}=field;
  if(typeof id!=='string'||!/^[a-z][a-z0-9_-]{0,39}$/.test(id)||reserved.has(id.toLowerCase())||seen.has(id))throw new Error('Custom questions need distinct valid identifiers.');seen.add(id);
  if(typeof label!=='string'||!label.trim()||label.length>100||/[\u0000-\u001f]/.test(label)||!['text','longtext','choice','toggle'].includes(type)||typeof required!=='boolean')throw new Error('Choose a valid question label, type and required state.');
  if(!Array.isArray(options)||options.length>15||options.some(x=>typeof x!=='string'||!x.trim()||x.length>80||/[\u0000-\u001f]/.test(x)))throw new Error('Use up to fifteen short answer choices.');
  const choices=[...new Set(options.map(x=>x.trim()))];if(type==='choice'&&choices.length<2)throw new Error('Choice questions need at least two answers.');
  return {id,label:label.trim(),type,required,options:type==='choice'?choices:[]};
 });
}
export function customAnswers(schema=[],value={}){
 const fields=customFields(schema);if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!fields.some(f=>f.id===k)))throw new Error('Answer only the published event questions.');
 return fields.map(field=>{
  const input=value[field.id],empty=input===undefined||input===null||input==='';
  if(empty){if(field.required)throw new Error(`Answer ${field.label}.`);return null;}
  if(field.type==='toggle'){if(typeof input!=='boolean'||field.required&&input!==true)throw new Error(`Confirm ${field.label}.`);}
  else if(typeof input!=='string'||input.length>(field.type==='longtext'?1000:200)||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(input)||field.required&&!input.trim()||field.type==='choice'&&!field.options.includes(input))throw new Error(`Enter a valid answer for ${field.label}.`);
  return {id:field.id,label:field.label,type:field.type,value:typeof input==='string'?input.trim():input};
 }).filter(Boolean);
}
