import {identityRecords,latestRecord,recordAt,type IdentityRecord} from './identityRecords';
import {openHearing,hearingSummary,validateHearing,type Hearing} from './vampireHearing';
import {clamp} from './core';
import {getRel} from './model';
import {esc} from './journal';
import type {World,Person} from './types';

const replies = {
  cover: '«Мы встретились только этой весной». Архивариус убрал старый портрет. Подозрения −12, доверие к свидетелю +8.',
  quiet: 'Конверт вернулся нераспечатанным. Никто не выдал тайну. Самоконтроль +3.',
  report: 'В архив пришло письмо о несходящихся датах. Подозрения +18, доверие к свидетелю −15.',
  loss: 'Разговор оборвался. Ответа уже не будет.'
};
type Result = keyof typeof replies;
type Witness = {id:number; result?:Result|'offered'; resolved?:number; hearing?:Hearing};
export type Alias = {name:string; year:number; witness?:Witness};
export type KeptName = {year:number; witness:Witness;risk:number;relief:number;trust:number};
export function receipt(row:KeptName){
  return 'Подозрения заступника +'+row.risk+', близкого −'+row.relief+'. Доверие близкого +'+row.trust+'.';
}
const title = 'Свидетель новой жизни';
const keptTitle='Под своим именем';
const titleOf=(entry:IdentityRecord)=>'name' in entry?title:keptTitle;
function replyText(entry:IdentityRecord,result:Result){
  if(result==='cover'&&!('name' in entry))return '«Подпись подлинная. Прошу вернуть портрет». Архив вернул портрет. Подозрения −12, доверие к свидетелю +8.';
  return replies[result];
}

// Нельзя определить тайную природу знакомых по наличию их в списке.
export function witnessCandidates(w:World,p:Person) {
  return p.rels.filter(r=>r.met && r.trust>=50).map(r=>w.people.get(r.with))
    .filter((q):q is Person=>!!q && p!==q && q.died==null && w.year-q.born>=18 &&
      p.location===q.location && (q.jailedUntil??0)<=w.year && !!getRel(q,p.id)?.met);
}

function log(w:World,p:Person,q:Person,entry:IdentityRecord,text:string) {
  w.history.push({year:w.year,type:'Тайна',title:titleOf(entry),text,people:[p.id,q.id],
    testimony:{owner:p.id,witness:q.id,issued:entry.year}});
}

export function confide(w:World,p:Person,q:Person,entry:IdentityRecord) {
  entry.witness={id:q.id};
  getRel(q,p.id)!.confided=true;
  log(w,p,q,entry,'name' in entry?'Один человек узнал правду. Через год архив запросит подтверждение.':
    'Подпись осталась в книге. '+receipt(entry)+' Через год архив запросит подтверждение.');
}

function answer(w:World,p:Person,q:Person,entry:IdentityRecord,result:Result) {
  const s=entry.witness!;
  s.result=result;
  s.resolved=w.year;
  const rel=getRel(p,q.id);
  if(result==='cover'||result==='report') {
    const cover=result==='cover';
    p.stats.suspicion=clamp(p.stats.suspicion+(cover?-12:18));
    if(rel)rel.trust=clamp(rel.trust+(cover?8:-15));
  } else if(result==='quiet') p.stats.selfControl=clamp(p.stats.selfControl+3);
  const text=replyText(entry,result);
  log(w,p,q,entry,text);
  return text+openHearing(w,p,s);
}

function decision(q:Person,p:Person):Result {
  const trust=getRel(q,p.id)?.trust??0;
  const confidence=trust+(q.traits.some(t=>t==='loyal'||t==='kind')?15:0)
    -(q.traits.some(t=>t==='coward'||t==='paranoid')?15:0);
  return confidence>=65?'cover':confidence<35?'report':'quiet';
}

export function tickWitnesses(w:World,news:string[]=[]) {
  for(const p of w.people.values()) {
    // Смена имени и личная подпись используют общий срок.
    const entry=latestRecord(p);
    if(!entry)continue;
    const s=entry.witness;
    if(!s||s.resolved!=null||w.year!==entry.year+(s.result==='offered'?2:1))continue;
    const q=w.people.get(s.id)!;
    const lost=p.died!=null||q.died!=null;
    if(!lost && !s.result && q.id===w.playerId) {
      s.result='offered';
      news.push(titleOf(entry)+' · В разделе «Активности» до конца года можно ответить архивариусу.');
      continue;
    }
    const text=answer(w,p,q,entry,lost?'loss':s.result==='offered'?'quiet':decision(q,p));
    if(w.playerId===p.id||w.playerId===q.id)news.push(titleOf(entry)+' · '+text);
  }
}

export function replyToArchive(w:World,q:Person,ownerId:number,year:number,choice:string) {
  const p=w.people.get(ownerId),entry=p&&recordAt(p,year),s=entry?.witness;
  if(!p||!entry||w.playerId!==q.id||w.people.get(q.id)!==q||w.pending||p.died!=null||q.died!=null||
    year+1!==w.year||s?.id!==q.id||s.result!=='offered'||s.resolved!=null||
    (choice!=='cover'&&choice!=='quiet'&&choice!=='report'))return 'Ответ сейчас недоступен.';
  return answer(w,p,q,entry,choice);
}

