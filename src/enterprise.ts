import {related} from './family';
import {benchmark,type Benchmark,checkBaseline,receipt,checkReceipts,type Receipt,auditDelivery,validateAudit,type DeliveryAudit} from './deliveryAudit';
import {carriers} from './carriers';
import {bestTransport,wearTravel,fleet} from './assets';
import {regionName,PROPERTY_BY_ID} from './data';
import {homes,fitsHome,sites,releaseDepot,validateDepot,depotSpace} from './depot';
import {relocateWithWarning} from './bansheeWarning';
import {getRel,ensureRel} from './model';
import type {World, Person} from './types';
import {local,eraOfYear} from './data';
import {market} from './markets';
import {clamp,fmtMoney} from './core';
import {noteLife} from './life';
export type Role='production'|'sales'|'manager';
export type Price='budget'|'standard'|'premium';
export type Supply='automatic'|'manual';
export type Employee={homeId?:number;personId:number;role:Role;since:number;loyalty:number;shift?:'full'|'short';bonusYear?:number};
export type Employment={enterpriseId:number;ownerId:number};
type Delivery={year:number;units:number;delivered:number;fine:number};
type Invoice={serial:number;year:number;payer:number;count:number;unit:number;goods:number;freight:number;total:number;hub:string;discount:number;trips:string[]};
export type Order={invoices?:Invoice[];baseline?:Benchmark[];receipts?:Receipt[];reserve?:boolean;deliveries?:Delivery[];id:number;units:number;price:number;penalty:number;year:number;due:number};
export type AnnualReport={audit?:DeliveryAudit;reserved?:number;year:number;capacity:number;demand:number;sold:number;contracted:number;missed:number;revenue:number;supplies:number;wages:number;overhead:number;penalties:number;profit:number;ownerDelta:number;debtPaid:number;stockLeft:number};
type DispatchCounts={orders:number;units:number;paid:number};
type DispatchTotals=DispatchCounts&{year:number;saved:number;own?:DispatchCounts;hired?:DispatchCounts};
function recordDispatch(w:World,d:Enterprise,n:number,fee:number,saved:number,method:'own'|'hired'){
 const rows=d.dispatches=(d.dispatches??[]).filter(r=>r.year>=w.year-1);
 let row=rows.find(r=>r.year===w.year);
 if(!row){
  row={year:w.year,orders:0,units:0,paid:0,saved:0};
  rows.unshift(row);
 }
 const route=row[method]??={orders:0,units:0,paid:0};
 for(const counts of [row,route]){
  counts.orders++;counts.units+=n;counts.paid+=fee;
 }
 row.saved+=saved;
}
export function legacyDispatch(row:DispatchTotals):DispatchCounts{
 return {
  orders:row.orders-(row.own?.orders??0)-(row.hired?.orders??0),
  units:row.units-(row.own?.units??0)-(row.hired?.units??0),
  paid:row.paid-(row.own?.paid??0)-(row.hired?.paid??0)
 };
}
function validDispatchCounts(r:DispatchCounts){
 return !!r&&[r.orders,r.units,r.paid].every(Number.isSafeInteger)&&r.orders>=0&&
  r.units>=r.orders&&r.units<=64*r.orders&&r.paid>=r.orders&&(r.orders>0||r.paid===0);
}
function validateDispatches(w:World,v:Venture){
 const rows=v.detail?.dispatches;
 if(rows===undefined)return;
 if(!Array.isArray(rows)||rows.length>2||rows.some((r,i)=>{
  if(!validDispatchCounts(r)||r.orders<1||![r.year,r.saved].every(Number.isSafeInteger)||
     r.year<v.since||r.year>w.year||i>0&&rows[i-1].year<=r.year||r.saved<0)return true;
  if((r.own!==undefined&&!validDispatchCounts(r.own))||(r.hired!==undefined&&!validDispatchCounts(r.hired)))return true;
  const legacy=legacyDispatch(r);
  return !validDispatchCounts(legacy)||r.saved*85>((r.hired?.paid??0)+legacy.paid)*15;
 }))throw Error('Повреждён отчёт доставки');
}
type Handover={formerRole?:Role;team?:Pick<Employee,'personId'|'role'>[];index:number;from:number;to:number;year:number;stock:number;debt:number;orderId?:number;units:number};
export type Enterprise={handovers?:Handover[];restoreSupply?:{orderId:number;supply:Supply;budget?:number};dispatches?:DispatchTotals[];depotId?:number;excess?:number;budget?:number;id:number;owners:number[];stock:number;quality:number;price:Price;supply:Supply;staff:Employee[];debt:number;promotionYear?:number;qualityYear?:number;order?:Order;completed?:Order;previous?:Order[];last?:AnnualReport;history:{year:number;text:string}[]};
export type Venture={region:string;level:number;since:number;profit:number;detail?:Enterprise};
export const roles:Record<Role,{name:string;wage:number}>={production:{name:'Мастер производства',wage:1000},sales:{name:'Торговый представитель',wage:850},manager:{name:'Управляющий',wage:1500}};
export const prices:Record<Price,{name:string;price:number;demand:number}>={budget:{name:'Доступные',price:.82,demand:1.28},standard:{name:'Обычные',price:1,demand:1},premium:{name:'Премиальные',price:1.32,demand:.73}};
export const supplies:Record<Supply,string>={automatic:'Автозакупка',manual:'Ручные закупки'};
const own=(o:object,key:string)=>Object.prototype.hasOwnProperty.call(o,key);
const blocked=(w:World,p:Person)=>p.died!=null||w.year-p.born<18||(p.isPlayer&&!!w.pending)||(p.jailedUntil??0)>w.year;
const defaultDetail=():Enterprise=>({id:0,owners:[],stock:0,quality:50,price:'standard',supply:'automatic',staff:[],debt:0,history:[]});
function history(w:World,v:Venture,text:string){
 const d=v.detail!;d.history.push({year:w.year,text});if(d.history.length>36)d.history.splice(0,d.history.length-36);
}
export function ensureEnterprise(w:World,p:Person,v:Venture){
 if(!v.detail){v.detail={...defaultDetail(),id:w.nextId++,owners:[p.id],history:[{year:w.year,text:'Открытие или регистрация предприятия · '+p.name+' '+p.surname}]};}
 return v.detail;
}
export function migrateEnterprises(w:World,p:Person){
 for(const v of p.ventures??[])ensureEnterprise(w,p,v);
}
export function payroll(w:World,role:Role){return Math.round(roles[role].wage*eraOfYear(w.year).tech);}
export function staffWage(w:World,e:Employee){
 return Math.round(payroll(w,e.role)*(e.shift==='short'?.6:1));
}
export function trainingFee(w:World){return Math.round(300*eraOfYear(w.year).tech);}
function contribution(w:World,e:Employee){
 const q=w.people.get(e.personId)!;
 return (e.shift==='short'?.6:1)*(1+(q.tradeSkill?.level??0)*.1)*(q.needs.energy<20?.8:1);
}
export function inputCost(w:World,v:Venture){const {war}=market(w,v.region);return Math.round(70*eraOfYear(w.year).tech*(war?1.4:1));}
export function warehouse(v:Venture){return v.level*60+(v.detail?.depotId?depotSpace:0);}
export function staffLimit(v:Venture){return v.level*2;}
const skillScore=(q:Person)=>(q.tradeSkill?.level??0)+(q.logistics?.level??0);
export function hiringCandidates(w:World,p:Person,v:Venture){
 return [...w.people.values()].filter(q=>q.id!==p.id&&!q.isPlayer&&q.died==null&&q.race!=='ghost'&&q.location===v.region&&w.year-q.born>=18&&
  (q.race!=='human'||w.year-q.born<75)&&!q.job&&!q.school&&!q.employment&&(q.jailedUntil??0)<=w.year&&w.flags['retired_'+q.id]!==true)
 .sort((a,b)=>skillScore(b)-skillScore(a)||a.id-b.id);
}
export function available(w:World,v:Venture,e:Employee){
 const q=w.people.get(e.personId);
 return !!q&&q.died==null&&w.year-q.born>=18&&q.race!=='ghost'&&q.location===v.region&&!q.school&&!q.job&&(q.jailedUntil??0)<=w.year&&q.employment?.enterpriseId===v.detail?.id;
}
export function dispatcher(w:World,v:Venture){
 const d=v.detail;
 if(!d||d.debt>=v.level*15000)return;
 let best:Person|undefined;
 for(const e of d.staff){
  if(e.role!=='manager'||!available(w,v,e))continue;
  const q=w.people.get(e.personId)!;
  if(!q.logistics||q.employment?.ownerId!==d.owners[d.owners.length-1])continue;
  if(!best||q.logistics.level>best.logistics!.level||q.logistics.level===best.logistics!.level&&q.id<best.id)best=q;
 }
 if(best)return {person:best,discount:best.logistics!.level*5};
}
export function contractOffer(w:World,v:Venture):Omit<Order,'id'>{
 const {factor}=market(w,v.region);const units=8+v.level*6;
 return {units,price:Math.max(1,Math.round(290*factor)),penalty:Math.round(90*eraOfYear(w.year).tech),year:w.year,due:w.year+1};
}
export function forecast(w:World,v:Venture,year=w.year+1):AnnualReport{
 const d=v.detail??defaultDetail(),{r,war,factor}=market(w,v.region),team=d.staff.filter(e=>available(w,v,e));
 const effort=(role:Role)=>team.filter(e=>e.role===role).reduce((sum,e)=>sum+contribution(w,e),0);
 const operators=effort('production'),sales=effort('sales'),managers=effort('manager');
 const tech=eraOfYear(w.year).tech;
 const capacity=Math.round(15+v.level*9+operators*12+managers*5);
 const demand=Math.max(0,Math.round((12+v.level*8+(r?.wealth??50)*.18+(r?.population??40)*.015+sales*12+managers*4+(d.quality-50)*.3+(d.promotionYear===year-1?18:0))*prices[d.price].demand*(war?.55:1)));
 const order=d.order&&d.order.due<=year?d.order:undefined;
 const suspended=d.debt>=v.level*15000;
 const wanted=suspended?0:Math.min(capacity,demand+(order?.units??0));
 const unitCost=inputCost(w,v);
 const affordable=d.budget===undefined?Infinity:Math.floor(d.budget/unitCost);
 const purchased=d.supply==='automatic'?Math.min(affordable,Math.max(0,wanted-d.stock)):0;
 const reserved=order?.reserve&&order.deliveries?.length===0&&d.supply==='manual'
  ?Math.min(order.units,Math.max(0,d.stock-order.units)):0;
 const usable=Math.min(wanted,d.stock+purchased-reserved);
 const contracted=order?Math.min(order.units,usable):0;
 const sold=Math.min(demand,usable-contracted);
 const missed=order?order.units-contracted:0;
 const price=Math.max(1,Math.round(250*factor*prices[d.price].price*(.85+d.quality*.003)));
 const revenue=sold*price+contracted*(order?.price??0);
 const cost=purchased*unitCost,wages=suspended?0:team.reduce((sum,e)=>sum+staffWage(w,e),0);
 const overhead=suspended?0:Math.round((650+v.level*400+(r?.danger??0)*8+(war?650:0))*tech*(d.depotId?.7:1));
 const penalties=missed*(order?.penalty??0);
 const profit=revenue-cost-wages-overhead-penalties;
 const audit=order?auditDelivery(order.units,capacity,d.stock,unitCost,d.budget,d.supply,suspended):undefined;
 return {audit,year,reserved,capacity,demand,sold,contracted,missed,revenue,supplies:cost,wages,overhead,penalties,profit,ownerDelta:profit>0?Math.max(0,profit-d.debt):profit,debtPaid:Math.min(d.debt,Math.max(0,profit)),stockLeft:d.stock+purchased-sold-contracted};
}
// Оцениваем до 2^8 графиков без изменения исходных договоров.
export function planShifts(w:World,p:Person,v:Venture,only?:number){
 const d=v.detail;
 if(!d||!p.ventures?.includes(v)||d.debt>=v.level*15000||d.staff.length>8||!d.staff.length||
    d.staff.some(e=>!available(w,v,e)||w.people.get(e.personId)?.employment?.ownerId!==p.id))return;
 const before=forecast(w,v);
 function quote(mask:number){
  const staff=d!.staff.map((e,i)=>({...e,shift:((mask>>i)&1?'short':'full') as 'short'|'full'}));
  const changes=staff.filter((e,i)=>e.shift!==(d!.staff[i].shift??'full'));
  const after=forecast(w,{...v,detail:{...d!,staff}});
  const key=[w.year,d!.id,d!.order?.id??0,...d!.staff.map(e=>e.personId+(e.shift==='short'?'s':'f')),mask,
    before.profit,after.profit,after.contracted,after.stockLeft,after.penalties,after.wages,after.capacity].join('_');
  return {before,after,changes,key};
 }
 const current=d.staff.reduce((m,e,i)=>e.shift==='short'?m|(1<<i):m,0);
 if(only!==undefined){
  const i=d.staff.findIndex(e=>e.personId===only);
  return i<0?undefined:quote(current^(1<<i));
 }
 let best=quote(current);
 for(let mask=0;mask<2**d.staff.length;mask++){
  const item=quote(mask);
  if(item.after.missed>before.missed)continue;
  if(item.after.profit>best.after.profit||item.after.profit===best.after.profit&&item.changes.length<best.changes.length)best=item;
 }
 return best;
}
// Изолированная копия только одного предприятия и его работников.
// Первый расчёт переносит склад, долг, лояльность, энергию и качество во второй год.
function secondDelivery(w:World,p:Person,v:Venture){
 if(v.detail?.order?.deliveries?.length!==0)return;
 const branch:Venture=JSON.parse(JSON.stringify(v));
 const d=branch.detail!;
 const owner={...p,isPlayer:false,ventures:[branch]};
 const sim:World={...w,year:w.year+1,history:[],flags:{},people:new Map(),log:[],playerChronicle:[]};
 for(const e of d.staff){
  const q=w.people.get(e.personId);
  if(q)sim.people.set(q.id,{...q,isPlayer:false,needs:{...q.needs},stats:{...q.stats},bio:[]});
 }
 const team=d.staff.map(e=>({e,eligible:available(sim,branch,e),before:e.loyalty}));
 settleEnterprise(sim,owner,branch);
 const firstPlan=benchmark(d.last!,team.filter(x=>x.eligible).map(x=>x.e.personId));
 const departures=team.filter(({e})=>!d.staff.includes(e)).map(({e,eligible,before})=>({
  id:e.personId,role:e.role,before,after:e.loyalty,eligible
 }));
 sim.year++;
 const cost=inputCost(sim,branch);
 const suspended=d.debt>=branch.level*15000;
 const secondTeam=d.staff.filter(e=>available(sim,branch,e)).map(e=>e.personId);
 settleEnterprise(sim,owner,branch);
 const r=d.last!;
 return {baseline:[firstPlan,benchmark(r,secondTeam)],year:sim.year,cost,suspended,departures,capacity:suspended?0:r.capacity,newDebt:Math.max(0,-r.profit+r.ownerDelta),profit:r.profit,missed:r.missed,penalties:r.penalties,supplies:r.supplies,
   contracted:r.contracted,stock:r.stockLeft,debt:d.debt,delta:owner.money-p.money};
}
// Only enterprise cash flows. A hiring fee, when applicable, is already deducted from money.
export function projectedCash(money:number,report:AnnualReport,second?:{delta:number;newDebt:number}){
 const debt=Math.max(0,-report.profit-Math.max(0,Math.floor(money)));
 const first=money+report.ownerDelta+debt;
 const last=second?money+second.delta:first;
 return {debt,cash:{first,last,low:Math.min(first,last),newDebt:debt+(second?.newDebt??0)}};
}
export function procurement(w:World,p:Person,v:Venture){
 const d=v.detail,o=d?.order;
 if(!d||!o||!p.ventures?.includes(v)||d.owners[d.owners.length-1]!==p.id||d.debt>=v.level*15000)return [];
 const year=w.year+1,next={...w,year},unit=inputCost(next,v);
 const limit=d.budget??Math.max(0,o.units-d.stock)*unit;
 const titles=['Ручные закупки','Авто с лимитом '+fmtMoney(limit),'Авто без лимита'];
 const both=Math.max(Math.max(0,o.units-d.stock)*unit,o.units*inputCost({...w,year:year+1},v));
 if(o.deliveries?.length===0&&both!==limit)titles.push('Лимит на обе партии · '+fmtMoney(both)+'/год');
 return titles.map((title,i)=>{
  const supply:Supply=i===0?'manual':'automatic';
  const budget=i===0?d.budget:i===1?limit:i===3?both:undefined;
  const removes=!!o.reserve&&i!==0;
  const detail={...d,supply,budget,order:{...o,reserve:i===0&&o.reserve}};
  const report=forecast(next,{...v,detail},year);
  const left=o.deliveries?.length===0?Math.min(o.units,report.stockLeft):undefined;
  const second=secondDelivery(w,p,{...v,detail});
  const {debt,cash}=projectedCash(p.money,report,second);
  const key=[i,w.year,p.id,d.id,d.restoreSupply?.orderId,d.restoreSupply?.supply,d.restoreSupply?.budget,o.id,o.due,o.units,d.stock,d.supply,d.budget??'none',Number(!!o.reserve),d.debt,unit,budget??'none',report.capacity,report.demand,report.wages,report.profit,report.missed,report.stockLeft,debt,second?.profit,second?.supplies,second?.missed,second?.debt,second?.delta,p.money,second?.baseline.map(x=>x.team.join("-")).join("_"),second?.capacity,second?.departures.map(x=>[x.id,x.before,x.after,Number(x.eligible)].join('-')).join('_')].join('_');
  return {cash,key,title,second,supply,budget,removes,report,debt,left,unit,current:supply===d.supply&&budget===d.budget};
 });
}
export function orderBudget(w:World,v:Venture){
 const d=v.detail,o=d?.order;
 if(!d||!o||d.supply!=='automatic'||o.due>w.year+1)return;
 const before=forecast(w,v),cost=inputCost(w,v);
 const count=Math.max(0,o.units-d.stock),amount=count*cost;
 const after=forecast(w,{...v,detail:{...d,budget:amount}});
 const reason=d.debt>=v.level*15000?'Работа приостановлена из-за долга':
  before.capacity<o.units?'Не хватает мощности · ещё '+(o.units-before.capacity)+' ед.':
  !count?'На складе достаточно запасов':!before.missed?'Текущего лимита хватает':
  amount>9999999?'Сумма превышает допустимый лимит':'';
 const key=[w.year,d.id,o.id,o.due,o.units,d.stock,cost,d.budget??'free',before.capacity,before.penalties].join('_');
 return {amount,count,before,after,reason,key};
}
export function outstanding(o:Order){
 return o.units*(o.deliveries?2-o.deliveries.length:1);
}
export function supplyQuote(w:World,v:Venture){
 const d=v.detail;
 if(!d?.order||d.supply!=='manual')return;
 const count=Math.max(0,outstanding(d.order)-d.stock);
 return {count,cost:count*inputCost(w,v),space:warehouse(v)-d.stock};
}
export function firstDeliveryQuote(w:World,p:Person,v:Venture){
 const d=v.detail,o=d?.order;
 if(!d||!o||d.supply!=='manual'||o.deliveries?.length!==0||o.due!==w.year+1||d.stock>=o.units)return;
 const count=o.units-d.stock,price=inputCost(w,v),cost=count*price;
 const before=forecast(w,v),after=forecast(w,{...v,detail:{...d,stock:o.units}});
 const reason=d.debt>=v.level*15000?'Работа приостановлена из-за долга':
  o.units>warehouse(v)?'Не хватает места на складе':after.missed?'Недостаточно мощности для всей партии':
  cost>p.money?'Не хватает '+fmtMoney(cost-p.money):'';
 const key=[p.id,d.id,o.id,o.due,o.units,d.stock,price,before.capacity,before.penalties,Number(!!o.reserve)].join('_');
 return {count,cost,before,after,reason,key};
}
export function localSupplyOffer(w:World,p:Person,v:Venture,first:boolean){
 if(first)return firstDeliveryQuote(w,p,v);
 const d=v.detail,o=d?.order,quote=supplyQuote(w,v);
 if(!d||!o||!quote?.count)return;
 const reason=quote.count>quote.space?'Недостаточно места на складе':quote.cost>p.money?'Не хватает денег':'';
 const key=[p.id,d.id,o.id,o.due,w.year,o.deliveries?.length??-1,d.stock,quote.count,quote.cost].join('_');
 return {...quote,reason,key};
}
export function saleAmount(w:World,v:Venture){
 const d=v.detail;return 6000+(v.level-1)*3000+Math.floor((d?.stock??0)*inputCost(w,v)*.5)-(d?.debt??0)-(d?.order?outstanding(d.order)*d.order.penalty:0);
}
function endEmployment(w:World,v:Venture,personId:number,reason:string){
 const d=v.detail;if(!d)return;
 d.staff=d.staff.filter(e=>e.personId!==personId);
 const q=w.people.get(personId);
 if(q?.employment?.enterpriseId===d.id){delete q.employment;if(q.died==null)noteLife(w,q,reason);}
 history(w,v,reason);
}
export function employmentOf(w:World,p:Person){
 if(!p.employment)return undefined;
 const owner=w.people.get(p.employment.ownerId),v=owner?.ventures?.find(v=>v.detail?.id===p.employment?.enterpriseId);
 const employee=v?.detail?.staff.find(e=>e.personId===p.id);
 return owner&&v&&employee?{owner,v,employee}:undefined;
}
export function employeeTitle(w:World,p:Person){const e=employmentOf(w,p);return e?roles[e.employee.role].name:undefined;}
export function leaveEnterprise(w:World,p:Person,force=false){
 if(!force&&(p.died!=null||w.pending||(p.jailedUntil??0)>w.year))return 'Увольнение сейчас недоступно';
 const e=employmentOf(w,p);if(!e){delete p.employment;return 'Нет действующего договора';}
 endEmployment(w,e.v,p.id,'Завершена работа в '+local[e.v.region][3]+'.');
 if(!force){(p.life??={}).quitYear=w.year;}
 return 'Трудовой договор прекращён';
}
const newHire=(w:World,q:Person,role:Role):Employee=>({personId:q.id,role,since:w.year,loyalty:65});
export const hiringFee=200;
export function reassignment(w:World,p:Person,v:Venture,id:number,includeContract=false){
 const d=v.detail,employee=d?.staff.find(e=>e.personId===id);
 if(!d||!employee||!p.ventures?.includes(v)||d.owners[d.owners.length-1]!==p.id||
    d.debt>=v.level*15000||!available(w,v,employee)||w.people.get(id)?.employment?.ownerId!==p.id)return;
 const next={...w,year:w.year+1};
 const before=forecast(next,v,next.year),initial=dispatcher(w,v)?.discount??0;
 const baseline=includeContract?secondDelivery(w,p,v):undefined;
 const options=(Object.keys(roles) as Role[]).filter(role=>role!==employee.role).map(role=>{
  const staff=d.staff.map(e=>e===employee?{...e,role}:e);
  const trial={...v,detail:{...d,staff}};
  return {role,contract:baseline?secondDelivery(w,p,trial):undefined,after:forecast(next,trial,next.year),discount:dispatcher(w,trial)?.discount??0};
 });
 return {before,initial,options,baseline};
}

