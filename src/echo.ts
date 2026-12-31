import {clamp} from './core';
import type {World, Person} from './types';
import type {Seal} from './nightWatch';

const title='Второй оттиск';
const results={
  guard:'Копию спрятали в семейном архиве. Подозрения к владельцу печати −10, репутация Совета −3.',
  file:'Совет заверил копию. Политический вес владельца +8, подозрения +5, репутация Совета +5.',
  keep:'Копия осталась у того, кого защитили. Эмоциональная устойчивость адресата +5.',
  lost:'В конверте остался сухой воск. Ответить некому.',
  missed:'Срок переписки истёк. Архив закрыл дело без ответа.'
};
type Choice=keyof typeof results;
export type Echo={
  keeper:number; target:number; year:number; trust:number;
  offered?:true;
  reply?:{year:number;receiver:number;choice:Choice};
};

// Сохраняем доверие в момент помощи. К следующему году обоих может разделить смерть.
export function rememberSeal(w:World,a:Seal,q:Person,trust:number){
  const imprint=a.watch.last!;
  if(q.id===imprint.keeper||w.year-q.born<14||a.watch.echoes?.some(e=>e.target===q.id))return '';
  (a.watch.echoes??=[]).push({year:w.year,keeper:imprint.keeper,target:q.id,trust});
  return ' Через год архив пришлёт копию.';
}

function decide(e:Echo,q:Person):Choice {
  const close=e.trust+(q.traits.some(t=>t==='loyal'||t==='kind')?15:0)
    -(q.traits.some(t=>t==='paranoid'||t==='coward')?20:0);
  if(close>=65)return 'guard';
  if(q.traits.includes('ambitious')||q.traits.includes('honest')&&close>=35)return 'file';
  return 'keep';
}

function settle(w:World,a:Seal,e:Echo,choice:Choice) {
  const owner=w.people.get(a.ownerId)!,q=w.people.get(e.target)!,f=w.factions.get(a.watch.faction)!;
  e.reply={year:w.year,receiver:owner.id,choice};
  const text=(e.keeper===owner.id?'':'Печать сменила владельца. ')+results[choice];
  if(choice==='guard'){
    owner.stats.suspicion=clamp(owner.stats.suspicion-10);
    f.rep=clamp(f.rep-3);
  }else if(choice==='file'){
    owner.rep.politics=clamp(owner.rep.politics+8);
    owner.stats.suspicion=clamp(owner.stats.suspicion+5);
    f.rep=clamp(f.rep+5);
  }else if(choice==='keep'){
    q.stats.stability=clamp(q.stats.stability+5);
  }
  if(choice==='file'||choice==='guard')f.history.push(w.year+' · '+title+' · '+results[choice]);
  w.history.push({year:w.year,type:'Семья',title,text,
    people:[...new Set([e.keeper,q.id,owner.id])],echo:{seal:a.id,imprint:e.year,faction:f.id}});
  for(const who of new Set([owner,q]))if(who.died==null)who.bio.push({year:w.year,text:title+' · '+text});
  return text;
}

// Только на новых оттисках появляется очередь. Оттиски из 1.18.62 не запускаются заново.
export function tickEchoes(w:World,news:string[]=[]){
  for(const a of w.artifacts.values()){
    const echoes=a.watch?.echoes;
    if(!echoes)continue;
    // Одна печать даёт не более одного оттиска в год, ждём не дольше двух лет.
    for(const e of echoes.slice(-2)){
      if(e.reply||w.year!==e.year+(e.offered?2:1))continue;
      const owner=w.people.get(a.ownerId!)!,q=w.people.get(e.target)!;
      const lost=q.died!=null||owner.died!=null;
      if(!lost&&!e.offered&&w.playerId===q.id){
        e.offered=true;
        news.push(title+' · В «Активностях» до конца года можно ответить на письмо архива.');
        continue;
      }
      const text=settle(w,a as Seal,e,lost?'lost':e.offered?'missed':decide(e,q));
      if(w.playerId===q.id||w.playerId===owner.id)news.push(title+' · '+text);
    }
  }
}

