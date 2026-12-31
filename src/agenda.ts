import {thirdDates,trailDate} from './moonCircle';
import {latestRecord} from './identityRecords';
import {lineDate} from './lostLine';
import {veinDate} from './skyLegacy';
import {colonyDates} from './colony';
import {shoalDate} from './shoal';
import {bookmarkDates} from './bookmark';
import {marginDue,gateDates} from './inkMargin';
import {cupDates,signDates,fireDue} from './returnFire';
import {secondDue} from './secondVoice';
import {currentPledge} from './packPledge';
import {nextPortrait,dialLeft} from './sundial';
import {landingFamily} from './landing';
import {esc} from './journal';
import type {World,Person} from './types';

type Tab='family'|'world'|'activities';
export type Appointment={date:number;title:string;detail:string;tab:Tab;selector:string;archive?:boolean;place?:string;person?:number};

// Derived projections only. The original chapters own every deadline and every effect.
export function appointments(w:World,p:Person):Appointment[]{
  const rows:Appointment[]=[];
  if(w.playerId!==p.id||p.died!=null||w.pending)return rows;
  const now=w.year;
  const entry=latestRecord(p),s=entry?.witness;
  if(entry&&s){
    const title='name' in entry?'Свидетель новой жизни':'Под своим именем';
    if(s.resolved==null||s.resolved===now)rows.push({title,tab:'activities',selector:'[data-witness-year="'+entry.year+'"]',
      date:s.resolved??entry.year+(s.result==='offered'?2:1),detail:s.resolved!=null?'Прочитать ответ':'Ответ свидетеля'});
    if(s.hearing&&!s.hearing.end)rows.push({title:'Совет древних',date:now,tab:'activities',
      selector:'[data-hearing-panel]',detail:'Ответить до конца '+(s.resolved!+1)+' г.'});
  }
  for(const r of p.rels){
    if(!r.confided)continue;
    const owner=w.people.get(r.with);
    if(!owner||owner.died!=null)continue;
    const record=latestRecord(owner);
    if(record?.witness?.result==='offered'&&record.witness.id===p.id)rows.push({
      title:'name' in record?'Свидетель новой жизни':'Под своим именем',date:now,tab:'activities',
      selector:'[data-letter-from="'+owner.id+'"]',detail:'Ответить архиву до конца года'});
  }
  const loss=lineDate(w,p);
  if(loss)rows.push({...loss,tab:'activities'});
  const track=veinDate(w,p);
  if(track)rows.push({...track,tab:'activities'});
  for(const item of colonyDates(w,p))rows.push({...item,tab:'activities'});
  const beforeTide=shoalDate(w,p);
  if(beforeTide)rows.push({...beforeTide,tab:'activities'});
  for(const item of bookmarkDates(w,p))rows.push({...item,tab:'activities'});
  rows.push(...gateDates(w,p));
  const margin=marginDue(w,p);
  if(margin)rows.push({...margin,title:'На полях договора',tab:'activities',selector:'#ink-margin'});
  rows.push(...cupDates(w,p),...signDates(w,p));
  const fire=fireDue(w,p);
  if(fire)rows.push({...fire,title:'Обратная тропа',tab:'activities',selector:'#return-fire'});
  const letter=secondDue(w,p);
  if(letter)rows.push({date:now,title:'Второй голос',detail:letter,tab:'activities',selector:'#second-voice'});
  const sign=p.threshold;
  if(sign&&(!sign.result||sign.reply==='offered'))rows.push({tab:'family',selector:'[data-sign-done]',
    date:sign.result?now:sign.year+1,title:'Знак на пороге',detail:sign.result?'Близкий ждёт ответа до конца года':'Вести от родных'});
  for(const r of w.regions){
    const s=r.landing;
    if(!s)continue;
    const kin=landingFamily(w,s).has(p.id);
    if(kin&&(!s.end||s.end.year===now)){
      const answer=s.kin===p.id&&!s.reply;
      const build=!s.work&&now>=s.start+2&&now<s.start+6&&!(s.kin===p.id&&s.reply?.choice==='no');
      const raft=!!s.work&&!s.extra&&s.work.by!==p.id&&now>=s.start+6&&now<s.start+9&&
        (s.reply?.choice==='stay'||s.reply?.choice==='map');
      let date=s.start+9,detail='Возвращение воды';
      if(s.end)detail='Развязка в семейном архиве';
      else if(answer){date=now;detail='Ответить семье до '+(s.start+2)+' г.'}
      else if(now<s.start+2){date=s.start+2;detail='Начало работ на берегу'}
      else if(build){date=now;detail='Подготовить переправу до '+(s.start+6)+' г.'}
      else if(raft){date=now;detail='Помочь со вторым плотом до '+(s.start+9)+' г.'}
      else if(now<s.start+6&&!s.work){date=s.start+6;detail='Решение близких о переправе'}
      else if(now<s.start+6&&s.work&&!s.extra&&s.work.by!==p.id&&
        (s.reply?.choice==='map'||s.reply?.choice==='stay')){date=s.start+6;detail='Подготовка второго плота'}
      rows.push({date,title:'Пристань без реки',detail:r.name+' · '+detail,tab:'family',
        selector:'[data-landing-home]',archive:!!s.end,place:r.id});
    }
    const bench=r.benches;
    if(bench&&(bench.to===p.id||bench.from===p.id)&&(!bench.result||bench.result.year===now)){
      const answer=bench.to===p.id&&!bench.choice&&!bench.result;
      rows.push({date:answer?now:bench.year+1,title:'Две скамьи',tab:'family',selector:'[data-bench-place]',place:r.id,
        archive:!!bench.result,detail:r.name+' · '+(answer?'Ответить до конца года':bench.result?'Прочитать итог в архиве':'Вести с пристани')});
    }
    const k=r.landingKey;
    if(k&&(p.id===k.giver||p.id===k.guest)&&(!k.result||k.result.year===now)){
      const mine=k.guest===p.id&&!k.choice&&!k.result;
      rows.push({date:mine?now:k.year+1,title:'Ключ от пристани',tab:'world',selector:'[data-key-place]',place:r.id,
        detail:r.name+' · '+(mine?'Решить судьбу ключа до конца года':k.result?'Ответ хранителя':'Вести от хранителя')});
    }
  }
  if(p.race==='fairy'){
    const book=[...w.factions.values()].find(f=>f.key==='court')?.equinox;
    const a=book?.petition,t=book?.road;
    if(t&&!t.gains)rows.push({date:t.year+(t.roll?3:1),title:'Обратная дорога',tab:'activities',selector:'#fairy-orders',detail:t.roll?'Общие чары':'Перекличка делегатов'});
    if(a&&!a.result){
      const split=a.votes.length===2&&!a.bridge&&a.votes[0].pick!==a.votes[1].pick;
      rows.push({date:split?now:a.year+1+a.votes.length,title:'Три весны',tab:'activities',selector:'#fairy-orders',
        detail:split?'До конца года можно сплести мост':a.votes.length===2?'Решение двух дворов':'Голос жителей · '+(a.votes.length+1)+' из 2'});
    }
  }
  const pledge=currentPledge(w,p);
  if(pledge&&(!pledge.end||pledge.end.year===now)){
    const d=pledge.policy;
    rows.push({title:'Слово дозорного',tab:'activities',selector:'#pack-pledge',
      date:pledge.end?now:d?d.year+1:pledge.leader===p.id?now:pledge.year+2,
      detail:pledge.end?'Итог совета':d?'Ответ дозорного':'Первое решение до '+(pledge.year+2)+' г.'});
  }
  if(p.race==='werewolf'){
    rows.push(...thirdDates(w,p));
    const trail=trailDate(w,p);if(trail)rows.push(trail);
    const all=[...w.factions.values()].find(f=>f.key==='pack')?.circles;
    const c=all?.[all.length-1];
    if(c&&(c.candidate===p.id||c.peer===p.id)&&(!c.result||c.result.year===now)){
      const answer=c.peer===p.id&&!c.vote&&!c.result;
      rows.push({date:answer?now:c.year+1,title:'Круг большой луны',tab:'activities',selector:'#moon-circle',
        detail:answer?'Слово напарника до конца года':c.result?'Итог испытания':'Совет Великой стаи'});
    }
  }
  const d=p.nature?.dial;
  if(d&&d.readings.length<3)rows.push({date:now+1,title:'Солнечные часы',detail:'Замер жажды · '+(d.readings.length+1)+' из 3',tab:'activities',selector:'#sundial'});
  else if(d&&dialLeft(p)>0&&nextPortrait(w,p)===now+1)rows.push({date:now,title:'Солнечные часы',
    detail:d.align[d.align.length-1].mode==='portrait'?'Тень закрывает портрет в следующем году':'Через год в архиве сверят портрет. Проверь стрелку.',tab:'activities',selector:'#sundial'});
  const lamp=p.nature?.lantern;
  if(lamp&&!lamp.arrival)rows.push({date:lamp.lit+1,title:'Огни возвращения',detail:'Откроется фонарь',tab:'activities',selector:'#lantern'});
  const wings=p.nature?.wings;
  if(wings&&wings.streak<3)rows.push({date:now+1,title:'Парные перья',detail:'Проверка равновесия · зачтено '+wings.streak+' из 3',tab:'activities',selector:'.wings',person:p.id});
  for(const g of w.people.values()){
    const n=g.nature;
    const flame=n?.wings?.flame;
    if(flame&&!flame.result&&(p===g||n?.wings?.keeper?.person===p.id))
      rows.push({date:flame.year+(flame.answer?2:1),title:'Два огня',detail:flame.answer?'У ворот':'Ответ второго участника',tab:'activities',selector:'.wings',person:g.id});
    for(const s of n?.dawns??[]){
      const l=s.letter;
      if(l&&!l.reply&&[g.id,s.witness,l.by].includes(p.id))
        rows.push({date:l.year+1,title:'Последняя просьба',detail:'Ответ духа у старого окна',tab:'activities',
          selector:'[data-letter="'+g.id+'-'+s.witness+'"]'});
    }
    if(n?.memorial){
      const s=n.dawns?.find(item=>item.witness===n.memorial!.witnessId);
      if(s&&!s.end&&(p===g||s.witness===p.id||p.id===s.reply?.child)){
        rows.push({date:s.reply?now+1:now,title:'Окно на рассвете',tab:'activities',
          selector:'[data-window-owner]',person:g.id,detail:s.reply?'При совместной встрече у места памяти':p===g?'Дождаться ответа родных':'Ответить у места памяти'});
      }
    }
    const song=n?.refrain;
    const meal=song?.supper;
    if(song&&meal&&!meal.result&&(p===g||song.chain.some(x=>x.holder===p.id)))
      rows.push({date:meal.year+meal.answers.length+1,title:'Место для гостя',tab:'activities',selector:'.refrain',person:g.id,detail:meal.answers.length===2?'Итог приглашений':'Ответ родных'});
    if(!song||song.played)continue;
    const last=song.chain[song.chain.length-1];
    if((last?.holder??g.id)!==p.id)continue;
    rows.push({date:song.second?(last?Math.max(last.year+1,now):now):Math.max(now,(n!.inheritedYear??song.first.year)+1),
      title:'Две чашки',detail:!song.second?'Вторая часть песни':last?'Песня у нового хранителя':'Передать песню ребёнку',
      tab:'activities',selector:'.refrain',person:g.id});
  }
  return rows.sort((a,b)=>a.date-b.date);
}
export function agenda(w:World,p:Person){
  const list=appointments(w,p);
  if(!list.length)return '';
  return '<details class="box agenda"'+(list[0].date===w.year?' open':'')+'><summary>Семейный календарь · '+list.length+
    '</summary>'+list.map((row,i)=>'<button data-appointment="'+i+'" data-year="'+w.year+'" data-who="'+p.id+'"><span>'+
      (row.date===w.year?'Сейчас':row.date+' г.')+'</span><strong>'+esc(row.title)+'</strong><small>'+esc(row.detail)+'</small></button>').join('')+'</details>';
}
export function reveal(root:HTMLElement,a:Appointment){
  const target=Array.from(root.querySelectorAll<HTMLElement>(a.selector)).find(el=>
    (a.place===undefined||a.place===(el.dataset.landingHome??el.dataset.keyPlace??el.dataset.benchPlace))&&
    (a.person===undefined||String(a.person)===(el.dataset.windowOwner??el.dataset.familyOwner)));
  if(!target)return;
  for(let el:HTMLElement|null=target;el;el=el.parentElement)if(el.tagName==='DETAILS')el.setAttribute('open','');
  target.tabIndex=-1;
  target.focus({preventScroll:true});
  target.scrollIntoView?.({block:'start'});
}
