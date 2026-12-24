import {catalog,quote} from './pricing.mjs';

const str={type:'string'};
const num={type:'integer',minimum:0};
const positive={...num,minimum:1};
const obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const ref=name=>({$ref:'#/components/schemas/'+name});
const request={workshopId:'latte',people:4};
const json=(schema,example)=>({'application/json':{schema,example}});
const response=(description,schema,example)=>({description,content:json(schema,example)});
const error=(description,code,message)=>response(description,ref('Error'),{code,message});
const id=(description,example)=>[{name:'id',in:'path',required:true,description,schema:str,example}];
const bad={
  400:error('Некорректный ввод, лимит группы или ошибка JSON','INVALID_INPUT','Нужны workshopId и целое число участников от 1.'),
  404:error('Неизвестный мастер-класс','NO_WORKSHOP','Занятие не найдено.'),
  413:error('Превышен размер тела','TOO_LARGE','Тело запроса превышает 8 КиБ.'),
  415:error('Требуется JSON','CONTENT_TYPE','Используйте application/json.')
};
const body={required:true,content:json(ref('Selection'),request)};
export function spec(integrated=true) {
  const schemas={
    Workshop:obj({id:str,title:str,price:positive,minutes:positive,limit:positive}),
    Selection:obj({workshopId:{...str,enum:catalog.map(w=>w.id)},people:{...positive,maximum:12,description:'Не больше limit выбранного занятия'}}),
    Price:obj({workshopId:str,people:positive,subtotal:num,percent:{...num,enum:[0,10,15]},discount:num,total:num}),
    Error:obj({code:str,message:str})
  };
  const paths={
    '/api/workshops':{get:{tags:['Каталог'],summary:'Показать все мастер-классы',operationId:'list',
      responses:{200:response('Тарифы, длительность и лимиты',{type:'array',items:ref('Workshop')},catalog)}}},
    '/api/workshops/{id}':{get:{tags:['Каталог'],summary:'Найти занятие по коду',operationId:'workshop',
      parameters:id('Код занятия','latte'),responses:{200:response('Карточка',ref('Workshop'),catalog[0]),404:bad[404]}}},
    '/api/quotes':{post:{tags:['Расчёт'],summary:'Рассчитать стоимость участия',operationId:'calculate',
      description:'От 3 участников скидка 10%, от 6 — 15%. Стоимость и лимиты определяет сервер.',
      requestBody:body,responses:{200:response('Расчёт в рублях',ref('Price'),quote(request)),...bad}}}
  };
  if(integrated) {
    schemas.Booking=obj({id:{...str,format:'uuid'},price:ref('Price'),roomName:str,inviteId:positive,
      joinLink:{...str,format:'uri'},qrCodeBase64:{...str,format:'byte'},expiresInMinutes:positive,
      expiresAt:{...str,format:'date-time'},mode:{...str,enum:['demo','partner','public']}});
    paths['/api/bookings']={post:{tags:['Запись'],summary:'Оформить запись и получить QR',operationId:'createBooking',
      requestBody:body,responses:{201:response('Запись и приглашение',ref('Booking')),...bad,
        502:error('Ошибка формата приглашения','QR_INVALID','QR-сервис вернул некорректный ответ.'),
        503:error('Нет ответа от сервиса','QR_OFFLINE','QR-сервис недоступен. Расчёт сохранён, повторите запрос позже.')}}};
    paths['/api/bookings/{id}']={get:{tags:['Запись'],summary:'Повторно открыть приглашение',operationId:'getBooking',
      parameters:id('Идентификатор записи из POST /api/bookings','00000000-0000-4000-8000-000000000000'),
      responses:{200:response('Активная запись',ref('Booking')),404:error('Нет записи','NO_BOOKING','Запись не найдена или истекла.')}}};
  }
  return {openapi:'3.0.3',info:{title:'PromoPass API',version:integrated?'1.0.0':'0.3.0',
    description:'Кофейная школа. Групповые занятия и стоимость участия в рублях.'},
    paths,components:{schemas}};
}
export const swagger=`<!doctype html><html lang="ru"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>PromoPass • Swagger UI</title><link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.29.0/swagger-ui.css">
<style>body{margin:0 auto;max-width:1180px}.swagger-ui .info{margin:26px 0}.swagger-ui .opblock-tag{font-size:20px}</style>
<div id="swagger-ui"><p>Загрузка Swagger UI… <a href="/openapi.json">Спецификация JSON</a></p></div>
<script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.29.0/swagger-ui-bundle.js"></script>
<script>
function render(){SwaggerUIBundle({url:'/openapi.json',dom_id:'#swagger-ui',deepLinking:true,validatorUrl:null,defaultModelsExpandDepth:-1})}
if(window.SwaggerUIBundle)render();
else {
 document.querySelector("link").href="https://unpkg.com/swagger-ui-dist@5.29.0/swagger-ui.css";
 const script=document.createElement('script');script.src='https://unpkg.com/swagger-ui-dist@5.29.0/swagger-ui-bundle.js';
 script.onload=render;script.onerror=()=>document.querySelector('p').firstChild.textContent='Для Swagger UI подключитесь к интернету. ';
 document.head.append(script);
}
</script></html>`;
