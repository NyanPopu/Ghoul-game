import type {World,Person} from './types';
import {getRel} from './model';
import {relatives} from './family';
import {clamp} from './core';
import {esc} from './journal';

const title='Тёплая закладка';
const gifts={
  leaf:{name:'лист мяты',line:'Сухой лист пахнет летней кухней. Под ладонью оттаивает край страницы.',label:'здоровье',max:8},
  map:{name:'карта',line:'Карандашная тропа обходит каждую лужу во дворе, где ты помнишь первый дождь.',label:'интеллект',max:7},
  wind:{name:'вертушка',line:'Бумажная вертушка крутится даже при закрытом окне. Так и тянет выйти за порог.',label:'энергия',max:16}
};
type Gift=keyof typeof gifts;
type Reply='keep'|'return'|'fade'|'loss';
export type Bookmark={
  year:number;target:number;gift:Gift;
  end?:{kind:Reply;auto:boolean;year:number;gain:number};
};
function giftOf(p:Person):Gift{
  const t=p.nature?.familiar?.trait;
  return t==='Заботливый'?'leaf':t==='Любопытный'?'map':'wind';
}
const letter=(p:Person)=>p.nature?.folio?.bookmark;
const eligible=(w:World,p:Person)=>p.id===w.playerId&&p.died==null&&w.people.get(p.id)===p&&!w.pending;
function ready(w:World,p:Person){
  const n=p.nature,b=n?.folio;
  return p.race==='witch'&&p.died==null&&!!n?.familiar&&b?.rite?.id==='candle'&&b.rite.year===w.year&&!b.bookmark;
}
function relativesFor(w:World,p:Person){
  return [...relatives(w,p).values()].map(r=>r.person).filter(q=>p!==q&&q.died==null&&w.year-q.born>=14&&
    getRel(p,q.id)?.met&&getRel(q,p.id)?.met);
}
export function canDedicate(w:World,p:Person){
  return !letter(p)&&p.needs.energy>=6&&relativesFor(w,p).length>0;
}
function gate(w:World,p:Person){
  if(!eligible(w,p)||!ready(w,p)||(p.jailedUntil??-Infinity)>w.year)return 'Сейчас отправить закладку нельзя.';
  if(p.nature!.familiar!.bond<30)return 'Нужна связь с фамильяром от 30.';
  if(p.needs.energy<6)return 'Нужно 6 энергии.';
  return '';
}
function write(w:World,p:Person,b:Bookmark,text:string){
  w.history.push({year:w.year,type:'Семейная память',title,text,people:[p.id,b.target],
    bookmark:{owner:p.id,target:b.target,sent:b.year,step:b.end?.kind??'sent'}});
}
export function sendBookmark(w:World,p:Person,year:number,id:number){
  if(year!==w.year)return 'Воск уже остыл.';
  const denied=gate(w,p);
  if(denied)return denied;
  const target=relativesFor(w,p).find(q=>q.id===id);
  if(!target)return 'Этот адресат недоступен.';
  const b:Bookmark={year,target:target.id,gift:giftOf(p)};
  p.nature!.folio!.bookmark=b;
  p.needs.energy-=6;
  const text='В конверте лежит '+gifts[b.gift].name+'. Доставка в '+(w.year+1)+' г.';
  write(w,p,b,text);
  return text;
}
function outcome(b:Bookmark){
  const e=b.end!;
  if(e.kind==='loss')return 'Письмо пришло в опустевший дом. Раскрыть его уже некому.';
  if(e.kind==='fade')return 'Чернила побледнели. В книге остался пустой конверт.';
  if(e.kind==='return')return 'Закладка вернулась с короткой запиской «Побереги силы».'+(e.gain?' Связь с отправителем стала крепче.':'');
  return 'Закладку оставили в книге. Бонус за подарок · '+gifts[b.gift].label+' +'+Number(e.gain.toFixed(2))+'.';
}
function finish(w:World,p:Person,q:Person,b:Bookmark,kind:Reply,auto:boolean){
  let gain=0;
  if(kind==='keep'){
    const gift=gifts[b.gift];
    const value=b.gift==='wind'?q.needs.energy:b.gift==='leaf'?q.stats.health:q.stats.intelligence;
    gain=clamp(100-value,0,gift.max);
    if(b.gift==='wind')q.needs.energy+=gain;
    else if(b.gift==='leaf')q.stats.health+=gain;
    else q.stats.intelligence+=gain;
  }
  if(kind==='return'&&p.died==null){
    const rel=getRel(p,q.id);
    if(rel?.met){gain=clamp(100-rel.trust,0,8);rel.trust+=gain;}
  }
  b.end={kind,year:w.year,gain,auto};
  const text=outcome(b);
  write(w,p,b,text);
  return text;
}
function choose(w:World,q:Person,b:Bookmark){
  return eligible(w,q)&&q.id===b.target&&!b.end&&w.year===b.year+1;
}
export function receiveBookmark(w:World,q:Person,owner:number,year:number,action:string){
  const p=w.people.get(owner),b=p&&letter(p);
  if(!p||!b||b.year!==year||!choose(w,q,b)||(action!=='keep'&&action!=='return'))return 'Письмо недоступно.';
  return finish(w,p,q,b,action,false);
}
export function tickBookmarks(w:World,lines:string[]=[]){
  for(const p of w.people.values()){
    const b=letter(p);
    if(!b||b.end||w.year<=b.year||w.year>b.year+2)continue;
    const q=w.people.get(b.target)!;
    const expired=w.year===b.year+2;
    if(q.died==null&&!expired&&w.playerId===q.id){
      const message=title+' · В «Активностях» до конца года можно открыть конверт.';
      if(!lines.includes(message))lines.push(message);
      continue;
    }
    const link=getRel(q,p.id);
    const keep=link?.met&&link.trust-link.grudge+(q.traits.includes('curious')?10:0)>=45;
    const kind=q.died!=null?'loss':expired?'fade':keep?'keep':'return';
    const text=finish(w,p,q,b,kind,kind==='keep'||kind==='return');
    if(q.id===w.playerId||p.id===w.playerId)lines.push(title+' · '+text);
  }
}
function status(b:Bookmark){
  return b.end?'<b>'+b.end.year+' г. · '+(b.end.auto?'Решение близкого':'Итог')+'</b><p>'+esc(outcome(b))+'</p>':
    '<p>Ответ до конца '+(b.year+1)+' г.</p>';
}
export function bookmarkPage(w:World,p:Person){
  const b=letter(p);
  if(!b&&!ready(w,p))return '';
  const frame='<section class="folio-study" id="bookmark-send"><b>'+title+'</b>';
  if(b)return frame+'<p>Письмо '+b.year+' г. · №'+b.target+' · '+gifts[b.gift].name+'</p>'+status(b)+'</section>';
  const list=relativesFor(w,p);
  const reason=gate(w,p)||(!list.length?'Нужен знакомый родственник с 14 лет.':'');
  const g=gifts[giftOf(p)];
  return frame+'<p>Пока воск мягкий, можно вложить в письмо '+g.name+'. Если адресат примет подарок, его '+g.label+' вырастет на '+g.max+' в пределах шкалы.</p>'+
    '<small>Раз в жизни. Фамильяр найдёт близкого даже после переезда. В следующем году он не даст тебе обычный бонус.</small>'+
    (reason?'<small>'+esc(reason)+'</small>':'<label>Кому отправить<select id="bookmark-target">'+
      list.map(q=>'<option value="'+q.id+'">'+esc(q.name+' '+q.surname)+' №'+q.id+'</option>').join('')+
      '</select></label><button data-bookmark-send="'+w.year+'">Отправить с фамильяром · −6 энергии</button>')+'</section>';
}
export function bookmarkInbox(w:World,q:Person){
  if(q.id!==w.playerId||q.died!=null)return '';
  let html='';
  for(const p of w.people.values()){
    const b=letter(p);
    if(!b||b.target!==q.id||w.year<=b.year)continue;
    const g=gifts[b.gift];
    const button=(act:string,label:string)=>'<button data-bookmark-reply="'+act+'" data-sender="'+p.id+'" data-year="'+b.year+'">'+label+'</button>';
    html+='<details class="box bookmark-mail" data-bookmark-from="'+p.id+'"'+(b.end?'':' open')+'><summary>'+title+' · '+b.year+' г.</summary>'+
      '<p>'+g.line+'</p>'+(choose(w,q,b)?'<small>До конца года. Без ответа чернила поблекнут.</small>'+
        button('keep','Оставить · '+g.label+' +'+g.max)+button('return',p.died==null?'Вернуть с запиской · доверие отправителя +8':'Вернуть в семейный архив'):
        status(b))+'</details>';
  }
  return html;
}
export function bookmarkDates(w:World,q:Person){
  const dates:{title:string;selector:string;detail:string;date:number}[]=[];
  if(ready(w,q))dates.push({title,selector:'#bookmark-send',date:w.year,detail:'Отправить, пока воск не остыл'});
  for(const p of w.people.values()){
    const b=letter(p);
    if(!b||b.end&&b.end.year!==w.year)continue;
    if(q===p)dates.push({title,selector:'#bookmark-send',date:b.end?.year??Math.max(w.year,b.year+1),
      detail:b.end?'Прочитать итог':'Дождаться ответа близкого'});
    if(b.target===q.id&&w.year>b.year)dates.push({title,selector:'[data-bookmark-from="'+p.id+'"]',date:w.year,
      detail:b.end?'Что осталось в конверте':'Открыть письмо до конца года'});
  }
  return dates;
}
export function validateBookmark(w:World,p:Person){
  const b=letter(p);
  if(b===undefined)return;
  const bad=()=>{throw Error('Повреждена тёплая закладка');};
  const book=p.nature!.folio!,r=book.rite,q=b&&w.people.get(b.target);
  if(!q||q===p||!p.nature?.familiar||p.race!=='witch'||b.gift!==giftOf(p)||
     !Number.isSafeInteger(b.year)||b.year<Math.max(p.born+16,q.born+14)||b.year>Math.min(w.year,p.died??Infinity,q.died??Infinity)||
     !r||r.year<b.year||r.year===b.year&&r.id!=='candle'||![8,9].every(i=>book.pages.some(x=>x.school===i&&x.year<=b.year)))return bad();
  const e=b.end;
  if(e===undefined){if(w.year>b.year+1)return bad();return;}
  if(!e||!Number.isSafeInteger(e.year)||e.year>w.year||typeof e.auto!=='boolean'||!Number.isFinite(e.gain)||e.gain<0||
    !['keep','return','fade','loss'].includes(e.kind)||e.year<b.year+1||e.year>b.year+2||
    (e.kind==='loss'?(q.died??Infinity)>e.year:(q.died??Infinity)<e.year))return bad();
  if(e.kind==='loss'||e.kind==='fade'){
    if(e.auto||e.gain!==0||e.kind==='fade'&&e.year!==b.year+2)return bad();
  }else if(e.year!==b.year+1||e.gain>(e.kind==='keep'?gifts[b.gift].max:8))return bad();
}
