import type {World,Person,Faction} from './types';
import {clamp} from './core';
import {seat,type InkCase} from './inkCourt';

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
    if(!involved(p,r))continue;
    body+='<article><b>Дело '+r.opened+' г. · №'+r.sides.join(' и №')+'</b><p>'+(r.manner==='public'?'Список для семей. ':'Письма под печатью. ')+
      (r.end?story(r.end.marks)+' Голоса в '+r.end.year+' г. · '+r.end.marks.map(m=>m.score).join(' / '):'Ответ в '+(r.opened+3)+' г.')+'</p></article>';
  }
  return body?'<details id="ink-margin" class="box second-voice"><summary>'+title+'</summary>'+body+'</details>':'';
}
export function validateMargins(w:World){
  const bad=()=>{throw Error('Повреждены письма при перемирии');};
  for(const f of w.factions.values()){
    const rows=f.margins;
    if(rows===undefined)continue;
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
  }
}
