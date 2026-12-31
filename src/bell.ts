import {clamp} from './core';
import {getRel} from './model';
import {witnessCandidates} from './witness';
import {esc} from './journal';
import {noteLife} from './life';
import type {World,Region,Person} from './types';
import type {Mountain} from './mountain';

type Answer='watch'|'gather'|'decline'|'missed'|'gone';
type End='rang'|'moved'|'locked'|'lost';
export type Bell={
  keeper:number;
  trust:number;
  asked?:number;
  reply?:{year:number;answer:Answer};
  end?:{year:number;outcome:End};
};
const answers:Record<Answer,string>={
  watch:'Обещана ночная вахта. В день открытия стража получит сигнал и защита вырастет на 14.',
  gather:'Обещан общий сбор. К открытию приедут мастера. Население +12, достаток +5.',
  decline:'Звонарь отказался. Колокол останется тихим.',
  missed:'Срок ответа вышел. Колокол останется тихим.',
  gone:'Звонарь не смог принять просьбу.'
};
const endings:Record<End,string>={
  rang:'Колокол зазвонил в день открытия. Обещание исполнено, уважение горожан +8.',
  moved:'В день открытия звонарь был в отъезде.',
  locked:'В день открытия звонарь не смог выйти на свободу.',
  lost:'К открытию звонаря уже не было в живых.'
};
const promised=(bell:Bell)=>bell.reply?.answer==='watch'||bell.reply?.answer==='gather';
function candidates(w:World,p:Person){
  return witnessCandidates(w,p).filter(q=>q.ghostOf==null&&!w.regions.some(r=>r.mountain?.bell?.keeper===q.id));
}
function mayOffer(w:World,p:Person,r:Region,m:Mountain){
  return w.playerId===p.id&&w.people.get(p.id)===p&&p.died==null&&p.location===r.id&&
    (p.jailedUntil??-Infinity)<=w.year&&!w.pending&&!m.bell&&m.steps.length===1&&
    m.steps[0].actor===p.id&&m.steps[0].year===w.year;
}
export function inviteKeeper(w:World,p:Person,region:string,year:number,id:number){
  const r=w.regions.find(x=>x.id===region),m=r?.mountain;
  if(!r||!m||year!==w.year||!mayOffer(w,p,r,m))return 'Просьба уже недоступна.';
  const q=candidates(w,p).find(person=>person.id===id);
  if(!q||p.needs.energy<6)return 'Проверь, кто рядом, и запас энергии.';
  m.bell={keeper:q.id,trust:getRel(q,p.id)!.trust};
  p.needs.energy-=6;
  return noteLife(w,p,'Просьба передана. Ответ придёт в '+(w.year+1)+' г.');
}
function decide(q:Person,b:Bell):Answer{
  const courage=b.trust+(q.traits.some(t=>t==='loyal'||t==='kind')?15:0)-
    (q.traits.some(t=>t==='coward'||t==='paranoid')?20:0);
  if(courage<40)return 'decline';
  if(q.traits.includes('ambitious')||q.traits.includes('honest'))return 'gather';
  return courage>=65?'watch':'gather';
}
function record(w:World,r:Region,text:string){
  const title='Колокол · '+r.name;
  r.history.push(w.year+' · '+text);
  w.history.push({year:w.year,type:'События',title,text,people:[]});
}
function respond(w:World,r:Region,m:Mountain,q:Person,answer:Answer){
  const b=m.bell!,p=w.people.get(m.steps[0].actor)!;
  b.reply={year:w.year,answer};
  const text=answers[answer];
  if(promised(b)){
    const rel=getRel(p,q.id);
    if(p.died==null&&rel?.met)rel.trust=clamp(rel.trust+5);
  }
  if(q.died==null)q.memories.push(w.year+' · '+r.name+' · '+text);
  record(w,r,text);
  return text;
}
function absent(w:World,q:Person,r:Region):End|undefined{
  if(q.died!=null)return 'lost';
  if(q.location!==r.id)return 'moved';
  if((q.jailedUntil??-Infinity)>w.year)return 'locked';
}
// При переходе за адресата даём ровно один год для собственного ответа.
export function tickBells(w:World,lines:string[]){
  for(const r of w.regions){
    const m=r.mountain,b=m?.bell;
    if(!b||!m||b.reply||w.year!==m.steps[0].year+(b.asked==null?1:2))continue;
    const q=w.people.get(b.keeper)!;
    if(!absent(w,q,r)&&b.asked==null&&w.playerId===b.keeper){
      b.asked=w.year;
      lines.push('Колокол · в разделе «Мир» до конца года можно ответить на просьбу жителей.');
      continue;
    }
    const answer=absent(w,q,r)?'gone':b.asked!=null?'missed':decide(q,b);
    const msg=respond(w,r,m,q,answer);
    if(w.playerId===b.keeper||w.playerId===m.steps[0].actor)lines.push(msg);
  }
}
export function replyBell(w:World,q:Person,region:string,year:number,answer:string){
  const r=w.regions.find(x=>x.id===region),m=r?.mountain,b=m?.bell;
  if(!m||!r||!b||b.keeper!==q.id||w.playerId!==q.id||w.people.get(q.id)!==q||year!==w.year||
    b.reply||b.asked!==year||w.pending||absent(w,q,r)||
    (answer!=='watch'&&answer!=='gather'&&answer!=='decline'))return 'Ответ недоступен.';
  return respond(w,r,m,q,answer);
}
export function ring(w:World,r:Region){
  const m=r.mountain,b=m?.bell;
  if(!b||!m||!promised(b)||b.end||m.steps.length!==3||m.steps[2].year!==w.year)return '';
  const q=w.people.get(b.keeper)!;
  const outcome=absent(w,q,r)??'rang';
  b.end={year:w.year,outcome};
  if(outcome==='rang'){
    if(b.reply!.answer==='watch')r.guard=clamp((r.guard??0)+14);
    else{r.population+=12;r.wealth=clamp(r.wealth+5);}
    q.rep.people=clamp(q.rep.people+8);
  }
  const msg=endings[outcome];
  if(q.died==null)q.memories.push(w.year+' · '+r.name+' · '+msg);
  record(w,r,msg);
  return ' '+msg;
}

