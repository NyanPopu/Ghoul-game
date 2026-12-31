import {profileGate,jobFactor,secretAccess} from './careers';
import {ensureEnterprise,settleEnterprise,forecast,saleAmount,closeEnterprise,inheritEnterprises,hireEmployee,hiringCandidates,type Venture} from './enterprise';
import {hasRecentConviction} from './justice';
import {wageFactor,graduateReward} from './life';
import type {World, Person, Region, Property, Stats} from './types';
import {SCHOOLS,eraOfYear,PROPERTY_BY_ID,jobInYear,type JobDef} from './data';
import {clamp} from './core';

export type {Venture} from './enterprise';
import {local} from './data';
export function market(w:World,id:string){
 const r=w.regions.find(x=>x.id===id);
 const owner=r&&[...w.factions.values()].find(x=>x.key===r.factionKey);
 const war=!!owner?.atWarWith.length;
 const factor=(.75+(r?.wealth??50)/200)*(war?.73:1)*eraOfYear(w.year).tech;
 return {r,owner,war,factor};
}
export function pay(w:World,p:Person,j:JobDef,level=p.careerLevel){
 return payslip(w,p,j,level).net;
}
export function payslip(w:World,p:Person,j:JobDef,level=p.careerLevel){
 const gross=contractPay(w,p,j,level);
 const formal=j.profile&&j.profile.key!=='crime'&&j.name!=='Пират';
 const tax=formal?Math.round(gross*(w.year>=1900?.1:.05)):0;
 const saving=formal&&w.year>=1900?Math.round(gross*.04):0;
 const tips=['Официант','Бармен','Бариста','Таксист','Курьер','Швейцар','Портье','Горничная'].includes(j.name)?Math.round(gross*(p.stats.reputation+p.stats.influence)/1500):0;
 return {gross,tax,saving,tips,net:gross+tips-tax-saving};
}
function contractPay(w:World,p:Person,j:JobDef,level:number){
 if(!jobInYear(j,w.year))return 0;
 const stat=p.stats[j.stat as keyof Stats]??30;
 const home=j.id.startsWith('local_')?j.id.slice(6):p.location;
 const {factor,owner}=market(w,home);
 const bonus=local[home]?.[5]===j.id?1.25:1;
 return Math.round(j.pay*factor*bonus*(1+level*.4+stat/200)*(p.factionId===owner?.id?1.1:1)*(home===p.location?1:.75)*wageFactor(p,j.id)*jobFactor(p,j,w.year));
}
export function rent(w:World,id:string){
 const d=PROPERTY_BY_ID.get(id);return d?Math.round(d.income*market(w,d.region).factor):0;
}
export function jobGate(w:World,p:Person,j:JobDef){
 if(j.id==='smuggler'&&w.year-p.born<18)return 'С 18 лет';
 if(['alchemist','teacher','hunter'].includes(j.id)&&!secretAccess(p))return 'Требуется посвящение в Эверморе';
 if(w.year-p.born<16)return 'С 16 лет';
 if(p.school)return 'Сначала закончи обучение';
 if(p.employment)return 'Сначала расторгни трудовой договор';
 if(!jobInYear(j,w.year))return w.year<(j.firstYear??-Infinity)
  ? 'Появится в '+j.firstYear+' г.'
  : 'Должность закрылась после '+j.lastYear+' г.';
 if(j.profile){const reason=profileGate(w,p,j);if(reason)return reason;}
 if(['guard','hunter','diplomat'].includes(j.id)&&hasRecentConviction(w,p))return 'Требуется 5 лет без судимости';
 if(j.races&&!j.races.includes(p.race))return 'Недоступно для этой расы';
 if(j.repReq&&p.rep[j.repReq.axis]<j.repReq.min)return j.repReq.label;
 if(p.stats.level<j.minLevel)return 'Уровень '+j.minLevel;
 if(j.id.startsWith('local_')){
  if(j.id!=='local_'+p.location)return 'Требуется переезд';
  if(!p.education&&!p.certificates?.includes(j.stat))return 'Нужен диплом или профильные курсы';
  if((p.stats[j.stat as keyof Stats]??0)<45)return 'Профильный навык 45+';
 }
 return '';
}
export function schoolGate(w:World,p:Person,id:string){
 const age=w.year-p.born;
 if(p.school)return 'Ты уже учишься';
 if(p.employment)return 'Сначала расторгни трудовой договор';
 if(p.certificates?.includes(id)||p.education===SCHOOLS.find(s=>s.id===id)?.name)return 'Диплом уже получен';
 if((p.jailedUntil??0)>w.year)return 'После освобождения';
 if(id==='university')return age<18?'С 18 лет':p.stats.intelligence<45?'Интеллект 45+':'';
 if(id==='evermore')return age<12?'С 12 лет':p.location!=='evermore'?'Переехать в Эвермор':p.stats.magic<30?'Магия 30+':'';
 return age<6||age>=18||p.education?'Школа с 6 до 17 лет':'';
}
export function enroll(w:World,p:Person,id:string){
 const s=SCHOOLS.find(x=>x.id===id);
 if(!s||p.died!=null||w.pending)return 'Поступление недоступно';
 const reason=schoolGate(w,p,id);
 if(reason)return reason;
 if(p.money<s.cost)return 'Не хватает денег';
 p.money-=s.cost;p.school=id;p.job=null;p.careerLevel=0;
 if(p.life){delete p.life.work;delete p.life.study;}
 w.flags['schoolAge_'+p.id]=w.year-p.born;
 w.flags['retired_'+p.id]=false;
 p.bio.push({year:w.year,text:'Поступление · '+s.name});
 return 'Поступление · '+s.name;
}
export function graduate(w:World,p:Person,id:string){
 const s=SCHOOLS.find(x=>x.id===id)!;
 if(id==='evermore'&&p.stats.magic<50||id==='university'&&p.stats.intelligence<65){
  p.bio.push({year:w.year,text:'Экзамен не сдан. Пересдача через год.'});return false;
 }
 graduateReward(w,p,id);
 p.school=null;p.education=s.name;
 if(!p.certificates?.includes(id))(p.certificates??=[]).push(id);
 p.rep.academic=clamp(p.rep.academic+(id==='evermore'||id==='university'?30:10));
 if(id==='university')p.rep.politics=clamp(p.rep.politics+20);
 return true;
}
export function tuition(w:World,p:Person,kind:string){
 if(w.pending||p.died!=null||w.year-p.born<6||(p.jailedUntil??0)>w.year)return 'Занятия недоступны';
 const key='course_'+p.id;
 if(w.flags[key]===w.year)return 'Следующее занятие через год';
 const study=kind==='study';
 if(study&&!p.school)return 'Сначала поступи на учёбу';
 if(!study&&(!['magic','intelligence','strength','influence','agility','endurance'].includes(kind)||w.year-p.born<12))return 'Курсы с 12 лет';
 if(!study&&p.money<750)return 'Нужно $750';
 if(p.needs.energy<15)return 'Нужно 15 энергии';
 p.needs.energy-=15;w.flags[key]=w.year;
 const stat=(study?(p.school==='evermore'?'magic':'intelligence'):kind) as keyof Stats;
 p.stats[stat]=clamp(p.stats[stat]+7);
 p.rep.academic=clamp(p.rep.academic+4);
 if(!study){
  p.money-=750;
  if(!p.certificates?.includes(kind))(p.certificates??=[]).push(kind);
 }
 p.stats.xp+=25;
 const msg=(study?'Подготовка с наставником':'Курс окончен')+' · навык +7, академическая репутация +4';
 p.bio.push({year:w.year,text:msg});return msg;
}

