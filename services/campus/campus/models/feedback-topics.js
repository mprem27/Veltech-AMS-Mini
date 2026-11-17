import mongoose from 'mongoose';
import {fail} from '../security.js';
export const defaultTopics=[{id:'bug',label:'Report a problem'},{id:'idea',label:'Suggest an improvement'},{id:'experience',label:'Share your experience'}];
export const FeedbackTopics=mongoose.models.FeedbackTopics || mongoose.model('FeedbackTopics',new mongoose.Schema({_id:String,topics:[new mongoose.Schema({id:String,label:String},{_id:false})]},{timestamps:true}));
export function validateTopics(value){
 if(!Array.isArray(value)||!value.length||value.length>16)fail(400,'Provide between 1 and 16 feedback topics.');
 const ids=new Set();return value.map(topic=>{if(!topic||typeof topic!=='object'||Array.isArray(topic)||Object.keys(topic).some(key=>!['id','label'].includes(key))||typeof topic.id!=='string'||!/^[a-z][a-z0-9_-]{1,39}$/.test(topic.id)||ids.has(topic.id)||typeof topic.label!=='string'||!topic.label.trim()||topic.label.length>80)fail(400,'Each topic needs a unique ID and a label of up to 80 characters.');ids.add(topic.id);return {id:topic.id,label:topic.label.trim()};});
}
export async function feedbackTopics(){return (await FeedbackTopics.findById('current').lean())?.topics || defaultTopics;}
