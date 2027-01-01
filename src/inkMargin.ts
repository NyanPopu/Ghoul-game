import type {World,Person,Faction} from './types';
import {getRel,addRel} from './model';
import {clamp} from './core';
import {ancestors} from './family';
import {esc} from './journal';
import {armistice,seat,type InkCase} from './inkCourt';

const title='На полях договора';
type Manner='public'|'private';
type Mark={leader:number|null;score:number};
export type Margin={
  opened:number;broker:number;author:number;sides:[number,number];manner:Manner;
  end?:{year:number;marks:[Mark,Mark]};
};
const hall=(w:World)=>[...w.factions.values()].find(f=>f.key==='infernal');
function mayWrite(w:World,p:Person,c:InkCase){
  const broker=w.people.get(c.broker);
  return w.playerId===p.id&&p.died==null&&w.people.get(p.id)===p&&w.year-p.born>=18&&
    (p.id===c.broker||broker?.died!=null&&broker.children.includes(p.id)&&p.parents.includes(c.broker));
}
function current(w:World,p:Person){
  const f=hall(w),c=f?.ink;
  if(!f||!c||c.result?.kind!=='approved'||w.year!==c.result.year+1||!mayWrite(w,p,c)||
    f.margins?.some(r=>r.opened===c.year))return;
  return c;
}
function gate(w:World,p:Person){
  return w.pending||(p.jailedUntil??0)>w.year?'Пока нельзя отправить письмо.':p.needs.energy<6?'Нужно 6 энергии.':'';
}
function evaluate(w:World,c:InkCase,p:Person,manner:Manner):[Mark,Mark]{
  function mark(i:0|1){
    const f=w.factions.get(c.sides[i])!,old=c.result!.votes![i];
    // Use the court's actual current representative, with no new social links.
    const chair=seat(w,f,p.died==null?p:{...p,rels:[]},manner==='public'?'open':'pledge');
    if(chair.leader==null)return {leader:null,score:0};
    const loyal=chair.leader===old.leader;
    const agreement=(manner==='public')===(c.proposal==='open');
    const base=loyal?Math.round((old.score+50)/2):46;
    return {leader:chair.leader,score:clamp(base+chair.voice+(agreement?5:0))};
  }
  return [mark(0),mark(1)];
}
function publish(w:World,f:Faction,r:Margin,text:string){
  w.history.push({year:w.year,type:'Дипломатия',title,text,people:[...new Set([r.broker,r.author])],
    margin:{court:f.id,opened:r.opened,sides:[...r.sides]}});
}
export function signMargin(w:World,p:Person,court:number,opened:number,manner:string){
  const c=current(w,p),f=hall(w);
  if(!c||!f||c.court!==court||opened!==c.year||manner!=='public'&&manner!=='private')return 'Срок письма истёк.';
  const reason=gate(w,p);
  if(reason)return reason;
  const r:Margin={opened,broker:c.broker,author:p.id,sides:[...c.sides],manner};
  p.needs.energy-=6;
  (f.margins??=[]).push(r);
  const text=(manner==='public'?'Предложено открыть имена пропавших семьям.':'Предложено передать письма семьям под печатью.')+' Ответ в '+(w.year+1)+' г.';
  publish(w,f,r,text);
  return text;
}
const count=(marks:Mark[])=>marks.filter(v=>v.score>=55).length;
function story(marks:Mark[]){
  return [
    'На мосту так и осталась пустая скамья. Оба двора промолчали.',
    'На мост вышел один гонец. Другой берег пока не ответил.',
    'Два гонца встретились на середине моста. Родным впервые за годы войны принесли весточки с обеих сторон.'
  ][count(marks)];
}
export function tickMargins(w:World,lines:string[]=[]){
  const f=hall(w),c=f?.ink;
  if(!f||!c||c.result?.kind!=='approved'||w.year!==c.result.year+2)return;
  const r=f.margins?.find(x=>x.opened===c.year);
  if(!r||r.end)return;
  const author=w.people.get(r.author)!;
  const marks=evaluate(w,c,author,r.manner);
  r.end={year:w.year,marks};
  for(const [i,id] of r.sides.entries()){
    if(marks[i].score<55)continue;
    const faction=w.factions.get(id)!;
    faction.rep=clamp(faction.rep+4);
  }
  const both=count(marks)===2;
  if(both)f.rep=clamp(f.rep+6);
  const text=story(marks)+' Согласились '+count(marks)+' из 2. Каждой согласной стороне +4 к репутации.'+(both?' Двору Бездны +6.':'');
  publish(w,f,r,text);
  if([r.broker,r.author,...r.sides.map(id=>w.factions.get(id)?.leaderId)].includes(w.playerId??-1))lines.push(title+' · '+text);
}
function involved(p:Person,r:Margin){
  return p.id===r.author||p.id===r.broker||p.parents.includes(r.author)||p.parents.includes(r.broker);
}
export function marginDue(w:World,p:Person){
  if(current(w,p))return {date:w.year,detail:'Предложить обмен письмами до конца года'};
  const rows=hall(w)?.margins;
  const r=rows?.[rows.length-1];
  if(r&&involved(p,r)&&(!r.end||r.end.year===w.year))return {date:r.opened+3,detail:r.end?'Ответ двух берегов':'Дождаться гонцов'};
}
export function marginPanel(w:World,p:Person){
  const f=hall(w),c=current(w,p);
  if(!f)return '';
  let body='';
  if(c){
    const button=(act:Manner,label:string)=>{
      const marks=evaluate(w,c,p,act);
      return '<button data-margin="'+act+'" data-court="'+f.id+'" data-opened="'+c.year+'"'+(gate(w,p)?' disabled':'')+'>'+label+
        ' · −6 энергии<br>Сейчас '+marks.map(m=>m.leader==null?'нет главы':m.score).join(' / ')+'</button>';
    };
    body='<article><b>Дело '+c.year+' г. · №'+c.sides.join(' и №')+'</b><p>'+
      (p.id===c.broker?'В складке мирной грамоты':'Среди бумаг родителя')+' лежат два письма без адресов. На одном детской рукой нарисован мост.</p>'+
      '<p>Попроси оба двора вернуть семьям вести о пропавших. Порог поддержки каждой стороны · 55. Новые главы решают сами. Срок мира останется прежним.</p>'+
      button('public','Открыть список для семей')+button('private','Отдать письма под печатью')+
      '<small>'+gate(w,p)+' Голосование в '+(w.year+1)+' г. Согласной стороне +4 к репутации. За две подписи Двору Бездны +6.</small></article>';
  }
  for(const r of (f.margins??[]).slice().reverse()){
    if(!involved(p,r)&&!descendant(w,p,r))continue;
    body+='<article><b>Дело '+r.opened+' г. · №'+r.sides.join(' и №')+'</b><p>'+(r.manner==='public'?'Список для семей. ':'Письма под печатью. ')+
      (r.end?story(r.end.marks)+' Голоса в '+r.end.year+' г. · '+r.end.marks.map(m=>m.score).join(' / '):'Ответ в '+(r.opened+3)+' г.')+'</p></article>'+gatePanel(w,p,f,r);
  }
  return body?'<details id="ink-margin" class="box second-voice"><summary>'+title+'</summary>'+body+'</details>':'';
}
export function validateMargins(w:World){
  const bad=()=>{throw Error('Повреждены письма при перемирии');};
  for(const f of w.factions.values()){
    const rows=f.margins;
    if(rows===undefined){if(f.gateDays!==undefined||f.gateLetters!==undefined)return bad();continue;}
    if(f.key!=='infernal'||!Array.isArray(rows))return bad();
    let previous=-Infinity;
    for(const r of rows){
      const p=r&&w.people.get(r.author),b=r&&w.people.get(r.broker);
      if(!p||!b||b.race!=='demon'||!Number.isSafeInteger(r.opened)||r.opened<=previous+3||r.opened+2>w.year||
        r.opened<b.born+18||r.opened>(b.died??Infinity)||p.born+18>r.opened+2||r.opened+2>(p.died??Infinity)||
        p!==b&&(!p.parents.includes(b.id)||(b.died??Infinity)>r.opened+2)||
        !Array.isArray(r.sides)||r.sides.length!==2||r.sides[0]===r.sides[1]||r.sides.some(id=>id===f.id||!w.factions.has(id))||
        r.manner!=='public'&&r.manner!=='private')return bad();
      previous=r.opened;
      const c=f.ink;
      if(!c||c.year<r.opened||c.year===r.opened&&(c.broker!==b.id||c.result?.kind!=='approved'||
        c.sides[0]!==r.sides[0]||c.sides[1]!==r.sides[1]))return bad();
      const e=r.end;
      if(e===undefined){if(w.year!==r.opened+2||c.year!==r.opened)return bad();continue;}
      if(!e||e.year!==r.opened+3||e.year>w.year||!Array.isArray(e.marks)||e.marks.length!==2)return bad();
      for(const m of e.marks){
        const person=m&&m.leader!=null?w.people.get(m.leader):null;
        if(!m||!Number.isInteger(m.score)||m.score<0||m.score>100||
          (m.leader===null?m.score!==0:!person||person.born>e.year||(person.died??Infinity)<e.year))return bad();
      }
    }
    validateDays(w,f,bad);checkLetters(w,f,bad);
  }
}

