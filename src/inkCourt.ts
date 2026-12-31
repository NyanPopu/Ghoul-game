import {clamp} from './core';
import {getRel} from './model';
import {noteLife} from './life';
import {esc} from './journal';
import type {World,Person,Faction} from './types';

type Proposal='pledge'|'open';
type Decision='approved'|'refused'|'withdrawn';
type Seat={leader:number|null;voice:number};
type Vote=Seat&{score:number};
export type InkCase={
  court:number;year:number;broker:number;sides:[number,number];
  proposal:Proposal;standing:number;seats:[Seat,Seat];
  result?:{year:number;kind:Decision;votes?:[Vote,Vote]};
};
function hall(w:World){for(const f of w.factions.values())if(f.key==='infernal')return f;}
const threshold=50;
const title='Чернильное перемирие';
const excluded=(a:Faction,b:Faction)=>a===b||a.key==='infernal'||b.key==='infernal';
const both=(a:Faction,b:Faction)=>a.atWarWith.includes(b.id)&&b.atWarWith.includes(a.id);
const pair=(c:InkCase,a:number,b:number)=>a!==b&&c.sides.includes(a)&&c.sides.includes(b);

function protectedUntil(c:InkCase){
  return c.result?.kind==='approved'?c.result.year+2:-Infinity;
}
export function armistice(w:World,a:number,b:number){
  const c=hall(w)?.ink;
  return !!c&&pair(c,a,b)&&protectedUntil(c)>=w.year;
}

// Участники совета помнят, как относились к посреднику при подаче.
// Новый глава выносит собственное решение. Не создаём знакомства по переписке.
export function seat(w:World,f:Faction,p:Person,proposal:Proposal):Seat{
  const q=w.people.get(f.leaderId??-1);
  if(!q||q.died!=null||q.factionId!==f.id)return {leader:null,voice:0};
  const link=getRel(q,p.id);
  const known=link?.met&&getRel(p,q.id)?.met;
  const trust=known?Math.round((clamp(link.trust)-50)/(proposal==='open'?3:6)):0;
  const trait=(q.traits.some(t=>t==='kind'||t==='honest')?7:0)-
    (q.traits.some(t=>t==='cruel'||t==='ambitious')?9:0);
  return {leader:q.id,voice:trust+trait};
}
function petition(w:World,f:Faction,p:Person,a:Faction,b:Faction,proposal:Proposal):InkCase{
  return {court:f.id,year:w.year,broker:p.id,sides:[a.id,b.id],proposal,
    standing:26+Math.floor((clamp(p.stats.influence)+clamp(p.gauges.authority??0))/4)+(proposal==='pledge'?12:5),
    seats:[seat(w,a,p,proposal),seat(w,b,p,proposal)]};
}
function votes(w:World,c:InkCase):[Vote,Vote]{
  const broker=w.people.get(c.broker)!;
  function decide(index:0|1){
    const f=w.factions.get(c.sides[index])!,g=w.factions.get(c.sides[1-index])!;
    const current=seat(w,f,broker,c.proposal);
    const ballot=current.leader===c.seats[index].leader?c.seats[index]:current;
    const strength=Math.abs(g.power-f.power)>=10?Math.sign(g.power-f.power)*9:0;
    return {...ballot,score:clamp(c.standing+ballot.voice+strength)};
  }
  return [decide(0),decide(1)];
}
function gate(w:World,p:Person,f:Faction,a:Faction,b:Faction,proposal:Proposal){
  if(p.died!=null||p.race!=='demon'||w.playerId!==p.id||p!==w.people.get(p.id)||w.pending||
    (p.jailedUntil??0)>w.year||f.key!=='infernal')return 'Слушание недоступно.';
  if(w.year-p.born<18)return 'Посредничество доступно с 18 лет.';
  if(p.location!=='underground')return 'Обратись ко двору в Подземном королевстве.';
  if(excluded(a,b)||!both(a,b)||p.factionId===a.id||p.factionId===b.id)return 'Нужна война двух сторонних фракций.';
  const c=f.ink;
  if(c&&(!c.result||c.result.year>=w.year||protectedUntil(c)>=w.year))return 'Двор ещё занят прошлым делом.';
  if(!(p.gauges.demonPower>=15))return 'Нужно 15 демонической энергии.';
  if(proposal==='pledge'&&!(p.gauges.authority>=10))return 'Для поручительства нужно 10 авторитета.';
  return '';
}
function log(w:World,f:Faction,c:InkCase,step:Decision|'petition',text:string){
  const line='№'+c.sides.join(' и №')+' · '+text;
  w.history.push({year:w.year,type:'Дипломатия',title,text:line,people:[],
    ink:{court:c.court,year:c.year,sides:[...c.sides],broker:c.broker,step}});
  if(w.history.length>4000)w.history.splice(0,1500);
  for(const id of [f.id,...c.sides])w.factions.get(id)!.history.push(w.year+' · '+title+' · '+line);
  return line;
}
export function requestPeace(w:World,p:Person,id:number,left:number,right:number,year:number,proposal:string){
  const f=w.factions.get(id),a=w.factions.get(left),b=w.factions.get(right);
  if(!f||!a||!b||w.year!==year||proposal!=='pledge'&&proposal!=='open')return 'Предложение устарело.';
  const denied=gate(w,p,f,a,b,proposal);
  if(denied)return denied;
  const c=f.ink=petition(w,f,p,a,b,proposal);
  p.gauges.demonPower-=15;
  if(proposal==='pledge')p.gauges.authority-=10;
  else p.stats.suspicion=clamp(p.stats.suspicion+9);
  return noteLife(w,p,log(w,f,c,'petition','Заседание назначено на '+(w.year+1)+' г.'));
}

