import test from 'node:test';import assert from 'node:assert/strict';import axios from 'axios';
import {request,setCsrf} from '../src/lib/api.js';
test('Axios uploads keep FormData and use the memory CSRF token',async()=>{const old=axios.defaults.adapter;let captured;axios.defaults.adapter=async config=>{captured=config;return {data:{id:'owned'},status:201,statusText:'Created',headers:{},config};};try{setCsrf('test-csrf');const data=new FormData();data.append('file',new Blob(['image']),'image.png');assert.deepEqual(await request('/media/upload',{method:'POST',body:data}),{id:'owned'});assert.equal(captured.data,data);assert.equal(captured.headers.get('X-CSRF-Token'),'test-csrf');assert.equal(captured.withCredentials,true);}finally{axios.defaults.adapter=old;setCsrf('');}});
test('HTML proxy fallback is not interpreted as successful student data',async()=>{const old=axios.defaults.adapter;axios.defaults.adapter=async config=>({data:'<!doctype html><html>App</html>',status:200,headers:{},config});try{await assert.rejects(request('/session'),/unavailable/);}finally{axios.defaults.adapter=old;}});
test('Cloudflare errors show a connection message and retain a diagnostic reference',async()=>{
 const old=axios.defaults.adapter;
 axios.defaults.adapter=async()=>{throw Object.assign(new Error('Proxy error'),{response:{status:520,data:'<html>Origin failed</html>',headers:{'x-request-id':'synthetic-reference'}}});};
 try{await assert.rejects(request('/portal/sign-in',{method:'POST',body:{}}),error=>error.status===520 && error.requestId==='synthetic-reference' && /temporarily unavailable/.test(error.message) && !/html|Origin failed/.test(error.message));}
 finally{axios.defaults.adapter=old;}
});
test('upstream tracebacks and filesystem paths never appear in the login error',async()=>{
 const old=axios.defaults.adapter;
 axios.defaults.adapter=async()=>{throw Object.assign(new Error('Internal'),{response:{status:502,data:{message:'Traceback at /app/auth.py:42 password=synthetic'},headers:{}}});};
 try{await assert.rejects(request('/portal/sign-in',{method:'POST',body:{}}),error=>/temporarily unavailable/.test(error.message) && !/Traceback|auth.py|synthetic/.test(error.message));}
 finally{axios.defaults.adapter=old;}
});
