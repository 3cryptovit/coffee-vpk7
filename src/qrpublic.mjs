// Публичный QR API goqr.me (api.qrserver.com). Ключ не нужен: GET возвращает PNG.
// Используется как внешний сервис вместо недоступного API одногруппника.
import {ApiError} from './pricing.mjs';

const BASE = 'https://api.qrserver.com/v1/create-qr-code/';

export class PublicQrClient {
  constructor({base=BASE, timeout=6000, fetchImpl=fetch}={}) {
    this.base=base; this.timeout=timeout; this.fetch=fetchImpl;
  }
  async invite(roomId, roomName) {
    const joinLink='https://partymaker.app/join?room='+roomId+'&name='+encodeURIComponent(roomName);
    const url=this.base+'?size=300x300&ecc=M&data='+encodeURIComponent(joinLink);
    let response;
    try { response=await this.fetch(url,{signal:AbortSignal.timeout(this.timeout)}); }
    catch { throw new ApiError(503,'QR_OFFLINE','QR-сервис недоступен. Расчёт сохранён, повторите запрос позже.'); }
    if (response.status!==200)
      throw new ApiError(503,'QR_OFFLINE','QR-сервис недоступен. Расчёт сохранён, повторите запрос позже.');
    const png=Buffer.from(await response.arrayBuffer());
    if (png.length<80 || png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')
      throw new ApiError(502,'QR_INVALID','QR-сервис вернул некорректный ответ.');
    return {inviteId:null,joinLink,qrCodeBase64:png.toString('base64'),expiresInMinutes:60};
  }
}
