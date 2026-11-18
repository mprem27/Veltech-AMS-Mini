import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const directory=new URL('../.private/',import.meta.url),file=new URL('moderation.env',directory);
await mkdir(directory,{recursive:true,mode:0o700});
try{await writeFile(file,'MODERATION_SERVICE_KEY='+randomBytes(32).toString('hex')+'\n',{flag:'wx',mode:0o600});console.log('Created the private moderation service key. Existing campus/academic keys were not changed.');}
catch(error){if(error.code!=='EEXIST')throw error;const existing=await readFile(file,'utf8');if(!/^MODERATION_SERVICE_KEY=[a-f0-9]{64}$/m.test(existing))throw new Error('The existing moderation key is invalid. Preserve it and correct its configuration.');console.log('Preserved the existing private moderation service key.');}
console.log('Use compose.moderation.yaml with your existing deployment file. No service was started or published.');