export function hiringPreview(w:World,p:Person,v:Venture,id:number){
 const d=v.detail;
 if(!d||!p.ventures?.includes(v)||d.staff.length>=staffLimit(v)||d.debt>=v.level*15000)return;
 const q=hiringCandidates(w,p,v).find(c=>c.id===id);
 if(!q)return;
 // Only the candidate's new employment and the prospective team are simulated.
 const trial={...w,people:new Map(w.people)};
 trial.people.set(id,{...q,employment:{enterpriseId:d.id,ownerId:p.id}});
 const next={...w,year:w.year+1};
 const before=forecast(next,v,next.year),discount=dispatcher(w,v)?.discount??0;
 const baseline=secondDelivery(w,p,v);
 const options=(Object.keys(roles) as Role[]).map(role=>{
  const team={...v,detail:{...d,staff:[...d.staff,newHire(w,q,role)]}};
  const contract=baseline&&p.money>=hiringFee?secondDelivery(trial,{...p,money:p.money-hiringFee},team):undefined;
  return {role,contract,after:forecast({...trial,year:next.year},team,next.year),discount:dispatcher(trial,team)?.discount??0};
 });
 return {before,baseline,discount,options};
}

export function hireEmployee(w:World,p:Person,v:Venture,id:number,role:Role='production'){
 if(blocked(w,p)||!p.ventures?.includes(v)||!own(roles,role))return 'Управление недоступно';
 const d=ensureEnterprise(w,p,v);
 if(d.staff.length>=staffLimit(v)||d.debt>=v.level*15000)return 'Нет свободной должности или работа приостановлена';
 const q=hiringCandidates(w,p,v).find(x=>x.id===id);
 if(!q)return 'Кандидат уже недоступен';
 if(p.money<hiringFee)return 'Для оформления договора нужно '+fmtMoney(hiringFee);
 p.money-=hiringFee;d.staff.push(newHire(w,q,role));q.employment={enterpriseId:d.id,ownerId:p.id};
 q.job=null;q.careerLevel=0;if(q.life){delete q.life.work;delete q.life.quitYear;}w.flags['retired_'+q.id]=false;
 const rel=ensureRel(p,q,w.year);for(const r of [rel.a,rel.b]){r.trust=clamp(r.trust+8);r.respect=clamp(r.respect+6);if(p.location===q.location){r.met=true;r.knowledge='personal';if(r.type==='stranger')r.type='acquaintance';}else if(r.knowledge==='none')r.knowledge='documents';}
 noteLife(w,q,'Работа · '+local[v.region][3]+' · '+roles[role].name+'.');
 history(w,v,'Принят сотрудник '+q.name+' '+q.surname);return noteLife(w,p,'Нанят '+q.name+' '+q.surname+' · '+roles[role].name+'.');
}
const routes:Record<string,[number,number]>={
 northwood:[1,1],blackforest:[0,2],oldtown:[2,1],bloodquarter:[3,1],
 evermore:[2,3],silvercoast:[5,0],underground:[3,5],forgotten:[6,6]
};
export function hirePlan(year:number,legs:number,total:number){
 const options=carriers(year);
 const plans=new Map<number,{cost:number;trips:string[]}>();
 plans.set(0,{cost:0,trips:[]});
 for(let volume=5;volume<=total;volume+=5){
  for(const size of [10,5]){
   const prefix=plans.get(volume-size);
   if(!prefix)continue;
   for(const option of options){
    if(option.capacity<size)continue;
    const cost=prefix.cost+tripFee(year,legs,size,option.rate);
    const current=plans.get(volume);
    if(!current||current.cost>cost||current.cost===cost&&current.trips.length>prefix.trips.length+1)
     plans.set(volume,{cost,trips:[...prefix.trips,option.name+' × '+size]});
   }
  }
 }
 return plans.get(total)!;
}
function tripFee(year:number,legs:number,n:number,rate:number){
 return Math.ceil((20+legs*(6+2*n))*eraOfYear(year).tech*rate);
}
export function freight(w:World,p:Person,v:Venture,to:Venture,n:number,vehicleId?:number,code?:string){
 const first=code==='first'&&vehicleId!==undefined;
 if(first&&vehicleId!==0&&n>10)return;
 const quote=first?firstDeliveryQuote(w,p,to):undefined;
 if(first&&(!quote||quote.after.missed))return;
 const ownOrder=code==='cover'&&vehicleId!==undefined&&vehicleId!==0;
 const order=to.detail?.order;
 if(ownOrder&&(!order||order.deliveries?.length===0||order.due!==w.year+1||n>10||
    to.detail!.debt>=to.level*15000||forecast(w,to).capacity<order.units))return;
 const exact=first||code==='cover'&&(vehicleId===0||ownOrder);
 const batch=vehicleId===0&&(exact||code==='batch');
 if(exact&&(n<=0||n!==(quote?.count??supplyQuote(w,to)?.count)||n>500))return;
 const a=v.detail,b=to.detail;
 if(!a||!b||!p.ventures?.includes(v)||!p.ventures.includes(to)||v.region===to.region||(!exact&&!(batch?[15,20]:[5,10]).includes(n)))return;
 const [x,y]=routes[v.region],[u,z]=routes[to.region];
 const legs=Math.abs(x-u)+Math.abs(y-z);
 const vehicle=vehicleId===undefined?bestTransport(w,p):vehicleId===0?undefined:fleet(w,p).find(x=>x.id===vehicleId);
 if(vehicleId!==undefined&&vehicleId!==0&&!vehicle)return;
 const offers=carriers(w.year);
 const carrier=vehicle?undefined:code?offers.find(o=>o.code===code):offers[0];
 if(!vehicle&&!carrier&&!batch)return;
 const plan=batch?hirePlan(w.year,legs,Math.ceil(n/5)*5):undefined;
 const base=plan?.cost??tripFee(w.year,legs,n,carrier?.rate??0.6);
 const agent=vehicle?undefined:dispatcher(w,v);
 const discount=agent?.discount??0,fee=base-Math.floor(base*discount/100);
 const locked=a.order?.reserve?outstanding(a.order):0;
 const reason=carrier&&n>carrier.capacity?'Предел перевозчика · '+carrier.capacity+' ед.':a.stock<n?'Мало товара':a.stock-n<locked?'Товар в резерве':b.stock+n>warehouse(to)?'Нет места':p.money<fee?'Мало денег':'';
 const key=[a.id,b.id,n,vehicle?.id??0,fee,a.stock,b.stock,w.year,vehicle?.journeys??0,vehicle?.condition??0,first?'first':exact?'cover':batch?'batch':carrier?.code??'own',p.id,exact?b.order!.id:0,agent?.person.id??0,discount, ...(quote?[quote.key]:ownOrder?[order!.due,order!.deliveries?.length??-1,order!.units]:[])].join('_');
 return {key,fee,base,agent,vehicle,legs,reason,n,carrier,trips:plan?.trips,first,exact,locked};
}
function ship(w:World,p:Person,v:Venture,id?:number,key?:string){
 const to=p.ventures?.find(t=>t.detail?.id===id);
 const q=to&&freight(w,p,v,to,Number(key?.split('_')[2]),Number(key?.split('_')[3]),key?.split('_')[10]);
 if(!to||!q||q.key!==key)return 'Условия рейса изменились. Проверьте склады и транспорт.';
 if(q.reason)return q.reason;
 const a=v.detail!,b=to.detail!;
 if(q.vehicle&&!wearTravel(w,p,q.vehicle.id))return 'Транспорт недоступен';
 p.money-=q.fee;a.stock-=q.n;b.stock+=q.n;
 recordDispatch(w,a,q.n,q.fee,q.base-q.fee,q.vehicle?'own':'hired');
 if(a.stock>warehouse(v))a.excess=a.stock-warehouse(v);else delete a.excess;
 const method=q.vehicle?'транспорт №'+q.vehicle.id:q.trips?.join(' + ')??q.carrier?.name;
 const purpose=q.exact?' · '+(q.first?'первая партия №':'заказ №')+b.order!.id:'';
 const msg=regionName(v.region)+' → '+regionName(to.region)+' · '+q.n+' ед. · '+method+purpose;
 history(w,v,'Отправлено · '+msg+' · −'+fmtMoney(q.fee));
 history(w,to,'Получено · '+msg);
 return 'Доставлено · '+msg;
}
const passengerSeats:Record<string,number>={
 v_carriage:4,v_wagon:4,v_ship:12,v_coach:6,v_steam:8,v_car:4,v_modern_car:5,
 v_electric:5,v_dragonship:12,v_aether:6,v_portal:12
};
export function transferOffer(w:World,p:Person,v:Venture,to:Venture,id:number,vehicleId=0){
 const a=v.detail,b=to.detail,e=a?.staff.find(x=>x.personId===id),q=w.people.get(id);
 if(!a||!b||!q||!e||!p.ventures?.includes(v)||!p.ventures.includes(to)||v.region===to.region||
    q.employment?.ownerId!==p.id||b.owners[b.owners.length-1]!==p.id)return;
 const [x,y]=routes[v.region],[u,z]=routes[to.region];
 const base=Math.round((300+75*(Math.abs(x-u)+Math.abs(y-z)))*eraOfYear(w.year).tech);
 const wage=staffWage(w,e),trust=Math.floor(getRel(q,p.id)?.trust??0);
 const living=(ids:number[])=>ids.map(k=>w.people.get(k)).filter((r):r is Person=>!!r&&r.died==null);
 const spouses=living(q.spouseIds);
 const minors=living(q.children).filter(r=>w.year-r.born<18);
 const children=minors.filter(r=>r.location===v.region).sort((a,b)=>a.id-b.id);
 const home=spouses.some(r=>r.location===v.region);
 const reunion=[...spouses,...minors].some(r=>r.location===to.region);
 const separated=children.length>0&&(spouses.some(r=>r.location!==to.region)||
  children.some(c=>living(c.parents).some(r=>r!==q&&r.location!==to.region)));
 const unavailableChild=children.some(c=>c.id===w.playerId||c.employment||c.job||(c.jailedUntil??0)>w.year);
 const vehicle=vehicleId?fleet(w,p).find(a=>a.id===vehicleId):undefined;
 if(vehicleId&&!vehicle)return;
 const seats=vehicle?(PROPERTY_BY_ID.get(vehicle.catalogId)?.seats??passengerSeats[vehicle.catalogId]??1):Infinity;
 const saving=vehicle?Math.floor(base*.4):0;
 const supplement=children.length*Math.ceil(base/2),fee=base+supplement-saving;
 const required=children.length?(reunion?40:50):home?60:reunion?25:35;
 const reason=blocked(w,p)||!available(w,v,e)?'Сотрудник недоступен':
  q.transferYear===w.year?'В этом году уже был перевод':
  b.staff.length>=staffLimit(to)?'Нет свободного места':
  b.debt>=to.level*15000?'Работа приостановлена':
  separated?'Семья не согласна на разлуку с супругом или вторым родителем':
  unavailableChild?'Ребёнок сейчас не может переехать':
  e.loyalty<55?'Нужна лояльность от 55':
  seats<children.length+1?'Не хватает мест':
  trust<required?'Нужно доверие от '+required:p.money<fee?'Недостаточно денег':'';
 const key=[b.id,a.id,p.id,id,w.year,e.role,wage,fee,required,vehicleId,vehicle?.journeys??0,vehicle?.condition??0,...children.map(c=>c.id)].join('_');
 return {key,reason,fee,wage,trust,required,e,q,home,reunion,children,supplement,vehicle,seats,saving};
}
function transfer(w:World,p:Person,v:Venture,id?:number,key?:string){
 const to=p.ventures?.find(t=>t.detail?.id===Number(key?.split('_')[0]));
 const offer=to&&id&&transferOffer(w,p,v,to,id,Number(key?.split('_')[9]));
 if(!offer||!to||key!==offer.key)return 'Условия перевода изменились';
 if(offer.reason)return offer.reason;
 const {e,q,fee}=offer,a=v.detail!,b=to.detail!;
 if(offer.vehicle&&!wearTravel(w,p,offer.vehicle.id))return 'Транспорт недоступен';
 p.money-=fee;
 a.staff.splice(a.staff.indexOf(e),1);b.staff.push(e);
 q.employment!.enterpriseId=b.id;q.transferYear=w.year;
 relocateWithWarning(q,to.region);
 for(const child of offer.children){
  relocateWithWarning(child,to.region);
  child.childMove={year:w.year,region:to.region,parent:q.id};
  noteLife(w,child,'Семейный переезд · '+regionName(v.region)+' → '+regionName(to.region)+' · вместе с '+q.name);
 }
 const msg=(offer.children.length?'Семейный переезд · детей '+offer.children.length:'Перевод')+' · '+q.name+' №'+q.id+' · '+regionName(v.region)+' → '+regionName(to.region);
 history(w,v,msg+(offer.vehicle?' · транспорт №'+offer.vehicle.id:'')+' · −'+fmtMoney(fee));history(w,to,msg);
 noteLife(w,q,msg);return noteLife(w,p,msg+' · −'+fmtMoney(fee));
}
export function relocationGrant(w:World,p:Person,v:Venture,e:Employee){
 const q=w.people.get(e.personId),d=v.detail;
 if(!q||!d||!d.staff.includes(e)||!available(w,v,e)||q.employment?.ownerId!==p.id||
    q.transferYear!==w.year||q.housedYear===w.year||q.grantYear===w.year)return;
 const amount=Math.round(250*eraOfYear(w.year).tech);
 return {amount,q,key:[p.id,d.id,q.id,w.year,amount].join('_')};
}
function restorePurchases(w:World,v:Venture){
 const d=v.detail!,old=d.restoreSupply!;
 d.supply=old.supply;
 if(old.budget===undefined)delete d.budget;else d.budget=old.budget;
 if(d.order&&old.supply==='automatic')delete d.order.reserve;
 delete d.restoreSupply;
 const msg='Заказ №'+old.orderId+' · восстановлено снабжение · '+supplies[d.supply]+(d.budget===undefined?' без лимита':' · лимит '+fmtMoney(d.budget));
 history(w,v,msg);return msg;
}
// A chain requires a lesson and a direct handover of this very enterprise.
export function craftOrigin(w:World,d:Enterprise,owner:number,student:number){
 const link=d.handovers?.find(h=>h.to===owner&&h.index===d.owners.length-1);
 if(!link||link.from===student||link.year>w.year)return;
 for(let i=w.history.length-1;i>=0;i--){
  const event=w.history[i],lesson=event.lesson;
  if(!lesson||lesson.shop!==d.id||lesson.phase!=='lesson')continue;
  if(event.people[0]===owner&&lesson.origin)return;
  if(event.people[0]===link.from&&event.people[1]===owner&&lesson.year<=link.year)
   return {id:link.from,year:lesson.year,transfer:link.year};
 }
}

