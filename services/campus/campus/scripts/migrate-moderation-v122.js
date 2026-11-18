import mongoose from 'mongoose';
import {CommunitySubmission} from '../services/community-review.js';
if(!process.env.MONGODB_URI)throw new Error('Provide the existing private MONGODB_URI without changing its database name.');
await mongoose.connect(process.env.MONGODB_URI);
try{
 const query={scanState:{$exists:false}},count=await CommunitySubmission.countDocuments(query);
 if(process.argv.includes('--apply')){const result=await CommunitySubmission.updateMany(query,{$set:{scanState:'legacy',reviewReady:true}},{timestamps:false});console.log(JSON.stringify({updated:result.modifiedCount,postsRewritten:0}));}
 else console.log(JSON.stringify({dryRun:true,legacySubmissions:count,action:'Use --apply only after backing up the database; existing posts are not rewritten.'}));
}finally{await mongoose.disconnect();}
