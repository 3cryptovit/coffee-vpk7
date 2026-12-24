'use strict';
const $=id=>document.getElementById(id);
const base=window.API_BASE.replace(/\/+$/,'');
$('docs').href=base+'/docs';
const rub=n=>n.toLocaleString('ru-RU')+' ₽';
let chosen,revision=0,selection,busy=false;
async function api(path,body) {
  const method=body?'POST':'GET';
  let response;
  try {
    response=await fetch(base+path,{method,signal:AbortSignal.timeout(12000),
      ...(body?{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})});
  } catch {throw Error('Нет соединения с платформой. Проверьте подключение.');}
  const data=await response.json();
  const view={...data};
  if(view.qrCodeBase64)view.qrCodeBase64='PNG, '+view.qrCodeBase64.length+' символов Base64';
  const lines=method+' '+path+' '+(body?JSON.stringify(body):'')+'\nHTTP '+response.status+'  '+JSON.stringify(Array.isArray(data)?data:view,null,2);
  $('log').textContent=(lines+'\n\n'+$('log').textContent).slice(0,6000);
  if(!response.ok)throw Error(data.message||'Ошибка сервера.');
  return data;
}
function error(e,action) {
  $('error').textContent=e.message;
  $('error').hidden=false;
  $('retry').hidden=!action;
  $('retry').onclick=action||null;
  $('book').hidden=true;
}
function showPrice(p) {
  $('units').textContent=p.people+' × '+rub(chosen.price);
  $('sub').textContent=rub(p.subtotal);
  $('discount').textContent='Групповая скидка '+p.percent+'%';
  $('save').textContent=(p.discount?'−':'')+rub(p.discount);
  $('sum').textContent=rub(p.total);
}
async function recalculate() {
  if(!chosen)return;
  const stamp=++revision;
  selection=null;
  $('invite').hidden=$('error').hidden=$('retry').hidden=true;
  $('chartWrap').hidden=true;
  $('book').hidden=false;
  $('book').disabled=true;
  $('book').textContent='Получить QR-приглашение';
  $('title').textContent=chosen.title;
  $('people').max=chosen.limit;
  $('limit').textContent='От 1 до '+chosen.limit+' человек';
  for(const key of ['sub','save','sum'])$(key).textContent='—';
  $('units').textContent='Стоимость группы';$('discount').textContent='Групповая скидка';
  const people=Number($('people').value);
  if(!Number.isInteger(people)||people<1||people>chosen.limit)
    return error(Error('Введите целое число участников от 1 до '+chosen.limit+'.'));
  const input={workshopId:chosen.id,people};
  try {
    const price=await api('/api/quotes',input);
    if(stamp!==revision)return;
    selection=input;
    showPrice(price);
    $('book').disabled=false;
  } catch(e){if(stamp===revision)error(e,recalculate);}
}
async function book() {
  if(!selection||busy)return;
  busy=true;
  $('retry').hidden=$('error').hidden=true;
  $('book').hidden=false;
  $('book').textContent='Оформляем запись…';
  document.querySelectorAll('button,input').forEach(el=>el.disabled=true);
  try {
    const b=await api('/api/bookings',selection);
    showPrice(b.price);
    $('book').hidden=true;
    $('invite').hidden=false;
    $('qr').src=$('download').href='data:image/png;base64,'+b.qrCodeBase64;
    $('expiry').textContent='Приглашение на '+b.expiresInMinutes+' мин.';
    $('source').textContent=b.mode==='demo'?'Демонстрация · локальный QR-сервис':b.mode==='public'?'Публичный QR API goqr.me':'Приглашение PartyMaker';
  }catch(e){error(e,book);}
  finally{busy=false;document.querySelectorAll('button,input').forEach(el=>el.disabled=false);}
}
async function load() {
  $('retry').hidden=$('error').hidden=true;
  try {
    const items=await api('/api/workshops');
    $('list').replaceChildren();
    for(const w of items) {
      const button=document.createElement('button');
      button.className='choice';
      const name=document.createElement('span'),time=document.createElement('small'),price=document.createElement('b');
      name.textContent=w.title;time.textContent=w.minutes+' мин';price.textContent=rub(w.price);
      name.append(time);button.append(name,price);
      button.onclick=()=>{
        chosen=w;
        for(const el of $('list').children)el.setAttribute('aria-pressed',el===button);
        recalculate();
      };
      $('list').append(button);
    }
    $('list').firstElementChild.click();
  } catch(e){$('list').textContent='Каталог недоступен';error(e,load);}
}
$('minus').onclick=()=>{if(chosen){$('people').value=Math.max(1,Math.floor(Number($('people').value))-1);recalculate();}};
$('plus').onclick=()=>{if(chosen){$('people').value=Math.min(chosen.limit,Math.floor(Number($('people').value))+1);recalculate();}};
$('people').oninput=recalculate;
$('book').onclick=book;
$('chartBtn').onclick=async()=>{
  if(!chosen)return;
  $('chartBtn').disabled=true;
  $('chartBtn').textContent='Строим график…';
  try {
    const c=await api('/api/workshops/'+chosen.id+'/chart');
    $('chartImg').src='data:image/png;base64,'+c.pngBase64;
    $('chartNote').textContent='QuickChart.io · '+c.width+'×'+c.height+' · '+Math.round(c.pngBase64.length*3/4/1024)+' КБ';
    $('chartWrap').hidden=false;
  } catch(e) { $('chartNote').textContent=e.message; $('chartWrap').hidden=false; }
  finally { $('chartBtn').disabled=false; $('chartBtn').textContent='Показать график стоимости'; }
};
load();