export function familyLesson(w:World,p:Person,v:Venture,id:number){
 const d=v.detail,e=d?.staff.find(x=>x.personId===id),q=w.people.get(id);
 if(!d||!e||!q||p===q||!p.ventures?.includes(v)||q.employment?.ownerId!==p.id||
    q.employment.enterpriseId!==d.id||!related(w,p,q))return;
 const level=q.tradeSkill?.level??0;
 const reason=w.playerId!==p.id||w.people.get(p.id)!==p||blocked(w,p)||w.pending?'Управление недоступно':
  p.location!==v.region?'Нужно приехать в регион предприятия':
  !available(w,v,e)||d.debt>=v.level*15000?'Сотрудник или предприятие недоступны':
  p.businessLessonYear===w.year?'В этом году вы уже провели занятие':
  q.tradeSkill?.year===w.year?'В этом году сотрудник уже учился':
  level>=3?'Достигнут предел квалификации':level>=v.level?'Сначала повысьте уровень предприятия':
  p.needs.energy<15||q.needs.energy<8?'Недостаточно энергии':'';
 return {q,e,reason,key:[w.year,p.id,d.id,q.id,level].join('_')};
}

export function manageEnterprise(w:World,p:Person,v:Venture,act:string,target?:number,value?:string){
 if(blocked(w,p)||!p.ventures?.includes(v))return 'Управление недоступно';
 const d=ensureEnterprise(w,p,v);
 if(act==='familyLesson'){
  const offer=familyLesson(w,p,v,target!);
  if(!offer||offer.reason||value!==offer.key)return offer?.reason||'Занятие недоступно';
  const {q,e}=offer;
  p.needs.energy-=15;p.businessLessonYear=w.year;p.businessPupil={id:q.id,shop:d.id};
  courseEffect(w,e,q);
  const pair=ensureRel(p,q,w.year);
  for(const r of [pair.a,pair.b]){r.trust=clamp(r.trust+4);r.met=true;r.knowledge='personal';}
  const origin=craftOrigin(w,d,p.id,q.id);
  const msg=(origin?'Эстафета мастерства · урок '+origin.year+' г., наследование '+origin.transfer+' г. · ':'')+'Семейный урок · наставник №'+p.id+' и ученик №'+q.id+' · квалификация '+q.tradeSkill!.level+'/3';
  w.history.push({year:w.year,type:'Семья',title:'Семейное наставничество',lesson:{shop:d.id,year:w.year,phase:'lesson',...(origin?{origin}:{})},text:msg,people:[p.id,q.id]});
  history(w,v,msg);noteLife(w,q,msg);return noteLife(w,p,msg);
 }
 if(act==='baseline'){
  const o=d.order;
  if(w.playerId!==p.id||w.people.get(p.id)!==p||!o||o.id!==target||o.baseline||o.year!==w.year||o.deliveries?.length!==0)return 'Прогноз недоступен';
  const row=procurement(w,p,v).find(x=>x.current&&x.key===value);
  if(!row?.second)return 'Проверьте условия заказа заново';
  o.baseline=row.second.baseline;
  return 'Прогноз сохранён до завершения договора и в архиве';
 }
 if(act==='retain'){
  if(w.playerId!==p.id||w.people.get(p.id)!==p||!target)return 'Проверьте владельца предприятия';
  const option=retention(w,p,v,target).find(x=>x.key===value);
  if(!option)return 'Прогноз устарел. Сравните условия заново.';
  if(option.action==='familyLesson')return manageEnterprise(w,p,v,'familyLesson',target,option.lessonKey);
  act=option.action==='train'?'train':option.action==='bonus'?'bonus':'shift';value=option.action;
 }
 if(act==='restoreSupply'||act==='keepSupply'){
  if(!d.restoreSupply||d.restoreSupply.orderId!==target||target!==d.order?.id)return 'Временный режим уже завершён';
  if(act==='restoreSupply')return restorePurchases(w,v);
  delete d.restoreSupply;
  const msg='Текущие настройки закупки сохранены после заказа №'+target;
  history(w,v,msg);return msg;
 }
 if(act==='procure'||act==='temporary'){
  const option=procurement(w,p,v).find(row=>row.key===value);
  if(!option||option.current)return 'Условия изменились. Сравните закупки заново.';
  if(act==='temporary')d.restoreSupply??={orderId:d.order!.id,supply:d.supply,budget:d.budget};
  else delete d.restoreSupply;
  d.supply=option.supply;
  if(option.budget===undefined)delete d.budget;else d.budget=option.budget;
  if(option.removes&&d.order)delete d.order.reserve;
  const msg='Заказ №'+d.order!.id+' · '+option.title+(d.restoreSupply?' до конца заказа':' постоянно')+(option.removes?' · резерв снят':'');
  history(w,v,msg);return msg;
 }
 if(act==='planShifts'){
  const plan=planShifts(w,p,v);
  if(!plan?.changes.length||plan.key!==value)return 'Прогноз изменился. Проверь график заново.';
  for(const changed of plan.changes){
   d.staff.find(e=>e.personId===changed.personId)!.shift=changed.shift;
   noteLife(w,w.people.get(changed.personId)!,'График команды · '+(changed.shift==='short'?'60%':'100%')+' · '+fmtMoney(staffWage(w,changed)));
  }
  const msg='График обновлён · сотрудников '+plan.changes.length+' · прогноз прибыли '+fmtMoney(plan.after.profit);
  history(w,v,msg);return msg;
 }
 if(act==='grant'){
  const e=d.staff.find(x=>x.personId===target),offer=e&&relocationGrant(w,p,v,e);
  if(!offer||!e||offer.key!==value)return 'Пособие недоступно';
  const {amount,q}=offer;
  if(p.money<amount)return 'Недостаточно денег';
  p.money-=amount;q.money+=amount;q.grantYear=w.year;e.loyalty=clamp(e.loyalty+6);
  const msg='Пособие на обустройство · '+q.name+' №'+q.id+' · '+fmtMoney(amount);
  history(w,v,msg);noteLife(w,q,'Получено от '+p.name+' на обустройство · +'+fmtMoney(amount));
  return noteLife(w,p,msg);
 }
 if(act==='house'){
  const e=d.staff.find(x=>x.personId===target),q=e&&w.people.get(e.personId);
  const a=homes(w,p,v).find(x=>[d.id,x.id,w.year,p.id].join('_')===value);
  if(!a||!e||!q||!available(w,v,e)||q.employment?.ownerId!==p.id||e.homeId||q.grantYear===w.year||q.transferYear!==w.year||q.housedYear===w.year)return 'Заселение недоступно';
  e.homeId=a.id;q.housedYear=w.year;e.loyalty=clamp(e.loyalty+10);
  const msg='Служебное жильё №'+a.id+' до '+(w.year+1)+' г. · '+q.name;
  history(w,v,msg);noteLife(w,q,msg);return noteLife(w,p,msg);
 }
 if(act==='transfer')return transfer(w,p,v,target,value);
 if(act==='ship')return ship(w,p,v,target,value);
 if(act==='hire')return hireEmployee(w,p,v,target!,value as Role??'production');
 if(act==='fire'){
  if(!d.staff.some(e=>e.personId===target))return 'Сотрудник не найден';
  endEmployment(w,v,target!,'Уволен(а) из '+local[v.region][3]+'.');return 'Договор прекращён';
 }
 if(act==='role'){
  const e=d.staff.find(e=>e.personId===target);
  if(!e||!value||!own(roles,value))return 'Должность недоступна';
  if(e.role===value)return 'Должность не изменилась';
  e.role=value as Role;history(w,v,'Назначение · '+roles[e.role].name);return 'Должность изменена';
 }
 if(act==='shift'||act==='train'||act==='logistics'){
  const e=d.staff.find(e=>e.personId===target),q=e&&w.people.get(e.personId);
  if(!e||!q||!available(w,v,e)||q.employment?.ownerId!==p.id||d.debt>=v.level*15000)return 'Сотрудник или предприятие недоступны';
  if(act==='shift'){
   if(value!=='short'&&value!=='full'||value===(e.shift??'full'))return 'Смена не изменена';
   e.shift=value;
   const msg=(value==='short'?'Сокращённая смена':'Полная смена')+' · оклад '+fmtMoney(staffWage(w,e));
   history(w,v,q.name+' · '+msg);noteLife(w,q,msg);return msg;
  }
  if(act==='logistics'){
   const level=q.logistics?.level??0,price=trainingFee(w);
   if(e.role!=='manager'||level>=3||q.logistics?.year===w.year)return 'Курс недоступен';
   if(p.money<price||q.needs.energy<8)return 'Не хватает денег или энергии';
   p.money-=price;q.needs.energy-=8;q.logistics={level:level+1,year:w.year};
   const msg='Логистика · '+q.name+' · уровень '+(level+1)+'/3';
   history(w,v,msg+' · −'+fmtMoney(price));noteLife(w,q,msg);
   return noteLife(w,p,msg);
  }
  const level=q.tradeSkill?.level??0,fee=trainingFee(w);
  if(q.tradeSkill?.year===w.year||level>=3)return 'Обучение уже пройдено';
  if(p.money<fee||q.needs.energy<8)return 'Нужно '+fmtMoney(fee)+' и 8 энергии сотрудника';
  p.money-=fee;courseEffect(w,e,q);
  const msg='Квалификация повышена до '+(level+1)+'/3';
  noteLife(w,q,msg);history(w,v,q.name+' · '+msg+' · '+fmtMoney(fee));
  return noteLife(w,p,'Обучение · '+q.name+' · −'+fmtMoney(fee));
 }
 if(act==='bonus'){
  const e=d.staff.find(e=>e.personId===target),q=e&&w.people.get(e.personId);
  if(!e||!q||!available(w,v,e)||e.bonusYear===w.year||p.money<500)return 'Премия раз в год; требуется $500';
  p.money-=500;q.money+=500;e.loyalty=clamp(e.loyalty+15);e.bonusYear=w.year;const rel=ensureRel(q,p,w.year).a;rel.trust=clamp(rel.trust+5);history(w,v,'Премия · '+q.name);return 'Премия выплачена · лояльность +15';
 }
 if(act==='price'&&value&&own(prices,value)){d.price=value as Price;return 'Цены · '+prices[d.price].name;}
 if(act==='depot'){
  if(!target||d.depotId||!sites(w,p,v).some(a=>a.id===target))return 'Помещение недоступно';
  d.depotId=target;delete d.excess;
  history(w,v,'Склад в здании №'+target);return 'Склад расширен на 30 единиц';
 }
 if(act==='unstore'){
  if(!d.depotId)return 'Нет дополнительного склада';
  releaseDepot(v);history(w,v,'Здание освобождено');return 'Здание снова доступно для аренды';
 }
 if(act==='orderLimit'){
  const quote=orderBudget(w,v);
  if(!quote||quote.key!==value)return 'Условия изменились. Проверьте расчёт заново';
  if(quote.reason)return quote.reason;
  d.budget=quote.amount;
  const msg='Лимит под заказ №'+d.order!.id+' · '+fmtMoney(d.budget);
  history(w,v,msg);return msg;
 }
 if(act==='budget'){
  if(d.supply!=='automatic')return 'Сначала включите автозакупки';
  if(value==='none'){delete d.budget;return 'Ограничение расходов снято';}
  if(!value||!/^\d{1,7}$/.test(value))return 'Введите целую сумму от 0 до 9 999 999';
  d.budget=Number(value);
  return 'Лимит автозакупки на год · '+fmtMoney(d.budget);
 }
 if(act==='reserve'){
  if(!d.order||d.order.deliveries?.length!==0||d.supply!=='manual')return 'Резерв доступен до первой поставки при ручных закупках';
  d.order.reserve=!d.order.reserve;
  const msg=d.order.reserve?'Вторая партия защищена от розничной продажи':'Резерв снят';
  history(w,v,msg);return msg;
 }
 if(act==='receiveShipment'){
  const source=p.ventures.find(store=>store!==v&&store.detail?.id===target);
  return source?ship(w,p,source,d.id,value):'Предприятие отправителя недоступно';
 }
 if(act==='compareBuy'){
  const dest=p.ventures.find(store=>store!==v&&store.detail?.id===target);
  const first=value?.startsWith('first_')??false;
  const offer=dest&&localSupplyOffer(w,p,dest,first);
  if(!dest||!offer||value!==(first?'first_':'all_')+offer.key)
   return 'Условия изменились. Проверьте стоимость заново';
  if(offer.reason)return offer.reason;
  return manageEnterprise(w,p,dest,first?'firstBatch':'cover',undefined,first?offer.key:undefined);
 }
 if(act==='firstBatch'){
  const offer=firstDeliveryQuote(w,p,v);
  if(!offer||offer.key!==value)return 'Условия изменились. Проверьте закупку заново';
  if(offer.reason)return offer.reason;
  p.money-=offer.cost;d.stock+=offer.count;
  const msg='Первая поставка №'+d.order!.id+' · закуплено '+offer.count+' ед. · −'+fmtMoney(offer.cost);
  history(w,v,msg);return noteLife(w,p,msg);
 }
 if(act==='wholesale'){
  const offer=wholesale(w,p,v);
  if(!offer||offer.key!==value||w.playerId!==p.id||w.people.get(p.id)!==p||w.pending)return 'Проверьте условия оптовой закупки заново';
  if(offer.reason)return offer.reason;
  const {count,unit,goods,freight,total,hub,discount,trips}=offer;
  const bills=d.order!.invoices??=[];
  bills.push({serial:bills.length+1,year:w.year,payer:p.id,count,unit,goods,freight,total,hub,discount,trips});
  d.stock+=count;p.money-=total;
  const msg='Опт · заказ №'+d.order!.id+' · '+offer.count+' ед. · −'+fmtMoney(offer.total)+' с доставкой '+fmtMoney(offer.freight);
  history(w,v,msg);return noteLife(w,p,msg);
 }
 if(act==='cover'){
  const quote=supplyQuote(w,v);
  if(!quote||!quote.count)return 'Нет потребности в закупке';
  if(quote.count>quote.space)return 'Недостаточно места на складе';
  if(p.money<quote.cost)return 'Нужно '+fmtMoney(quote.cost);
  p.money-=quote.cost;d.stock+=quote.count;
  const msg='Закупка по заказу №'+d.order!.id+' · '+quote.count+' ед. · −'+fmtMoney(quote.cost);
  history(w,v,msg);return noteLife(w,p,msg);
 }
 if(act==='supply'&&value&&own(supplies,value)){d.supply=value as Supply;
  if(value==='automatic'&&d.order)delete d.order.reserve;
 return 'Снабжение · '+supplies[d.supply];}
 if(act==='stock'){
  const count=Number(value);if(![10,25].includes(count)||d.stock+count>warehouse(v))return 'Недостаточно места на складе';
  const cost=count*inputCost(w,v);if(p.money<cost)return 'Нужно '+fmtMoney(cost);
  p.money-=cost;d.stock+=count;history(w,v,'Закуплено '+count+' ед. · '+fmtMoney(cost));return 'Запасы пополнены';
 }
 if(act==='quality'){
  if(d.qualityYear===w.year||d.quality>=100||p.money<900||p.needs.energy<8)return 'Нужно $900 и 8 энергии; улучшение раз в год';
  p.money-=900;p.needs.energy-=8;d.quality=clamp(d.quality+10);d.qualityYear=w.year;history(w,v,'Качество +10');return 'Качество повышено';
 }
 if(act==='promotion'){
  if(d.promotionYear===w.year||p.money<700)return 'Продвижение раз в год; нужно $700';
  p.money-=700;d.promotionYear=w.year;history(w,v,'Продвижение продукции');return 'Спрос следующего года +18 до рыночных поправок';
 }
 if(act==='order'||act==='contract'){
  if(d.order||d.debt>=v.level*15000)return 'Заказ недоступен';
  d.order={...contractOffer(w,v),id:w.nextId++};
  if(act==='contract'){
   d.order.deliveries=[];
   history(w,v,'Договор №'+d.order.id+' · две поставки по '+d.order.units+' ед.');
   return 'Цена закреплена на два года';
  }
  history(w,v,'Принят заказ №'+d.order.id+' · '+d.order.units+' ед.');return 'Заказ принят до следующего года';
 }
 if(act==='repay'){
  const amount=Math.min(d.debt,Math.max(0,Math.floor(p.money)));
  if(!amount)return 'Нет средств или задолженности';
  p.money-=amount;d.debt-=amount;history(w,v,'Погашена задолженность '+fmtMoney(amount));return 'Погашено '+fmtMoney(amount);
 }
 return 'Неизвестное действие';
}
export function settleEnterprise(w:World,p:Person,v:Venture,onWage?:(person:Person,amount:number)=>void){
 const d=ensureEnterprise(w,p,v);
 if(d.last?.year===w.year)return;
 for(const e of [...d.staff])if(!available(w,v,e))endEmployment(w,v,e.personId,'Договор прекращён: сотрудник недоступен.');
 const report=forecast(w,v,w.year);
 const suspended=d.debt>=v.level*15000;
 const team=[...d.staff];
 for(const e of team){
  const q=w.people.get(e.personId)!;
  if(!suspended){
   const wage=staffWage(w,e);q.money+=wage;onWage?.(q,wage);w.flags['income_'+q.id]=wage;q.stats.xp+=12;
   const light=e.shift==='short';
   q.needs.energy=clamp(q.needs.energy+(light?6:-4));
   e.loyalty=clamp(e.loyalty+(report.profit>=0?2:-8)+(light?3:q.needs.energy<20?-3:0));
  }else e.loyalty=clamp(e.loyalty-25);
  if(e.loyalty<20)endEmployment(w,v,e.personId,'Сотрудник ушёл из-за финансовых трудностей.');
 }
 d.stock=report.stockLeft;
 if(d.excess!==undefined){
  if(d.stock<=warehouse(v))delete d.excess;
  else d.excess=d.stock-warehouse(v);
 }
 if(d.order&&d.order.due<=w.year){
  const o=d.order;
  if(o.deliveries){
   delete o.reserve;
   const record=receipt(report);
   if(o.baseline)record.actual=benchmark(report,team.map(e=>e.personId));
   (o.receipts??=[]).push(record);
   o.deliveries.push({year:w.year,units:o.units,delivered:report.contracted,fine:report.penalties});
   if(o.deliveries.length===1)o.due=w.year+1;
   else {
    if(d.completed)d.previous=[d.completed,...(d.previous??[])].slice(0,4);
    d.completed=o;delete d.order;
   }
  }else delete d.order;
  if(!d.order&&d.restoreSupply)restorePurchases(w,v);
  const msg='Заказ №'+o.id+(o.deliveries?' · поставка '+o.deliveries.length+'/2':'')+' · выполнено '+report.contracted+'/'+o.units+(report.missed?' · неустойка '+fmtMoney(report.penalties):' · исполнен полностью');
  history(w,v,msg);w.history.push({year:w.year,type:'Экономика',title:local[v.region][3],text:msg,people:[p.id]});
  if(!report.missed)d.quality=clamp(d.quality+2);else d.quality=clamp(d.quality-3);
 }
 if(report.profit>=0){
  d.debt-=report.debtPaid;report.ownerDelta=report.profit-report.debtPaid;p.money+=report.ownerDelta;
 }else{
  const loss=-report.profit,paid=Math.min(loss,Math.max(0,Math.floor(p.money)));p.money-=paid;d.debt+=loss-paid;report.ownerDelta=paid?-paid:0;
 }
 v.profit=report.profit;d.last=report;
 if(p.isPlayer)noteLife(w,p,local[v.region][3]+' · результат '+fmtMoney(report.profit)+' · наличные '+fmtMoney(report.ownerDelta)+(d.debt?' · долг '+fmtMoney(d.debt):'')+'.');
}
export function closeEnterprise(w:World,p:Person,v:Venture){
 const d=ensureEnterprise(w,p,v);
 for(const e of [...d.staff])endEmployment(w,v,e.personId,'Предприятие '+local[v.region][3]+' закрыто или продано.');
 w.history.push({year:w.year,type:'Экономика',title:'Закрытие предприятия №'+d.id,text:local[v.region][3],people:[p.id]});
}
// Isolate the staffing change. Keep market, order, stock and sites constant.
export function inheritedPosition(v:Venture){
 const d=v.detail;
 const h=d?.handovers?.[d.handovers.length-1];
 if(!d||!h?.team||!h.formerRole||h.to!==d.owners[d.owners.length-1])return;
 const role=h.formerRole;
 const target=h.team.filter(e=>e.role===role).length+1;
 const current=d.staff.filter(e=>e.role===role).length;
 return {role,target,current,missing:Math.max(0,target-current),year:h.year};
}

