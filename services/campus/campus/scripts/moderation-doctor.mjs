import {moderationHealth} from '../services/moderation-transport.js';
const result=await moderationHealth({moderationUrl:process.env.MODERATION_URL,moderationKey:process.env.MODERATION_SERVICE_KEY});
console.log(JSON.stringify(result,null,2));if(!result.ready)process.exitCode=1;
