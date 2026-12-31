import type {World,Person,RaceId} from './types';
import {getRel,addRel} from './model';
import {clamp} from './core';
import {RACES} from './races';
import {esc} from './journal';

const signs:Record<RaceId,[string,string,number,string]>={
 human:['На обороте семейного портрета проступила карта с твоим почерком.','intelligence',6,'В старой описи нашёлся ключ к шифру.'],
 vampire:['На рассвете твоя тень осталась на пороге, хотя ты уже в доме.','sunResist',12,'На окнах появились занавеси с серебряной изнанкой.'],
 werewolf:['За запертой дверью слышно два сердца. Оба бьются у тебя в груди.','control',15,'Вместе вы нашли ритм дыхания, который успокаивает зверя.'],
 banshee:['Семейный колокол зазвонил без языка. Ты слышишь в нём чей-то голос.','voice',14,'В ответ на звон теперь можно спеть тихую ноту.'],
 wendigo:['На внутренней стороне двери вырос иней. Даже у огня тебя мучает голод.','hunger',-22,'Запах знакомого очага унял голод.'],
 demon:['На дверной раме появилась твоя подпись под пустым договором.','demonPower',18,'Вы сняли печать до того, как в договоре появились условия.'],
 witch:['Ключи сами сложились в руну, которую ты во сне рисуешь на ладони.','mastery',12,'Вы восстановили пропущенный штрих в родовом заклинании.'],
 siren:['В пустой раковине у двери плещется прилив в такт твоему голосу.','song',15,'Из двух голосов сложился напев, который слышен под водой.'],
 dragon:['После твоего прикосновения на ручке двери остался отпечаток чешуи.','scale',14,'Вы нашли способ укрепить чешую, пока она ещё мягкая.'],
 lich:['Доска у порога шепчет воспоминание, которое ты успел забыть.','mind',14,'Старая запись вернула в память потерянный день.'],
 kitsune:['На свежем снегу за тобой тянется цепочка лисьих следов.','wisdom',12,'В следах обнаружился узор тропы к святилищу.'],
 arachne:['Под твоими пальцами дверная нить отзывается на шаги за квартал.','vibration',14,'Вы научились узнавать знакомые шаги по дрожанию нити.'],
 fallen:['На пороге осталось перо. Одна половина отбрасывает тень, другая светится.','balance',14,'Половины пера удалось соединить, не погасив свет.'],
 ghost:['Ты проходишь сквозь дверь, а на дереве остаётся тепло твоей руки.','anchor',16,'Знакомое тепло помогает удержаться в мире живых.'],
 fairy:['Из каждой щели в пороге тянутся цветы, повторяющие твои движения.','nature',15,'Корни цветов нашли источник за домом.'],
 hybrid:['В зеркале у двери два отражения спорят, кому из них принадлежит твоё имя.','stabilityG',16,'Отражения впервые произнесли твоё имя в унисон.']
};
type Answer='open'|'study'|'hide';
type Result='guard'|'find'|'wait'|'apart'|'loss';
export type Threshold={kin:number;year:number;race:RaceId;answer:Answer;result?:Result;reply?:'offered'|'heard'|'declined'|'expired'};
const answers={open:'Довериться',study:'Изучить знак вместе',hide:'Попросить о тишине'};
const outcomes={guard:'Близкий человек сохранил тайну и отвёл подозрения.',find:'Поиски дали результат.',wait:'В семье пока не готовы об этом говорить.',apart:'Расстояние помешало продолжить поиски. Осталось письмо поддержки.',loss:'Разговор остался незавершённым. У порога теперь тихо.'};
function relatives(w:World,p:Person){
 const ids=new Set([...p.parents,...p.children,...p.spouseIds,...p.parents.flatMap(id=>w.people.get(id)?.children??[])]);
 return Array.from(ids,id=>w.people.get(id)).filter((q):q is Person=>!!q&&q!==p&&q.died==null&&q.location===p.location&&
  w.year-q.born>=14&&(q.jailedUntil??0)<=w.year&&!!getRel(p,q.id)?.met&&!!getRel(q,p.id)?.met);
}
function available(w:World,p:Person){
 return !p.threshold&&w.playerId===p.id&&w.people.get(p.id)===p&&p.died==null&&w.year-p.born>=12&&(p.jailedUntil??0)<=w.year;
}
function record(w:World,p:Person,q:Person,text:string){
 w.history.push({year:w.year,type:'Род',title:'Знак на пороге',text,people:[p.id,q.id]});
 for(const who of [p,q])if(who.died==null)who.bio.push({year:w.year,text:'Знак на пороге · '+text});
}
export function answerSign(w:World,p:Person,id:number,answer:string){
 if(!available(w,p)||w.pending||!Object.prototype.hasOwnProperty.call(answers,answer))return 'Разговор сейчас недоступен.';
 const q=relatives(w,p).find(r=>r.id===id);
 if(!q)return 'Сейчас вы не можете встретиться.';
 if(answer==='study'&&p.needs.energy<12)return 'Для поисков нужно 12 энергии.';
 if(answer==='open'&&(getRel(p,id)?.trust??0)<50)return 'Чтобы довериться, нужно 50 доверия.';
 const a=answer as Answer;
 p.threshold={kin:id,year:w.year,answer:a,race:p.race};
 if(a==='study'){p.needs.energy-=12;addRel(q,p,w.year,{respect:6});}
 if(a==='open'){getRel(q,p.id)!.confided=true;addRel(q,p,w.year,{trust:8});}
 if(a==='hide'){p.stats.suspicion=clamp(p.stats.suspicion-5);addRel(q,p,w.year,{trust:-3});}
 record(w,p,q,'Выбор · '+answers[a]+'.');
 return 'Разговор состоялся. Ответ придёт через год.';
}
function grantSign(p:Person,race:RaceId){
   const [,key,value]=signs[race];
   if(race==='human')p.stats.intelligence=clamp(p.stats.intelligence+value);
   else if(p.race===race)p.gauges[key]=clamp((p.gauges[key]??0)+value);
   else p.stats.stability=clamp(p.stats.stability+6);
}
const replies={offered:'Близкий человек просит поговорить наедине.',heard:'Разговор состоялся. Тайна осталась в семье.',declined:'Вы решили не расспрашивать друг друга.',expired:'Время для разговора прошло.'};
function canMeet(w:World,p:Person,q:Person){
 return p.died==null&&q.died==null&&p.location===q.location&&(p.jailedUntil??0)<=w.year&&(q.jailedUntil??0)<=w.year&&
  (getRel(q,p.id)?.trust??0)>=50&&getRel(p,q.id)?.met&&!getRel(p,q.id)?.confided;
}
function followUp(w:World,p:Person,q:Person,s:Threshold,news:string[]){
 if(s.reply==='offered'&&w.year>s.year+2){
  s.reply='expired';record(w,p,q,replies.expired);return;
 }
 if(s.reply||w.year!==s.year+2||!canMeet(w,p,q)||q.id===w.playerId)return;
 const confidence=getRel(q,p.id)!.trust+(s.answer==='open'?10:s.answer==='hide'?-10:0)+
  (q.traits.some(t=>t==='honest'||t==='loyal')?10:0)-(q.traits.some(t=>t==='paranoid'||t==='coward')?20:0);
 if(confidence<60)return;
 s.reply='offered';record(w,p,q,replies.offered);
 if(w.playerId===p.id)news.push('Семья · '+replies.offered+' Ответь до конца года.');
}
export function replyToKin(w:World,p:Person,id:number,answer:string){
 const s=p.threshold,q=w.people.get(id);
 if(!q||w.pending||p.id!==w.playerId||w.people.get(p.id)!==p||s?.reply!=='offered'||s.kin!==id||
    w.year!==s.year+2||!canMeet(w,p,q)||!['listen','decline'].includes(answer))return 'Разговор сейчас недоступен.';
 if(answer==='listen'){
  s.reply='heard';getRel(p,id)!.confided=true;
  addRel(p,q,w.year,{trust:6});addRel(q,p,w.year,{loyalty:8});
 }else{
  s.reply='declined';addRel(q,p,w.year,{respect:4});
 }
 record(w,p,q,replies[s.reply]);
 return answer==='listen'?'Теперь ты знаешь природу близкого человека.':replies.declined;
}
function replyView(w:World,p:Person,s:Threshold){
 if(!s.reply)return '';
 const q=w.people.get(s.kin);
 if(!q)return '';
 if(s.reply!=='offered')return '<p>'+replies[s.reply]+(s.reply==='heard'&&getRel(p,q.id)?.confided?' '+RACES[q.race].name+'.':'')+'</p>';
 if(!canMeet(w,p,q))return '<p>Для разговора нужны встреча в одном регионе, доверие от 50 и ещё не раскрытая тайна.</p>';
 const off=w.pending?' disabled':'';
 return '<div class="depot" data-private-talk><b>'+esc(q.name+' '+q.surname)+' №'+q.id+'</b><p>«Помнишь тот знак у двери? Я тоже кое-что скрываю. Могу рассказать, пока мы одни».</p>'+
  '<p class="mini">Реши до конца '+w.year+' года.</p><div class="row-actions">'+
  '<button class="mbtn small" data-talk-kin="listen" data-kin="'+s.kin+'"'+off+'>Выслушать · узнать природу</button>'+
  '<button class="mbtn small" data-talk-kin="decline" data-kin="'+s.kin+'"'+off+'>Оставить в тайне · +4 уважения</button></div></div>';
}
export function tickSigns(w:World,news:string[]=[]){
 for(const p of w.people.values()){
  const s=p.threshold;
  if(!s)continue;
  const q=w.people.get(s.kin)!;
  if(s.result){followUp(w,p,q,s,news);continue;}
  if(s.year+1!==w.year)continue;
  const trust=getRel(q,p.id)?.trust??0;
  const brave=q.traits.some(t=>['brave','curious','clever'].includes(t));
  const loyal=q.traits.some(t=>['kind','loyal','honest'].includes(t));
  const cautious=q.traits.some(t=>['paranoid','coward'].includes(t));
  const support=trust+(loyal?15:0)-(cautious?12:0);
  s.result=p.died!=null||q.died!=null?'loss':
    p.location!==q.location||(p.jailedUntil??0)>w.year||(q.jailedUntil??0)>w.year?'apart':
    s.answer!=='hide'&&support>=30&&(brave||s.answer==='study'&&support>=55)?'find':
    support>=40?'guard':'wait';
  if(s.result==='find'){
   grantSign(p,s.race);
   q.stats.intelligence=clamp(q.stats.intelligence+3);addRel(p,q,w.year,{trust:8});addRel(q,p,w.year,{affection:5});
  }else if(s.result==='guard'){
   p.stats.suspicion=clamp(p.stats.suspicion-12);addRel(p,q,w.year,{loyalty:10,trust:4});
  }else if(s.result==='apart')p.needs.mood=clamp(p.needs.mood+4);
  else if(s.result==='wait')p.stats.selfControl=clamp(p.stats.selfControl+3);
  record(w,p,q,outcomes[s.result]);
  if(p.id===w.playerId)news.push('Знак на пороге · '+outcomes[s.result]);
 }
}
export function signPanel(w:World,p:Person){
 const s=p.threshold;
 if(s){
  const [,key,value,ending]=signs[s.race];
  const gauge=RACES[s.race].gauges.find(g=>g.id===key)?.name??'Интеллект';
  return '<details class="box" data-sign-done'+(s.reply==='offered'?' open':'')+'><summary>Знак на пороге · '+s.year+' г.</summary><p>'+answers[s.answer]+' · №'+s.kin+'</p><p>'+
   (!s.result?'Ответ в '+(s.year+1)+' г.':outcomes[s.result]+(s.result==='find'&&p.race===s.race?' '+ending+' '+gauge+' '+(value>0?'+':'')+value+'.':''))+'</p>'+replyView(w,p,s)+'</details>';
 }
 if(!available(w,p))return '';
 const list=relatives(w,p);
 if(!list.length)return '';
 const off=(no=false)=>w.pending||no?' disabled':'';
 return '<details class="box" data-sign><summary>Знак на пороге · семейная тайна</summary><p>'+signs[p.race][0]+'</p><p>Кто заметил знак? Этот разговор возможен один раз в жизни.</p>'+
 list.map(q=>'<details class="depot"><summary>'+esc(q.name+' '+q.surname)+' №'+q.id+'</summary><p>«Я тоже это вижу. Расскажешь, что происходит?»</p><p class="mini">Ответ через год зависит от характера и доверия близкого.</p><div class="row-actions">'+
 '<button class="mbtn small" data-sign-act="open" data-kin="'+q.id+'"'+off((getRel(p,q.id)?.trust??0)<50)+'>Довериться · раскрыть природу при доверии 50+</button>'+
 '<button class="mbtn small" data-sign-act="study" data-kin="'+q.id+'"'+off(p.needs.energy<12)+'>Исследовать вместе · −12 энергии</button>'+
 '<button class="mbtn small" data-sign-act="hide" data-kin="'+q.id+'"'+off()+'>Попросить о тишине · −5 подозрений, −3 доверия</button></div></details>').join('')+'</details>';
}
export function validateSign(w:World,p:Person){
 const s=p.threshold;
 if(s===undefined)return;
 const q=s&&w.people.get(s.kin);
 if(!s||!q||q===p||!Number.isSafeInteger(s.year)||s.year>w.year||s.year<p.born+12||s.year<q.born+14||
  (p.died!=null&&p.died<s.year)||(q.died!=null&&q.died<s.year)||
  typeof s.race!=='string'||!Object.prototype.hasOwnProperty.call(signs,s.race)||typeof s.answer!=='string'||!Object.prototype.hasOwnProperty.call(answers,s.answer)||
  (s.reply!==undefined&&(typeof s.reply!=='string'||!Object.prototype.hasOwnProperty.call(replies,s.reply)||
    w.year<s.year+2||s.result==='loss'||(s.reply==='offered'&&w.year!==s.year+2)||(s.reply==='expired'&&w.year<s.year+3)))||
  (s.year===w.year?s.result!==undefined:typeof s.result!=='string'||!Object.prototype.hasOwnProperty.call(outcomes,s.result)))throw Error('Повреждена семейная история');
}