export function staffSuccession(w:World,v:Venture,h:Person){
 const d=v.detail;
 const departing=d?.staff.find(e=>e.personId===h.id);
 if(!d||!departing)return;
 const staff=d.staff.filter(e=>e.personId!==h.id);
 const before=forecast(w,v),after=forecast(w,{...v,detail:{...d,staff}});
 return {role:roles[departing.role].name,before,after,staff:staff.length};
}

export function inheritEnterprises(w:World,p:Person,h?:Person){
 if(!p.ventures?.length)return '';
 const copy=p.ventures.splice(0);
 if(!h){for(const v of copy)closeEnterprise(w,p,v);return ' Предприятия закрыты: нет наследника.';}
 for(const v of copy){
  const d=ensureEnterprise(w,p,v);
  const formerRole=d.staff.find(e=>e.personId===h.id)?.role;
  d.owners.push(h.id);
  if(d.depotId&&!h.assetRecords?.some(a=>a.id===d.depotId))releaseDepot(v);
  for(const e of [...d.staff]){
   const q=w.people.get(e.personId);
   if(e.homeId&&!h.assetRecords?.some(a=>a.id===e.homeId))delete e.homeId;
   if(q===h)endEmployment(w,v,e.personId,'Сотрудник стал владельцем предприятия.');
   else if(q?.employment?.enterpriseId===d.id)q.employment.ownerId=h.id;
  }
  (d.handovers??=[]).push({index:d.owners.length-1,...(formerRole?{formerRole}:{}),team:d.staff.map(({personId,role})=>({personId,role})),from:p.id,to:h.id,year:w.year,stock:d.stock,debt:d.debt,
   orderId:d.order?.id,units:d.order?outstanding(d.order):0});
  history(w,v,'Новый владелец · '+h.name+' '+h.surname);
 }
 (h.ventures??=[]).push(...copy);
 return ' Предприятия переходят к наследнику · '+copy.map(x=>local[x.region][3]+(x.detail?.debt?' (долг '+fmtMoney(x.detail.debt)+')':'')).join(', ')+'.';
}
export function validateEnterprises(w:World,ids:Set<number>){
 const assigned=new Set<number>(),workers=new Set<number>(),links=new Map<number,Employment>();
 const int=(x:unknown,min:number,max:number)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=min&&x<=max;
 const pct=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=100;
 const date=(x:unknown)=>typeof x==='number'&&Number.isSafeInteger(x)&&x<=w.year;
 const addId=(id:number)=>{if(!int(id,1,Number.MAX_SAFE_INTEGER-1)||ids.has(id))throw Error('Повтор ID предприятия или заказа');ids.add(id);w.nextId=Math.max(w.nextId,id+1);};
 for(const p of w.people.values()){
  if(p.businessPupil!==undefined){
   const record=p.businessPupil,student=record&&w.people.get(record.id);
   if(!student||student===p||p.businessLessonYear!==w.year||student.tradeSkill?.year!==w.year||
    !int(record.shop,1,w.nextId-1)||w.people.has(record.shop))
    throw Error('Некорректная ссылка семейного урока');
  }
  if(p.businessLessonYear!==undefined&&!int(p.businessLessonYear,p.born+18,Math.min(w.year,p.died??w.year)))throw Error('Неверный год семейного урока');
  if(p.grantYear!==undefined&&(!int(p.grantYear,p.born+18,w.year)||p.transferYear===undefined||p.grantYear>p.transferYear||p.grantYear===p.housedYear))throw Error('Некорректное пособие');
  if(p.housedYear!==undefined&&(!int(p.housedYear,p.born+18,w.year)||p.transferYear===undefined||p.housedYear>p.transferYear))throw Error('Неверный год заселения');
  if(p.transferYear!==undefined&&!int(p.transferYear,p.born+18,p.died??w.year))throw Error('Неверный год перевода');
  for(const skill of [p.tradeSkill,p.logistics])
  if(skill!==undefined&&(!skill||!int(skill.level,1,3)||!int(skill.year,p.born+18+skill.level-1,p.died??w.year)||skill.year>w.year))throw Error('Некорректная квалификация');
  if(p.ventures!==undefined&&!Array.isArray(p.ventures))throw Error('Некорректные предприятия');
  for(const v of p.ventures??[]){
   if(!v||!own(local,v.region)||!int(v.level,1,4)||!date(v.since)||!Number.isFinite(v.profit))throw Error('Некорректное предприятие');
   const d=v.detail;if(d===undefined)continue;
   if(!d||!Array.isArray(d.owners)||!d.owners.length||d.owners[d.owners.length-1]!==p.id||d.owners.some(id=>!w.people.has(id))||!int(d.stock,0,warehouse(v)+(d.excess===undefined?0:depotSpace))||!pct(d.quality)||
    d.budget!==undefined&&!int(d.budget,0,9999999)||!own(prices,d.price)||!own(supplies,d.supply)||!Array.isArray(d.staff)||d.staff.length>staffLimit(v)||!int(d.debt,0,Number.MAX_SAFE_INTEGER)||
    ![d.promotionYear,d.qualityYear].every(x=>x===undefined||date(x))||!Array.isArray(d.history)||d.history.some(x=>!x||!date(x.year)||typeof x.text!=='string'))throw Error('Некорректное управление предприятием');
   if(d.restoreSupply!==undefined){
    const r=d.restoreSupply;
    if(!r||!d.order||r.orderId!==d.order.id||!own(supplies,r.supply)||r.budget!==undefined&&!int(r.budget,0,9999999))throw Error('Повреждён временный режим снабжения');
   }
   if(d.handovers!==undefined){
    const changes=d.handovers;
    if(!Array.isArray(changes)||changes.length>=d.owners.length)throw Error('Повреждена история предприятия');
    let since=v.since;
    for(const [n,x] of changes.entries()){
     const index=d.owners.length-changes.length+n;
     if(!x||x.index!==index||x.from!==d.owners[index-1]||x.to!==d.owners[index]||
       !int(x.year,since,w.year)||!int(x.stock,0,240+depotSpace)||!int(x.debt,0,Number.MAX_SAFE_INTEGER)||
       !int(x.units,0,200)||(x.units===0?x.orderId!==undefined:!int(x.orderId,1,Number.MAX_SAFE_INTEGER)))
      throw Error('Повреждена история предприятия');
     if(x.formerRole!==undefined&&(!Array.isArray(x.team)||x.team.length>=8||
        typeof x.formerRole!=='string'||!own(roles,x.formerRole)))throw Error('Повреждена должность наследника');
     if(x.team!==undefined){
      if(!Array.isArray(x.team)||x.team.length>8)throw Error('Повреждён состав при передаче');
      const seen=new Set<number>();
      for(const row of x.team){
       const person=row&&w.people.get(row.personId);
       if(!person||seen.has(row.personId)||row.personId===x.from||row.personId===x.to||
          person.born>x.year||(person.died!=null&&person.died<x.year)||typeof row.role!=='string'||!own(roles,row.role))
        throw Error('Повреждён состав при передаче');
       seen.add(row.personId);
      }
     }
     since=x.year;
    }
   }
   validateDispatches(w,v);
   validateDepot(w,p,v,assigned);
   addId(d.id);
   for(const e of d.staff){
    const q=w.people.get(e?.personId);
    if(!q||q.id===p.id||workers.has(q.id)||!own(roles,e.role)||!date(e.since)||!pct(e.loyalty)||e.shift!==undefined&&e.shift!=='full'&&e.shift!=='short'||e.bonusYear!==undefined&&!date(e.bonusYear))throw Error('Некорректный сотрудник');
    if(e.homeId!==undefined){
     const home=p.assetRecords?.find(a=>a.id===e.homeId);
     if(!home||!fitsHome(w,v,home)||assigned.has(home.id)||q.housedYear!==w.year||q.location!==v.region)throw Error('Неверное служебное жильё');
     assigned.add(home.id);
    }
    workers.add(q.id);links.set(q.id,{enterpriseId:d.id,ownerId:p.id});
   }
   if(d.previous!==undefined){
    if(!d.completed||!Array.isArray(d.previous)||d.previous.length>4)throw Error('Повреждён архив договоров');
    let boundary=d.completed.year;
    for(const past of d.previous){
     if(!past||!Array.isArray(past.deliveries)||past.due>boundary)throw Error('Неверный порядок договоров');
     boundary=past.year;
    }
   }
   for(const o of [d.order,d.completed,...(d.previous??[])]){

    if(o===undefined)continue;
    if(!o||!date(o.year)||!int(o.units,1,100)||!int(o.price,1,20000)||!int(o.penalty,1,20000))throw Error('Некорректный заказ');
    addId(o.id);
    checkInvoices(w,v,o);
    checkBaseline(o,id=>w.people.has(id));
    const entries=o.deliveries;
    if(o.reserve!==undefined&&(typeof o.reserve!=='boolean'||d.supply!=='manual'||entries?.length!==0))throw Error('Некорректный резерв заказа');
    if(entries===undefined){
     checkReceipts(o);
     if(o===d.completed||!int(o.due,o.year+1,o.year+1))throw Error('Некорректный заказ');
     continue;
    }
    const done=o!==d.order;
    if(!Array.isArray(entries)||(done?entries.length!==2:entries.length>1)||
       o.year<v.since||o.due!==o.year+(done?2:entries.length+1)||(!done&&o.due!==w.year+1)||
       entries.some((x,i)=>!x||!date(x.year)||x.year!==o.year+i+1||x.units!==o.units||
         !int(x.delivered,0,o.units)||x.fine!==(o.units-x.delivered)*o.penalty))
     throw Error('Некорректная история поставок');
    checkReceipts(o);
   }
   if(d.last){
    const x=d.last;if(!date(x.year)||x.reserved!==undefined&&!int(x.reserved,0,x.stockLeft)||![x.capacity,x.demand,x.sold,x.contracted,x.missed,x.revenue,x.supplies,x.wages,x.overhead,x.penalties,x.debtPaid,x.stockLeft].every(n=>int(n,0,Number.MAX_SAFE_INTEGER))||
    !Number.isSafeInteger(x.profit)||!Number.isSafeInteger(x.ownerDelta)||x.profit!==x.revenue-x.supplies-x.wages-x.overhead-x.penalties||x.sold+x.contracted>x.capacity)throw Error('Некорректный отчёт предприятия');
    validateAudit(x);
   }
  }
 }
 for(const p of w.people.values()){
  const link=links.get(p.id);
  if(link&&(!p.employment||p.employment.enterpriseId!==link.enterpriseId||p.employment.ownerId!==link.ownerId)||!link&&p.employment)throw Error('Нарушена связь сотрудника с предприятием');
  migrateEnterprises(w,p);
 }
}