export function validateBells(w:World){
  const seen=new Set<number>();
  const fail=()=>{throw Error('Повреждена запись о колоколе');};
  for(const r of w.regions){
    const m=r.mountain;
    if(!m||m.bell===undefined)continue;
    const b=m.bell,q=b&&w.people.get(b.keeper),start=m.steps[0].year;
    if(!q||q.ghostOf!=null||b.keeper===m.steps[0].actor||q.born+18>start||(q.died??Infinity)<start||
      seen.has(q.id)||!Number.isFinite(b.trust)||b.trust<0||b.trust>100)return fail();
    seen.add(q.id);
    if(b.asked!==undefined&&(b.asked!==start+1||b.asked>w.year||(q.died??Infinity)<b.asked))return fail();
    const a=b.reply,finish=m.steps[2];
    if(a===undefined){
      if(b.end!==undefined||w.year!==(b.asked??start))return fail();
      continue;
    }
    if(!a||!Object.hasOwnProperty.call(answers,a.answer)||typeof a.answer!=='string'||
      a.year!==start+(a.answer==='missed'||(b.asked!=null&&a.answer==='gone')?2:1)||a.year>w.year||
      (a.answer==='missed'&&b.asked==null)||(a.answer!=='gone'&&(q.died??Infinity)<a.year))return fail();
    if(!promised(b)||!finish){
      if(b.end!==undefined)return fail();
    }else{
      const end=b.end;
      if(!end||typeof end.outcome!=='string'||!Object.hasOwnProperty.call(endings,end.outcome)||
        end.year!==finish.year||(end.outcome==='lost'?(q.died??Infinity)>end.year:(q.died??Infinity)<end.year))return fail();
    }
  }
}

function status(b:Bell,m:Mountain){
  if(!b.reply)return 'Просьба передана. '+(b.asked==null?'Ответ ожидается в '+(m.steps[0].year+1)+' г.':'До конца года ждём ответа.');
  return b.reply.year+' г. · '+answers[b.reply.answer]+(b.end?'<p>'+b.end.year+' г. · '+endings[b.end.outcome]+'</p>':'');
}
export function keeperPanel(w:World,p:Person,r:Region){
  const m=r.mountain;
  if(!m)return '';
  const open='<section class="bell-story"><b>Хранитель колокола</b>';
  if(m.bell)return open+'<p>'+status(m.bell,m)+'</p></section>';
  if(!mayOffer(w,p,r,m))return '';
  const pool=candidates(w,p);
  return open+'<p>В год первой главы можно пригласить взрослого знакомого. Нужно доверие к нему от 50. У каждого звонаря один колокол.</p>'+
    (pool.length?'<select id="keeper" aria-label="Кому поручить колокол">'+pool.map(q=>'<option value="'+q.id+'">'+esc(q.name+' '+q.surname)+' · №'+q.id+'</option>').join('')+
    '</select>'+(p.needs.energy<6?'<small>Нужно 6 энергии.</small>':'<button data-invite-keeper data-area="'+esc(r.id)+'" data-year="'+w.year+'">Передать просьбу · −6 энергии</button>'):'<small>Пока рядом нет подходящего жителя.</small>')+
    '<small>Ответ зависит от характера и доверия к тебе. Звонарю нужно быть здесь в год открытия.</small></section>';
}
export function bellInbox(w:World,p:Person){
  if(w.playerId!==p.id||p.died!=null)return '';
  const r=w.regions.find(d=>d.mountain?.bell?.keeper===p.id),m=r?.mountain,b=m?.bell;
  if(!r||!m||!b)return '';
  const prompt=!b.reply&&b.asked===w.year;
  const actions=prompt?(absent(w,p,r)||w.pending?'<p>Вернись в поселение на свободе и заверши событие до конца года.</p>':
    '<p>Жители просят позвонить в день открытия. Если не ответить до конца года, просьба утратит силу.</p>'+
    (['watch','gather','decline'] as const).map((key,i)=>'<button data-bell-answer="'+key+'" data-area="'+esc(r.id)+'" data-year="'+w.year+'">'+
      ['Держать вахту · защита +14','Созвать мастеров · жители +12, достаток +5','Отказаться'][i]+'</button>').join('')):'';
  return '<section id="bell-inbox" class="box bell-story"><b>Хранитель колокола · '+esc(r.name)+'</b><p>'+status(b,m)+'</p>'+actions+'</section>';
}
export function bindBell(root:HTMLElement,w:World,p:Person,done:(message:string)=>void){
  const invite=root.querySelector<HTMLButtonElement>('[data-invite-keeper]');
  if(invite)invite.addEventListener('click',()=>{
    const select=root.querySelector<HTMLSelectElement>('#keeper');
    if(select)done(inviteKeeper(w,p,invite.dataset.area!,Number(invite.dataset.year),Number(select.value)));
  });
  for(const btn of root.querySelectorAll<HTMLButtonElement>('[data-bell-answer]')){
    const {area,year,bellAnswer}=btn.dataset;
    btn.addEventListener('click',()=>done(replyBell(w,p,area!,Number(year),bellAnswer!)));
  }
}
