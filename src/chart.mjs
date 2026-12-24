// График стоимости через публичный QuickChart.io: конфигурацию Chart.js передаём в URL,
// сервис возвращает PNG. Ключ не нужен; из России обычно требуется VPN.
import {findWorkshop,quote,ApiError} from './pricing.mjs';

export const QUICKCHART='https://quickchart.io/chart';

export function chartConfig(workshop,width=520,height=260) {
  const labels=[],totals=[];
  for(let people=1;people<=workshop.limit;people++) {
    labels.push(String(people));
    totals.push(quote({workshopId:workshop.id,people}).total);
  }
  const title={display:true,text:workshop.title+': стоимость участия'};
  const legend={display:false};
  return {type:'bar',width,height,backgroundColor:'white',
    data:{labels,datasets:[{label:'Итог, руб.',data:totals,backgroundColor:'#34566a'}]},
    options:{title,legend,plugins:{title,legend},scales:{y:{beginAtZero:true}}}};
}

export function chartUrl(workshop,width=520,height=260) {
  return QUICKCHART+'?w='+width+'&h='+height+'&bkg=white&c='+
    encodeURIComponent(JSON.stringify(chartConfig(workshop,width,height)));
}

export async function chartImage(id,{timeout=8000,fetchImpl=fetch,width=520,height=260}={}) {
  const workshop=findWorkshop(id);
  const url=chartUrl(workshop,width,height);
  let response;
  try { response=await fetchImpl(url,{signal:AbortSignal.timeout(timeout)}); }
  catch { throw new ApiError(503,'CHART_OFFLINE','QuickChart недоступен. Проверьте подключение (нужен VPN).'); }
  if(response.status!==200)
    throw new ApiError(503,'CHART_OFFLINE','QuickChart недоступен. Проверьте подключение (нужен VPN).');
  const png=Buffer.from(await response.arrayBuffer());
  if(png.length<80 || png.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')
    throw new ApiError(502,'CHART_INVALID','QuickChart вернул некорректный ответ.');
  return {workshopId:workshop.id,chartUrl:url,width,height,pngBase64:png.toString('base64')};
}
