import {projectChoice} from './projects.mjs';
import {syncContract} from './team.mjs';
import {addRel} from './model.mjs';
                                                
import {JOBS,SCHOOLS,           } from './data.mjs';
import {clamp,fmtMoney,makeRng} from './core.mjs';
import {workInfo,noteLife,              } from './life.mjs';
import {openCase,hasRecentConviction} from './justice.mjs';
import {total} from './networks.mjs';
import {jobGate} from './markets.mjs';

export const skillLabels                                    ={intelligence:'Интеллект',agility:'Ловкость',endurance:'Выносливость',selfControl:'Самоконтроль',magic:'Магия',strength:'Сила',beauty:'Привлекательность',influence:'Влияние'};
export const ranks=['Новичок','Специалист','Эксперт','Наставник','Руководитель','Легенда профессии'];
const channels                      ={'Ютубер':'yt','Тиктокер':'tt','Instagram-блогер':'ig','Автор OnlyFans':'of'};
export const skills=(p       ,j       )=>p.stats[j.stat               ];
export const secretAccess=(p       )=>p.race!=='human'||p.certificates?.includes('evermore');
export const manualOnly=(j       )=>['adult','crime'].includes(j.profile?.key??'')||j.id==='smuggler'||j.name==='Пират';
const risky=(j       )=>j.profile?.key==='crime'||j.id==='smuggler'||j.name==='Пират';
export function profileGate(w      ,p       ,j       ){
 const d=j.profile;if(!d)return '';
 if(w.year-p.born<d.age)return 'С '+d.age+' лет';
 if(d.key==='secret'){
  if(!secretAccess(p))return 'Требуется посвящение в Эверморе';
  if(j.name==='Советник вампирского клана'&&p.race!=='vampire')return 'Только вампиры';
  if(j.name==='Демонический дипломат'&&p.race!=='demon')return 'Только демоны';
 }
 if(d.key==='adult'&&['evermore','forgotten'].includes(p.location))return 'Местные правила запрещают найм';
 if(['police','law','state','army'].includes(d.key)&&hasRecentConviction(w,p))return 'Требуется 5 лет без судимости';
 if(d.degree&&!p.certificates?.includes('university')&&p.education!==SCHOOLS.find(s=>s.id==='university')?.name)return 'Нужен диплом университета';
 if(skills(p,j)<d.skill)return skillLabels[j.stat               ]+' '+d.skill+'+';
 if(channels[j.name]&&(p.publicity?.social?.channels.find(c=>c.id===channels[j.name])?.followers??0)<100)return 'Нужно 100 подписчиков на этой платформе';
 if(j.name==='Инфлюенсер'&&total(p.publicity?.social)<1000)return 'Нужно 1 000 подписчиков';
 if(d.key==='state'&&p.rep.politics<Math.floor(j.pay/320))return 'Политический вес '+Math.floor(j.pay/320)+'+';
 if(d.key==='crime'&&j.pay>=12000&&p.rep.criminal<40)return 'Криминальный авторитет 40+';
 if(d.license&&!p.certificates?.includes('permit:'+j.id))return 'Нужна лицензия';
 return '';
}
export function hours(j       ,x          ){
 const base=j.profile?.hours??40;
 return base+(x.schedule==='intense'?8:x.schedule==='light'?-10:0);
}
export function jobFactor(p       ,j       ,year       ){
 const x=workInfo(p),key=j.profile?.key;
 let bonus=1;
 if(key==='net'||key==='adult'){
  const audience=channels[j.name]?p.publicity?.social?.channels.find(c=>c.id===channels[j.name])?.followers:total(p.publicity?.social);
  bonus+=Math.log10(1+(audience??0))*.06;
  if(key==='adult')bonus+=(p.stats.beauty+p.stats.endurance+p.stats.reputation)/1000;
 }
 if(x?.job===j.id){
  if(key==='adult'&&x.alias)bonus*=.9;
  if(x.leave===year-1||x.leave===year)bonus*=x.leaveType==='sick'?.9:x.leaveType==='parent'?.7:.8;
  if(x.premium===year-1||x.premium===year)bonus*=1.15;
  if(x.night)bonus*=1.12;
 }
 return bonus;
}
export function interviewChance(p       ,j       ){
 return clamp(Math.round(68+(skills(p,j)-(j.profile?.skill??0))*.4+p.stats.reputation*.15+(p.life?.resume?10:0)-(j.pay>=12000?18:0)),25,100);
}
export const promotionChance=(p       ,x          )=>p.careerLevel>=5?0:clamp(Math.round(x.performance*.7+(x.boss??50)*.5-(x.stress??10)*.3-15),0,95);
function roll(w      ,p       ,salt       ){
 return makeRng((w.seed+w.year*7919+p.id*31337+salt)>>>0).next()*100;
}
export function applyCareer(w      ,p       ,id       ,confirmed=false){
 const j=JOBS.find(a=>a.id===id);
 if(!j?.profile||p.job===id||p.died!=null||w.pending||(p.jailedUntil??0)>w.year)return 'Собеседование недоступно';
 const gate=jobGate(w,p,j);if(gate)return gate;
 if(manualOnly(j)&&!confirmed)return 'Нужно добровольное согласие';
 const life=p.life??={};
 if(life.interview===w.year)return 'Следующее собеседование через год';
 life.interview=w.year;
 if(roll(w,p,17)>=interviewChance(p,j))return noteLife(w,p,'Собеседование · '+j.name+'. Выбрали другого кандидата. Прежняя работа сохранена.');
 p.job=id;p.careerLevel=0;delete life.work;delete life.quitYear;
 w.flags['retired_'+p.id]=false;
 syncContract(w,p);return noteLife(w,p,'Собеседование пройдено · '+j.name+' · '+j.profile.place+'.');
}
export const sideJobs=[{name:'Помощь на рынке',year:1200,pay:850},{name:'Разнос газет',year:1700,pay:1050},{name:'Расшифровка аудио',year:1960,pay:1350},{name:'Монтаж роликов',year:2005,pay:1700}];
export function canSick(p       ){return p.stats.health<60||p.illnesses.length>0||p.medicine?.cases.some(c=>c.diagnosed!=null);}
export function canParent(w      ,p       ){return p.children.some(id=>{
 const child=w.people.get(id);
 return child&&child.died==null&&w.year-child.born<=2;
});}
export function careerAction(w      ,p       ,act       ){
 if(w.pending||p.died!=null||(p.jailedUntil??0)>w.year||w.year-p.born<16)return 'Работа недоступна';
 if(act==='project0'||act==='project1')return projectChoice(w,p,act==='project0'?0:1);
 const l=p.life??={};
 if(act==='resume'){
  if(l.resume||p.needs.energy<5)return 'Резюме уже готово или мало энергии';
  p.needs.energy-=5;l.resume=true;return noteLife(w,p,'Резюме готово. Шанс найма вырос на 10 п. п.');
 }
 if(act.startsWith('side:')){
  const side=sideJobs[Number(act.slice(5))];
  if(!side||side.year>w.year||l.sideYear===w.year||p.needs.energy<14)return 'Подработка недоступна';
  p.needs.energy-=14;l.sideYear=w.year;p.money+=side.pay;p.stats.xp+=6;
  return noteLife(w,p,side.name+' · '+fmtMoney(side.pay)+' за сезон.');
 }
 if(act.startsWith('permit:')){
  const j=JOBS.find(a=>a.id===act.slice(7));
  if(!j?.profile?.license||jobGate(w,p,j)!=='Нужна лицензия'||p.money<750||p.needs.energy<10)return 'Проверь требования, деньги и энергию';
  p.money-=750;p.needs.energy-=10;(p.certificates??=[]).push(act);
  return noteLife(w,p,'Получена лицензия · '+j.name+'.');
 }
 const x=workInfo(p),j=JOBS.find(a=>a.id===p.job);
 if(!x||!j)return 'Нет работы';
 const boss=x.boss??50,stress=x.stress??10;
 if(act==='alias'&&j.profile?.key==='adult'){
  x.alias=!x.alias;l.work=x;
  return noteLife(w,p,x.alias?'Псевдоним защищает личность в ночную смену. Оклад ниже на 10%.':'Открытое имя. Полный оклад.');
 }
 if(act==='night'){
  if(w.year-p.born<18||x.leave===w.year)return 'Ночные смены недоступны';
  x.night=!x.night;l.work=x;return noteLife(w,p,x.night?'Ночные смены · надбавка 12%.':'Возврат к дневным сменам.');
 }
 if(act==='promote'){
  if(x.promotion===w.year||p.careerLevel>=5||x.performance<60)return 'Нужна результативность 60+ и свободная попытка';
  x.promotion=w.year;l.work=x;
  if(roll(w,p,201)>=promotionChance(p,x))return noteLife(w,p,'В повышении отказано. Попробуй через год.');
  p.careerLevel++;x.performance-=10;return noteLife(w,p,'Повышение · '+j.name+' · '+ranks[p.careerLevel]+'.');
 }
 if(x.actionYear===w.year)return 'Рабочее действие уже выполнено';
 if(act==='leave'||act==='sick'||act==='parent'){
  if(act==='sick'&&!canSick(p))return 'Нет показаний к больничному';
  if(act==='parent'&&!canParent(w,p))return 'Нужен ребёнок до трёх лет';
  if(act==='sick')p.stats.health=clamp(p.stats.health+6);
  if(act==='parent')p.rep.family=clamp(p.rep.family+8);
  x.leaveType=act;
  x.leave=w.year;x.night=false;x.schedule='normal';x.stress=clamp(stress-35);p.needs.energy=clamp(p.needs.energy+25);p.needs.mood=clamp(p.needs.mood+15);
 }else if(act==='decline'&&x.incident===w.year){
  delete x.incident;x.stress=clamp(stress-10);
 }else{
  if(p.needs.energy<12)return 'Нужно 12 энергии';
  if(act==='boss'){
   const leader=syncContract(w,p)?.leader,q=leader&&w.people.get(leader);
   if(q){addRel(p,q,w.year,{trust:6});addRel(q,p,w.year,{trust:8,respect:6});}
   x.boss=clamp(boss+15);x.stress=clamp(stress-5);}
  else if(act==='task'&&j.profile){
   const key=j.profile.key,urgent=x.incident===w.year;
   x.performance=clamp(x.performance+12+(urgent?8:0));x.boss=clamp(boss+8);
   x.stress=clamp(stress+(urgent?16:6));if(urgent)x.premium=w.year;
   delete x.incident;
   const stat=j.stat               ;p.stats[stat]=clamp(p.stats[stat]+2);
   if(risky(j))p.rep.criminal=clamp(p.rep.criminal+5);
   else if(key==='secret')p.stats.suspicion=clamp(p.stats.suspicion-5);
   else if(key==='state')p.rep.politics=clamp(p.rep.politics+4);
   else if(key==='care'||key==='med')p.rep.people=clamp(p.rep.people+4);
   else if(key==='science'||key==='higher')p.rep.academic=clamp(p.rep.academic+4);
   else p.stats.reputation=clamp(p.stats.reputation+2);
  }else return 'Действие недоступно';
  p.needs.energy-=12;
 }
 x.actionYear=w.year;l.work=x;
 return noteLife(w,p,act==='task'?j.desc+(x.premium===w.year?' · премия 15% к следующему окладу.':'.'):act==='boss'?'Встреча с руководителем.':act==='sick'?'Больничный · 90% следующего оклада.':act==='parent'?'Уход за ребёнком · 70% следующего оклада.':act==='leave'?'Отпуск · 80% следующего оклада.':'От дополнительной смены отказались.');
}
export function careerYear(w      ,p       ,j       ,x          ){
 const rest=x.leave===w.year-1;
 const load=hours(j,x);
 x.stress=clamp((x.stress??10)+(rest?-20:load-37+(x.night?9:0)));
 if(x.night)p.needs.energy=clamp(p.needs.energy-8);
 x.boss=clamp((x.boss??50)+(x.performance>=70?4:x.performance<40?-6:0));
 if((x.stress??0)>=80){
  p.stats.health=clamp(p.stats.health-4,1,100);p.needs.mood=clamp(p.needs.mood-12);x.performance=clamp(x.performance-12);
  noteLife(w,p,'Выгорание · здоровье −4, настроение и результативность −12. Поможет отпуск.');
 }
 const key=j.profile?.key;
 if(!rest&&key&&['plant','build','rescue','farm','sea'].includes(key)&&p.illnesses.length<3&&!p.illnesses.some(i=>i.id==='infection')&&roll(w,p,132)<(x.schedule==='intense'?7:2)){
  p.illnesses.push({id:'infection',sev:14});noteLife(w,p,'Травма на смене · раневая инфекция. Доступен больничный.');
 }
 if(!rest&&p.race!=='human'&&x.night&&p.stats.selfControl<40&&key!=='secret'&&!x.alias){
  p.stats.suspicion=clamp(p.stats.suspicion+6);noteLife(w,p,'Ночная смена · коллеги заметили твою необычную природу. Подозрения +6.');
 }
 if(!rest&&risky(j)&&roll(w,p,907)<20+p.stats.suspicion/3)openCase(w,p,'organized',Math.min(95,60+Math.round(p.stats.suspicion/3)+p.careerLevel*4));
 if(j.profile?.key==='adult'&&x.night&&!x.alias)p.stats.suspicion=clamp(p.stats.suspicion+3);
 if(j.profile&&roll(w,p,381)<32){x.incident=w.year;noteLife(w,p,j.profile.incident);}
 else delete x.incident;
 delete x.premium;delete x.leave;delete x.leaveType;
}
