import type {World,Person,Faction} from './types';
import {clamp} from './core';
import {addRel,getRel} from './model';
import {lunarYear} from './lineage';
import {known} from './portrait';
import {esc} from './journal';

const title='Круг большой луны';
const paths={trail:'Провести стаю по следу',voice:'Созвать разрозненные семьи'};
const verdicts={
  beta:'Круг доверил тебе вести дозор. Теперь твой ранг в стае — Бета.',
  alpha:'Прежний вожак передал тебе право вести Великую стаю.',
  fail:'Следы замело до рассвета. Стая оставила всё как было.',
  lost:'После утраты участника стая закрыла круг.',
  left:'Претендент покинул стаю или не смог прийти на совет.',
  changed:'Руководство уже сменилось. Стая отменила испытание.',
  busy:'Совет уже вынес другое решение. Старое испытание закрыто.'
};
type Vote='yes'|'no';
type Mode=keyof typeof paths;
type Outcome=keyof typeof verdicts;
export type MoonCircle={
  pack:number;year:number;month:number;candidate:number;peer:number;leader:number;
  role:'beta'|'alpha';mode:Mode;vote?:Vote;
  result?:{year:number;kind:Outcome;support:boolean;score:number;need:number}
};

const active=(w:World,p:Person)=>p.died==null&&(p.jailedUntil??-Infinity)<=w.year;
const last=(f:Faction)=>f.circles?.[f.circles.length-1];
function gate(w:World,p:Person,f:Faction){
  const c=last(f);
  if(p.race!=='werewolf'||w.year-p.born<18||!active(w,p))return 'Нужны свобода и возраст от 18 лет.';
  if(f.key!=='pack'||p.factionId!==f.id||!f.members.includes(p.id))return 'Сначала вступи в Великую стаю.';
  if(f.leaderId===p.id)return 'Ты уже ведёшь стаю.';
  const chief=f.leaderId==null?undefined:w.people.get(f.leaderId);
  if(!chief||chief.died!=null||w.year-chief.born<18)return 'Стая ждёт совершеннолетнего вожака.';
  if(c&&!c.result)return 'Сейчас проходит другое испытание.';
  if(c&&c.year+3>w.year)return 'Следующий круг в '+(c.year+3)+' г.';
  const patrol=p.nature?.patrol;
  if(!patrol||patrol.year!==w.year||lunarYear(w.year)[patrol.month]<75)return 'Нужен патруль в этом году при силе луны от 75.';
  const q=w.people.get(patrol.partnerId);
  if(!q||!active(w,q)||!known(p,q)||!known(q,p))return 'Напарники должны знать природу друг друга и быть на свободе.';
  if(p.gauges.moon<25)return 'Нужно 25 лунной энергии.';
  return '';
}
function log(w:World,f:Faction,c:MoonCircle,text:string){
  const people=Array.from(new Set([c.candidate,c.peer,c.leader]));
  w.history.push({type:'Совет стаи',title,year:w.year,text,people,circle:{pack:f.id,start:c.year}});
  f.history.push(w.year+' · '+text);
}
export function circleAction(w:World,p:Person,id:number,year:number,action:string){
  const f=w.factions.get(id),no='Этот выбор сейчас недоступен.';
  if(!f||f.key!=='pack'||w.playerId!==p.id||p!==w.people.get(p.id)||year!==w.year||w.pending||!active(w,p))return no;
  if(action==='signal'||action==='alone'){
   const row=thirdRows(w,p,f).find(({t,c})=>canRead(w,p,c,t));
   if(!row)return no;
   row.t.path=action;row.t.automatic=false;return thirdText(row.t);
  }
  if(action==='invite'||action==='apart'){
    const c=last(f),t=f.trails?.find(x=>x.start===c?.year);
    if(!c||!t||t.choice||t.end||t.year!==year||p.id!==c.leader||stop(w,f,c)||!shared(p,w.people.get(c.candidate)!))return no;
    t.choice=action==='invite'?'offer':'aside';
    if(t.choice==='aside')finishTrail(w,f,c,t,'aside');
    return trailText(t);
  }
  if(action==='yes'||action==='no'){
    const c=last(f);
    if(!c||c.year!==w.year||c.peer!==p.id||c.vote||c.result)return no;
    c.vote=action;
    return 'Слово напарника принято.';
  }
  if(action!=='voice'&&action!=='trail')return no;
  const deny=gate(w,p,f);
  if(deny)return deny;
  const patrol=p.nature!.patrol!;
  const c:MoonCircle={pack:id,year,month:patrol.month,candidate:p.id,peer:patrol.partnerId,leader:f.leaderId!,
    role:p.factionRank>=2?'alpha':'beta',mode:action};
  p.gauges.moon-=25;
  (f.circles??=[]).push(c);
  log(w,f,c,c.role==='alpha'?'Стая примет вызов вожаку через год.':'Через год стая выберет ведущего дозора.');
  return 'Испытание назначено на '+(year+1)+' г.';
}
function need(role:MoonCircle['role'],leader:Person){
  return role==='beta'?70:Math.min(110,Math.max(85,Math.round((leader.stats.strength+leader.stats.influence)/2)+10));
}
function backs(w:World,q:Person,c:MoonCircle){
  if(!active(w,q))return false;
  if(c.vote)return c.vote==='yes';
  if(q.id===w.playerId)return false;
  const rel=getRel(q,c.candidate);
  return !!rel?.met&&rel.grudge<35&&rel.trust>=(c.role==='alpha'&&q.id===c.leader?80:45);
}
export function tickCircles(w:World,lines:string[]){
  for(const f of w.factions.values()){
    const c=last(f);
    if(c&&f.key==='pack'){tickTrail(w,f,c,lines);tickThird(w,f,lines);}
    if(!c||c.result||w.year!==c.year+1)continue;
    const p=w.people.get(c.candidate)!,q=w.people.get(c.peer)!,leader=w.people.get(c.leader)!;
    const support=backs(w,q,c),target=need(c.role,leader);
    // The saved gauges of a deceased challenger are intentionally empty.
    const score=p.died!=null?0:Math.min(100,Math.max(0,Math.floor(c.mode==='trail'?p.gauges.control:p.gauges.pack)))+Math.floor(lunarYear(c.year)[c.month]/10)+(support?10:0);
    const kind:Outcome=p.died!=null?'lost':!active(w,p)||p.factionId!==f.id||!f.members.includes(p.id)?'left':
      f.leaderId!==c.leader||leader.died!=null?'changed':f.decision===w.year?'busy':
      score<target?'fail':c.role;
    c.result={year:w.year,kind,support,score,need:target};
    if(kind==='alpha'){
      f.leaderId=p.id;
      p.factionRank=f.ranks.length-1;
      leader.factionRank=Math.min(leader.factionRank,2);
      f.decision=w.year;
    }else if(kind==='beta')p.factionRank=Math.max(2,p.factionRank);
    const line=kind==='alpha'?'Великая стая сменила вожака.':kind==='beta'?'У дозора появился новый ведущий.':verdicts[kind];
    log(w,f,c,line);
    if(w.playerId===p.id)lines.push(title+' · '+verdicts[kind]);
    else if(c.leader===w.playerId||c.peer===w.playerId)lines.push(title+' · '+line);
  }
}
export function circlePanel(w:World,p:Person){
  if(p.race!=='werewolf'||w.playerId!==p.id)return '';
  const f=[...w.factions.values()].find(x=>x.key==='pack');
  if(!f)return '';
  const c=last(f);
  const own=c&&(p.id===c.candidate||p.id===c.peer);
  const button=(act:string,label:string)=>'<button data-circle="'+act+'" data-group="'+f.id+'" data-year="'+w.year+'">'+label+'</button>';
  const role=(x:MoonCircle['role'])=>x==='beta'?'Ведущий дозора · Бета':'Вызов вожаку';
  let text='';
  if(c&&own&&!c.result){
    text+='<b>'+role(c.role)+'</b><p>'+paths[c.mode]+' · итог в '+(c.year+1)+' г.</p>';
    if(p.id===c.peer&&!c.vote&&!w.pending&&active(w,p))text+='<p>На совете попросят твоё слово. Поддержка даёт 10 очков. Если промолчишь, испытание пройдёт без твоего голоса.</p>'+
      button('yes','Поручиться за напарника')+button('no','Воздержаться');
    else text+='<small>'+(c.vote?'Слово напарника записано.':'Напарник ещё может ответить.')+'</small>';
  }else if(!w.pending){
    const why=gate(w,p,f);
    if(why)text+='<p>'+why+'</p>';
    else{
      const tier=p.factionRank>=2?'alpha':'beta',phase=lunarYear(w.year)[p.nature!.patrol!.month];
      text+='<b>'+role(tier)+'</b><p>Луна '+phase+' даёт +'+Math.floor(phase/10)+' очков. Порог сейчас · '+need(tier,w.people.get(f.leaderId!)!)+
        '. Сравнение через год по новым показателям. Слово напарника даёт ещё 10.</p>'+
        button('trail',paths.trail+' · контроль '+Math.floor(p.gauges.control))+
        button('voice',paths.voice+' · связь '+Math.floor(p.gauges.pack));
    }
  }
  for(const item of (f.circles??[]).slice().reverse()){
    const e=item.result;
    if(!e||p.id!==item.candidate&&p.id!==item.peer)continue;
    const message=p.id===item.candidate?verdicts[e.kind]:e.kind==='beta'?'Напарнику доверили дозор.':e.kind==='alpha'?'Напарник ведёт стаю.':verdicts[e.kind];
    text+='<article><b>'+e.year+' г. · '+role(item.role)+'</b><p>'+message+'</p>'+
      (['alpha','beta','fail'].includes(e.kind)?'<small>Итог · '+e.score+' при пороге '+e.need+(e.support?' · с поддержкой':' · без поддержки')+'</small>':'')+'</article>';
  }
  return '<details class="box moon-circle" id="moon-circle"><summary>'+title+'</summary>'+
    thirdView(w,p,f)+trailView(w,f,p)+'<p>После совместного патруля при луне от 75 можно претендовать на ранг Беты, а с этого ранга вызвать вожака Великой стаи. Нужны 18 лет и взаимно открытая природа. Один круг за три года на всю стаю.</p>'+
    '<small>Заявка стоит 25 лунной энергии. При смене вожака испытание отменится без возврата.</small>'+text+'</details>';
}
export function validateCircles(w:World){
  const fail=()=>{throw Error('Повреждена запись лунного круга');};
  for(const f of w.factions.values()){
    validateTrails(w,f,fail);validateThird(w,f,fail);
    if(f.circles===undefined)continue;
    if(f.key!=='pack'||!Array.isArray(f.circles))return fail();
    let prev=-Infinity;
    for(const c of f.circles){
      if(!c||c.pack!==f.id||!Number.isSafeInteger(c.year)||c.year<prev+3||c.year>w.year||
        !Number.isInteger(c.month)||c.month<0||c.month>11||lunarYear(c.year)[c.month]<75||
        c.candidate===c.peer||c.candidate===c.leader||!['trail','voice'].includes(c.mode)||
        !['beta','alpha'].includes(c.role)||c.vote!==undefined&&!['yes','no'].includes(c.vote))return fail();
      prev=c.year;
      for(const id of [c.candidate,c.peer,c.leader]){
        const a=w.people.get(id);
        if(!a||a.born+(id===c.peer&&id!==c.leader?16:18)>c.year||(a.died??Infinity)<c.year||id!==c.leader&&a.race!=='werewolf')return fail();
      }
      if(w.people.get(c.peer)!.race!=='werewolf')return fail();
      const e=c.result;
      if(w.year===c.year){if(e!==undefined)return fail();continue;}
      // In 1.18.86 a compacted challenger could leave a null (NaN) score on a cancelled trial.
      if(e?.kind==='lost'&&e.score===null&&(w.people.get(c.candidate)!.died??Infinity)<=e.year)e.score=0;
      if(!e||e.year!==c.year+1||!Number.isInteger(e.score)||e.score<0||e.score>119||
        !Number.isInteger(e.need)||(c.role==='beta'?e.need!==70:e.need<85||e.need>110)||
        typeof e.support!=='boolean'||(c.vote==='no'&&e.support)||typeof e.kind!=='string'||
        !Object.prototype.hasOwnProperty.call(verdicts,e.kind)||
        (['alpha','beta','fail'].includes(e.kind)&&e.kind!==(e.score>=e.need?c.role:'fail')))return fail();
    }
  }
}


