// Контроллер интерфейса тестируется с изолированной моделью элементов и реальным HTTP.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {runInNewContext} from 'node:vm';
import {createApp} from '../src/server.mjs';
import {createPartner} from '../src/partner.mjs';
import {listen} from '../src/http.mjs';

class Element {
  constructor(){this.children=[];this.textContent='';}
  append(...els){this.children.push(...els);}
  replaceChildren(){this.children=[];}
  get firstElementChild(){return this.children[0];}
  click(){return this.onclick();}
  setAttribute(name,value){this[name]=value;}
}
async function ready(predicate) {
  for(let n=0;n<150;n++){
    if(predicate())return;
    await delay(20);
  }
  assert.fail('Интерфейс не перешёл в ожидаемое состояние');
}
async function setup(t,working){
 const partner=createPartner();
 const url=await listen(partner,0);
 const server=createApp({partnerUrl:working?url:undefined,mode:'demo'});
 const API_BASE=await listen(server,0);
 t.after(()=>{for(const s of [partner,server]){s.closeAllConnections();s.close();}});
 const html=await (await fetch(API_BASE+'/')).text();
 const ui=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
 ui.people.value='4';
 const document={getElementById:id=>ui[id],createElement:()=>new Element(),
   querySelectorAll:()=>[ui.book,ui.people,ui.retry,...ui.list.children]};
 runInNewContext(readFileSync(new URL('../public/app.js',import.meta.url),'utf8'),
   {window:{API_BASE},document,fetch,AbortSignal});
 await ready(()=>ui.sum.textContent.replace(/\s/g,'')==='6480₽');
 return ui;
}
test('Форма: каталог, запись, новый выбор, лимит и скидка',async t=>{
 const ui=await setup(t,true);
 assert.equal(ui.list.children.length,3);
 await ui.book.click();
 assert.equal(ui.invite.hidden,false);
 assert.match(ui.qr.src,/^data:image\/png;base64,iVBOR/);
 assert.equal(ui.download.href,ui.qr.src);
 ui.list.children[1].click();
 await ready(()=>ui.sum.textContent.replace(/\s/g,'')==='5400₽');
 assert.equal(ui.invite.hidden,true);
 ui.people.value='7';await ui.people.oninput();
 assert.equal(ui.error.hidden,false);assert.equal(ui.book.hidden,true);
 ui.people.value='6';await ui.people.oninput();
 assert.equal(ui.sum.textContent.replace(/\s/g,''),'7650₽');
});
test('Форма: повтор при недоступном генераторе сохраняет сумму',async t=>{
 const ui=await setup(t,false);
 await ui.book.click();
 assert.equal(ui.retry.hidden,false);
 assert.equal(ui.invite.hidden,true);
 assert.match(ui.error.textContent,/недоступен/);
 await ui.retry.click();
 assert.equal(ui.sum.textContent.replace(/\s/g,''),'6480₽');
});