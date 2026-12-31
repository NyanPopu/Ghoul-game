import {syncContract} from './team';
export function sameField(p:Person,q:Person){
 if(!p.job||!q.job)return false;
 if(p.job===q.job)return true;
 const key=JOBS.find(j=>j.id===p.job)?.profile?.key;
 return !!key&&key===JOBS.find(j=>j.id===q.job)?.profile?.key;
}
import {civilian} from './portrait';
import {sellAsset} from './assets';
import type { Person, World, RaceId, StatName } from './types';
import { clamp, fmtMoney } from './core';
import { JOBS, PROPERTY_BY_ID, SCHOOLS, illnessById } from './data';
import { getRel, addRel, ensureRel, makePerson, worldRng } from './model';

export type Schedule = 'normal'|'intense'|'light';
export type Club = 'sport'|'arts'|'research'|'arcane';
export interface WorkState { project?:import('./projects').Project; alias?:boolean; leaveType?:'sick'|'parent'|'leave'; boss?:number;stress?:number;night?:boolean;incident?:number;promotion?:number;leave?:number;premium?:number; job:string; performance:number; schedule:Schedule; raises:number; actionYear?:number; raiseYear?:number; warning?:boolean }
export interface StudyState { school:string; grade:number; club:Club|null; actionYear?:number; switchYear?:number }
export interface Loan { remaining:number; installment:number; missed:number; opened:number }
export interface LifeState { contracts?:import('./team').Contract[]; pensionFund?:number; resume?:boolean;interview?:number;sideYear?:number; pair?:{peer:number;year:number;school:string}; work?:WorkState; study?:StudyState; loan?:Loan; adoptionYear?:number; adoptedYear?:number; quitYear?:number; loanYear?:number; latePayments?:number; checkupYear?:number; treatmentYear?:number }
export const schedules:Record<Schedule,string>={normal:'Обычный',intense:'Сверхурочные',light:'Сокращённый'};
export const clubs:Record<Club,{name:string;stat:StatName;gain:number}> = {
 sport:{name:'Спортивная команда',stat:'endurance',gain:4},
 arts:{name:'Театральная студия',stat:'beauty',gain:3},
 research:{name:'Клуб исследователей',stat:'intelligence',gain:4},
 arcane:{name:'Кружок защитных чар',stat:'magic',gain:4},
};
export function noteLife(w:World,p:Person,msg:string){
 p.bio.push({year:w.year,text:msg});
 if(p.bio.length>120)p.bio.splice(0,p.bio.length-120);
 if(p.isPlayer){w.log.push(w.year+'|'+msg);w.playerChronicle.push(w.year+': '+msg);}
 return msg;
}
const unavailable=(w:World,p:Person)=>p.died!=null||!!w.pending||(p.jailedUntil??0)>w.year;
const state=(p:Person)=>p.life??={};
export function workInfo(p:Person):WorkState|null {
 return p.job ? (p.life?.work?.job===p.job?p.life.work:{job:p.job,performance:55,schedule:'normal',raises:0}) : null;
}
export function schoolInfo(p:Person):StudyState|null {
 return p.school ? (p.life?.study?.school===p.school?p.life.study:{school:p.school,grade:60,club:null}) : null;
}
export function wageFactor(p:Person,job:string) {
 const x=workInfo(p);
 if(!x||x.job!==job)return 1;
 return (1+x.raises*.10)*(x.schedule==='intense'?1.2:x.schedule==='light'?.8:1);
}
export function workAction(w:World,p:Person,act:string):string {
 const x=workInfo(p);
 if(unavailable(w,p)||!x)return 'Сейчас нет действующей работы';
 if(act==='quit'){
  p.job=null;p.careerLevel=0;delete state(p).work;state(p).quitYear=w.year;
  syncContract(w,p);return noteLife(w,p,'Увольнение по собственному желанию.');
 }
 if(Object.prototype.hasOwnProperty.call(schedules,act)){
  if(x.leave===w.year)return 'Смена графика после отпуска';
  x.schedule=act as Schedule;state(p).work=x;
  return noteLife(w,p,'График работы: '+schedules[x.schedule]+'.');
 }
 if(act==='raise'){
  if(x.raiseYear===w.year)return 'Переговоры об окладе уже были в этом году';
  if(x.raises>=5)return 'Достигнут максимальный персональный оклад';
  x.raiseYear=w.year;state(p).work=x;
  if(x.performance<75||p.stats.reputation<35){
   x.performance=clamp(x.performance-3);return noteLife(w,p,'В повышении оклада отказано: нужны результативность 75+ и репутация 35+.');
  }
  x.raises++;x.performance=clamp(x.performance-10);
  return noteLife(w,p,'Оклад повышен: постоянная надбавка '+(x.raises*10)+'%.');
 }
 if(act!=='effort'&&act!=='colleague')return 'Неизвестное действие';
 if(x.actionYear===w.year)return 'Рабочее действие в этом году уже выполнено';
 if(p.needs.energy<12)return 'Нужно 12 энергии';
 if(act==='colleague'){
  const team=syncContract(w,p);
  const other=[...w.people.values()].find(q=>(team?.peer?q.id===team.peer:q.id!==team?.leader)&&q.id!==p.id&&q.died==null&&q.location===p.location&&sameField(p,q)&&(q.jailedUntil??0)<=w.year);
  if(!other)return 'В этом городе сейчас нет коллег твоей профессии';
  addRel(p,other,w.year,{trust:12,affection:9,respect:8});
  addRel(other,p,w.year,{trust:12,affection:9,respect:8});
  x.performance=clamp(x.performance+7);
  noteLife(w,p,'Совместная работа · '+other.name+' '+other.surname+'.');
 }else{
  x.performance=clamp(x.performance+18);p.stats.xp+=12;
  p.needs.mood=clamp(p.needs.mood-4);
  noteLife(w,p,'Дополнительная работа · результативность +18.');
 }
 p.needs.energy-=12;x.actionYear=w.year;state(p).work=x;
 return 'Рабочее действие выполнено';
}
export function tickWork(w:World,p:Person,stat:number) {
 const x=workInfo(p);if(!x)return false;
 const shift=x.schedule==='intense'?8:x.schedule==='light'?-4:2;
 x.performance=clamp(x.performance+shift+Math.round((stat-50)/14)-(p.needs.energy<25?12:0));
 if(x.schedule==='intense'){
  p.needs.energy=clamp(p.needs.energy-16);p.needs.mood=clamp(p.needs.mood-8);
  if(p.race!=='human'&&p.stats.selfControl<40)p.stats.suspicion=clamp(p.stats.suspicion+5);
 }else if(x.schedule==='light'){
  p.needs.energy=clamp(p.needs.energy+8);p.needs.mood=clamp(p.needs.mood+5);
 }
 if(x.performance<20){
  if(x.warning){delete state(p).work;p.job=null;p.careerLevel=0;state(p).quitYear=w.year;noteLife(w,p,'Увольнение после повторного предупреждения.');return false;}
  x.warning=true;noteLife(w,p,'Предупреждение: результативность ниже 20.');
 }else delete x.warning;
 state(p).work=x;return true;
}
export function pairBlock(w:World,p:Person,q:Person,known=true):string{
 if(p.id!==w.playerId||w.people.get(p.id)!==p||w.people.get(q.id)!==q||p===q||
    unavailable(w,p)||unavailable(w,q))return 'Встреча сейчас недоступна';
 if(!p.school||p.school!==q.school||p.location!==q.location)return 'Нужны общая школа и город';
 if(Math.abs(p.born-q.born)>3||w.year-Math.max(p.born,q.born)<6)return 'Нужен ровесник с разницей до трёх лет';
 if(known&&(!getRel(p,q.id)?.met||!getRel(q,p.id)?.met))return 'Сначала познакомьтесь';
 if([p,q].some(a=>a.life?.pair||schoolInfo(a)?.actionYear===w.year))return 'Следующее занятие возможно через год';
 if(Math.min(p.needs.energy,q.needs.energy)<12)return 'Каждому нужно 12 энергии';
 return '';
}
export function studyPair(w:World,p:Person,id:number,known=true){
 const q=w.people.get(id);
 if(!q)return 'Ученик не найден';
 const reason=pairBlock(w,p,q,known);if(reason)return reason;
 for(const [a,b] of [[p,q],[q,p]]){
  const x=schoolInfo(a)!;
  x.grade=clamp(x.grade+6);x.actionYear=w.year;state(a).study=x;
  state(a).pair={peer:b.id,year:w.year,school:x.school};
  a.needs.energy-=12;
  addRel(a,b,w.year,{trust:10,affection:14});
  noteLife(w,a,'Совместная учёба · '+b.name+' '+b.surname+'.');
 }
 return 'Занятие завершено · успеваемость после занятия '+schoolInfo(p)!.grade+' и '+schoolInfo(q)!.grade;
}
export function studyAction(w:World,p:Person,act:string){
 const x=schoolInfo(p);
 if(!x||unavailable(w,p))return 'Действие доступно во время обучения';
 if(act==='none'||Object.prototype.hasOwnProperty.call(clubs,act)){
  if(act==='arcane'&&(p.race==='human'||p.stats.magic<20))return 'Нужна магическая природа и магия 20+';
  if(x.switchYear===w.year)return 'Сменить кружок можно в следующем году';
  x.club=act==='none'?null:act as Club;x.switchYear=w.year;state(p).study=x;
  return noteLife(w,p,x.club?'Вступление · '+clubs[x.club].name+'.':'Выход из кружка.');
 }
 if(act!=='prepare'&&act!=='classmate')return 'Неизвестное действие';
 if(p.life?.pair||x.actionYear===w.year)return 'Учебное действие уже выполнено в этом году';
 if(p.needs.energy<12)return 'Нужно 12 энергии';
 if(act==='classmate'){
  const other=[...w.people.values()].find(q=>!pairBlock(w,p,q,false));
  return other?studyPair(w,p,other.id,false):'Нет доступных однокурсников в этом городе';
 }else{
  x.grade=clamp(x.grade+18);
  const stat=p.school==='evermore'?'magic':'intelligence';p.stats[stat]=clamp(p.stats[stat]+3);
  noteLife(w,p,'Подготовка к занятиям · успеваемость +18.');
 }
 p.needs.energy-=12;x.actionYear=w.year;state(p).study=x;
 return 'Учебное действие выполнено';
}
export function tickStudy(w:World,p:Person){
 const x=schoolInfo(p);if(!x)return;
 x.grade=clamp(x.grade+Math.round((p.stats.intelligence-40)/10)-(p.needs.energy<25?8:0));
 if(x.club&&p.needs.energy>=10){
  const c=clubs[x.club];p.needs.energy-=10;p.stats[c.stat]=clamp(p.stats[c.stat]+c.gain);p.needs.mood=clamp(p.needs.mood+3);
 }
 state(p).study=x;
}
export function graduateReward(w:World,p:Person,school:string) {
 const x=p.life?.study;
 if(x?.school===school&&x.grade>=85){
  const prize=school==='university'||school==='evermore'?2500:500;
  p.money+=prize;p.rep.academic=clamp(p.rep.academic+8);
  noteLife(w,p,'Диплом с отличием · премия '+fmtMoney(prize)+'.');
 }
 if(p.life)delete p.life.study;
}
export function loanAction(w:World,p:Person,act:string){
 if(unavailable(w,p)||w.year-p.born<18)return 'Кредит доступен совершеннолетним на свободе';
 const x=p.life?.loan;
 if(act==='repay'){
  if(!x)return 'Нет активного кредита';
  const amount=Math.min(Math.max(0,Math.floor(p.money)),x.remaining);
  if(!amount)return 'Нет денег для погашения';
  p.money-=amount;x.remaining-=amount;
  if(!x.remaining)delete state(p).loan;
  return noteLife(w,p,'Досрочное погашение · '+fmtMoney(amount)+'.');
 }
 const amount=act==='3000'?3000:act==='10000'?10000:0;
 if(!amount)return 'Неизвестный кредит';
 if(x)return 'Сначала погаси текущий кредит';
 if(p.life?.loanYear===w.year)return 'Новый кредит возможен в следующем году';
 if(!p.job||p.school||p.stats.reputation<25)return 'Нужна работа и репутация 25+';
 if(amount===10000&&(p.careerLevel<1||p.stats.reputation<50))return 'Для крупного кредита нужны карьерный уровень 1+ и репутация 50+';
 const total=Math.round(amount*1.1);p.money+=amount;
 state(p).loan={remaining:total,installment:Math.ceil(total/5),missed:0,opened:w.year};
 state(p).loanYear=w.year;
 return noteLife(w,p,'Получен кредит '+fmtMoney(amount)+' · вернуть '+fmtMoney(total)+' за 5 лет.');
}
export function tickLoan(w:World,p:Person){
 const x=p.life?.loan;if(!x||x.opened>=w.year)return;
 const due=Math.min(x.installment*(1+x.missed),x.remaining);
 const paid=Math.min(due,Math.max(0,Math.floor(p.money)));
 p.money-=paid;x.remaining-=paid;
 if(!x.remaining){delete p.life!.loan;noteLife(w,p,'Кредит полностью выплачен.');return;}
 if(paid<due){
  x.missed=Math.ceil((due-paid)/x.installment);
  state(p).latePayments=(p.life?.latePayments??0)+1;
  p.stats.reputation=clamp(p.stats.reputation-3);p.needs.mood=clamp(p.needs.mood-5);
 }else x.missed=0;
 if(p.isPlayer)noteLife(w,p,'Кредит: уплачено '+fmtMoney(paid)+', остаток '+fmtMoney(x.remaining)+(paid<due?' · просрочка.':'.'));
}
// Личный долг погашается из денежных активов умершего, а не переходит детям.
export function loanBreakdown(p:Person,refund=0){
 const remaining=p.life?.loan?.remaining??0;
 const cash=p.money+refund,bank=p.bank,hoard=p.nature?.hoard??0;
 const fromCash=Math.min(remaining,Math.max(0,cash));
 const fromBank=Math.min(remaining-fromCash,Math.max(0,bank));
 const fromHoard=Math.min(remaining-fromCash-fromBank,hoard);
 const due=remaining-fromCash-fromBank-fromHoard;
 return {remaining,due,fromCash,fromBank,fromHoard,estate:(cash-fromCash)+(bank-fromBank)+(hoard-fromHoard)};
}
export function settleLoan(w:World,p:Person):string {
 if(!p.life?.loan)return '';
 const {remaining,due,fromCash,fromBank,fromHoard}=loanBreakdown(p);
 p.money-=fromCash;p.bank-=fromBank;
 if(p.nature?.hoard)p.nature.hoard-=fromHoard;
 delete p.life!.loan;
 const msg=' Долг: погашено '+fmtMoney(remaining-due)+(due?', списано '+fmtMoney(due):'')+'.';
 noteLife(w,p,msg.trim());return msg;
}
export function saleValue(id:string){return Math.floor((PROPERTY_BY_ID.get(id)?.price??0)*.7);}
export function sellProperty(w:World,p:Person,id:string){return sellAsset(w,p,id);}
export function adopt(w:World,p:Person,age:number):string {
 if(unavailable(w,p)||w.year-p.born<18||p.race==='ghost')return 'Усыновление доступно живым взрослым на свободе';
 if(![0,6].includes(age)||w.year-p.born<age+18)return 'Недостаточная разница в возрасте';
 if(p.life?.adoptionYear===w.year)return 'Заявление принимается раз в год';
 if(p.money<4000||p.stats.reputation<25||p.stats.health<30)return 'Нужны $4 000, репутация 25+ и здоровье 30+';
 const spouses=p.spouseIds.map(id=>w.people.get(id)).filter((q):q is Person=>!!q&&q.died==null);
 if(spouses.length>1)return 'Сначала урегулируй состав семьи';
 const s=spouses[0];
 if(s&&(s.race==='ghost'||s.location!==p.location||w.year-s.born<age+18||(s.jailedUntil??0)>w.year||!s.rels.some(r=>r.with===p.id&&r.trust>=40)))return 'Нужно согласие супруга (доверие 40+, совместное проживание, подходящий возраст)';
 const rng=worldRng(w);
 const c=makePerson(w,rng,{race:civilian(rng),gender:rng.chance(.5)?'m':'f',born:w.year-age,region:p.location,surname:p.surname,origin:'приёмная семья',parents:s?[p.id,s.id]:[p.id]});
 c.life={adoptedYear:w.year};c.money=0;
 if(age===6){c.school='town_school';w.flags['schoolAge_'+c.id]=6;}
 for(const par of s?[p,s]:[p]){
  par.children.push(c.id);state(par).adoptionYear=w.year;
  addRel(par,c,w.year,{affection:50,trust:40,loyalty:35});
  addRel(c,par,w.year,{affection:40,trust:35,loyalty:30});
  const rel=ensureRel(par,c,w.year);rel.a.type=rel.b.type='relative';
 }
 c.bio.push({year:c.born,text:'Рождение · происхождение неизвестно.'},{year:w.year,text:'Обретена приёмная семья '+p.surname+'.'});
 p.money-=4000;p.rep.family=clamp(p.rep.family+8);p.needs.mood=clamp(p.needs.mood+12);
 w.history.push({year:w.year,type:'Семья',title:'Приёмная семья',text:c.name+' '+c.surname+' обрёл(а) семью.',people:[...c.parents,c.id]});
 return noteLife(w,p,'Приёмный ребёнок · '+c.name+' '+c.surname+' ('+age+' лет).');
}
// Профилактика и выбор специалиста — отдельные от общей лечебницы действия.
export function healthAction(w:World,p:Person,act:string){
 if(unavailable(w,p)||w.year-p.born<6)return 'Приём сейчас недоступен';
 if(act==='checkup'){
  if(p.life?.checkupYear===w.year)return 'Осмотр уже пройден в этом году';
  if(p.money<500)return 'Нужно $500';
  p.money-=500;state(p).checkupYear=w.year;
  p.stats.health=clamp(p.stats.health+5);
  return noteLife(w,p,'Профилактический осмотр · здоровье +5, ниже риск болезни в следующем году.');
 }
 const ill=p.illnesses.find(x=>x.id===act),def=illnessById(act);
 if(!ill||!def)return 'Заболевание не найдено';
 if(p.life?.treatmentYear===w.year)return 'Приём специалиста уже был в этом году';
 if(p.money<def.price)return 'Нужно '+fmtMoney(def.price);
 p.money-=def.price;state(p).treatmentYear=w.year;
 const bonus=def.magical?(p.location==='evermore'?.35:.15):.25;
 if(worldRng(w).chance(Math.min(.95,def.cure+bonus))){
  p.illnesses=p.illnesses.filter(x=>x!==ill);p.stats.health=clamp(p.stats.health+8);
  return noteLife(w,p,'Специалист: заболевание «'+def.name+'» вылечено.');
 }
 ill.sev=Math.max(1,ill.sev-8);
 return noteLife(w,p,'Специалист: «'+def.name+'» · тяжесть снижена до '+ill.sev+'.');
}
export function validateLife(p:Person,year:number){
 const l=p.life;if(l==null)return;
 const int=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max;
 const pct=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;
 const date=(v:unknown)=>v===undefined||int(v,p.born,year);
 if(typeof l!=='object'||Array.isArray(l)||!date(l.adoptionYear)||!date(l.adoptedYear)||!date(l.quitYear)||!date(l.loanYear)||!date(l.checkupYear)||!date(l.treatmentYear)||
 (l.latePayments!==undefined&&!int(l.latePayments,0,Number.MAX_SAFE_INTEGER)))throw Error('Повреждены сведения о жизни');
 if(l.pensionFund!==undefined&&!int(l.pensionFund,0,Number.MAX_SAFE_INTEGER))throw Error('Повреждены пенсионные накопления');
 if(!date(l.interview)||!date(l.sideYear)||(l.resume!==undefined&&typeof l.resume!=='boolean'))throw Error('Повреждено резюме');
 if(l.work){const x=l.work;
  if(x.alias!==undefined&&typeof x.alias!=='boolean')throw Error('Повреждены сведения о псевдониме');
  if(x.leaveType!==undefined&&(!['sick','parent','leave'].includes(x.leaveType)||x.leave===undefined))throw Error('Повреждены сведения об отпуске');
  if(![x.promotion,x.incident,x.leave,x.premium].every(date)||![x.boss,x.stress].every(v=>v===undefined||pct(v))||x.night!==undefined&&typeof x.night!=='boolean')throw Error('Повреждён график работы');
  if(!JOBS.some(j=>j.id===x.job)||!pct(x.performance)||!Object.prototype.hasOwnProperty.call(schedules,x.schedule)||!int(x.raises,0,5)||!date(x.actionYear)||!date(x.raiseYear)||x.warning!==undefined&&typeof x.warning!=='boolean')throw Error('Повреждены сведения о работе');
 }
 if(l.study){const x=l.study;
  if(!SCHOOLS.some(s=>s.id===x.school)||!pct(x.grade)||x.club!==null&&!Object.prototype.hasOwnProperty.call(clubs,x.club)||!date(x.actionYear)||!date(x.switchYear))throw Error('Повреждены сведения об учёбе');
 }
 if(l.loan){const x=l.loan;
  if(!int(x.remaining,1,11000)||!int(x.installment,1,2200)||!int(x.missed,0,50)||!int(x.opened,p.born,year))throw Error('Повреждены сведения о кредите');
 }
}
