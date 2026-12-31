import type {World,Person} from './types';
import {clamp,makeRng,hashStr} from './core';
import {noteLife} from './life';

const profiles={
 depression:['Депрессия','Почти ничто не радует. Даже привычные дела отнимают много сил.',12,5,10],
 bipolar:['Биполярное расстройство','После периода подъёма трудно вернуться к привычному ритму.',16,6,9],
 psychosis:['Шизофрения','Стало трудно сосредоточиться. Порой слышны голоса, которых другие не слышат.',16,8,6],
 anxiety:['Тревожное расстройство','Беспокойство мешает уснуть и сосредоточиться на делах.',12,6,5],
 ocd:['Обсессивно-компульсивное расстройство','Навязчивые сомнения заставляют снова и снова всё проверять.',12,7,4],
 panic:['Паническое расстройство','Внезапные приступы сильного страха мешают привычным поездкам.',14,5,6]
} as const;
type Kind=keyof typeof profiles;
type Phase='active'|'high'|'low'|'stable';
export interface Mind {
 kind:Kind;since:number;phase:Phase;severity:number;diagnosed?:number;
 lastTick?:number;care?:number;years:number;streak:number;support?:number;urgent?:number;crisis:boolean;
}
const names:Record<Phase,string>={active:'Симптомы усилились',high:'Маниакальный эпизод',low:'Депрессивный эпизод',stable:'Ремиссия'};
const symptom=(m:Mind)=>m.phase==='stable'?'Сейчас симптомы почти не мешают повседневной жизни.':
 m.phase==='high'?'Сна нужно меньше, мысли скачут. Трудно остановиться и обдумать решения.':
 m.phase==='low'?profiles.depression[1]:profiles[m.kind][1];