type Way='patrol'|'shelter';
type Verdict='war'|'changed'|'empty'|'away'|'lost'|'no'|'yes';
type Vote={year:number;chairs:(number|null)[];verdict:Verdict;gain:number};
export type GateDay={opened:number;year:number;host:number;home:string;way:Way;resident:number;vote?:Vote};
const day='День открытых ворот';
const reasons:Record<Verdict,string>={
 war:'На дороге снова идёт бой. Ворота закрыты.',changed:'Теперь здесь другая власть. Приглашение утратило силу.',
 empty:'Один из дворов остался без главы.',away:'Представитель жителей не смог прийти.',lost:'Стул представителя остался пустым.',
 no:'Жители не доверили ключи дворам.',yes:'Жители передали связку ключей обоим дворам.'
};
function descendant(w:World,p:Person,r:Margin){
 const ids=ancestors(w,p);
 return ids.has(r.author)||ids.has(r.broker);
}
function available(w:World,p:Person,r:Margin){
 return r.end&&count(r.end.marks)===2&&w.year>r.end.year&&w.year-p.born>=18&&descendant(w,p,r);
}
function speaker(w:World,p:Person,r:Margin){
 const heads=r.sides.map(id=>w.factions.get(id)?.leaderId);
 return [...w.people.values()].filter(q=>q!==p&&!heads.includes(q.id)&&q.location===p.location&&q.died==null&&
   q.race!=='ghost'&&w.year-q.born>=18&&(q.jailedUntil??0)<=w.year).sort((a,b)=>b.rep.people-a.rep.people||a.id-b.id)[0];
}
function fighting(w:World,r:Margin,site:string){
 return !!w.regions.find(x=>x.id===site)?.claim||r.sides.some(id=>w.factions.get(id)!.atWarWith.length>0);
}
function owns(w:World,r:Margin,site:string){
 const key=w.regions.find(x=>x.id===site)?.factionKey;
 return r.sides.some(id=>w.factions.get(id)!.key===key);
}
function why(w:World,p:Person,r:Margin){
 if(!owns(w,r,p.location))return 'Приезжай в один из регионов подписантов.';
 if(fighting(w,r,p.location)||armistice(w,...r.sides))return 'Дождись мира и окончания защиты.';
 if(!speaker(w,p,r))return 'Нужен взрослый местный житель помимо глав и организатора.';
 return gate(w,p);
}
function gateEvent(w:World,f:Faction,t:GateDay,text:string){
 w.history.push({year:w.year,type:'Дипломатия',title:day,text,people:[t.host],gateDay:{court:f.id,opened:t.opened,home:t.home}});
 return text;
}
export function openGates(w:World,p:Person,id:number,opened:number,year:number,way:string){
 const f=hall(w),r=f?.margins?.find(x=>x.opened===opened);
 if(!f||f.id!==id||!r||w.playerId!==p.id||p!==w.people.get(p.id)||p.died!=null||year!==w.year||
    !available(w,p,r)||f.gateDays?.some(t=>t.opened===opened)||(way!=='patrol'&&way!=='shelter'))return 'Приглашение недоступно.';
 const stop=why(w,p,r);if(stop)return stop;
 const q=speaker(w,p,r)!;
 const t:GateDay={year,host:p.id,opened,way,home:p.location,resident:q.id};
 (f.gateDays??=[]).push(t);p.needs.energy-=6;
 q.memories.push(year+' · Соседи доверили мне ключи от ворот.');
 return gateEvent(w,f,t,way==='patrol'?'Семья предложила проводить путников через заставу.':'Семья предложила укрепить убежище у ворот.');
}
function gateText(r:Margin,t:GateDay){
 const v=t.vote!;
 const changed=v.chairs.filter((id,i)=>id!==r.end!.marks[i].leader).length;
 return reasons[v.verdict]+' Сменилось глав · '+changed+'. '+(t.way==='patrol'?'Опасность −':'Защита +')+Number(v.gain.toFixed(2))+'.';
}
export function tickGateDays(w:World,lines:string[]=[]){
 const f=hall(w);if(!f)return;
 for(const t of f.gateDays??[]){
  if(t.vote){tickKeys(w,f,t,lines);continue;}
  if(w.year!==t.year+1)continue;
  const r=f.margins!.find(x=>x.opened===t.opened)!,q=w.people.get(t.resident)!;
  const site=w.regions.find(x=>x.id===t.home)!;
  const chairs=r.sides.map(id=>seat(w,w.factions.get(id)!,q,'open'));
  const score=chairs.reduce((sum,c,i)=>sum+c.voice+(c.leader===r.end!.marks[i].leader?5:0),0);
  const local=q.stats.stability+(t.way==='patrol'?q.needs.mood:site.danger);
  const verdict:Verdict=fighting(w,r,t.home)?'war':!owns(w,r,t.home)?'changed':q.died!=null?'lost':
    q.location!==t.home||(q.jailedUntil??0)>w.year?'away':chairs.some(c=>!c.leader)?'empty':local+score>=65?'yes':'no';
  const power=verdict==='yes'?6+chairs.filter((c,i)=>c.leader===r.end!.marks[i].leader).length*2:0;
  let gain=0;
  if(power&&t.way==='patrol'){gain=Math.min(site.danger,power);site.danger-=gain;}
  if(power&&t.way==='shelter'){gain=Math.min(100-(site.guard??0),power);site.guard=(site.guard??0)+gain;}
  t.vote={year:w.year,chairs:chairs.map(c=>c.leader),verdict,gain};
  const text=gateEvent(w,f,t,gateText(r,t));
  if(q.died==null)q.memories.push(w.year+' · '+reasons[verdict]);
  if(w.playerId===t.host||w.playerId===q.id||w.playerId===r.broker||w.playerId===r.author)lines.push(day+' · '+text);
 }
}
export function gateDates(w:World,p:Person){
 const f=hall(w);
 return (f?.gateDays??[]).flatMap(t=>{
  const r=f!.margins!.find(x=>x.opened===t.opened)!;
  if(t.vote?.verdict==='yes'&&t.vote.year===w.year&&p.id===t.host){
   const sent=letterFor(f!,t);
   return [{title:keyTitle,date:w.year+Number(!!sent),detail:sent?'Ответ жителя':'Ключ под половицей',selector:'#gate-'+t.opened,tab:'activities' as const}];
  }
  return !t.vote&&(p.id===t.host||involved(p,r))?[{title:day,date:t.year+1,detail:'Решение жителей',selector:'#gate-'+t.opened,tab:'activities' as const}]:[];
 });
}
function gatePanel(w:World,p:Person,f:Faction,r:Margin){
 const t=f.gateDays?.find(x=>x.opened===r.opened);
 if(!t&&!available(w,p,r))return '';
 let html='<article id="gate-'+r.opened+'"><b>'+day+'</b>';
 if(t){
  const name=esc(w.regions.find(x=>x.id===t.home)!.name);
  html+='<p>'+name+' · '+(t.way==='patrol'?'Проводники':'Убежище')+'</p>'+
    (t.vote?'<small>'+t.vote.year+' г. · '+gateText(r,t)+'</small>':'<small>Ответ в '+(t.year+1)+' г.</small>')+keyPanel(w,p,f,t);
 }else{
  const stop=why(w,p,r);
  const button=(way:Way,label:string)=>'<button data-gate-way="'+way+'" data-assembly="'+f.id+'" data-opened="'+r.opened+'" data-year="'+w.year+'">'+label+'</button>';
  const sites=w.regions.filter(x=>owns(w,r,x.id)).map(x=>esc(x.name));
  html+='<p>Где провести встречу · '+(sites.join(', ')||'у сторон пока нет земель')+'.</p><p>Одна встреча за 6 энергии. Через год местный представитель решит, доверять ли дворам. Учитываются его устойчивость и мнение глав. Война отменит встречу.</p>'+
    (stop?'<small>'+stop+'</small>':button('patrol','Проводники · до −10 опасности')+button('shelter','Убежище · до +10 защиты')+'<small>Проводникам помогает хорошее настроение жителя. Убежище нужнее в опасном регионе.</small>');
 }
 return html+'</article>';
}
function validateDays(w:World,f:Faction,bad:()=>never){
 if(f.gateDays===undefined)return;
 if(f.key!=='infernal'||!Array.isArray(f.gateDays))return bad();
 const seen=new Set<number>();
 for(const t of f.gateDays){
  const r=f.margins?.find(x=>x.opened===t?.opened),p=w.people.get(t?.host),q=w.people.get(t?.resident);
  if(!t||!p||!q||p===q||!r?.end||count(r.end.marks)!==2||!descendant(w,p,r)||seen.has(t.opened)||
     !Number.isSafeInteger(t.year)||t.year<=r.end.year||t.year>Math.min(w.year,p.died??Infinity,q.died??Infinity)||
     t.year<Math.max(p.born,q.born)+18||!w.regions.some(x=>x.id===t.home)||!['patrol','shelter'].includes(t.way))return bad();
  seen.add(t.opened);
  const v=t.vote;
  if(w.year===t.year?v!==undefined:!v||v.year!==t.year+1||!Object.keys(reasons).includes(v.verdict)||
     !Array.isArray(v.chairs)||v.chairs.length!==2||v.chairs.some(id=>id!==null&&!w.people.has(id))||
     !Number.isFinite(v.gain)||v.gain<0||v.gain>(v.verdict==='yes'?10:0))return bad();
 }
}