const trailTitle='След прежнего вожака';
const ends={
 paired:'У брода два следа слились в один. Обида −12, уважение +6 у обоих в пределах шкалы.',
 aside:'Прежний вожак оставил дозор преемнику.',
 missed:'Снег скрыл след. Время общего дозора прошло.',
 lost:'Один из вожаков не вернулся.', left:'Состав стаи изменился. Дозор отменён.'
};
type End=keyof typeof ends;
export type Trail={start:number;year:number;choice?:'offer'|'aside';end?:{year:number;kind:End}};
function pair(w:World,c:MoonCircle){return [w.people.get(c.leader)!,w.people.get(c.candidate)!]}
function shared(a:Person,b:Person){return known(a,b)&&known(b,a)}
function stop(w:World,f:Faction,c:MoonCircle):End|undefined{
 const both=pair(w,c);
 if(both.some(x=>x.died!=null))return 'lost';
 if(f.leaderId!==c.candidate||both.some(x=>x.factionId!==f.id||!f.members.includes(x.id)))return 'left';
}
function finishTrail(w:World,f:Faction,c:MoonCircle,t:Trail,kind:End){
 if(t.end)return;
 t.end={year:w.year,kind};
 const [a,b]=pair(w,c);
 if(kind==='paired'){
  for(const [x,y] of [[a,b],[b,a]])addRel(x,y,w.year,{grudge:-12,respect:6});
 }
 for(const x of [a,b])if(x.died==null)x.memories.push(w.year+' · '+ends[kind]);
 w.history.push({year:w.year,type:'Совет стаи',title:trailTitle,text:ends[kind],people:[a.id,b.id],wolfTrail:{pack:f.id,start:c.year}});
}
function tickTrail(w:World,f:Faction,c:MoonCircle,lines:string[]){
 if(c.result?.kind!=='alpha')return;
 const [a,b]=pair(w,c);
 let t=f.trails?.find(x=>x.start===c.year);
 if(!t&&w.year===c.year+2&&a.race==='werewolf'&&shared(a,b)){
  t={start:c.year,year:w.year};(f.trails??=[]).push(t);
 }
 if(!t||t.end)return;
 const why=stop(w,f,c);
 if(why)finishTrail(w,f,c,t,why);
 else if(t.year<w.year)finishTrail(w,f,c,t,'missed');
 else if(!t.choice&&w.playerId!==a.id){
  const r=getRel(a,b.id)!;
  t.choice=active(w,a)&&r.trust-r.grudge>=25?'offer':'aside';
  if(t.choice==='aside')finishTrail(w,f,c,t,'aside');
 }
 if([a,b].some(x=>x.id===w.playerId)&&shared(a,b))lines.push(trailTitle+' · '+trailText(t));
}
function trailText(t:Trail){
 return t.end?ends[t.end.kind]:t.choice?'Прежний вожак предлагает пройти вместе до первого снега.':'На снегу виден след нового вожака. Пойдёшь рядом?';
}
export function trailPartner(w:World,p:Person){
 const f=w.factions.get(p.factionId??-1),c=f&&last(f),t=f?.trails?.find(x=>x.start===c?.year);
 if(!f||!c||!t||t.end||t.choice!=='offer'||t.year!==w.year||c.candidate!==p.id||p.id!==w.playerId||stop(w,f,c))return;
 const a=w.people.get(c.leader)!;
 if(shared(a,p))return a;
}
export function completeTrail(w:World,p:Person,q:Person){
 if(trailPartner(w,p)!==q)return;
 const f=w.factions.get(p.factionId!)!,c=last(f)!;
 if(p.nature?.patrol?.year===w.year&&p.nature.patrol.partnerId===q.id&&q.nature?.patrol?.partnerId===p.id)
  finishTrail(w,f,c,f.trails!.find(x=>x.start===c.year)!,'paired');
}
export function trailDate(w:World,p:Person){
 const f=[...w.factions.values()].find(x=>x.key==='pack'),c=f&&last(f);
 if(!c||!f||c.result?.kind!=='alpha'||![c.candidate,c.leader].includes(p.id))return;
 const [a,b]=pair(w,c);if(a.race!=='werewolf'||!shared(a,b))return;
 const t=f.trails?.find(x=>x.start===c.year);
 if(w.year===c.year+1||t?.year===w.year){
  const ready=!!trailPartner(w,p);
  return {title:trailTitle,date:c.year+2,detail:t?trailText(t):'Встреча у брода',tab:'activities' as const,selector:ready?'#patrol-panel':'#moon-circle'};
 }
}
function trailView(w:World,f:Faction,p:Person){
 let html='';
 for(const t of (f.trails??[]).slice().reverse()){
  const c=f.circles!.find(x=>x.year===t.start)!;
  const [a,b]=pair(w,c);if(![a,b].includes(p)||!shared(a,b))continue;
  html+='<article><b>'+trailTitle+' · '+t.year+'</b><p>'+trailText(t)+'</p>';
  if(!t.end&&!stop(w,f,c)&&t.year===w.year){
   if(p===a&&!t.choice&&active(w,a)&&!w.pending){
    const btn=(act:string,label:string)=>'<button data-circle="'+act+'" data-group="'+f.id+'" data-year="'+w.year+'">'+label+'</button>';
    html+=btn('invite','Предложить общий дозор')+btn('apart','Уступить дорогу');
   }
   if(t.choice==='offer')html+='<p>До конца года новый вожак может выбрать прежнего в разделе «Патруль стаи». Действуют обычные условия дозора.</p>';
  }
  html+='</article>';
 }
 return html;
}
function validateTrails(w:World,f:Faction,fail:()=>never){
 if(f.trails===undefined)return;
 if(f.key!=='pack'||!Array.isArray(f.trails)||!Array.isArray(f.circles))return fail();
 const seen=new Set<number>();
 for(const t of f.trails){
  const c=f.circles.find(x=>x?.year===t?.start);
  if(!t||!c||c.result?.kind!=='alpha'||w.people.get(c.leader)?.race!=='werewolf'||seen.has(t.start)||
    t.year!==c.year+2||t.year>w.year||t.choice!==undefined&&!['offer','aside'].includes(t.choice))return fail();
  seen.add(t.start);
  const e=t.end;
  if(e===undefined){if(t.year!==w.year||t.choice==='aside')return fail();continue;}
  if(!e||!Object.keys(ends).includes(e.kind)||!Number.isInteger(e.year)||e.year<t.year||e.year>Math.min(w.year,t.year+1)||
    e.kind==='paired'&&(t.choice!=='offer'||e.year!==t.year)||(e.kind==='aside')!==(t.choice==='aside')||
    e.kind==='missed'&&e.year!==t.year+1)return fail();
 }
}


