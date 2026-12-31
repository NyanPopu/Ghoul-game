import {identityRecords} from './identityRecords';
import {rememberSeal,echoArchive,validateEchoes,type Echo} from './echo';
import {clamp} from './core';
import {related} from './family';
import {getRel} from './model';
import {esc} from './journal';
import type {World, Person, Artifact} from './types';

type Oath = {founder:number; faction:number; opened:number; year:number};
export interface Protection {
  keeper:number;
  target:number;
  year:number;
  amount:number;
}
export interface Watch extends Oath { last?:Protection; echoes?:Echo[] }
export type Seal = Artifact & {watch:Watch;ownerId:number};
const title='Печать ночной стражи';
const kind='родовая печать';
const energy=8;

function firstOath(p:Person):Oath|undefined{
  for(const name of identityRecords(p)){
    const s=name.witness,h=s?.hearing;
    if(s&&h?.end?.verdict==='oath')
      return {founder:p.id,faction:h.faction,opened:s.resolved!,year:h.end.year};
  }
}
function unclaimed(w:World,p:Person) {
  const oath=firstOath(p);
  if(!oath||[...w.artifacts.values()].some(a=>a.watch?.founder===p.id))return;
  return oath;
}

// Один знак на основателя. Нумерация артефактов независима от nextId персонажей.
export function issueSeal(w:World,p:Person) {
  const oath=unclaimed(w,p);
  if(!oath)return;
  let id=100000;
  while(w.artifacts.has(id))id++;
  const a:Seal={id,name:title,kind,power:12,origin:'Клятва хранителя · '+oath.year+' г.',
    ownerId:p.id,region:null,watch:oath,
    history:[{year:w.year,text:'Архив выдал печать хранителю.',holderId:p.id}]};
  w.artifacts.set(id,a);
  p.artifacts.push(id);
  return a;
}
function active(w:World,p:Person) {
  return w.people.get(p.id)===p&&p.id===w.playerId&&p.died==null;
}
export function collectSeal(w:World,p:Person) {
  if(!active(w,p)||w.pending||(p.jailedUntil??0)>w.year)return 'Архив недоступен.';
  const a=issueSeal(w,p);
  return a?'Получена печать №'+a.id+'.':'В архиве нет невостребованной печати.';
}

export function isSeal(a:Artifact|undefined):a is Seal {
  return !!a?.watch&&a.ownerId!=null;
}
function recipients(w:World,p:Person) {
  const list=p.stats.suspicion>0?[p]:[];
  for(const r of p.rels){
    const q=w.people.get(r.with);
    if(!r.met||!q||q===p||q.died!=null||q.location!==p.location||(q.jailedUntil??0)>w.year||
       q.stats.suspicion<=0||!getRel(q,p.id)?.met||!related(w,p,q))continue;
    list.push(q);
  }
  return list;
}
function blocked(w:World,p:Person,a:Seal) {
  if(w.pending||(p.jailedUntil??0)>w.year)return 'Сейчас печать недоступна.';
  if(w.year-p.born<16)return 'Печать откликнется с 16 лет.';
  if(a.watch.last?.year===w.year)return 'Печать уже применили. Следующий оттиск в '+(w.year+1)+' г.';
  if(p.needs.energy<energy)return 'Нужно 8 энергии.';
  return '';
}
export function protect(w:World,p:Person,id:number,targetId:number) {
  const a=w.artifacts.get(id);
  if(!active(w,p)||!isSeal(a)||a.ownerId!==p.id||!p.artifacts.includes(id))return 'Печать недоступна.';
  const reason=blocked(w,p,a);
  if(reason)return reason;
  const q=recipients(w,p).find(x=>x.id===targetId);
  if(!q)return 'Некого укрыть. Проверь место встречи и подозрения.';
  const amount=Math.min(a.power,q.stats.suspicion);
  p.needs.energy-=energy;
  q.stats.suspicion=clamp(q.stats.suspicion-amount);
  if(q!==p){
    const r=getRel(q,p.id)!;
    r.trust=clamp(r.trust+4);
  }
  a.watch.last={keeper:p.id,target:q.id,amount,year:w.year};
  const text=(p===q?'Хранитель укрыл свой след.':'Хранитель укрыл след близкого. Доверие +4.')+
    ' Подозрения −'+Number(amount.toFixed(2))+'.';
  w.history.push({year:w.year,type:'Наследие',title,text,people:p===q?[p.id]:[p.id,q.id],sealId:a.id});
  return text+rememberSeal(w,a,q,getRel(q,p.id)?.trust??0);
}

