import type {World,Person,Faction} from './types';
import {getRel} from './model';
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
    '<p>После совместного патруля при луне от 75 можно претендовать на ранг Беты, а с этого ранга вызвать вожака Великой стаи. Нужны 18 лет и взаимно открытая природа. Один круг за три года на всю стаю.</p>'+
    '<small>Заявка стоит 25 лунной энергии. При смене вожака испытание отменится без возврата.</small>'+text+'</details>';
}
export function validateCircles(w:World){
  const fail=()=>{throw Error('Повреждена запись лунного круга');};
  for(const f of w.factions.values()){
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
