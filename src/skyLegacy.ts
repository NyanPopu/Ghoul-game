import type {World,Person} from './types';
import type {Crossing} from './skyPass';
import {ancestors} from './family';
import {clamp} from './core';
import {esc} from './journal';

const title='Рисунок на чешуе';
type Pattern='shell'|'beacon';
export type Vein={source:number;original:number;year:number;pattern:Pattern;resonance:boolean;
  end?:{year:number;gain:number;lost:boolean}};
type Source={person:Person;trip:Crossing};
const matching=(a:Person,b:Person)=>!!a.nature?.element?.split(' + ').some(e=>b.nature?.element?.split(' + ').includes(e));
const flight=(p:Person,y:number)=>p.nature?.crossings?.find(a=>a.year===y);
const region=(w:World,id:string)=>w.regions.find(r=>r.id===id)!;

// Из совпадающих маршрутов берём старейший. Год и ID не зависят от порядка людей в JSON.
function previous(w:World,p:Person,from:string,to:string,year:number){
  let found:Source|undefined;
  for(const id of ancestors(w,p)){
    const q=w.people.get(id);
    if(!q||q.race!=='dragon'||q.died==null||q.died>=year)continue;
    for(const a of q.nature?.crossings??[]){
      if(a.from!==from||a.to!==to||a.year>q.died)continue;
      if(!found||a.year<found.trip.year||a.year===found.trip.year&&id<found.person.id)found={person:q,trip:a};
    }
  }
  return found;
}
function strength(k:Pattern,same:boolean){
  return k==='shell'?(same?15:10):(same?8:5);
}
function offered(w:World,p:Person){
  if(p.died!=null||w.playerId!==p.id||p.race!=='dragon'||p.nature?.vein||w.year-p.born<16)return;
  const a=flight(p,w.year);
  if(!a)return;
  const old=previous(w,p,a.from,a.to,w.year);
  if(!old)return;
  const resonance=matching(p,old.person);
  const pattern:Pattern=old.trip.mode===a.mode?'shell':'beacon';
  return {a,old,pattern,resonance};
}
export function legacyRoute(w:World,p:Person,to:string){
  if(w.year-p.born<16||p.nature?.vein)return '';
  const src=previous(w,p,p.location,to,w.year);
  if(!src)return '';
  const same=matching(p,src.person);
  return '<p class="pass-memory">Путь предка · '+src.trip.year+' г. · '+(src.trip.mode==='high'?'Над облаками':'Дозор у стен')+
    '. Повтори манёвр, чтобы восстановить до '+strength('shell',same)+' чешуи, или смени высоту, чтобы снизить опасность на '+strength('beacon',same)+
    '. После посадки оставь 4 энергии для оттиска.</p>';
}
function record(w:World,p:Person,s:Vein,text:string){
  w.history.push({year:w.year,type:'Семейная память',title,text,people:[],
    vein:{actor:p.id,source:s.source,original:s.original,year:s.year,step:s.end?'end':'print'}});
  if(w.history.length>4000)w.history.splice(0,1500);
  return text;
}
export function printScale(w:World,p:Person,year:number,id:number,original:number){
  const n=offered(w,p);
  if(!n||year!==w.year||w.people.get(p.id)!==p||w.pending||(p.jailedUntil??0)>w.year||p.location!==n.a.to||
     n.old.person.id!==id||n.old.trip.year!==original)return 'Этот оттиск недоступен.';
  if(p.needs.energy<4)return 'Нужно 4 энергии.';
  p.needs.energy-=4;
  const s:Vein={year,source:id,original,pattern:n.pattern,resonance:n.resonance};
  p.nature!.vein=s;
  return record(w,p,s,s.pattern==='shell'?'Две линии легли одна на другую. Под старой чешуёй проступил серебряный край.':
    'На пересечении двух линий отметили место для сигнального огня.');
}
function conclusion(s:Vein){
  const e=s.end!;
  if(e.lost)return 'На светлом отпечатке оборвалась последняя линия. Рисунок остался у семьи.';
  const amt=Number(e.gain.toFixed(2));
  return s.pattern==='shell'?'Наутро новая чешуя легла по старому узору. Сила чешуи +'+amt+'.':
    'У дороги зажёгся огонь. Опасность в месте посадки −'+amt+'.';
}
export function tickVeins(w:World,lines:string[]=[]){
  for(const p of w.people.values()){
    const s=p.nature?.vein;
    if(!s||s.end||w.year!==s.year+1)continue;
    const shell=s.pattern==='shell',lost=shell&&p.died!=null;
    const site=region(w,flight(p,s.year)!.to);
    const gain=lost?0:clamp(shell?100-p.gauges.scale:site.danger,0,strength(s.pattern,s.resonance));
    if(shell&&!lost)p.gauges.scale+=gain;
    if(!shell)site.danger-=gain;
    s.end={year:w.year,gain,lost};
    const text=record(w,p,s,conclusion(s));
    if(!shell)site.history.push(w.year+' · '+text);
    if(p.id===w.playerId)lines.push(title+' · '+text);
  }
}

