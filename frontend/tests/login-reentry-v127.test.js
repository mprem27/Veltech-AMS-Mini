import test from 'node:test';
import assert from 'node:assert/strict';
import {retryUniversityChallenge,loginErrorMessage} from '../src/lib/login-error.js';

test('CAPTCHA renewal is restricted to source challenge errors, not ownership or approval conflicts',()=>{
 for(const error of [{status:409,message:'Academic workspace ownership does not match.'},{status:409,message:'Account deletion is still being completed.'},{status:503,message:'Source unavailable'}])assert.equal(retryUniversityChallenge(error),false);
 assert.equal(retryUniversityChallenge({status:400,message:'CAPTCHA answer is incorrect.'}),true);
});
test('login exposes an actionable safe reason without backend configuration internals',()=>{
 const message=loginErrorMessage({status:500,message:'Mongo connection failed at server.js:123'});
 assert.ok(!/Mongo|server\.js|123/.test(message));
 assert.match(message,/administrator|admin/i);
 assert.match(loginErrorMessage({status:409,message:'Your account needs staff assistance.'}),/staff assistance/);
});
