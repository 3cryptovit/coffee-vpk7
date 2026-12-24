import {ApiError} from './pricing.mjs';

export function send(res, status, value, type = 'application/json; charset=utf-8') {
  res.writeHead(status, {'Content-Type':type, 'Cache-Control':'no-store',
    'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer'});
  res.end(type.startsWith('application/json') ? JSON.stringify(value) : value);
}
export function fail(res, error) {
  if (error instanceof ApiError)
    return send(res, error.status, {code:error.code, message:error.message});
  console.error(error);
  send(res, 500, {code:'INTERNAL', message:'Ошибка сервера.'});
}
export async function readBody(req) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json')
    throw new ApiError(415,'CONTENT_TYPE','Используйте application/json.');
  const parts = [];
  let size = 0;
  for await (const part of req) {
    size += part.length;
    if (size > 8192) throw new ApiError(413,'TOO_LARGE','Тело запроса превышает 8 КиБ.');
    parts.push(part);
  }
  try { return JSON.parse(Buffer.concat(parts).toString('utf8')); }
  catch { throw new ApiError(400,'BAD_JSON','Некорректный JSON.'); }
}
export const missing = () => new ApiError(404,'NOT_FOUND','Маршрут не найден.');
export function listen(server, port, host = '127.0.0.1') {
  return new Promise((resolve,reject) => {
    server.once('error',reject);
    server.listen(port,host,() => resolve('http://' + host + ':' + server.address().port));
  });
}