// A descendant inherits the meaning of the decision, never the writer's hidden identity.
const legacy:Record<Result,[string,string,string]>={
 find:['Между страницами лежит отпечаток ключа. На полях приписано: «Он открывает разную дверь для каждого из нас».','Восстановить знак на своём пороге','Дар твоей природы'],
 guard:['На конверте два слоя воска. Кто-то годами скрывал это письмо от чужих глаз.','Перенять способ защиты','Подозрения −15, самоконтроль +5'],
 apart:['Следы дождя размыли адрес, но внутри сохранился маршрут домой.','Проложить обратный путь','Выносливость +7, настроение +8'],
 wait:['На месте ответа оставлен чистый лист. Тебе доверили дописать его.','Написать ответ себе','Устойчивость +8, самоконтроль +6'],
 loss:['Строка обрывается на полуслове. Дальше только засушенный лист.','Посадить дерево памяти','Человечность +8, устойчивость +6']
};
export function signLegacy(writer:Person,hero:Person){
 const result=writer.threshold?.result;
 if(!result)return;
 const [story,label,hint]=legacy[result], [,key,value]=signs[hero.race];
 const skill=RACES[hero.race].gauges.find(g=>g.id===key)?.name??'Интеллект';
 return {story,label,hint:result==='find'?skill+' '+(value>0?'+':'')+value:hint};
}
export function acceptLegacy(w:World,p:Person,writerId:number){
 const writer=w.people.get(writerId),result=writer?.threshold?.result;
 const queue=p.nature?.bequest;
 if(!writer||!result||writer.died==null||w.people.get(p.id)!==p||w.playerId!==p.id||
   p.died!=null||w.year-p.born<14||!queue||queue[0]!==writerId)return [];
 const story=signLegacy(writer,p)!;
 queue.shift();
 const s=p.stats;
 switch(result){
  case 'find':grantSign(p,p.race);break;
  case 'guard':s.suspicion=clamp(s.suspicion-15);s.selfControl=clamp(s.selfControl+5);break;
  case 'apart':s.endurance=clamp(s.endurance+7);p.needs.mood=clamp(p.needs.mood+8);break;
  case 'wait':s.stability=clamp(s.stability+8);s.selfControl=clamp(s.selfControl+6);break;
  case 'loss':s.humanity=clamp(s.humanity+8);s.stability=clamp(s.stability+6);break;
 }
 w.history.push({year:w.year,type:'Наследие',title:'Знак на пороге',text:story.label+'.',people:[writerId,p.id]});
 return [story.label+'. '+story.hint+'.'];
}
