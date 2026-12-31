import {clamp} from './core';
import {getRel} from './model';
import {landingFamily} from './landing';
import {festivalAt,attended} from './festivals';
import {esc} from './journal';
import type {World,Region,Person} from './types';

const endings={
  show:'Ключ лёг рядом со старой картой на выставке. Посетители нанесли на неё безопасные тропы.',
  home:'Ключ снова висит у двери. Дома вспомнили всех, кто выходил к воде.',
  back:'Ключ вернулся в конверте. Спутник не захотел хранить чужую историю.',
  away:'С переездом ключ увезли в другой город. Там его сохранили вместе с письмом.',
  lost:'Вещи разобрали после утраты. Ключ остался в семейном архиве.',
  silent:'Ответ не пришёл. На следующий год ключ убрали в архив.'
};
type Choice='show'|'home'|'back';
type Outcome=keyof typeof endings;
export type LandingKey={
  giver:number;guest:number;year:number;region:string;firstYear:number;
  choice?:Choice;result?:{year:number;kind:Outcome;safer:number};
};
const can=(w:World,p:Person)=>p.died==null&&w.year-p.born>=14&&(p.jailedUntil??-Infinity)<=w.year;
const valid=(s:string):s is Choice=>s==='show'||s==='home'||s==='back';
function invitation(w:World,p:Person,r:Region){
  if(!r.landing?.end||r.landing.end.year>=w.year||r.landingKey||r.id!==p.location||
     !landingFamily(w,r.landing).has(p.id)||!can(w,p)||!attended(w,p,r.id))return;
  const event=w.history.find(h=>h.festivalAt===r.id&&h.year===w.year&&h.people[0]===p.id);
  if(!event||event.people.length!==2)return;
  const q=w.people.get(event.people[1]);
  if(q&&q!==p&&can(w,q)&&q.location===r.id&&getRel(p,q.id)?.met&&getRel(q,p.id)?.met)return q;
}
function log(w:World,k:LandingKey,text:string){
  w.history.push({type:'Семейная память',year:w.year,title:'Ключ от пристани',text,people:[k.giver,k.guest],keyRegion:k.region});
  for(const id of [k.giver,k.guest]){
    const q=w.people.get(id)!;
    if(q.died==null)q.memories.push(w.year+' · '+text);
  }
  return text;
}
export function keyAction(w:World,p:Person,place:string,year:number,guest:number,act:string){
  const r=w.regions.find(row=>row.id===place),k=r?.landingKey;
  const no='Этот выбор сейчас недоступен.';
  if(!r||w.playerId!==p.id||p!==w.people.get(p.id)||w.pending||!can(w,p)||w.year!==year||p.location!==place)return no;
  if(!k){
    const festival=festivalAt(place,w.year);
    if(act!=='give'||!festival||invitation(w,p,r)?.id!==guest)return no;
    r.landingKey={region:place,year,giver:p.id,guest,firstYear:festival.firstYear};
    return log(w,r.landingKey,'После праздника в ладони спутника остался ключ с девятью зарубками.');
  }
  if(p.id!==k.guest||guest!==p.id||k.result||k.choice||k.year!==year||!valid(act))return no;
  k.choice=act;
  return 'Решение принято. Его увидят в '+(w.year+1)+' г.';
}
function decide(w:World,r:Region,k:LandingKey,q:Person):Outcome{
  if(q.died!=null)return 'lost';
  if(!can(w,q)||q.location!==r.id)return 'away';
  if(k.choice)return k.choice;
  if(w.playerId===q.id)return 'silent';
  const rel=getRel(q,k.giver);
  if((rel?.grudge??0)>=35||(rel?.trust??0)<30)return 'back';
  const s=r.landing!;
  // Past work matters even after the helper changes names or the local festival changes.
  if(s.work?.by===q.id||s.extra?.by===q.id)return 'home';
  return s.end!.kind==='archive'||s.end!.kind==='both'||r.danger>=50?'show':'home';
}
export function tickKeys(w:World,lines:string[]){
  for(const r of w.regions){
    const k=r.landingKey;
    if(!k||k.result||w.year!==k.year+1)continue;
    const q=w.people.get(k.guest)!,p=w.people.get(k.giver)!;
    const kind=decide(w,r,k,q),danger=r.danger;
    if(kind==='show'){
      r.danger=clamp(r.danger-6);
      q.stats.reputation=clamp(q.stats.reputation+5);
    }
    if(kind==='home'){
      for(const [a,b] of [[p,q],[q,p]]){
        if(a.died!=null)continue;
        a.stats.stability=clamp(a.stats.stability+7);
        const rel=getRel(a,b.id);
        if(b.died==null&&rel)rel.trust=clamp(rel.trust+6);
      }
    }
    k.result={year:w.year,kind,safer:danger-r.danger};
    log(w,k,endings[kind]);
    if(w.playerId===p.id||w.playerId===q.id)lines.push(endings[kind]);
  }
}
function panel(w:World,p:Person,r:Region,archive:boolean){
  const s=r.landing,k=r.landingKey;
  if(!s?.end||w.year<=s.end.year)return '';
  const family=landingFamily(w,s).has(p.id);
  if(!family&&p.id!==k?.guest)return '';
  const button=(act:string,id:number,label:string)=>'<button data-landing-key="'+act+'" data-place="'+esc(r.id)+'" data-guest="'+id+'" data-year="'+w.year+'">'+label+'</button>';
  let body='';
  if(!k){
    if(archive||p.location!==r.id)return '';
    const q=invitation(w,p,r);
    body='<p>После разлива у семьи остался ключ. На местном празднике его можно доверить спутнику с 14 лет. Спутник выберет, что с ним делать.</p>';
    if(q&&!w.pending)body+=button('give',q.id,'Доверить ключ · '+esc(q.name+' '+q.surname))+'<small>Вход уже оплачен. Второй платы нет.</small>';
    else if(attended(w,p,r.id))body+='<small>В этот раз подходящего спутника рядом нет.</small>';
  }else{
    if(!archive&&p.id!==k.giver&&p.id!==k.guest)return '';
    const festival=festivalAt(r.id,k.year)!;
    body='<p>'+k.year+' г. · '+esc(festival.title)+'</p>';
    if(k.result){
      body+='<p>'+k.result.year+' г. · '+endings[k.result.kind]+'</p>';
      if(k.result.kind==='show')body+='<small>Опасность −'+k.result.safer+' · репутация хранителя +5</small>';
      if(k.result.kind==='home')body+='<small>Устойчивость +7 · взаимное доверие живых участников +6</small>';
    }else if(!archive&&p.id===k.guest&&!w.pending&&!k.choice&&can(w,p)&&p.location===r.id){
      body+='<p>Ключ у тебя до конца года. Где ему место?</p>'+
        button('show',p.id,'На выставке · опасность −6')+button('home',p.id,'В семье · доверие +6')+button('back',p.id,'Вернуть ключ')+
        '<small>Без ответа ключ останется в архиве. Для передачи нужно остаться в регионе до конца года.</small>';
    }else body+='<p>'+(k.choice?'Ответ запечатан. ':'')+'Итог в '+(k.year+1)+' г.</p>';
  }
  return '<section class="wharf-key" data-key-place="'+esc(r.id)+'"><b>Ключ от пристани · '+esc(r.name)+'</b>'+body+'</section>';
}
export function keyPanel(w:World,p:Person,archive=false){
  return w.regions.map(r=>panel(w,p,r,archive)).join('');
}
export function validateKeys(w:World){
  const fail=()=>{throw Error('Повреждена запись о ключе от пристани');};
  for(const r of w.regions){
    const k=r.landingKey,s=r.landing;
    if(k===undefined)continue;
    if(!k||k.region!==r.id||!s?.end||!Number.isSafeInteger(k.year)||k.year<=s.end.year||k.year>w.year)return fail();
    const p=w.people.get(k.giver),q=w.people.get(k.guest),f=festivalAt(r.id,k.year);
    if(!p||!q||p===q||!f||f.firstYear!==k.firstYear||!landingFamily(w,s).has(p.id)||
      p.born+Math.max(f.minAge,14)>k.year||q.born+14>k.year||Math.min(p.died??Infinity,q.died??Infinity)<k.year||
      k.choice!==undefined&&!valid(k.choice))return fail();
    const e=k.result;
    if(w.year===k.year){if(e!==undefined)return fail();continue;}
    if(!e||e.year!==k.year+1||typeof e.kind!=='string'||!Object.prototype.hasOwnProperty.call(endings,e.kind)||
      !Number.isFinite(e.safer)||e.safer<0||e.safer>(e.kind==='show'?6:0)||
      e.kind==='lost'&&(q.died??Infinity)>e.year||e.kind!=='lost'&&(q.died??Infinity)<e.year||
      (k.choice&&e.kind!=='lost'&&e.kind!=='away'&&e.kind!==k.choice))return fail();
  }
}