const modern=(w:World)=>w.year>=1950;
const cost=(w:World,p:Person)=>w.year-p.born<18?0:modern(w)?220:60;
export function mindAction(w:World,p:Person,act:string){
 const m=p.mind;
 if(!m&&act==='talk'&&p.died==null&&p.race!=='ghost'&&!w.pending&&w.year-p.born>=12&&w.flags['talkMind_'+p.id]!==w.year){
  w.flags['talkMind_'+p.id]=w.year;p.needs.mood=clamp(p.needs.mood+4);p.stats.stability=clamp(p.stats.stability+2);
  return noteLife(w,p,'На встрече удалось обсудить переживания и выбрать, к кому обращаться за поддержкой.');
 }
 if(!m||p.died!=null||w.pending||p.ghostOf!=null)return 'Помощь сейчас недоступна';
 if(act==='urgent'&&m.crisis){
  m.urgent=w.year;m.crisis=false;m.severity=Math.max(30,m.severity-18);
  p.needs.mood=clamp(p.needs.mood+10);
  return noteLife(w,p,'Во время кризиса рядом остался помощник. Вместе вы договорились о безопасном месте и следующей встрече.');
 }
 if(act==='support'&&m.support!==w.year){
  m.support=w.year;p.needs.mood=clamp(p.needs.mood+6);p.stats.stability=clamp(p.stats.stability+3);
  return noteLife(w,p,'В группе поддержки удалось поговорить о том, что давалось труднее всего.');
 }
 if(act==='visit'&&m.diagnosed===undefined){
  m.diagnosed=w.year;
  return noteLife(w,p,modern(w)?'После обследования составлен план помощи. Диагноз — '+profiles[m.kind][0]+'.':'В лечебнице выслушали историю симптомов и предложили регулярные встречи.');
 }
 if(act==='care'&&m.diagnosed!==undefined&&m.care!==w.year){
  const fee=cost(w,p);if(p.money<fee)return 'Недостаточно денег. Поддержка и срочная помощь бесплатны.';
  p.money-=fee;m.streak=m.care===w.year-1?m.streak+1:1;m.care=w.year;m.years++;
  return noteLife(w,p,'Согласован план наблюдения на год. Следующая оценка состояния при переходе года.');
 }
 return 'Действие уже выполнено или требуется обследование';
}
export function tickMind(w:World,p:Person){
 const age=w.year-p.born;
 if(age<12||p.died!=null||p.race==='ghost'||p.mind?.lastTick===w.year)return;
 const rng=makeRng(hashStr('mind/'+w.seed+'/'+p.id+'/'+w.year));
 let m=p.mind;
 if(!m){
  if(!rng.chance(age<=55?.013:.004))return;
  const pool=(['depression','depression','depression','anxiety','anxiety','panic','ocd','bipolar','psychosis'] as Kind[]).filter(k=>age>=profiles[k][2]);
  const kind=rng.pick(pool);
  m=p.mind={kind,since:w.year,phase:kind==='bipolar'?(rng.chance(.5)?'high':'low'):'active',severity:rng.range(42,72),years:0,streak:0,crisis:false};
  noteLife(w,p,symptom(m)+' Можно обратиться за помощью в разделе «Активности».');
 }else{
  const care=m.care===w.year-1, support=m.support===w.year-1;
  const prior=m.phase;
  const stress=p.needs.mood<25||p.stats.stability<25;
  if(prior==='stable'){
   if(rng.chance((care?.06:.19)+(stress?.07:0))){
    m.phase=m.kind==='bipolar'?(rng.chance(.5)?'high':'low'):'active';m.severity=rng.range(40,65);
   }
  }else{
   const aid=care?(modern(w)?18:10)+Math.min(6,m.streak*2):0;
   m.severity=clamp(m.severity+rng.range(-12,14)+(stress?4:0)-aid-(support?5:0));
   if(m.severity<25)m.phase='stable';
   else if(m.kind==='bipolar'&&rng.chance(.32))m.phase=prior==='low'?'high':'low';
  }
  if(prior!==m.phase)noteLife(w,p,symptom(m));
 }
 m.lastTick=w.year;
 if(m.phase!=='stable'){
  const scale=m.severity/60;
  p.needs.energy=clamp(p.needs.energy-Math.round(profiles[m.kind][3]*scale));
  p.needs.mood=clamp(p.needs.mood-Math.round((m.phase==='high'?2:profiles[m.kind][4])*scale));
  if(m.phase==='high')p.stats.stability=clamp(p.stats.stability-3);
 }
 const crisis=m.phase!=='stable'&&m.severity>=70&&(m.crisis||rng.chance(.24));
 if(crisis&&!m.crisis)noteLife(w,p,'Возникли мысли о смерти. Можно прямо сейчас обратиться за срочной помощью.');
 m.crisis=crisis;
 if(!p.isPlayer){
  if(crisis)mindAction(w,p,'urgent');
  if(rng.chance(.65))mindAction(w,p,'support');
  if(rng.chance(m.diagnosed===undefined?.5:.8)){
   if(m.diagnosed===undefined)mindAction(w,p,'visit');
   mindAction(w,p,'care');
  }
 }
}
export function validateMind(p:Person,year:number){
 const m=p.mind;if(m===undefined)return;
 const valid=(n:number)=>Number.isSafeInteger(n)&&n>=m.since&&n<=Math.min(year,p.died??year);
 if(!m||!Object.hasOwnProperty.call(profiles,m.kind)||!Object.hasOwnProperty.call(names,m.phase)||
  !valid(m.since)||m.since<p.born+profiles[m.kind][2]||!Number.isInteger(m.severity)||m.severity<0||m.severity>100||
  typeof m.crisis!=='boolean'||(m.kind==='bipolar'?m.phase==='active':m.phase==='low'||m.phase==='high')||
  [m.diagnosed,m.care,m.support,m.urgent,m.lastTick].some(x=>x!==undefined&&!valid(x))||
  !Number.isSafeInteger(m.years)||!Number.isSafeInteger(m.streak)||m.streak<0||m.years<m.streak||
  (m.care===undefined?m.years!==0:m.diagnosed===undefined||m.streak<1||m.years>m.care-m.diagnosed+1))
  throw Error('Повреждена история психического здоровья');
}
export const careButton=(key:string,label:string)=>'<button class="mbtn small" data-medical="'+key+'">'+label+'</button>';
export function mindPanel(w:World,p:Person){
 const m=p.mind;
 if(w.year-p.born<12||p.race==='ghost')return '';
 if(!m)return '<section class="box life-panel" id="mind"><div class="boxtitle">Психическое здоровье</div><div class="row-actions">'+(w.flags['talkMind_'+p.id]===w.year?'Встреча в этом году состоялась':careButton('talk',modern(w)?'Поговорить с психологом бесплатно':'Поговорить с наставником'))+'</div></section>';
 const known=m.diagnosed!==undefined;
 return '<section class="box life-panel" id="mind"><div class="boxtitle">'+(modern(w)?'Психическое здоровье':'Душевное состояние')+'</div>'+
 (m.crisis?'<div role="alert"><strong>Появились мысли о смерти.</strong> Сейчас важно побыть рядом с тем, кто может помочь.<div class="row-actions">'+careButton('urgent','Получить срочную помощь бесплатно')+'</div></div>':'')+
 (known&&modern(w)?'<b>'+profiles[m.kind][0]+'</b> · '+names[m.phase]:'Симптомы с '+m.since+' г.')+
 '<p>'+symptom(m)+'</p><div class="mini">Наблюдение за всё время · '+m.years+' г. '+(m.care===w.year?'План на этот год согласован.':'')+'</div>'+
 (known?'<p class="mini muted">Состояние оценивается каждый год. Возможны ремиссия и новые эпизоды. '+(modern(w)?'Специалист подбирает терапию и при необходимости лекарства.':'Доступны отдых и поддержка в лечебнице.')+'</p>':'')+
 '<div class="row-actions">'+(!known?careButton('visit',modern(w)?'Консультация психиатра бесплатно':'Поговорить с целителем'):m.care!==w.year?careButton('care','Наблюдение на год · '+(cost(w,p)?'$'+cost(w,p):'бесплатно')):'')+
 (m.support!==w.year?careButton('support','Группа поддержки бесплатно'):'')+'</div></section>';
}
