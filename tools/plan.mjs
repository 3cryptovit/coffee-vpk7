const latte={id:'latte',title:'Латте-арт',price:1800,minutes:90,limit:8};
const filter={id:'filter',title:'Воронка V60',price:1500,minutes:60,limit:6};
const cup={id:'cup',title:'Каппинг',price:1200,minutes:75,limit:12};
const missing={code:'NO_WORKSHOP',message:'Занятие не найдено.'};
const invalid={code:'INVALID_INPUT',message:'Нужны workshopId и целое число участников от 1.'};
const choice=(people,workshopId='latte')=>({workshopId,people});
const price=(people,subtotal,percent,discount,total)=>({workshopId:'latte',people,subtotal,percent,discount,total});
const post=(name,input,status,expected,type='application/json')=>({name,method:'POST',path:'/api/quotes',input,status,expected,type});
export const cases=[
 {name:'Все занятия',method:'GET',path:'/api/workshops',status:200,expected:[latte,filter,cup]},
 {name:'Карточка',method:'GET',path:'/api/workshops/latte',status:200,expected:latte},
 {name:'Нет занятия',method:'GET',path:'/api/workshops/none',status:404,expected:missing},
 post('Группа из четырёх',choice(4),200,price(4,7200,10,720,6480)),
 post('Без скидки',choice(2),200,price(2,3600,0,0,3600)),
 post('Порог 10%',choice(3),200,price(3,5400,10,540,4860)),
 post('До второго порога',choice(5),200,price(5,9000,10,900,8100)),
 post('Порог 15%',choice(6),200,price(6,10800,15,1620,9180)),
 post('Максимум',choice(8),200,price(8,14400,15,2160,12240)),
 post('Сверх лимита',choice(9),400,{code:'GROUP_LIMIT',message:'Максимальный размер группы — 8.'}),
 post('Ноль мест',choice(0),400,invalid),
 post('Дробное число',choice(2.5),400,invalid),
 post('Строка вместо числа',choice('4'),400,invalid),
 post('Неизвестный код',choice(1,'none'),404,missing),
 post('Передача своей цены',{...choice(1),total:1},400,invalid),
 post('Неполный JSON','{"people":',400,{code:'BAD_JSON',message:'Некорректный JSON.'}),
 post('Неверный тип',choice(4),415,{code:'CONTENT_TYPE',message:'Используйте application/json.'},'text/plain'),
 {name:'Неверный метод',method:'GET',path:'/api/quotes',status:405,expected:{code:'METHOD',message:'Метод не поддерживается.'}}
];
export const raw=v=>typeof v==='string'?v:JSON.stringify(v);
export const collection={
 info:{name:'PromoPass · расчёт стоимости',schema:'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'},
 variable:[{key:'baseUrl',value:'http://127.0.0.1:5080'}],
 item:cases.map((c,i)=>({
    name:String(i+1).padStart(2,'0')+' '+c.name,
    request:{method:c.method,url:'{{baseUrl}}'+c.path,
      ...(c.input===undefined?{}:{header:[{key:'Content-Type',value:c.type}],body:{mode:'raw',raw:raw(c.input)}})},
    event:[{listen:'test',script:{type:'text/javascript',exec:[
      'pm.test("HTTP '+c.status+'", () => pm.response.to.have.status('+c.status+'));',
      'pm.test("JSON", () => pm.expect(pm.response.json()).to.eql('+JSON.stringify(c.expected)+'));',
      'pm.test("Время < 2000 мс", () => pm.expect(pm.response.responseTime).below(2000));'
    ]}}]
 }))
};
