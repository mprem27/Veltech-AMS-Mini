import mongoose from 'mongoose';
import {AcademicLink} from '../models.js';
import {fail} from '../security.js';
import {hasAdminAction} from '../../../../shared/admin-access.mjs';
import {campusRole} from '../policy.js';
export const DEFAULT_RESULTS_URL='https://results.veltech.edu.in/Stulogin/Parent/Login.htm';
const schema=new mongoose.Schema({key:{type:String,unique:true},url:String,enabled:{type:Boolean,default:true},updatedBy:mongoose.Schema.Types.ObjectId},{timestamps:true});
export const UniversitySource=mongoose.models.CampusUniversitySource || mongoose.model('CampusUniversitySource',schema);
export function resultsUrl(value){let url;try{url=new URL(value);}catch{fail(400,'Enter a valid results login URL.');}if(url.protocol!=='https:' || url.hostname!=='results.veltech.edu.in' || url.port && url.port!=='443' || url.username || url.password || url.search || url.hash || /%|\\|\.\./.test(url.pathname) || !/\.(htm|html|aspx)$/i.test(url.pathname))fail(400,'Use an HTTPS login page on results.veltech.edu.in without query parameters.');return url.href;}
export const canManageSources=user=>hasAdminAction(user,'academics.rules','update') || campusRole(user)==='ams_operator';
export async function secondarySource(){const row=await UniversitySource.findOne({key:'secondary-results'}).lean();return {url:row?.url || DEFAULT_RESULTS_URL,enabled:!!row && row.enabled!==false,updatedAt:row?.updatedAt};}
export async function queueSecondary(user,config){
 const source=await secondarySource();if(!source.enabled)fail(409,'Published result checks are disabled by your administrator.');
 const link=await AcademicLink.findOne({user:user._id}).lean();
 if(!link || link.academicId!==user.portalAcademicId)fail(409,'Verify this account’s academic connection before checking results.');
 return config.academic.internal('/campus/bridge/secondary-results',{academicId:user.portalAcademicId,principal:user.portalPrincipal,loginUrl:source.url},{nodeId:link.sourceNode});
}