// Досрочный мир закрывает старое обращение, даже если в том же году вспыхнет новая война.
export function peaceByOtherMeans(w:World,a:Faction,b:Faction){
  const f=hall(w),c=f?.ink;
  if(!f||!c||c.result||!pair(c,a.id,b.id))return;
  c.result={year:w.year,kind:'withdrawn'};
  log(w,f,c,'withdrawn','Стороны уже примирились. Слушание снято.');
}
export function tickInk(w:World,lines:string[],makePeace:(w:World,a:Faction,b:Faction)=>void){
  const f=hall(w),c=f?.ink;
  if(!f||!c||c.result||w.year!==c.year+1)return;
  const a=w.factions.get(c.sides[0])!,b=w.factions.get(c.sides[1])!;
  if(!both(a,b)){peaceByOtherMeans(w,a,b);return;}
  const ballots=votes(w,c);
  const approved=ballots.every(s=>s.score>=threshold);
  const kind=approved?'approved':'refused';
  c.result={kind,year:w.year,votes:ballots};
  const p=w.people.get(c.broker)!;
  if(approved){
    makePeace(w,a,b);
    f.rep=clamp(f.rep+6);
    if(p.died==null){
      p.gauges.authority=clamp((p.gauges.authority??0)+14);
      p.rep.politics=clamp(p.rep.politics+9);
    }
  }else if(p.died==null)p.gauges.authority=clamp((p.gauges.authority??0)-4);
  const text=log(w,f,c,kind,approved?'Мир заключён. Походы запрещены до конца '+protectedUntil(c)+' г.':
    'Стороны не смогли договориться.');
  if(p.died==null)noteLife(w,p,text);
  lines.push(text);
}

