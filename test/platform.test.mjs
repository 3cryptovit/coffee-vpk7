import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {createApp} from '../src/server.mjs';
import {createPartner} from '../src/partner.mjs';
import {PublicQrClient} from '../src/qrpublic.mjs';
import {chartConfig,chartUrl,chartImage} from '../src/chart.mjs';
import {findWorkshop} from '../src/pricing.mjs';
import {listen} from '../src/http.mjs';
import {cases,raw} from '../tools/plan.mjs';

const data={workshopId:'latte',people:4};
async function start(t,server) {
 const base=await listen(server,0);
 t.after(()=>{server.closeAllConnections();server.close();});
 return base;
}
async function post(base,input=data) {
 const response=await fetch(base+'/api/bookings',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)});
 return {status:response.status,body:await response.json(),location:response.headers.get('Location')};
}
test('План HTTP-проверок',async t=>{
 const base=await start(t,createApp());
 for (const c of cases) await t.test(c.name,async()=>{
  const r=await fetch(base+c.path,{method:c.method,headers:c.type?{'content-type':c.type}:{},body:raw(c.input)});
  assert.equal(r.status,c.status);
  assert.deepEqual(await r.json(),c.expected);
 });
});
test('POST в QR API, затем GET по id и чтение своей записи',async t=>{
 const qr=createPartner(),calls=[];
 qr.on('request',req=>calls.push([req.method,req.url]));
 const partnerUrl=await start(t,qr);
 const base=await start(t,createApp({partnerUrl,mode:'demo'}));
 const result=await post(base);
 assert.equal(result.status,201);
 assert.deepEqual(calls,[['POST','/api/Session/create-invite'],['GET','/api/Session/1']]);
 assert.equal(result.body.price.total,6480);
 assert.equal(result.body.roomName,'Латте-арт / 4 чел. / 6480 руб.');
 assert.equal(new URL(result.body.joinLink).searchParams.get('room'),result.body.id);
 assert.equal(Buffer.from(result.body.qrCodeBase64,'base64').subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 const get=await fetch(base+result.location);
 assert.equal(get.status,200);
 assert.deepEqual(await get.json(),result.body);
 assert.equal((await fetch(base+'/api/bookings/unknown')).status,404);
});
test('Лимит проверяется до обращения к QR',async t=>{
 const base=await start(t,createApp());
 assert.equal((await post(base,{workshopId:'filter',people:7})).status,400);
});
test('Отключённый QR не мешает расчёту',async t=>{
 const stopped=createPartner();
 const partnerUrl=await listen(stopped,0);
 await new Promise(resolve=>stopped.close(resolve));
 const base=await start(t,createApp({partnerUrl,timeout:250}));
 const result=await post(base);
 assert.equal(result.status,503);assert.equal(result.body.code,'QR_OFFLINE');
 const r=await fetch(base+'/api/quotes',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)});
 assert.equal((await r.json()).total,6480);
});
test('Истёк срок ожидания QR',async t=>{
 const partnerUrl=await start(t,createServer(()=>{}));
 const base=await start(t,createApp({partnerUrl,timeout:80}));
 assert.equal((await post(base)).status,503);
});
test('Нарушение контракта QR',async t=>{
 const partnerUrl=await start(t,createServer((req,res)=>{res.writeHead(201);res.end('{}');}));
 const base=await start(t,createApp({partnerUrl}));
 const r=await post(base);
 assert.equal(r.status,502);assert.equal(r.body.code,'QR_INVALID');
});
test('OpenAPI и файлы фронтенда',async t=>{
 const base=await start(t,createApp({origin:'https://coffee.example'}));
 const spec=await (await fetch(base+'/openapi.json')).json();
 assert.equal(Object.keys(spec.paths).length,5);
 assert.equal(spec.paths['/api/quotes'].post.responses[200].content['application/json'].example.total,6480);
 for(const path of ['/docs','/','/style.css','/config.js','/app.js']) {
  const res=await fetch(base+path);
  assert.equal(res.status,200);assert.ok((await res.text()).length>50);
 }
 const cors=await fetch(base+'/api/quotes',{method:'OPTIONS',headers:{origin:'https://coffee.example'}});
 assert.equal(cors.headers.get('access-control-allow-origin'),'https://coffee.example');
});
test('Размер запроса ограничен',async t=>{
 const base=await start(t,createApp());
 assert.equal((await post(base,{text:'x'.repeat(9000)})).status,413);
});
test('Публичный QR API goqr.me: запрос и проверка PNG',async()=>{
 const png=Buffer.alloc(120,0); png.write('89504e470d0a1a0a','hex');
 let seen='';
 const ok=new PublicQrClient({fetchImpl:async url=>{seen=url;return new Response(png,{status:200});}});
 const r=await ok.invite('room-1','Латте-арт / 4 чел. / 6480 руб.');
 const u=new URL(seen);
 assert.equal(u.origin+u.pathname,'https://api.qrserver.com/v1/create-qr-code/');
 assert.equal(u.searchParams.get('data'),r.joinLink);
 assert.equal(r.qrCodeBase64,png.toString('base64'));
 assert.equal(r.expiresInMinutes,60);
 await assert.rejects(()=>new PublicQrClient({fetchImpl:async()=>new Response('x',{status:500})}).invite('r','n'),e=>e.code==='QR_OFFLINE');
 await assert.rejects(()=>new PublicQrClient({fetchImpl:async()=>new Response('не png',{status:200})}).invite('r','n'),e=>e.code==='QR_INVALID');
});
test('График QuickChart: конфигурация, URL и PNG',async()=>{
 const w=findWorkshop('latte');
 const cfg=chartConfig(w);
 assert.equal(cfg.data.labels.length,w.limit);
 assert.equal(cfg.data.datasets[0].data[3],6480);
 const u=new URL(chartUrl(w));
 assert.equal(u.origin+u.pathname,'https://quickchart.io/chart');
 assert.equal(JSON.parse(u.searchParams.get('c')).type,'bar');
 const png=Buffer.alloc(120,0); png.write('89504e470d0a1a0a','hex');
 let got;
 const r=await chartImage('latte',{fetchImpl:async url=>{got=url;return new Response(png,{status:200});}});
 assert.equal(got,u.href);
 assert.equal(r.pngBase64,png.toString('base64'));
 assert.equal(r.workshopId,'latte');
 await assert.rejects(()=>chartImage('latte',{fetchImpl:async()=>new Response('x',{status:500})}),e=>e.code==='CHART_OFFLINE');
 await assert.rejects(()=>chartImage('latte',{fetchImpl:async()=>new Response('no',{status:200})}),e=>e.code==='CHART_INVALID');
});
