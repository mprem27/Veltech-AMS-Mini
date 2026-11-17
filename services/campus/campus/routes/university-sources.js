import {UniversitySource,secondarySource,resultsUrl,canManageSources,queueSecondary} from '../services/university-sources.js';
import {verifiedPortalStudent} from '../services/portal-password.js';
import {fail} from '../security.js';
import {Audit} from '../models.js';
export function registerUniversitySources(router,config){
 router.get('/university/results-source',config.auth,async(req,res)=>res.json({...await secondarySource(),canManage:canManageSources(req.user)}));
 router.put('/university/results-source',config.auth,async(req,res)=>{if(!canManageSources(req.user))fail(403,'Assigned university source management access is required.');const body=req.body;if(!body || Object.keys(body).some(k=>!['url','enabled'].includes(k)) || typeof body.enabled!=='boolean')fail(400,'Enter the source URL and its enabled state.');const url=resultsUrl(body.url);await UniversitySource.findOneAndUpdate({key:'secondary-results'},{$set:{url,enabled:body.enabled,updatedBy:req.user._id}},{upsert:true});await Audit.create({actor:req.user._id,action:'university-source.update',target:'secondary-results',details:url});res.json({...await secondarySource(),canManage:true});});
 router.post('/academics/secondary-results',config.auth,async(req,res)=>{if(!verifiedPortalStudent(req.user))fail(403,'A verified AMS student account is required.');const result=await queueSecondary(req.user,config);if(result.queued!==true && !result.retryAfter)fail(502,'Published results are temporarily unavailable. Please try again shortly.');res.json({...result,secondary:true,partial:true});});
}
