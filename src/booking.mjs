import {randomUUID} from 'node:crypto';
import {ApiError,quote,findWorkshop} from './pricing.mjs';

const invalid = () => new ApiError(502,'QR_INVALID','QR-сервис вернул некорректный ответ.');
const unavailable = () => new ApiError(503,'QR_OFFLINE','QR-сервис недоступен. Расчёт сохранён, повторите запрос позже.');
export class SessionClient {
  constructor(url, timeout=4000) {
    this.url=url?.replace(/\/+$/,'');
    this.timeout=timeout;
  }
  async request(path, body) {
    if (!this.url) throw unavailable();
    try {
      const response=await fetch(this.url+'/api/Session/'+path, {
        method:body?'POST':'GET', redirect:'error', signal:AbortSignal.timeout(this.timeout),
        headers:{'Content-Type':'application/json'}, body:body?JSON.stringify(body):undefined
      });
      if (response.status>=500 || response.status===429) throw unavailable();
      if (response.status!==(body?201:200)) throw invalid();
      const data=await response.json();
      if (!data || !Number.isSafeInteger(data.id) || data.id<1) throw invalid();
      return data;
    } catch(e) {
      if(e instanceof ApiError) throw e;
      if(e instanceof SyntaxError) throw invalid();
      throw unavailable();
    }
  }
  async invite(roomId,roomName) {
    const created=await this.request('create-invite',{roomId,roomName});
    const result=await this.request(created.id);
    let link;
    try { link=new URL(result.joinLink); } catch { throw invalid(); }
    const png=result.qrCodeBase64;
    if (created.roomId!==roomId || result.id!==created.id || result.roomId!==roomId ||
        link.origin!=='https://partymaker.app'||link.pathname!=='/join'||link.searchParams.get('room')!==roomId ||
        link.searchParams.get('name')!==roomName || typeof png!=='string' || png.length>800000 ||
        !/^iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(png) || png.length<80 ||
        !Number.isInteger(result.expiresInMinutes) || result.expiresInMinutes<1) throw invalid();
    return {inviteId:result.id,joinLink:link.href,qrCodeBase64:png,expiresInMinutes:result.expiresInMinutes};
  }
}
export class BookingService {
  #items=new Map();
  constructor(client, mode) { this.client=client; this.mode=mode; }
  async create(input) {
    const price=quote(input);
    const id=randomUUID();
    const roomName=findWorkshop(price.workshopId).title+' / '+price.people+' чел. / '+price.total+' руб.';
    const invite=await this.client.invite(id,roomName);
    const expiresAt=new Date(Date.now()+invite.expiresInMinutes*60000).toISOString();
    const booking={id,price,roomName,...invite,expiresAt,mode:this.mode};
    if(this.#items.size>=500) this.#items.delete(this.#items.keys().next().value);
    this.#items.set(id,booking);
    return booking;
  }
  get(id) {
    const item=this.#items.get(id);
    if (!item || Date.parse(item.expiresAt)<=Date.now()) {
      this.#items.delete(id);
      throw new ApiError(404,'NO_BOOKING','Запись не найдена или истекла.');
    }
    return item;
  }
}