export function profit(w:World,v:Venture){return forecast(w,v).profit;}
export function runVentures(w:World,p:Person,onWage?:(person:Person,amount:number)=>void){
 if(p.died!=null)return;
 for(const v of p.ventures??[]){
  settleEnterprise(w,p,v,onWage);
  if(!p.isPlayer&&(p.jailedUntil??0)<=w.year&&w.year-p.born>=18&&v.profit>=2500&&!v.detail?.staff.length&&(w.year+p.id)%7===0){
   const q=hiringCandidates(w,p,v)[0];if(q)hireEmployee(w,p,v,q.id);
  }
 }
}
export function business(w:World,p:Person,id:string){
 if((w.pending&&p.isPlayer)||p.died!=null||w.year-p.born<18||(p.jailedUntil??0)>w.year)return 'Управление делом доступно с 18 лет на свободе';
 let msg='';
 if(id==='open'){
  const r=w.regions.find(x=>x.id===p.location);
  if(!r||!local[r.id]||p.ventures?.some(x=>x.region===p.location))return 'Здесь уже есть твоё предприятие';
  if(p.money<12000)return 'Нужно $12 000';
  p.money-=12000;const v:Venture={region:r.id,level:1,since:w.year,profit:0};(p.ventures??=[]).push(v);ensureEnterprise(w,p,v);
  r.wealth=clamp(r.wealth+3);msg='Открыто предприятие · '+local[r.id][3];
 }else{
  const [op,index]=id.split('_'),v=p.ventures?.[Number(index)];
  if(!v)return 'Предприятие не найдено';
  if(op==='sell'){
    const value=saleAmount(w,v);if(value<0&&p.money<-value)return 'Недостаточно денег для закрытия задолженности и заказа';
    closeEnterprise(w,p,v);p.money+=value;p.ventures!.splice(Number(index),1);
    msg='Продано · '+local[v.region][3]+' · $'+value;
  }else if(op==='grow'&&v.level<4){
    if(p.money<6000)return 'Нужно $6 000';
    p.money-=6000;v.level++;if(v.detail)delete v.detail.excess;msg=local[v.region][3]+' · уровень '+v.level;
  }else return 'Улучшение недоступно';
 }
 p.bio.push({year:w.year,text:msg});return msg;
}
export function transferBusiness(w:World,p:Person,h?:Person){return inheritEnterprises(w,p,h);}
export function commission(w:World,p:Person,r:Region){
 const row=local[r.id],key='commission_'+p.id;
 if(!row||w.pending||p.died!=null||r.id!==p.location||w.year-p.born<12||(p.jailedUntil??0)>w.year)return 'Задание недоступно';
 if(w.flags[key]===w.year)return 'В этом году задание уже выполнено';
 if(p.needs.energy<20)return 'Нужно 20 энергии';
 const amount=Math.round((450+12*p.stats[row[2]])*market(w,r.id).factor);
 p.needs.energy-=20;p.money+=amount;p.stats.xp+=30;p.rep.people=clamp(p.rep.people+5);
 p.stats[row[2]]=clamp(p.stats[row[2]]+2);
 r.danger=clamp(r.danger-3);r.wealth=clamp(r.wealth+2);
 w.flags[key]=w.year;w.flags['served_'+r.id]=true;
 const text=row[4]+' +$'+amount;
 p.bio.push({year:w.year,text});r.history.push(w.year+' · '+text);
 return text;
}
