import {clamp,hashStr} from './core';
import {getRel} from './model';
import {nature} from './lineage';
import type {World,Person} from './types';

const patterns=['veil','shell','echo'] as const;
type Pattern=typeof patterns[number];
export type Silk={from:number;kind:Pattern};
const colors:Record<Pattern,[string,string]>={
  veil:['Дымчатая вуаль','Туман над сетью снижает подозрения на 12.'],
  shell:['Янтарный панцирь','Защита держится четыре года вместо двух.'],
  echo:['Поющая струна','Энергия +8. Одному знакомому родителю или ребёнку рядом с самым низким настроением достанутся +12 настроения и +6 устойчивости.']
};
// Старым персонажам не дописываем родство. Их узор не зависит от будущих
// бросков генератора, смены имени, активного героя и порядка просмотра.
export function threadOf(p:Person):Pattern|undefined{
  return p.nature?.silk?.kind??(p.race==='arachne'?patterns[hashStr('silk/'+p.id+'/'+p.born)%patterns.length]:undefined);
}
function parentThread(w:World,p:Person){
  if(p.origin==='приёмная семья')return;
  const threads=p.parents.flatMap(id=>{
    const q=w.people.get(id),kind=q&&threadOf(q);
    return kind?[{from:id,kind}]:[];
  }).sort((a,b)=>a.from-b.from);
  if(threads.length)return threads[hashStr('parent/'+p.born+'/'+p.id)%threads.length];
}
export function passSilk(w:World,p:Person){
  if(p.nature?.silk)return;
  const record=parentThread(w,p);
  if(record)nature(p).silk=record;
}
export function validateSilk(w:World){
  for(const p of w.people.values()){
    const s=p.nature?.silk;
    if(s===undefined)continue;
    const expected=parentThread(w,p);
    if(!s||!expected||!patterns.includes(s.kind)||s.from!==expected.from||s.kind!==expected.kind)
      throw Error('Повреждён узор нити');
  }
}
function listener(w:World,p:Person){
  return [...p.parents,...p.children].map(id=>w.people.get(id))
    .filter((q):q is Person=>!!q&&q.died==null&&q.location===p.location&&
      !!getRel(p,q.id)?.met&&!!getRel(q,p.id)?.met)
    .sort((a,b)=>a.needs.mood-b.needs.mood||a.id-b.id)[0];
}
export function weaveWeb(w:World,p:Person){
  const n=nature(p),kind=w.year-p.born>=12?threadOf(p):undefined;
  w.flags['webHome_'+p.id]=p.location;
  p.gauges.vibration=clamp(p.gauges.vibration+15);
  n.ward=Math.max(n.ward??-Infinity,w.year+(kind==='shell'?4:2));
  if(!kind)return 'Паутина оплела укрытие.';
  const label=colors[kind][0]+' · ';
  if(kind==='veil'){
    p.stats.suspicion=clamp(p.stats.suspicion-12);
    return label+'подозрения −12.';
  }
  if(kind==='echo'){
    const q=listener(w,p);
    p.needs.energy=clamp(p.needs.energy+8);
    if(q){
      q.needs.mood=clamp(q.needs.mood+12);
      q.stats.stability=clamp(q.stats.stability+6);
      q.memories.push(w.year+' · В доме зазвучала тихая струна.');
    }
    return label+'энергия +8.'+(q?' Родному человеку стало легче.':'');
  }
  return label+'защита до конца '+n.ward+' г.';
}
export function silkPanel(w:World,p:Person){
  if(p.race!=='arachne')return '';
  const [name,effect]=colors[threadOf(p)!];
  const expiry=p.nature?.ward;
  return '<section class="silk-pattern"><b>Узор нити · '+name+'</b><p>С 12 лет при действии «Построить паутину» открывается узор. '+effect+
    '</p><small>Дети могут унаследовать нить и передать её дальше. Проявляется она только у арахн.</small>'+
    (expiry!=null&&expiry>=w.year?'<p>Защита до конца '+expiry+' г.</p>':'')+'</section>';
}
