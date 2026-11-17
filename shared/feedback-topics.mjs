export const DEFAULT_FEEDBACK_TOPICS=['Attendance','Marks and results','App performance','Community','Events','Notifications','Other'];
export function feedbackTopics(value){
 if(!Array.isArray(value)||value.length<1||value.length>12||value.some(x=>typeof x!=='string'||!x.trim()||x.length>80||/[\u0000-\u001f]/.test(x)))throw new Error('Choose one to twelve feedback topics, up to 80 characters each.');
 const seen=new Set();return value.map(x=>x.trim()).filter(x=>{const key=x.toLowerCase();if(seen.has(key))return false;seen.add(key);return true;});
}