type Reply='visit'|'note'|'silent';
type Outcome='welcome'|'thanks'|'refused'|'apart'|'quiet'|'lost';
export type GateLetter={opened:number;year:number;reply:Reply;auto:boolean;answer?:{year:number;result:Outcome;gain:number}};
const keyTitle='Ключ от дома';
const endings:Record<Outcome,string>={
 welcome:'В доме за воротами накрыли стол. На стене висит детский рисунок моста.',
 thanks:'В конверте с ответом лежит бумажный ключ. На обороте нарисован мост.',
 refused:'Житель помнит старые обиды и вернул ключ.',
 apart:'За этот год пути разошлись. Дом остался заперт.',
 quiet:'Ключ так и остался у ворот.',lost:'В доме за воротами теперь горит свеча памяти.'
};
const letterFor=(f:Faction,t:GateDay)=>f.gateLetters?.find(x=>x.opened===t.opened);
function together(w:World,t:GateDay,p:Person,q:Person){
 return [p,q].every(x=>x.location===t.home&&(x.jailedUntil??0)<=w.year);
}
function readiness(a:Person,b:Person){
 const rel=getRel(a,b.id);
 return (rel?.trust??10)-(rel?.grudge??0)-(rel?.fear??0);
}
export function sendKey(w:World,p:Person,id:number,opened:number,year:number,reply:string){
 const f=hall(w),t=f?.gateDays?.find(x=>x.opened===opened);
 if(!f||f.id!==id||!t||t.host!==p.id||p.id!==w.playerId||w.people.get(p.id)!==p||p.died!=null||
    year!==w.year||t.vote?.verdict!=='yes'||year!==t.vote.year||letterFor(f,t)||
    (reply!=='visit'&&reply!=='note')||gate(w,p))return 'Сейчас ответить нельзя.';
 const q=w.people.get(t.resident)!;
 if(q.died!=null||reply==='visit'&&!together(w,t,p,q))return 'Встреча уже недоступна.';
 (f.gateLetters??=[]).push({opened,year,reply,auto:false});
 p.needs.energy-=6;
 return 'Ответ отправлен. Решение в '+(year+1)+' г.';
}
function keyText(l:GateLetter){
 const a=l.answer!;
 return endings[a.result]+(a.gain?' Доверие жителя +'+a.gain+'.':'');
}
function tickKeys(w:World,f:Faction,t:GateDay,lines:string[]){
 if(t.vote?.verdict!=='yes'||w.year!==t.vote.year+1)return;
 let l=letterFor(f,t);if(l?.answer)return;
 const p=w.people.get(t.host)!,q=w.people.get(t.resident)!;
 if(!l){
  const willing=p.id!==w.playerId&&p.died==null&&q.died==null&&(p.jailedUntil??0)<=w.year&&readiness(p,q)>=5;
  const reply=willing?(together(w,t,p,q)&&p.traits.includes('kind')?'visit':'note'):'silent';
  l={opened:t.opened,year:w.year,reply,auto:true};(f.gateLetters??=[]).push(l);
 }
 const result:Outcome=p.died!=null||q.died!=null?'lost':l.reply==='silent'?'quiet':
    l.reply==='visit'&&!together(w,t,p,q)?'apart':readiness(q,p)<5?'refused':l.reply==='visit'?'welcome':'thanks';
 const before=getRel(q,p.id)?.trust??10;
 if(result==='welcome'||result==='thanks'){
  addRel(q,p,w.year,{trust:result==='welcome'?10:5});addRel(p,q,w.year,{respect:4});
 }
 l.answer={year:w.year,result,gain:(getRel(q,p.id)?.trust??10)-before};
 const text=keyText(l);
 for(const x of [p,q])if(x.died==null)x.memories.push(w.year+' · '+endings[result]);
 w.history.push({year:w.year,type:'Дипломатия',title:keyTitle,text,people:[p.id],gateKey:{court:f.id,opened:t.opened}});
 if(p.id===w.playerId||q.id===w.playerId)lines.push(keyTitle+' · '+text);
}
function keyPanel(w:World,p:Person,f:Faction,t:GateDay){
 if(t.vote?.verdict!=='yes')return '';
 const l=letterFor(f,t),q=w.people.get(t.resident)!;
 const start='<p><b>'+keyTitle+'</b></p>';
 if(l)return start+(l.auto?'Без участия игрока · ':'')+(l.reply==='visit'?'Встреча':l.reply==='note'?'Письмо':'Молчание')+
  '<p>'+(l.answer?l.answer.year+' г. · '+keyText(l):'Ответ в '+(l.year+1)+' г.')+'</p>';
 if(w.year!==t.vote.year||p.id!==t.host||q.died!=null)return '';
 const b=(reply:Reply,label:string)=>'<button data-key-reply="'+reply+'" data-assembly="'+f.id+'" data-opened="'+t.opened+'" data-year="'+w.year+'">'+label+'</button>';
 return start+'Житель оставил ключ под половицей. Ответь в этом году за 6 энергии. Через год страх или обида могут перевесить доверие. Если промолчать, ключ останется у ворот.'+
  (gate(w,p)||((together(w,t,p,q)?b('visit','Встретиться дома · до +10 доверия'):'')+b('note','Написать издалека · до +5 доверия')+'<small>Для встречи оба должны остаться в регионе. При смене героя организатор решит сам.</small>'));
}

function checkLetters(w:World,f:Faction,bad:()=>never){
 if(f.gateLetters===undefined)return;
 if(f.key!=='infernal'||!Array.isArray(f.gateLetters))return bad();
 const seen=new Set<number>();
 for(const l of f.gateLetters){
  const t=f.gateDays?.find(x=>x.opened===l?.opened);
  if(!l||t?.vote?.verdict!=='yes'||seen.has(l.opened)||typeof l.auto!=='boolean'||
    l.year!==t.vote.year+Number(l.auto)||l.year>w.year||!['visit','note','silent'].includes(l.reply)||
    (!l.auto&&l.reply==='silent'))return bad();
  seen.add(l.opened);
  const a=l.answer;
  if(w.year===t.vote.year){if(a!==undefined)return bad();continue;}
  if(!a||a.year!==t.vote.year+1||!Object.keys(endings).includes(a.result)||!Number.isFinite(a.gain)||a.gain<0||
     a.gain>(a.result==='welcome'?10:a.result==='thanks'?5:0)||
     (a.result==='welcome'||a.result==='apart')&&l.reply!=='visit'||a.result==='thanks'&&l.reply!=='note'||
     a.result==='quiet'&&l.reply!=='silent')return bad();
 }
}
