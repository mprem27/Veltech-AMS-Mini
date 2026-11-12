import mongoose from 'mongoose';
import {fail,validateId} from '../security.js';
const schema=new mongoose.Schema({owner:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},name:String,mime:String,size:Number,data:{type:Buffer,select:false},expiresAt:{type:Date,expires:0}},{timestamps:true,collection:'admin_email_attachments'});
export const EmailAttachment=mongoose.models.CampusEmailAttachment || mongoose.model('CampusEmailAttachment',schema);
export const attachmentView=row=>({id:String(row._id),name:row.name,mime:row.mime,size:row.size});
export function validateEmailFile(file){
 if(!file?.buffer?.length || file.buffer.length>8*1024*1024)fail(400,'Attach one file up to 8 MB.');
 const name=String(file.originalname || 'attachment').replace(/[\\/\x00-\x1f\x7f]/g,'_').slice(0,160),extension=name.split('.').at(-1).toLowerCase();
 const types={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',txt:'text/plain',csv:'text/csv',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
 if(!types[extension])fail(400,'Attach PDF, PNG, JPEG, text, CSV, DOCX or XLSX files.');
 const bytes=file.buffer;
 if(extension==='pdf' && bytes.subarray(0,5).toString()!=='%PDF-' || extension==='png' && !bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) || ['jpg','jpeg'].includes(extension) && !(bytes[0]===255 && bytes[1]===216) || ['docx','xlsx'].includes(extension) && !(bytes[0]===80 && bytes[1]===75) || ['txt','csv'].includes(extension) && bytes.includes(0))fail(400,'The attachment content does not match its file type.');
 return {name,mime:types[extension],size:bytes.length};
}
export async function ownedEmailAttachments(owner,ids=[]){
 if(!Array.isArray(ids) || ids.length>5 || new Set(ids).size!==ids.length)fail(400,'Attach up to five distinct files.');
 ids.forEach(validateId);if(!ids.length)return [];
 const rows=await EmailAttachment.find({_id:{$in:ids},owner,expiresAt:{$gt:new Date()}}).lean();
 if(rows.length!==ids.length)fail(403,'Use only your own available email attachments.');
 if(rows.reduce((sum,row)=>sum+row.size,0)>12*1024*1024)fail(400,'Keep all message attachments below 12 MB in total.');
 return ids.map(id=>attachmentView(rows.find(row=>String(row._id)===id)));
}
export async function emailAttachmentBuffers(owner,attachments=[]){
 const output=[];
 for(const attachment of attachments){const row=await EmailAttachment.findOne({_id:attachment.id,owner}).select('+data');if(!row?.data)throw Object.assign(new Error('A message attachment is no longer available.'),{permanent:true});output.push({filename:row.name,content:Buffer.from(row.data),contentType:row.mime});}
 return output;
}
