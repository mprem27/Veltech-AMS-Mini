import {NativePushDevice,pushPublicConfig} from '../services/native-push.js';
import {fail} from '../security.js';
export function registerNativePush(router,config){
 const publicConfig=()=>config.pushPublicConfig?.() || pushPublicConfig();
 router.get('/push/config',(_req,res)=>res.json(publicConfig()));
 router.get('/push/status',config.auth,async(req,res)=>res.json({configured:publicConfig().configured,devices:await NativePushDevice.countDocuments({user:req.user._id,session:req.session._id,expiresAt:{$gt:new Date()}})}));
 router.put('/push/devices',config.auth,async(req,res)=>{
  if(!publicConfig().configured)fail(503,'Immediate phone delivery has not been configured by the college. Periodic inbox checks remain available.');
  const {installationId,token}=req.body || {};if(typeof installationId!=='string' || !/^[a-zA-Z0-9_-]{16,100}$/.test(installationId) || typeof token!=='string' || token.length<20 || token.length>4096 || /[\s\x00-\x1f]/.test(token))fail(400,'Invalid phone notification registration.');
  await NativePushDevice.init();const old=await NativePushDevice.findOne({installationId});if(!old && await NativePushDevice.countDocuments({user:req.user._id})>=10)fail(429,'Remove an unused phone notification registration before adding another.');
  await NativePushDevice.findOneAndUpdate({installationId},{$set:{user:req.user._id,session:req.session._id,token,enabledAt:old && String(old.user)===String(req.user._id)?old.enabledAt:new Date(),expiresAt:new Date(Date.now()+42*86400000)}},{upsert:true});res.json({registered:true});
 });
 router.delete('/push/devices',config.auth,async(req,res)=>{await NativePushDevice.deleteMany({user:req.user._id,session:req.session._id});res.json({removed:true});});
}