// Compare the same forecasts that back the confirmation keys. No extra simulation.
export function purchaseRank(rows:ReturnType<typeof procurement>,priority:'delivery'|'profit'){
 return rows.map((r,index)=>{
  const missed=r.report.missed+(r.second?.missed??0);
  const profit=r.report.profit+(r.second?.profit??0);
  const debt=r.second?.debt??r.debt;
  return {index,missed,profit,debt,row:r};
 }).sort((a,b)=>
  (priority==='delivery'?a.missed-b.missed||b.profit-a.profit:b.profit-a.profit||a.missed-b.missed)
  ||a.debt-b.debt||Number(b.row.current)-Number(a.row.current)
  ||Number(a.row.removes)-Number(b.row.removes)||a.index-b.index);
}

function courseEffect(w:World,e:Employee,q:Person){
 q.needs.energy-=8;q.tradeSkill={level:(q.tradeSkill?.level??0)+1,year:w.year};
 e.loyalty=clamp(e.loyalty+5);q.stats.xp+=10;
}

// Each intervention starts from the same current plan. The preview never pays an NPC.
export function retention(w:World,p:Person,v:Venture,id:number,base=procurement(w,p,v).find(r=>r.current)){
 const d=v.detail,e=d?.staff.find(x=>x.personId===id),q=w.people.get(id);
 if(!d||!e||!q||!available(w,v,e)||q.employment?.ownerId!==p.id||
    !base?.second?.departures.some(x=>x.id===id&&x.eligible))return [];
 const lesson=familyLesson(w,p,v,id);
 const options=['bonus','train','familyLesson',e.shift==='short'?'full':'short'] as const;
 return options.flatMap(action=>{
  const personal=action==='familyLesson';
  if(personal&&(!lesson||lesson.reason))return [];
  const lessonKey=personal?lesson!.key:undefined;
  const fee=action==='bonus'?500:action==='train'?trainingFee(w):0;
  if(fee&&p.money<fee||action==='bonus'&&e.bonusYear===w.year)return [];
  let preview=w,course:{energy:number;level:number}|undefined;
  const changed:Employee={...e};
  if(action==='bonus')changed.loyalty=clamp(e.loyalty+15);
  else if(action==='train'||personal){
   if(q.tradeSkill?.year===w.year||(q.tradeSkill?.level??0)>=3||q.needs.energy<8)return [];
   const student={...q,needs:{...q.needs},stats:{...q.stats}};
   courseEffect(w,changed,student);
   course={energy:student.needs.energy,level:student.tradeSkill!.level};
   const people=new Map<number,Person>();
   for(const member of d.staff){
    const worker=w.people.get(member.personId);
    if(worker)people.set(worker.id,worker===q?student:worker);
   }
   preview={...w,people};
  }else changed.shift=action;
  const branch={...v,detail:{...d,staff:d.staff.map(x=>x===e?changed:x)}};
  const first=forecast({...preview,year:w.year+1},branch,w.year+1);
  const second=secondDelivery(preview,{...p,money:p.money-fee},branch)!;
  const stays=!second.departures.some(x=>x.id===id);
  const delta=second.delta-fee;
  const key=[base.key,id,action,lessonKey,personal?p.needs.energy:undefined,course?.level,course?.energy,fee,first.contracted,first.profit,second.capacity,second.contracted,second.debt,delta,Number(stays)].join('_');
  return [{action,key,lessonKey,first,second,stays,delta,fee,course}];
 });
}

