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
    const n=noteOf(p);if(n)tickNote(w,n,lines);
    const hand=p.nature?.folio?.secondHand;
    if(hand&&b&&n)tickHand(w,n,hand,b,lines);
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
    if(b)html+=noteCard(w,p,b,q);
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
    const n=noteOf(p);
    const h=p.nature?.folio?.secondHand;
    if(n&&(h?(q.id===n.child||q.id===n.parent&&h.invite)&&(!h.end||h.end.year===w.year):mayStart(w,q,n)))
      dates.push({title:secondTitle,date:h?.end?.year??(h?h.year+Number(q.id!==n.parent||h.consent!==undefined):w.year),
       selector:'#folio-note-'+p.id,detail:h?handText(h,b!):'Вернуться к семейной записи'});
    if(b&&(readers(w,p,q,b).length||n&&(n.parent===q.id||n.child===q.id&&n.year<w.year)&&(!n.end||n.end.year===w.year)))
      dates.push({title:noteTitle,date:n?.end?.year??(n?n.year+1:w.year),selector:'#folio-note-'+p.id,detail:n?noteResult(n):'Оставить запись для ребёнка'});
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
  const bad=()=>{throw Error('Повреждена тёплая закладка');};
  validateNote(w,p,b,bad);validateHand(w,p,noteOf(p),b,bad);
  if(b===undefined)return;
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


