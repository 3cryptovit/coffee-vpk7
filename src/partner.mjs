// Автономный учебный сервер. Контракт взят из SessionController.cs проекта QrServiceApi.
import {createServer} from 'node:http';
import {deflateSync, crc32} from 'node:zlib';
import {pathToFileURL} from 'node:url';
import qrcode from '../vendor/qrcode.mjs';
import {listen,send,readBody,fail,missing} from './http.mjs';

function uint(n) { const b=Buffer.alloc(4); b.writeUInt32BE(n); return b; }
function chunk(name,data) {
  const content = Buffer.concat([Buffer.from(name),data]);
  return Buffer.concat([uint(data.length),content,uint(crc32(content))]);
}
// QR с тихой зоной 4 модуля, одноканальный PNG, без внешнего генератора.
export function makePng(link) {
  const qr=qrcode(0,'Q');
  qr.addData(link);
  qr.make();
  const count=qr.getModuleCount(), scale=6, width=(count+8)*scale;
  const pixels=Buffer.alloc(width*(width+1),255);
  for (let y=0;y<width;y++) {
    const row=y*(width+1);
    pixels[row]=0;
    const r=Math.floor(y/scale)-4;
    if(r<0||r>=count) continue;
    for(let c=0;c<count;c++) if(qr.isDark(r,c))
      pixels.fill(0,row+1+(c+4)*scale,row+1+(c+5)*scale);
  }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([uint(width),uint(width),Buffer.from([8,0,0,0,0])])),
    chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]).toString('base64');
}
export function createPartner() {
  const invites=new Map();
  let next=1;
  return createServer(async (req,res)=>{
    try {
      const path=new URL(req.url,'http://local').pathname;
      if (req.method==='POST' && path==='/api/Session/create-invite') {
        const {roomId,roomName}=await readBody(req) ?? {};
        if (typeof roomId!=='string'|| !/^[a-zA-Z0-9_-]{1,80}$/.test(roomId) ||
            typeof roomName!=='string'||roomName.length>120)
          return send(res,400,{error:'Проверьте параметры комнаты.'});
        const joinLink='https://partymaker.app/join?room='+roomId+'&name='+encodeURIComponent(roomName);
        const item={id:next++,roomId,roomName,joinLink,qrCodeBase64:makePng(joinLink),
          createdAt:new Date().toISOString(),expiresInMinutes:60};
        if(invites.size>=500) invites.delete(invites.keys().next().value);
        invites.set(item.id,item);
        return send(res,201,item);
      }
      const match=path.match(/^\/api\/Session\/(\d+)$/);
      if(req.method==='GET' && match) {
        const item=invites.get(Number(match[1]));
        return item ? send(res,200,item) : send(res,404,{error:'Приглашение не найдено'});
      }
      throw missing();
    } catch(e) {fail(res,e);}
  });
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)
  console.log('Учебный QR API',await listen(createPartner(),Number(process.env.QR_PORT||5091)));