// Full cartons from the nearest trade hub. Local exact purchases need no transport.
export function wholesale(w:World,p:Person,v:Venture){
 const d=v.detail,o=d?.order,exact=supplyQuote(w,v);
 if(!d||!o||!exact?.count||o.due!==w.year+1||!p.ventures?.includes(v)||d.owners[d.owners.length-1]!==p.id)return;
 const count=Math.max(20,Math.ceil(exact.count/10)*10);
 const hub=v.region==='oldtown'?'northwood':'oldtown';
 const [x,y]=routes[v.region], [u,z]=routes[hub];
 const plan=hirePlan(w.year,Math.abs(x-u)+Math.abs(y-z),count);
 const agent=dispatcher(w,v),discount=agent?.discount??0;
 const freight=plan.cost-Math.floor(plan.cost*discount/100);
 const unit=inputCost(w,v),goods=Math.ceil(count*unit*85/100),total=goods+freight;
 const extra=count-exact.count,saving=exact.cost-total;
 const reason=d.debt>=v.level*15000?'Производство остановлено':count>exact.space?'Не хватает места · '+(count-exact.space)+' ед.':
  p.money<total?'Не хватает '+fmtMoney(total-p.money):'';
 const key=[w.year,p.id,d.id,o.id,o.due,d.stock,exact.space,exact.count,unit,count,goods,freight,agent?.person.id,discount,hub,v.region,o.invoices?.length??0].join('_');
 return {key,count,unit,discount,goods,total,freight,extra,saving,reason,trips:plan.trips,hub};
}