export function veinPanel(w:World,p:Person){
  const n=offered(w,p),s=p.nature?.vein;
  if(!s&&!n)return '';
  const row=s?flight(p,s.year)!:n!.a;
  const pattern=s?.pattern??n!.pattern,same=s?.resonance??n!.resonance;
  const start='<section id="scale-print" class="pass-memory"><b>'+title+'</b>'+
    '<p>'+esc(region(w,row.from).name)+' → '+esc(region(w,row.to).name)+'<br>Путь предка · '+(s?.original??n!.old.trip.year)+
    ' г. · Твой путь · '+row.year+' г.</p>';
  const gain=strength(pattern,same);
  const effect=pattern==='shell'?'Линии совпали. Восстановится до '+gain+' чешуи.':
    'Высота изменилась. Сигнальный огонь снизит опасность в месте посадки на '+gain+'.';
  const about='<p>'+(same?'Общая стихия усиливает рисунок. ':'')+effect+'</p>';
  if(s)return start+(s.end?'<p>'+s.end.year+' г. · '+conclusion(s)+'</p>':about+'Итог в '+(s.year+1)+' г.')+'</section>';
  const no=p.location!==row.to?'Вернись к месту посадки.':(p.jailedUntil??0)>w.year?'Сейчас ты в заключении.':p.needs.energy<4?'Нужно 4 энергии.':'';
  return start+about+'<p>Один оттиск за жизнь. Реши до конца года. Сила проявится в '+(w.year+1)+' г.</p>'+
    (no?'<p>'+no+'</p>':'<button data-print-scale="'+n!.old.person.id+'" data-year="'+row.year+'" data-original="'+n!.old.trip.year+'">Снять оттиск · −4 энергии</button>')+'</section>';
}
export function veinDate(w:World,p:Person){
  const s=p.nature?.vein;
  if(!s&&!offered(w,p)||s?.end&&s.end.year!==w.year)return;
  return {title,selector:'#scale-print',date:s?s.year+1:w.year,
    detail:!s?'Снять оттиск при посадке':s.end?'Увидеть результат':'Проявление рисунка'};
}
export function validateVeins(w:World){
  const fail=()=>{throw Error('Повреждён рисунок на чешуе');};
  for(const p of w.people.values()){
    const s=p.nature?.vein;
    if(s===undefined)continue;
    if(!s||p.race!=='dragon'||!Number.isSafeInteger(s.year)||s.year<p.born+16)return fail();
    const trip=flight(p,s.year);
    if(!trip)return fail();
    const src=previous(w,p,trip.from,trip.to,s.year);
    if(!src||src.person.id!==s.source||src.trip.year!==s.original||
       (trip.mode===src.trip.mode?'shell':'beacon')!==s.pattern||s.resonance!==matching(p,src.person))return fail();
    const e=s.end;
    if(s.year===w.year?e!==undefined:!e||e.year!==s.year+1||
      !Number.isFinite(e.gain)||e.gain<0||e.gain>strength(s.pattern,s.resonance)||
      typeof e.lost!=='boolean'||(e.lost&&(s.pattern!=='shell'||e.gain!==0||p.died==null||p.died>e.year)))return fail();
  }
}