function detail(w:World,c:InkCase){
  const until=protectedUntil(c),r=c.result;
  const desc=!r?'Заседание в '+(c.year+1)+' г.':r.kind==='withdrawn'?'Стороны примирились сами.':
    r.kind==='refused'?'Двор отклонил обращение.':(until>=w.year?'Мир защищён до конца '+until+' г.':'Охранный срок истёк в '+until+' г.');
  const scores=r?.votes?.map(v=>v.score).join(' / ');
  return '<p>'+c.year+' г. · №'+c.sides.join(' и №')+' · '+desc+(scores?' Поддержка · '+scores+'.':'')+'</p>';
}
export function peaceNotice(w:World){
  const c=hall(w)?.ink;
  if(!c||c.result&&c.result.year<w.year&&protectedUntil(c)<w.year)return '';
  return '<div class="box" data-ink-notice><div class="boxtitle">'+title+'</div>'+detail(w,c)+'</div>';
}
export function inkPanel(w:World,p:Person){
  const f=hall(w);
  if(p.race!=='demon'||!f)return '';
  const c=f.ink;
  let content=c?detail(w,c):'';
  if(!c||c.result&&c.result.year<w.year&&protectedUntil(c)<w.year){
    const wars:string[]=[];
    for(const a of w.factions.values())for(const id of a.atWarWith){
      const b=w.factions.get(id);
      if(!b||a.id>=b.id||excluded(a,b)||!both(a,b)||[a.id,b.id].includes(p.factionId??-1))continue;
      const option=(proposal:Proposal,label:string)=>{
        const denied=gate(w,p,f,a,b,proposal);
        const estimate=votes(w,petition(w,f,p,a,b,proposal));
        return '<button data-ink="'+proposal+'" data-year="'+w.year+'" data-sides="'+a.id+','+b.id+'" data-court="'+f.id+'"'+
          (denied?' disabled':'')+'>'+label+'<small>'+esc(denied||'Поддержка · '+estimate.map(x=>x.score).join(' / '))+'</small></button>';
      };
      wars.push('<div class="ink-vote"><b>'+esc(a.name)+' №'+a.id+' и '+esc(b.name)+' №'+b.id+'</b>'+
        option('pledge','Дать поручительство · −10 авторитета')+option('open','Открытое обращение · +9 подозрений')+'</div>');
    }
    content+='<p>С 18 лет в Подземном королевстве можно предложить мир двум чужим фракциям. Двор Бездны должен оставаться посредником.</p>'+
      (wars.length?'<p>Цена · 15 демонической энергии. На следующий год нужна поддержка не ниже 50 у каждой стороны. Важны сила фракций, характер и доверие глав. При открытом обращении доверие весит вдвое больше.</p>'+
      '<p class="mini">Стороны отзовут походы друг против друга и сохранят мир три года. Награда · авторитет +14 и политика +9. При отказе авторитет −4. Если стороны примирятся сами, обращение закроется без награды.</p>'+wars.join(''):
      '<p class="mini">Сейчас нет подходящих войн. Открытые конфликты видны в списке фракций.</p>');
  }
  return '<details class="box" id="ink-court"><summary>'+title+'</summary>'+content+'</details>';
}

export function validateInk(w:World){
  const fail=()=>{throw Error('Повреждены сведения о перемирии');};
  function validSeat(s:Seat,y:number){
    const p=s&&s.leader!=null?w.people.get(s.leader):null;
    return !!s&&Number.isInteger(s.voice)&&Math.abs(s.voice)<=26&&
      (s.leader===null?s.voice===0:!!p&&p.born<=y&&(p.died??Infinity)>=y);
  }
  for(const f of w.factions.values()){
    const c=f.ink;
    if(c===undefined)continue;
    if(!c||c.court!==f.id||f.key!=='infernal'||!Array.isArray(c.sides)||c.sides.length!==2||
      !Number.isSafeInteger(c.year)||c.year>w.year||!Number.isInteger(c.standing)||c.standing<31||c.standing>88||
      c.proposal!=='pledge'&&c.proposal!=='open'||!Array.isArray(c.seats)||c.seats.length!==2||
      !c.seats.every(s=>validSeat(s,c.year)))return fail();
    const [a,b]=c.sides.map(id=>w.factions.get(id)),broker=w.people.get(c.broker);
    if(!a||!b||excluded(a,b)||!broker||broker.race!=='demon'||c.year<broker.born+18||c.year>(broker.died??Infinity))return fail();
    const r=c.result;
    if(r===undefined){
      if(c.year!==w.year||!both(a,b))return fail();
      continue;
    }
    if(!r||!Number.isSafeInteger(r.year)||r.year<c.year||r.year>w.year||r.year>c.year+1)return fail();
    if(r.kind==='withdrawn'){
      if(r.votes!==undefined)return fail();
      continue;
    }
    if(r.kind!=='approved'&&r.kind!=='refused'||r.year!==c.year+1||!Array.isArray(r.votes)||r.votes.length!==2||
      !r.votes.every(s=>validSeat(s,r.year)&&Number.isFinite(s.score)&&s.score>=0&&s.score<=100)||
      (r.kind==='approved')!==r.votes.every(s=>s.score>=threshold)||protectedUntil(c)>=w.year&&both(a,b))return fail();
  }
}