function checkInvoices(w:World,v:Venture,o:Order){
 if(o.invoices===undefined)return;
 const error='Повреждена оптовая накладная';
 if(!Array.isArray(o.invoices)||!o.invoices.length)throw Error(error);
 let last=o.year;
 for(const [i,bill] of o.invoices.entries()){
  if(!bill||bill.serial!==i+1||!Number.isSafeInteger(bill.year)||bill.year<last||bill.year>w.year||bill.year>=o.due||
    !v.detail!.owners.includes(bill.payer)||!Number.isSafeInteger(bill.count)||bill.count%10||bill.count<20||
    bill.count>Math.max(20,Math.ceil(o.units*(o.deliveries?2:1)/10)*10)||
    ![0,5,10,15].includes(bill.discount)||!Array.isArray(bill.trips)||
    bill.hub!==(v.region==='oldtown'?'northwood':'oldtown'))throw Error(error);
  last=bill.year;
  const tech=eraOfYear(last).tech;
  if(![Math.round(70*tech),Math.round(70*tech*1.4)].includes(bill.unit)||
    bill.goods!==Math.ceil(bill.count*bill.unit*85/100)||bill.total!==bill.goods+bill.freight)throw Error(error);
  const [x,y]=routes[v.region],[u,z]=routes[bill.hub];
  const plan=hirePlan(last,Math.abs(x-u)+Math.abs(y-z),bill.count);
  if(bill.freight!==plan.cost-Math.floor(plan.cost*bill.discount/100)||
    bill.trips.length!==plan.trips.length||bill.trips.some((t,i)=>t!==plan.trips[i]))throw Error(error);
 }
}
