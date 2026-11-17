import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {parse} from '../services/campus/node_modules/dotenv/lib/main.js';

export function checkRelease(campus={},academic={},build={}){
 const checks=[],add=(id,ok,action,required=true)=>checks.push({id,status:ok?'ok':required?'required':'optional',action});
 const https=value=>{try{const u=new URL(value);return u.protocol==='https:' && u.pathname==='/' && !u.search && !u.hash && !u.username && !u.password && !['localhost','127.0.0.1'].includes(u.hostname);}catch{return false;}};
 add('https-origin',!!campus.CAMPUS_ORIGINS && campus.CAMPUS_ORIGINS.split(',').every(v=>https(v.trim())),'Set exact public HTTPS origins in the private campus configuration.');
 add('secure-cookie',campus.CAMPUS_COOKIE_SECURE==='true','Enable secure cookies behind HTTPS.');
 add('database',!!campus.MONGODB_URI && !!academic.MONGO_URI,'Restore the existing private database configuration and backups.');
 add('encryption',/^[a-f0-9]{64}$/i.test(campus.CAMPUS_LINK_KEY || '') && /^[A-Za-z0-9_-]{43}=$/.test(academic.PORTAL_CREDENTIAL_ENCRYPTION_KEY || ''),'Retain the existing persistent campus and academic encryption keys.');
 add('service-auth',typeof campus.CAMPUS_SERVICE_KEY==='string' && campus.CAMPUS_SERVICE_KEY.length>=32 && campus.CAMPUS_SERVICE_KEY===academic.CAMPUS_SERVICE_KEY && campus.CAMPUS_BRIDGE_ENABLED==='true','Configure matching private service keys and enable the academic bridge.');
 add('academic-source',academic.COLLEGE_ADAPTER_MODE==='portal','Use the portal adapter for real student records.');
 add('jwt-secret',typeof academic.JWT_SECRET==='string' && academic.JWT_SECRET.length>=32,'Configure a strong persistent academic signing secret.');
 add('web-build',build.webVersion===build.version && !!build.version,'Build the current web release before deployment.');
 add('android-version',build.androidVersion===build.version && Number.isInteger(build.androidCode) && build.androidCode>=20311,'Use the matching Android release version and increasing version code.');
 let firebase=false;try{const c=JSON.parse(campus.FIREBASE_SERVICE_ACCOUNT_JSON || '{}');firebase=c.type==='service_account' && !!c.private_key && !!c.client_email;}catch{}
 add('phone-push',firebase && ['FIREBASE_WEB_API_KEY','FIREBASE_APP_ID','FIREBASE_PROJECT_ID','FIREBASE_SENDER_ID'].every(k=>!!campus[k]),'Configure Firebase using docs/RELEASE-v2.2.0.md, then test closed-app delivery on real phones. External credential-file mounts need separate operator verification.',false);
 add('mail',!!campus.CAMPUS_MAIL_FROM && (!!campus.BREVO_API_KEY || !!campus.SMTP_HOST && !!campus.SMTP_USER && !!campus.SMTP_PASS),'Configure a verified mail sender and test staff password recovery.',false);
 return {version:build.version || 'unknown',configurationChecksPassed:checks.every(c=>c.status!=='required'),checks,acceptance:'These local checks do not verify university credentials, provider delivery, TLS routing, database reachability, load or physical phones. Complete the student pilot checklist before publication.'};
}

if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
 const read=name=>{try{return parse(readFileSync(path.join(root,'.private',name)));}catch{return {};}};
 const json=name=>{try{return JSON.parse(readFileSync(path.join(root,name),'utf8'));}catch{return {};}};
 const app=json('package.json'),android=json(process.argv.includes('--preview')?`android/config.v${app.version}-preview.json`:'android/config.release.json'),web=json('frontend/dist/app-build.json');
 const result=checkRelease(read('campus.env'),read('academic.env'),{version:app.version,webVersion:web.version,androidVersion:android.versionName,androidCode:android.versionCode});
 if(process.argv.includes('--json'))console.log(JSON.stringify(result,null,2));else{for(const c of result.checks)console.log(`${c.status.toUpperCase()} ${c.id}: ${c.action}`);console.log(result.acceptance);}
 process.exitCode=result.configurationChecksPassed?0:1;
}