export function witnessInbox(w:World,q:Person) {
  if(q.id!==w.playerId||q.died!=null)return '';
  let html='';
  // Только лично доверенные письма, без перечисления прошлых имён.
  for(const r of q.rels) {
    if(!r.confided)continue;
    const p=w.people.get(r.with);
    if(!p||p.died!=null)continue;
    const entry=recordAt(p,w.year-1);
    if(entry?.witness?.id!==q.id||entry.witness.result!=='offered')continue;
    const button=(key:string,label:string)=>'<button data-archive-reply="'+key+'" data-owner="'+p.id+
      '" data-year="'+entry.year+'"'+(w.pending?' disabled':'')+'>'+label+'</button>';
    const question='name' in entry?'В архиве два портрета. Вы точно знакомы всего год?':'Подпись под старым портретом совпала с новой. Вы готовы её подтвердить?';
    html+='<div class="box" data-witness-inbox data-letter-from="'+p.id+'"><h4>'+titleOf(entry)+'</h4><b>'+esc(p.name+' '+p.surname)+' №'+p.id+
      '</b><p>«'+question+'» Реши до конца '+w.year+' года. Без ответа тайна останется между вами.</p>'+
      button('cover','Подтвердить версию · подозрения −12')+button('quiet','Промолчать · самоконтроль +3')+
      button('report','Указать на даты · подозрения +18')+'</div>';
  }
  return html;
}

export function witnessPicker(w:World,p:Person) {
  const options=witnessCandidates(w,p).map(q=>'<option value="'+q.id+'">'+esc(q.name+' '+q.surname)+' №'+q.id+'</option>').join('');
  return '<div class="depot"><b>'+title+'</b><p class="mini">Можно довериться одному взрослому знакомому в твоём регионе. Нужна личная встреча и твоё доверие от 50.</p>'+
    (options?'<label>Кому открыть свою природу<select id="identity-witness"><option value="">Никому</option>'+options+'</select></label>'+
      '<p class="mini">Через год его характер и отношение к тебе решат, поможет ли он скрыться или обратится в архив.</p>':
      '<p class="mini">Пока некому довериться. Имя можно сменить втайне.</p>')+'</div>';
}

export function witnessStatus(w:World,entry:IdentityRecord) {
  const s=entry.witness;
  if(!s)return '';
  const q=w.people.get(s.id);
  const text=!s.result?'Ответ в '+(entry.year+1)+' г.':s.result==='offered'?'Архив ждёт ответа до конца года.':replyText(entry,s.result);
  return '<p data-witness-status data-witness-year="'+entry.year+'"><b>'+titleOf(entry)+' · '+esc(q?.name??'')+' №'+s.id+'</b><br>'+text+'</p>'+hearingSummary(s);
}

export function validateWitnesses(w:World,p:Person) {
  const kept=p.nature?.keptNames;
  const bad=()=>{throw Error('Повреждены сведения о личной подписи');};
  if(kept!==undefined){
    const changed=p.nature?.identity;
    if(p.race!=='vampire'||!Array.isArray(kept)||kept.length>Math.ceil((w.year-p.born+1)/12)||
      kept.some((e,i)=>!e||!e.witness||'name' in e||
        !Number.isFinite(e.risk)||e.risk<0||e.risk>18||!Number.isFinite(e.relief)||e.relief<0||e.relief>12||
        !Number.isFinite(e.trust)||e.trust<0||e.trust>10||!Number.isSafeInteger(e.year)||
        e.year<p.born+60||e.year>Math.min(w.year,p.died??Infinity)||
        i>0&&e.year<kept[i-1].year+12||changed!==undefined&&Math.abs(e.year-changed)<12))return bad();
  }
  let previous:IdentityRecord|undefined;
  for(const entry of identityRecords(p)) {
    if(previous&&(!('name' in previous)||!('name' in entry))&&entry.year<previous.year+12)return bad();
    previous=entry;
    const s=entry.witness;
    if(s===undefined)continue;
    const q=s&&w.people.get(s.id),due=entry.year+1;
    if(!s||!q||q===p||entry.year<p.born+60||entry.year<q.born+18||(q.died??Infinity)<entry.year||
       (s.resolved===undefined&&p.died==null&&q.died==null&&(!getRel(p,q.id)?.met||!getRel(q,p.id)?.met||!getRel(q,p.id)?.confided))||
       (s.result===undefined ? w.year!==entry.year||s.resolved!==undefined :
        s.result==='offered' ? w.year!==due||s.resolved!==undefined :
        typeof s.result!=='string'||!Object.prototype.hasOwnProperty.call(replies,s.result)||
        !Number.isSafeInteger(s.resolved)||s.resolved!>w.year||
        (s.resolved!==due&&!(s.resolved===due+1&&(s.result==='quiet'||s.result==='loss')))||
        (s.result==='loss' ? (q.died??Infinity)>s.resolved!&&(p.died??Infinity)>s.resolved! :
          (q.died??Infinity)<s.resolved!||(p.died??Infinity)<s.resolved!)))
      throw Error('Повреждены сведения о свидетеле новой жизни');
    validateHearing(w,p,s);
  }
}

// Старые версии записывали обе личины прямо в общую хронику. Исходная запись остаётся в сохранении.
export {publicIdentityText} from './journal';
