import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {BookingService,SessionClient} from './booking.mjs';
import {PublicQrClient} from './qrpublic.mjs';
import {listen,send,fail} from './http.mjs';
import {route} from './api.mjs';

const pages=new Map([['/','index.html'],['/app.js','app.js'],['/config.js','config.js'],['/style.css','style.css']]);
export function createApp({partnerUrl,mode='partner',timeout,origin,publicQr=false}={}) {
  const service=new BookingService(publicQr?new PublicQrClient({timeout}):new SessionClient(partnerUrl,timeout),mode);
  return createServer(async (req,res)=>{
    try {
      if(origin && origin===req.headers.origin) {
        res.setHeader('Access-Control-Allow-Origin',origin);
        res.setHeader('Vary','Origin');
        res.setHeader('Access-Control-Allow-Headers','Content-Type');
        res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
      }
      if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
      const path=new URL(req.url,'http://local').pathname;
      if(req.method==='GET' && pages.has(path)){
        const file=pages.get(path);
        const type=file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript';
        return send(res,200,readFileSync(new URL('../public/'+file,import.meta.url)),type+'; charset=utf-8');
      }
      await route(req,res,path,service);
    } catch(e) {fail(res,e);}
  });
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const {QR_API_URL,QR_PUBLIC,FRONTEND_ORIGIN,HOST,PORT}=process.env;
  const publicQr=QR_PUBLIC==='1';
  const app=createApp({partnerUrl:QR_API_URL,origin:FRONTEND_ORIGIN,publicQr,mode:publicQr?'public':'partner'});
  if (!QR_API_URL && !publicQr) console.warn('Нет QR_API_URL. Для автономной демонстрации используйте npm run demo, для публичного QR API — QR_PUBLIC=1.');
  console.log('PromoPass',await listen(app,Number(PORT||5080),HOST||'127.0.0.1'));
}
