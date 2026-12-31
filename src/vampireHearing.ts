import type {World, Person, Faction} from './types';
import {latestRecord} from './identityRecords';
import {issueSeal} from './nightWatch';
import type {Alias} from './witness';
import {clamp} from './core';
import {esc} from './journal';

const verdicts={
  oath:'Клятва принята. Совет вручил хранителю печать ночной стражи.',
  free:'Приглашение вернулось без подписи. На портрете осталась лишь подпись художника.',
  seal:'Старейшины запечатали оба портрета. Теперь только Совет может открыть ящик.',
  defend:'Слушание прошло открыто. Архив вернул портреты семьям и не назвал свидетелей.',
  ignored:'Срок вышел. Архив отправил копию дела городским дознавателям.',
  lapsed:'Место в ночной страже занял другой хранитель.',
  closed:'После смерти адресата дело сдали в архив.'
};
type Verdict=keyof typeof verdicts;
export type Hearing={
  faction:number;
  chair:number|null;
  end?:{year:number; verdict:Verdict; chair:number|null};
};
type Docket={s:NonNullable<Alias['witness']>;caseFile:Hearing;f:Faction};
const title='Совет древних';
function chair(w:World,f:Faction){
  const q=f.leaderId==null?undefined:w.people.get(f.leaderId);
  return q&&q.died==null&&q.born<=w.year?q.id:null;
}

function record(w:World,p:Person,d:Docket,text:string){
  const signer=d.caseFile.end?d.caseFile.end.chair:d.caseFile.chair;
  const ids=new Set([p.id,d.s.id]);
  if(signer!=null)ids.add(signer);
  w.history.push({year:w.year,type:'Фракции',title,text,people:[...ids],
    hearing:{faction:d.f.id,opened:d.s.resolved!,owner:p.id}});
  // Общая летопись фракции не называет ни адресата, ни свидетеля.
  d.f.history.push(w.year+' · '+text);
}

// Вызывается только в момент ответа. Не создаём дел по старым письмам при загрузке.
export function openHearing(w:World,p:Person,s:Docket['s']){
  if(s.hearing||s.resolved!==w.year||p.died!=null||(s.result!=='report'&&s.result!=='cover'))return '';
  const f=[...w.factions.values()].find(x=>x.key==='council'&&x.founded<=w.year);
  if(!f)return '';
  s.hearing={faction:f.id,chair:chair(w,f)};
  const text=s.result==='cover'?'Архив приглашает хранителя в ночную стражу.':'Открыто дело о двух портретах.';
  record(w,p,{s,caseFile:s.hearing,f},text);
  if(w.playerId!==p.id)return ' '+text;
  return ' '+text+' Ответ в «Активностях» до конца '+(w.year+1)+' года.';
}

function current(w:World,p:Person):Docket|undefined{
  const s=latestRecord(p)?.witness;
  if(!s?.hearing||s.hearing.end)return;
  const f=w.factions.get(s.hearing.faction);
  if(f?.key==='council')return {s,caseFile:s.hearing,f};
}

function finish(w:World,p:Person,d:Docket,verdict:Verdict){
  const {f,caseFile}=d;
  caseFile.end={verdict,year:w.year,chair:chair(w,f)};
  if(verdict==='oath'){
    issueSeal(w,p);
    p.gauges.blood-=12;
    p.stats.influence=clamp(p.stats.influence+8);
    f.rep=clamp(f.rep+5);
  }else if(verdict==='free'){
    p.stats.selfControl=clamp(p.stats.selfControl+6);
  }else if(verdict==='seal'){
    p.gauges.blood-=20;
    p.stats.suspicion=clamp(p.stats.suspicion-18);
    f.power=clamp(f.power+6);
  }else if(verdict==='defend'){
    p.stats.influence-=12;
    p.stats.suspicion=clamp(p.stats.suspicion-8);
    p.stats.humanity=clamp(p.stats.humanity+10);
    f.rep=clamp(f.rep-6);
  }else if(verdict==='ignored'){
    p.stats.suspicion=clamp(p.stats.suspicion+8);
  }
  const text=verdicts[verdict];
  record(w,p,d,text);
  if(p.died==null)p.bio.push({year:w.year,text:title+' · '+text});
  return text;
}

// Год открытия и один полный год на ответ, в том числе после смены героя.
export function closeForDeath(w:World,p:Person){
  const d=current(w,p);
  if(d&&p.died!=null)finish(w,p,d,'closed');
}
export function tickHearings(w:World,news:string[]){
  for(const p of w.people.values()){
    const d=current(w,p);
    if(!d)continue;
    const age=w.year-d.s.resolved!;
    if(age===1&&p.id===w.playerId)news.push('Совет древних ждёт ответ в «Активностях» до конца года.');
    if(age===2){
      const text=finish(w,p,d,d.s.result==='cover'?'lapsed':'ignored');
      if(p.id===w.playerId)news.push(title+' · '+text);
    }
  }
}