const noteTitle='Поля семейной книги';
const scenes={
 leaf:'В доме пахло мятой. Даже зимой мы ставили чашку у окна для того, кто шёл домой.',
 map:'На старой карте тропинка обходит все лужи. Когда мы были маленькими, мы сами рисовали дождь.',
 wind:'На окне крутилась бумажная вертушка. По вечерам мы загадывали, в какую сторону она повернётся.'
};
const answers={
 reply:'Между строк появилась приписка «А я помню продолжение».',
 seal:'Запись сложили вчетверо и спрятали в переплёт.',
 lost:'Страница осталась без читателя.',pass:'Год прошёл. Поля остались пустыми.'
};
type Answer=keyof typeof answers;
export type FamilyNote={
 owner:number;sent:number;parent:number;child:number;year:number;
 end?:{kind:Answer;year:number;auto:boolean;gain:number};
};
const noteOf=(p:Person)=>p.nature?.folio?.familyNote;
function readers(w:World,p:Person,x:Person,b:Bookmark){
 if(!eligible(w,x)||x.id!==b.target||b.end?.kind!=='keep'||w.year<=b.end.year||noteOf(p))return [];
 return x.children.flatMap(id=>{
  const k=w.people.get(id);
  return k&&k!==p&&k!==x&&k.died==null&&w.year-k.born>=14&&k.parents.includes(x.id)?[k]:[];
 });
}
function noteResult(n:FamilyNote){
 const e=n.end;if(!e)return 'Чтение в '+(n.year+1)+' г.';
 return answers[e.kind]+(e.gain?(e.kind==='reply'?' Доверие +':' Самоконтроль +')+Number(e.gain.toFixed(2))+'.':'');
}
function logNote(w:World,n:FamilyNote){
 const text=noteResult(n);
 w.history.push({year:w.year,type:'Семья',title:noteTitle,text,people:[n.parent,n.child],
   familyNote:{owner:n.owner,sent:n.sent,step:n.end?.kind??'write'}});
 return text;
}
function finishNote(w:World,n:FamilyNote,k:Person,kind:Answer,auto:boolean){
 let gain=0;
 if(kind==='reply'){
  const r=getRel(k,n.parent);
  if(r?.met){gain=clamp(100-r.trust,0,8);r.trust+=gain}
 }else if(kind==='seal'){
  gain=clamp(100-k.stats.selfControl,0,5);k.stats.selfControl+=gain;
 }
 n.end={year:w.year,kind,auto,gain};
 if(kind==='reply'||kind==='seal')k.memories.push(w.year+' · '+answers[kind]);
 return logNote(w,n);
}
export function familyChoice(w:World,x:Person,owner:number,sent:number,year:number,child:number,act:string){
 const p=w.people.get(owner),b=p&&letter(p),no='Страница сейчас недоступна.';
 if(!p||!b||!eligible(w,x)||sent!==b.year||year!==w.year)return no;
 const n=noteOf(p);
 if(n&&child===n.child&&['join','decline','invite','solo'].includes(act))return handAction(w,p,b,n,x,act);
 if(act==='write'&&readers(w,p,x,b).some(k=>k.id===child)){
  const row={owner,sent,year,child,parent:x.id};
  p.nature!.folio!.familyNote=row;
  return logNote(w,row);
 }
 if(!n||n.end||child!==n.child||child!==x.id||year!==n.year+1||!['reply','seal'].includes(act))return no;
 return finishNote(w,n,x,act as Answer,false);
}
function tickNote(w:World,n:FamilyNote,lines:string[]){
 if(n.end||w.year<=n.year)return;
 const k=w.people.get(n.child)!;
 if(w.year===n.year+1&&k.died==null&&w.playerId===k.id){
  lines.push(noteTitle+' · До конца года можно ответить на запись.');return;
 }
 const r=getRel(k,n.parent);
 const kind=k.died!=null?'lost':w.year>n.year+1?'pass':r?.met&&r.trust-r.grudge>=45?'reply':'seal';
 const text=finishNote(w,n,k,kind,true);
 if(w.playerId===n.parent||w.playerId===n.child)lines.push(noteTitle+' · '+text);
}
function noteCard(w:World,p:Person,b:Bookmark,x:Person){
 const n=noteOf(p),kids=readers(w,p,x,b);
 if(n&&x.id===n.child&&w.year<=n.year)return '';
 if(!kids.length&&(!n||x.id!==n.parent&&x.id!==n.child))return '';
 const button=(act:string,id:number,label:string)=>'<button data-folio-act="'+act+'" data-owner="'+p.id+'" data-sent="'+b.year+'" data-year="'+w.year+'" data-child="'+id+'">'+label+'</button>';
 let body='<p>'+scenes[b.gift]+'</p>';
 if(!n){
  body+='<small>Оставь один рассказ для своего ребёнка от 14 лет. Через год он сможет прочесть его даже в другой земле.</small>'+
   kids.map(k=>button('write',k.id,'Передать ребёнку №'+k.id)).join('');
 }else{
  body+='<p>'+noteResult(n)+'</p>';
  if(!n.end&&x.id===n.child&&w.year===n.year+1&&eligible(w,x)){
   body+=button('reply',x.id,'Дополнить рассказ · до +8 доверия к родителю')+
     button('seal',x.id,'Сберечь тайну · до +5 самоконтроля');
  }
 }
 if(n)body=handView(w,p,b,n,x)+body;
 return '<details id="folio-note-'+p.id+'" class="box bookmark-mail"><summary>'+noteTitle+' · '+b.year+' г.</summary>'+body+'</details>';
}
function validateNote(w:World,p:Person,b:Bookmark|undefined,bad:()=>never){
 const n=noteOf(p);if(n===undefined)return;
 const k=w.people.get(n?.child),q=w.people.get(n?.parent);
 if(!n||!b||b.end?.kind!=='keep'||!k||!q||n.owner!==p.id||n.sent!==b.year||n.parent!==b.target||
    k===p||k===q||!k.parents.includes(q.id)||!q.children.includes(k.id)||!Number.isSafeInteger(n.year)||
    n.year<=b.end.year||n.year<k.born+14||n.year>Math.min(w.year,k.died??Infinity,q.died??Infinity))return bad();
 const e=n.end;
 if(e===undefined){if(w.year>n.year+1)return bad();return;}
 if(!e||!Object.keys(answers).includes(e.kind)||typeof e.auto!=='boolean'||!Number.isFinite(e.gain)||e.gain<0||
    e.gain>(e.kind==='reply'?8:e.kind==='seal'?5:0)||e.year>w.year||!Number.isInteger(e.year)||
    e.year<n.year+1||e.year>n.year+2||e.kind==='pass'&&e.year!==n.year+2||
    (e.kind==='reply'||e.kind==='seal')&&e.year!==n.year+1||
    (e.kind==='lost'?(k.died??Infinity)>e.year:(k.died??Infinity)<e.year))return bad();
}