export function sealPanel(w:World,p:Person) {
  if(!active(w,p))return '';
  const mine=p.artifacts.map(id=>w.artifacts.get(id)).filter(isSeal);
  const old=unclaimed(w,p);
  if(!mine.length&&!old)return '';
  const options=recipients(w,p).map(q=>'<option value="'+q.id+'">'+(q===p?'Себя':esc(q.name+' '+q.surname)+' №'+q.id)+
    ' · подозрения '+Number(q.stats.suspicion.toFixed(1))+'</option>').join('');
  const claim=old?'<p>На клятве '+old.year+' года сохранился твой оттиск. Печать ждёт в архиве.</p>'+
    '<button data-watch-collect'+(w.pending||(p.jailedUntil??0)>w.year?' disabled':'')+'>Забрать печать</button>':'';
  return '<section class="night-letter" data-watch><header>Семейная реликвия</header><h3>'+title+'</h3>'+claim+
    (mine.length?'<p>Раз в год можно укрыть свой след или помочь знакомому родственнику в своём регионе. Печать переходит основному наследнику вместе с годовым лимитом. Близкий с 14 лет получит письмо через год после первой помощи этой печатью.</p>':'')+
    mine.map(a=>{
      const reason=blocked(w,p,a);
      return '<div class="night-balance">№'+a.id+' · '+esc(a.origin)+' · Владельцев '+a.history.length+'</div>'+
        (reason?'<p>'+reason+'</p>':options?'<label>Чей след укрыть<select data-protect-target="'+a.id+'">'+options+'</select></label>'+
        '<button data-protect="'+a.id+'"><b>Поставить печать · −8 энергии</b><small>До −12 подозрений. Близкий получит +4 доверия к тебе.</small></button>':
        '<p>Сейчас рядом нет родных, которых в чём-то подозревают. Твой след тоже чист.</p>');
    }).join('')+'<footer>Семья → Архив → Семейные реликвии</footer></section>';
}

export function sealHistory(a:Seal){
  return '<details class="kin-story" data-watch-history><summary>'+title+' №'+a.id+' · '+a.history.length+
    ' влад.</summary><p>Клятва '+a.watch.year+' года · Совет №'+a.watch.faction+'</p>'+
    a.history.map(h=>'<div class="logline"><span>'+h.year+'</span>№'+h.holderId+' · '+esc(h.text)+'</div>').join('')+
    (a.watch.last?'<p>Последний оттиск · '+a.watch.last.year+' г. · хранитель №'+a.watch.last.keeper+'</p>':'')+
    echoArchive(a)+'</details>';
}

export function validateSeals(w:World,artifactCount:number) {
  const invalid=()=>{throw Error('Повреждена печать ночной стражи');};
  if(artifactCount!==w.artifacts.size)throw Error('Повтор ID артефакта');
  const founders=new Set<number>(),held=new Set<number>();
  for(const p of w.people.values())for(const id of p.artifacts){
    const a=w.artifacts.get(id);
    if(a?.watch===undefined)continue;
    if(held.has(id)||a.ownerId!==p.id)invalid();
    held.add(id);
  }
  for(const a of w.artifacts.values()){
    if(a.watch===undefined&&a.kind!==kind)continue;
    if(!isSeal(a)||!Number.isSafeInteger(a.id)||a.id<100000||a.power!==12||a.kind!==kind||!held.has(a.id)||
       a.region!==null||!Array.isArray(a.history)||!a.history.length)return invalid();
    const s=a.watch,founder=w.people.get(s.founder);
    if(!founder||founders.has(founder.id)||founder.race!=='vampire'||w.factions.get(s.faction)?.key!=='council'||
      !Number.isSafeInteger(s.year)||!Number.isSafeInteger(s.opened)||s.opened<founder.born+61||
      s.year<s.opened||s.year>s.opened+1||s.year>w.year)return invalid();
    founders.add(founder.id);
    // У долгожителей хранятся последние 64 личины. Более старые клятвы живут в самой печати.
    const names=founder.nature?.formerNames,source=firstOath(founder);
    if(!(names?.length===64&&names[0].year>s.opened)&&
      (!source||source.faction!==s.faction||source.year!==s.year||source.opened!==s.opened))invalid();
    let previous:Person|undefined;
    const holders=new Set<number>();
    for(const entry of a.history){
      const person=w.people.get(entry?.holderId!);
      if(!entry||!person||holders.has(person.id)||!Number.isSafeInteger(entry.year)||entry.year<s.year||
         entry.year<person.born||entry.year>(person.died??w.year)||entry.year>w.year||typeof entry.text!=='string'||
         (previous?previous.died!==entry.year:person!==founder))return invalid();
      holders.add(person.id);previous=person;
    }
    if(previous?.id!==a.ownerId)invalid();
    validateEchoes(w,a);
    const l=s.last;
    if(l!==undefined){
      const q=l&&w.people.get(l.target),p=l&&w.people.get(l.keeper);
      const start=a.history.find(e=>e.holderId===l?.keeper)?.year;
      if(!p||!q||start===undefined||!Number.isSafeInteger(l.year)||l.year<Math.max(start,p.born+16,q.born)||
        l.year>Math.min(w.year,q.died??Infinity,p.died??Infinity)||!Number.isFinite(l.amount)||l.amount<=0||l.amount>a.power)invalid();
    }
  }
}