function pending(w:World,p:Person,a:Seal){
  if(w.playerId!==p.id||p!==w.people.get(p.id)||p.died!=null||w.people.get(a.ownerId)?.died!=null)return;
  return a.watch.echoes?.find(e=>e.offered&&!e.reply&&e.year+1===w.year&&e.target===p.id);
}
export function answerEcho(w:World,p:Person,seal:number,year:number,receiver:number,choice:string){
  const a=w.artifacts.get(seal);
  if(!a?.watch||w.pending||a.ownerId!==receiver||
    (choice!=='guard'&&choice!=='file'&&choice!=='keep'))return 'Это письмо недоступно.';
  const e=pending(w,p,a as Seal);
  if(!e||e.year!==year)return 'Ответ сейчас недоступен.';
  return settle(w,a as Seal,e,choice);
}

export function echoPanel(w:World,p:Person){
  let html='';
  for(const a of w.artifacts.values()){
    if(!a.watch)continue;
    const e=pending(w,p,a as Seal);
    if(!e)continue;
    const button=(key:Choice,name:string)=>'<button data-echo-answer="'+key+'" data-imprint="'+e.year+
      '" data-echo-seal="'+a.id+'" data-receiver="'+a.ownerId+'"'+(w.pending?' disabled':'')+'><b>'+name+
      '</b><small>'+results[key].split('. ')[1]+'</small></button>';
    const owner=a.ownerId===p.id?'Теперь печать у тебя.':e.keeper!==a.ownerId?'Печать уже перешла к наследнику.':'Печать всё ещё у твоего защитника.';
    html+='<section class="night-letter" data-echo-inbox><header>Семейный архив · печать №'+a.id+'</header>'+
      '<h3>'+title+'</h3><p>«В прошлом году кто-то укрыл твой след. На обороте листа проступила копия оттиска. Что с ней делать?»</p>'+
      '<p>'+owner+' Решение затронет нынешнего владельца.</p>'+
      button('guard','Спрятать копию')+button('file','Заверить в Совете')+button('keep','Оставить себе')+
      '<footer>Срок до конца '+w.year+' года. Без ответа архив закроет дело.</footer></section>';
  }
  return html;
}
export function echoArchive(a:Seal){
  const records=a.watch.echoes;
  if(!records?.length)return '';
  return '<h4>Ответы семьи</h4>'+records.slice().reverse().map(e=>'<p data-echo-record>'+e.year+' г. · №'+e.keeper+' → №'+e.target+
    '<br>'+(e.reply?e.reply.year+' г. · владелец №'+e.reply.receiver+' · '+results[e.reply.choice]:
      e.offered?'Копия доставлена.':'Письмо придёт в '+(e.year+1)+' г.')+'</p>').join('');
}
export function validateEchoes(w:World,a:Seal){
  const records=a.watch.echoes;
  if(records===undefined)return;
  const fail=()=>{throw Error('Повреждены сведения о втором оттиске');};
  if(!Array.isArray(records)||!records.length||!a.watch.last)return fail();
  const issued=new Map(a.history.map(h=>[h.holderId!,h.year]));
  const targets=new Set<number>();
  const held=(id:number,year:number)=>{
    const from=issued.get(id);
    return from!==undefined&&from<=year&&(w.people.get(id)?.died??Infinity)>=year;
  };
  let year=-Infinity;
  for(const e of records){
    const q=e&&w.people.get(e.target),p=e&&w.people.get(e.keeper);
    if(!q||!p||q===p||targets.has(q.id)||!Number.isSafeInteger(e.year)||e.year<=year||e.year>a.watch.last.year||
       !held(p.id,e.year)||e.year<Math.max(p.born+16,q.born+14)||e.year>(q.died??Infinity)||
       !Number.isFinite(e.trust)||e.trust<0||e.trust>100||
       (e.year===a.watch.last.year&&(a.watch.last.keeper!==p.id||a.watch.last.target!==q.id))||
       (e.offered!==undefined&&(e.offered!==true||e.year>=w.year)))return fail();
    year=e.year;targets.add(q.id);
    const r=e.reply;
    if(r===undefined){
      if(w.year!==year+(e.offered?1:0))return fail();
    }else{
      const owner=r&&w.people.get(r.receiver);
      if(!owner||typeof r.choice!=='string'||!Object.prototype.hasOwnProperty.call(results,r.choice)||
        !Number.isSafeInteger(r.year)||r.year>w.year||r.year!==year+1+(r.choice==='missed'||r.choice==='lost'&&e.offered?1:0)||
        (r.choice==='missed'&&!e.offered)||!issued.has(r.receiver)||issued.get(r.receiver)!>r.year||
        (r.choice==='lost'? (q.died??Infinity)>r.year&&(owner.died??Infinity)>r.year :
          !held(r.receiver,r.year)||(q.died??Infinity)<r.year))return fail();
    }
  }
}