const secondTitle='Второй почерк';
const projects={
 leaf:{name:'Высадить мяту у окна',stat:'Устойчивость',line:'Каждый лист напомнил о доме. Стало легче дышать.',max:6},
 map:{name:'Отметить обходы на карте',stat:'Опасность',line:'Путники обошли обвал по старым меткам.',max:4},
 wind:{name:'Собрать вертушку',stat:'Настроение',line:'Колесо из бумаги закрутилось на первом ветру.',max:10}
};
const meeting={
 solo:'Работа закончена в одиночку.',both:'Рядом с твоими строками появился знакомый почерк.',
 apart:'Родитель не смог приехать. Пришлось закончить работу самостоятельно.',declined:'Родитель не принял приглашение. Работа закончена самостоятельно.',
 memory:'На полях остался один почерк. Работа посвящена памяти родителя.',
 away:'Дорога к месту встречи оказалась закрыта. Замысел остался на бумаге.',
 loss:'Строка оборвалась на полуслове.'
};
type Meeting=keyof typeof meeting;
export type Hand={year:number;region:string;invite:boolean;consent?:boolean;end?:{kind:Meeting;year:number;gain:number}};
function mayStart(w:World,k:Person,n:FamilyNote){
 return k.id===n.child&&k.died==null&&n.end&&['reply','seal'].includes(n.end.kind)&&w.year>n.end.year&&w.year-k.born>=16;
}
function free(w:World,k:Person){return k.died==null&&(k.jailedUntil??0)<=w.year}
function handText(h:Hand,b:Bookmark){
 const e=h.end,m=projects[b.gift];
 if(!e)return m.name+' · итог в '+(h.year+1)+' г.'+(h.invite?(h.consent==null?' Приглашение отправлено.':h.consent?' Приглашение принято.':' Приглашение отклонено.'):'');
 return meeting[e.kind]+(['away','loss'].includes(e.kind)?'':' '+m.line+' '+m.stat+(b.gift==='map'?' −':' +')+Number(e.gain.toFixed(2))+'.');
}
function handLog(w:World,n:FamilyNote,h:Hand,b:Bookmark){
 const text=handText(h,b);
 w.history.push({year:w.year,type:'Семья',title:secondTitle,text,people:h.invite?[n.child,n.parent]:[n.child],
  familyNote:{owner:n.owner,sent:n.sent,step:h.end?'done':'begin'}});
 return text;
}
function handAction(w:World,p:Person,b:Bookmark,n:FamilyNote,x:Person,act:string){
 const book=p.nature!.folio!,h=book.secondHand,q=w.people.get(n.parent)!;
 const no='Сейчас это невозможно.';
 if(!free(w,x))return no;
 if(h){
  if(x!==q||!h.invite||h.year!==w.year||h.end||h.consent!==undefined||!['join','decline'].includes(act))return no;
  h.consent=act==='join';return handText(h,b);
 }
 if(!mayStart(w,x,n)||x.needs.energy<6||!['solo','invite'].includes(act)||
   act==='invite'&&(n.end!.kind!=='reply'||q.died!=null))return no;
 x.needs.energy-=6;
 book.secondHand={region:x.location,year:w.year,invite:act==='invite'};
 return handLog(w,n,book.secondHand,b);
}
function tickHand(w:World,n:FamilyNote,h:Hand,b:Bookmark,lines:string[]){
 if(h.end||w.year!==h.year+1)return;
 const x=w.people.get(n.child)!,q=w.people.get(n.parent)!,r=getRel(q,x.id);
 const agree=h.consent??(w.playerId!==q.id&&!!r?.met&&r.trust-r.grudge>=40);
 const kind:Meeting=x.died!=null?'loss':!free(w,x)||x.location!==h.region?'away':!h.invite?'solo':
   q.died!=null?'memory':!agree?'declined':!free(w,q)||q.location!==h.region?'apart':'both';
 let gain=0;
 if(kind!=='loss'&&kind!=='away'){
  const power=projects[b.gift].max+(kind==='both'?3:0);
  if(b.gift==='map'){
   const site=w.regions.find(a=>a.id===h.region)!;
   gain=clamp(site.danger,0,power);site.danger-=gain;
  }else if(b.gift==='leaf'){
   gain=clamp(100-x.stats.stability,0,power);x.stats.stability+=gain;
  }else{
   gain=clamp(100-x.needs.mood,0,power);x.needs.mood+=gain;
  }
 }
 h.end={year:w.year,kind,gain};
 const text=handLog(w,n,h,b);
 for(const a of h.invite?[x,q]:[x])if(a.died==null){
   a.memories.push(w.year+' · '+meeting[kind]);if(a.id===w.playerId)lines.push(secondTitle+' · '+text);
 }
}
function handView(w:World,p:Person,b:Bookmark,n:FamilyNote,x:Person){
 const h=p.nature!.folio!.secondHand,q=w.people.get(n.parent)!,m=projects[b.gift];
 if(h?x.id!==n.child&&(!h.invite||x!==q):!mayStart(w,x,n))return '';
 const button=(act:string,label:string)=>'<button data-folio-act="'+act+'" data-owner="'+p.id+'" data-sent="'+b.year+'" data-year="'+w.year+'" data-child="'+n.child+'">'+label+'</button>';
 let body='<article><b>'+secondTitle+'</b>';
 if(!h){
  body+='<p>'+m.name+' · '+m.stat+(b.gift==='map'?' −':' +')+m.max+'. Потрать 6 энергии и останься в этом регионе до следующего года.</p>';
  const together=n.end!.kind==='reply'&&q.died==null;
  if(together)body+='<small>Если родитель согласится и будет рядом через год, эффект усилится на 3.</small>';
  if(eligible(w,x)&&free(w,x)&&x.needs.energy>=6)body+=button('solo','Начать самостоятельно')+(together?button('invite','Пригласить родителя'):'');
  else body+='<small>Нужны свобода, 6 энергии и завершённые дела.</small>';
 }else{
  body+='<p>'+esc(w.regions.find(r=>r.id===h.region)!.name)+' · '+handText(h,b)+'</p>';
  if(x===q&&h.consent===undefined&&!h.end&&eligible(w,x)&&free(w,x))body+=button('join','Принять приглашение')+button('decline','Отказаться');
 }
 return body+'</article>';
}
function validateHand(w:World,p:Person,n:FamilyNote|undefined,b:Bookmark|undefined,bad:()=>never){
 const h=p.nature?.folio?.secondHand;if(h===undefined)return;
 const x=n&&w.people.get(n.child),q=n&&w.people.get(n.parent);
 if(!h||!n||!b||!x||!q||!n.end||!['reply','seal'].includes(n.end.kind)||!Number.isSafeInteger(h.year)||
    h.year<=n.end.year||h.year<x.born+16||h.year>Math.min(w.year,x.died??Infinity)||!w.regions.some(a=>a.id===h.region)||
    typeof h.invite!=='boolean'||h.invite&&(n.end.kind!=='reply'||h.year>(q.died??Infinity))||
    h.consent!==undefined&&(!h.invite||typeof h.consent!=='boolean'))return bad();
 const e=h.end;
 if(w.year===h.year){if(e!==undefined)return bad();return;}
 if(!e||!Object.keys(meeting).includes(e.kind)||e.year!==h.year+1||!Number.isFinite(e.gain)||e.gain<0||
    e.gain>(['loss','away'].includes(e.kind)?0:projects[b.gift].max+(e.kind==='both'?3:0))||
    !['loss','away'].includes(e.kind)&&h.invite===(e.kind==='solo')||
    e.kind==='both'&&h.consent===false||e.kind==='memory'&&(q.died??Infinity)>e.year)return bad();
}
