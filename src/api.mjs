import {catalog,findWorkshop,quote,ApiError} from './pricing.mjs';
import {send,readBody,missing} from './http.mjs';
import {spec,swagger} from './docs.mjs';
import {chartImage} from './chart.mjs';

export async function route(req,res,path,service) {
  const get=req.method==='GET';
  if(get && path==='/openapi.json') return send(res,200,spec(!!service));
  if(get && ['/docs','/swagger','/swagger/index.html'].includes(path))
    return send(res,200,swagger,'text/html; charset=utf-8');
  if(get && path==='/api/workshops') return send(res,200,catalog);
  const item=path.match(/^\/api\/workshops\/([^/]+)$/);
  if(get && item) return send(res,200,findWorkshop(item[1]));
  const chart=path.match(/^\/api\/workshops\/([^/]+)\/chart$/);
  if(get && chart) return send(res,200,await chartImage(chart[1]));
  if(req.method==='POST' && path==='/api/quotes')
    return send(res,200,quote(await readBody(req)));
  if(service && req.method==='POST' && path==='/api/bookings') {
    const booking=await service.create(await readBody(req));
    res.setHeader('Location','/api/bookings/'+booking.id);
    return send(res,201,booking);
  }
  const ticket=path.match(/^\/api\/bookings\/([^/]+)$/);
  if(service && get && ticket) return send(res,200,service.get(ticket[1]));
  if (item || chart || path==='/api/workshops' || path==='/api/quotes' || (service && (path==='/api/bookings'||ticket))) {
    res.setHeader('Allow',path==='/api/quotes'||path==='/api/bookings'?'POST':'GET');
    throw new ApiError(405,'METHOD','Метод не поддерживается.');
  }
  throw missing();
}
