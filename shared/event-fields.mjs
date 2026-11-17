export function eventCustomFields(input=[]){
 if(!Array.isArray(input)||input.length>12)throw new Error('Add up to 12 registration questions.');const ids=new Set();
 return input.map(field=>{if(!field||typeof field!=='object'||Array.isArray(field)||Object.keys(field).some(k=>!['id','label','type','required','options'].includes(k))||!/^[a-z][a-z0-9_]{2,39}$/.test(field.id||'')||ids.has(field.id)||['constructor','prototype','__proto__'].includes(field.id)||typeof field.label!=='string'||!field.label.trim()||field.label.length>120||!['text','textarea','choice','checkbox'].includes(field.type)||typeof field.required!=='boolean')throw new Error('Each question needs a unique ID, label, supported type and required setting.');ids.add(field.id);
 const options=field.type==='choice'?field.options:[];if(!Array.isArray(options)||field.type==='choice'&&(options.length<2||options.length>8)||options.some(x=>typeof x!=='string'||!x.trim()||x.length>80)||new Set(options.map(x=>x.trim())).size!==options.length)throw new Error('Choice questions need 2–8 different options.');
 return {id:field.id,label:field.label.trim(),type:field.type,required:field.required,options:options.map(x=>x.trim())};});
}
export function eventCustomAnswers(fields=[],input={}){
 const questions=eventCustomFields(fields);if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(id=>!questions.some(q=>q.id===id)))throw new Error('The registration questions changed. Reload the event.');const out={};
 for(const q of questions){const value=input[q.id];if(q.type==='checkbox'){if(value!==undefined&&typeof value!=='boolean')throw new Error('Choose a valid answer for '+q.label);if(q.required&&value!==true)throw new Error('Confirm '+q.label);out[q.id]=value===true;continue;}
 if(value!==undefined&&typeof value!=='string')throw new Error('Enter a valid answer for '+q.label);const text=(value||'').trim();if(q.required&&!text)throw new Error('Answer '+q.label);if(text.length>(q.type==='textarea'?1000:250)||q.type==='choice'&&text&&!q.options.includes(text))throw new Error('Check your answer for '+q.label);out[q.id]=text;}
 return out;
}