function options(p:Person,d:Docket) {
  const blood=p.gauges.blood??0;
  if(d.s.result==='cover')return [
    {id:'oath',label:'Принести клятву',effect:'−12 силы крови · +8 влияния · +5 к репутации Совета · первая клятва даёт родовую печать',blocked:blood<12},
    {id:'free',label:'Остаться в стороне',effect:'+6 самоконтроля',blocked:false}
  ] as const;
  return [
    {id:'seal',label:'Запечатать дело',effect:'−20 силы крови · −18 подозрений · +6 к мощи Совета',blocked:blood<20},
    {id:'defend',label:'Защитить свидетелей',effect:'−12 влияния · −8 подозрений · +10 человечности · −6 к репутации Совета',blocked:p.stats.influence<12}
  ] as const;
}
export function respondHearing(w:World,p:Person,faction:number,opened:number,choice:string) {
  const d=current(w,p);
  if(!d||p.id!==w.playerId||w.people.get(p.id)!==p||p.died!=null||w.pending||p.race!=='vampire'||
    (p.jailedUntil??0)>w.year||d.f.id!==faction||d.s.resolved!==opened||w.year<opened||w.year>opened+1)
    return 'Письмо недоступно.';
  const op=options(p,d).find(x=>x.id===choice);
  if(!op||op.blocked)return 'Этот ответ недоступен.';
  return finish(w,p,d,op.id);
}

export function hearingPanel(w:World,p:Person){
  const d=current(w,p);
  if(!d||w.playerId!==p.id||p.died!=null)return '';
  const cover=d.s.result==='cover',year=d.s.resolved!;
  const jailed=(p.jailedUntil??0)>w.year;
  const message=cover?'«Знакомый сдержал слово. Готов ли ты хранить чужие тайны так же бережно?»':
    '«У двух портретов одно лицо. Мы можем закрыть дело, если ты оставишь на конверте каплю крови».';
  const actions=options(p,d).map(o=>'<button data-hearing="'+o.id+'" data-faction-key="'+d.f.id+'" data-opened="'+year+'"'+
    (jailed||w.pending||o.blocked?' disabled':'')+'><b>'+o.label+'</b><small>'+o.effect+'</small></button>').join('');
  return '<section class="night-letter" data-hearing-panel><header>'+esc(d.f.name)+'</header><h3>'+
    (cover?'Клятва ночной стражи':'Дело о двух портретах')+'</h3><p>'+message+'</p>'+
    (d.caseFile.chair!==chair(w,d.f)?'<p>Совет сменил главу. Печать на письме остаётся в силе.</p>':'')+
    '<div class="night-balance">Сила крови <b>'+Math.floor(p.gauges.blood??0)+'</b> · Влияние <b>'+Math.floor(p.stats.influence)+'</b></div>'+
    actions+'<footer>Ответ до конца '+(year+1)+' года. '+(cover?'Без ответа место займёт другой хранитель.':'Без ответа подозрения вырастут на 8.')+
    (jailed?' Ответить можно после освобождения.':'')+'</footer></section>';
}

export function hearingSummary(s:NonNullable<Alias['witness']>){
  const end=s.hearing?.end;
  return !end?'':'<p class="mini">'+end.year+' г. · '+title+' · '+verdicts[end.verdict]+'</p>';
}

export function validateHearing(w:World,p:Person,s:Docket['s']){
  if(s.hearing===undefined)return;
  const h=s.hearing,opened=s.resolved!,f=h&&w.factions.get(h.faction);
  function validChair(id:number|null,year:number) {
    if(id===null)return true;
    const q=w.people.get(id);
    return !!q&&q.born<=year&&(q.died??Infinity)>=year;
  }
  const valid=s.result==='cover'?['oath','free','lapsed','closed']:['seal','defend','ignored','closed'];
  const e=h?.end;
  if(!h||!f||f.key!=='council'||f.founded>opened||!validChair(h.chair,opened)||
    (s.result!=='cover'&&s.result!=='report')||
    (e===undefined ? w.year>opened+1||p.died!=null :
     !e||!valid.includes(e.verdict)||!validChair(e.chair,e.year)||!Number.isSafeInteger(e.year)||
     e.year<opened||e.year>Math.min(w.year,p.died??Infinity)||
     (e.verdict==='closed'?e.year!==p.died||e.year>opened+2:
       e.verdict==='lapsed'||e.verdict==='ignored'?e.year!==opened+2:e.year>opened+1)))
    throw Error('Повреждена запись Совета древних');
}