const thirdTitle='Третий след';
const readings={
 signal:'Два коротких свиста. С другого берега ответили тем же знаком.',
 alone:'Старый наст смыло. Ученик первым нашёл обход.',
 far:'На другом берегу тихо. Из разных земель сигнал не слышен.',
 lost:'У брода оставили веточку в память о семье.',
 wait:'Зима прошла без выхода на тропу.'
};
type Reading=keyof typeof readings;
type Path='signal'|'alone';
export type Third={start:number;year:number;path?:Path;automatic?:boolean;end?:{year:number;kind:Reading;gain:number}};
function familyPair(w:World,c:MoonCircle){
 const p=w.people.get(c.candidate)!,q=w.people.get(c.peer)!;
 return c.peer!==c.leader&&c.result?.support&&p.children.includes(q.id)&&q.parents.includes(p.id);
}
function thirdText(t:Third){
 if(!t.end)return t.path?(t.automatic?'Самостоятельный выбор · ':'')+(t.path==='signal'?'Семейный сигнал':'Свой маршрут')+' · итог в '+(t.year+1)+' г.':'Выбери путь до конца года.';
 const {kind,gain}=t.end;
 return readings[kind]+(kind==='alone'||kind==='signal'?(kind==='alone'?' Контроль +':' Связь со стаей +')+Number(gain.toFixed(2))+'.':'');
}
function tickThird(w:World,f:Faction,lines:string[]){
 for(const trail of f.trails??[]){
  if(trail.end?.kind!=='paired'||w.year<trail.year+1||w.year>trail.year+2)continue;
  const c=f.circles!.find(x=>x.year===trail.start)!;
  const p=w.people.get(c.candidate)!,q=w.people.get(c.peer)!;
  let t=f.thirds?.find(x=>x.start===trail.start);
  if(!t&&w.year===trail.year+1&&familyPair(w,c)&&p.died==null&&q.died==null&&shared(p,q)){
   t={start:c.year,year:w.year};(f.thirds??=[]).push(t);
  }
  if(!t||t.end)continue;
  if(!t.path&&w.playerId!==q.id&&active(w,q)&&p.died==null&&shared(p,q)){
   const r=getRel(q,p.id)!;
   t.path=p.location===q.location&&r.trust-r.grudge>=45?'signal':'alone';t.automatic=true;
  }
  if(w.year===t.year+1){
   const kind:Reading=q.died!=null||p.died!=null?'lost':!t.path||!active(w,q)||!shared(p,q)?'wait':
      t.path==='signal'&&(p.location!==q.location||!active(w,p))?'far':t.path;
   let gain=0;
   if(kind==='alone'||kind==='signal'){
    const key=kind==='alone'?'control':'pack',before=q.gauges[key];
    q.gauges[key]=clamp(before+(kind==='alone'?7:10));gain=q.gauges[key]-before;
    if(kind==='signal')addRel(p,q,w.year,{trust:4});
   }
   t.end={year:w.year,kind,gain};
   for(const a of [p,q])if(a.died==null)a.memories.push(w.year+' · '+readings[kind]);
   w.history.push({year:w.year,type:'Семья',title:thirdTitle,text:thirdText(t),people:[p.id,q.id],thirdTrace:{pack:f.id,start:c.year}});
  }
  if(w.playerId===p.id||w.playerId===q.id)lines.push(thirdTitle+' · '+thirdText(t));
 }
}
function thirdRows(w:World,p:Person,f:Faction){
 return (f.thirds??[]).flatMap(t=>{
  const c=f.circles!.find(x=>x.year===t.start)!;
  return p.id===c.peer||p.id===c.candidate?[{t,c}]:[];
 });
}
function canRead(w:World,p:Person,c:MoonCircle,t:Third){
 const parent=w.people.get(c.candidate)!;
 return !t.path&&!t.end&&t.year===w.year&&c.peer===p.id&&parent.died==null&&shared(parent,p)&&active(w,p)&&!w.pending;
}
export function thirdDates(w:World,p:Person){
 const f=[...w.factions.values()].find(x=>x.key==='pack');
 return f?thirdRows(w,p,f).filter(({t})=>!t.end||t.end.year===w.year).map(({t,c})=>({
   title:thirdTitle,date:canRead(w,p,c,t)?w.year:t.year+1,detail:t.path||t.end?thirdText(t):p.id===c.peer?'Выбрать путь':'Решение поручителя',
   tab:'activities' as const,selector:'#moon-circle'
 })):[];
}
function thirdView(w:World,p:Person,f:Faction){
 return thirdRows(w,p,f).reverse().map(({t,c})=>{
  const btn=(act:Path,label:string)=>'<button data-circle="'+act+'" data-group="'+f.id+'" data-year="'+w.year+'">'+label+'</button>';
  const call=canRead(w,p,c,t);
  return '<article><b>'+thirdTitle+' · '+t.year+'</b><p>На совете прозвучал голос в защиту родителя. У реки осталось место для ещё одной тропы.</p>'+
   (call?'<p>Через год сигнал укрепит связь со стаей и доверие родителя, если вы останетесь в одном регионе. Свой путь развивает контроль даже вдали от дома.</p>'+
   btn('signal','Подать сигнал · до +10 связи и +4 доверия')+btn('alone','Разведать обход · до +7 контроля'):
   '<small>'+(!t.path&&!t.end?'Семья ждёт решения поручителя.':thirdText(t))+'</small>')+'</article>';
 }).join('');
}
function validateThird(w:World,f:Faction,fail:()=>never){
 if(f.thirds===undefined)return;
 if(f.key!=='pack'||!Array.isArray(f.thirds)||!Array.isArray(f.trails))return fail();
 const seen=new Set<number>();
 for(const t of f.thirds){
  const c=f.circles?.find(x=>x.year===t?.start),r=f.trails.find(x=>x.start===t?.start);
  if(!t||!c||r?.end?.kind!=='paired'||!familyPair(w,c)||seen.has(t.start)||t.year!==t.start+3||t.year>w.year||
    (t.path!==undefined&&(!['signal','alone'].includes(t.path)||typeof t.automatic!=='boolean'))||
    (t.path===undefined&&t.automatic!==undefined))return fail();
  seen.add(t.start);
  const e=t.end;
  if(w.year===t.year){if(e!==undefined)return fail();continue;}
  if(!e||e.year!==t.year+1||!Object.keys(readings).includes(e.kind)||!Number.isFinite(e.gain)||e.gain<0||
    e.gain>(e.kind==='signal'?10:e.kind==='alone'?7:0)||
    (e.kind==='signal'||e.kind==='far')&&t.path!=='signal'||e.kind==='alone'&&t.path!=='alone')return fail();
 }
}
