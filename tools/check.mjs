import {writeFileSync} from 'node:fs';
import {isDeepStrictEqual} from 'node:util';
import {cases,raw,collection} from './plan.mjs';
import {createApp} from '../src/server.mjs';
import {listen} from '../src/http.mjs';

const server=process.env.BASE_URL?null:createApp();
const base=server?await listen(server,0):process.env.BASE_URL.replace(/\/+$/,'');
const results=[];
try {
 for(const c of cases) {
  const started=performance.now();
  const response=await fetch(base+c.path,{method:c.method,headers:c.type?{'Content-Type':c.type}:{},
    body:raw(c.input),signal:AbortSignal.timeout(10000)});
  const actual=await response.json();
  const ms=+(performance.now()-started).toFixed(2);
  const ok=response.status===c.status && isDeepStrictEqual(actual,c.expected) && ms<2000;
  results.push({...c,actual,statusActual:response.status,ms,ok});
  console.log(ok?'PASS':'FAIL',c.method,c.path,response.status,ms+' ms',c.name);
 }
 writeFileSync('results.json',JSON.stringify({base,results},null,2));
 writeFileSync('PromoPass.postman_collection.json',JSON.stringify(collection,null,2));
 if(results.some(t=>!t.ok))process.exitCode=1;
} finally {server?.close();}
