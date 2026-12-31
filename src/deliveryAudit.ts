import type {AnnualReport,Supply,Order} from './enterprise';
import {fmtMoney} from './core';

export type DeliveryAudit={
 stock:number;cost:number;limit?:number;mode:Supply;stopped:boolean;
 debt:number;capacity:number;manual:number;budget:number;
};
export function auditDelivery(units:number,capacity:number,stock:number,cost:number,limit:number|undefined,mode:Supply,stopped:boolean):DeliveryAudit{
 // First isolate impossible production. Only the remaining units require supplies.
 const debt=stopped?units:0;
 const excess=Math.max(0,units-debt-capacity);
 const shortage=Math.max(0,units-debt-excess-stock);
 const manual=mode==='manual'?shortage:0;
 const budget=mode==='automatic'&&limit!==undefined?Math.max(0,shortage-Math.floor(limit/cost)):0;
 return {stock,cost,...(limit===undefined?{}:{limit}),mode,stopped,debt,capacity:excess,manual,budget};
}
const causes={debt:'Приостановка из-за долга',capacity:'Не хватило мощности',manual:'Не хватило запасов',budget:'Ограничение закупок'};
const keys=Object.keys(causes) as (keyof typeof causes)[];
export function validateAudit(r:Receipt){
 const a=r.audit;
 if(a===undefined)return;
 const invalid=()=>{throw Error('Повреждён разбор поставки');};
 if(!a||!Number.isSafeInteger(a.cost)||a.cost<1||!Number.isSafeInteger(a.stock)||a.stock<0||
    a.limit!==undefined&&(!Number.isSafeInteger(a.limit)||a.limit<0||a.limit>9999999)||
    !['manual','automatic'].includes(a.mode)||typeof a.stopped!=='boolean')return invalid();
 const n=r.contracted+r.missed;
 const expected=auditDelivery(n,r.capacity,a.stock,a.cost,a.limit,a.mode,a.stopped);
 const bought=r.supplies/a.cost;
 const target=a.stopped?0:Math.min(r.capacity,r.demand+n);
 const allowed=a.limit===undefined?Infinity:Math.floor(a.limit/a.cost);
 if(n<1||n>100||keys.some(k=>a[k]!==expected[k])||keys.reduce((sum,k)=>sum+a[k],0)!==r.missed||
    bought!==(a.mode==='manual'?0:Math.min(allowed,Math.max(0,target-a.stock)))||
    a.stock+bought!==r.stockLeft+r.sold+r.contracted)return invalid();
}
export function auditView(a:DeliveryAudit|undefined){
 if(!a)return '';
 const rows=keys.filter(k=>a[k]).map(k=>'<div class="kv"><span>'+causes[k]+'</span><b>'+a[k]+' ед.</b></div>').join('');
 const mode=a.mode==='manual'?'Ручное снабжение':a.limit===undefined?'Автозакупки без лимита':'Лимит '+fmtMoney(a.limit);
 return '<div class="depot" data-audit><b>'+(rows?'Почему не хватило товара':'Поставка выполнена полностью')+
  '</b>'+rows+'<p class="mini">На начало расчёта · '+a.stock+' ед. на складе · цена закупки '+fmtMoney(a.cost)+' за ед. · '+mode+'</p></div>';
}

// Keep only the inputs needed to verify the receipt independently of today's prices.
export type Receipt={actual?:Benchmark}&Pick<AnnualReport,'year'|'capacity'|'demand'|'sold'|'contracted'|'missed'|'stockLeft'|'supplies'|'audit'>;
export function receipt(r:AnnualReport):Receipt{
 const {year,capacity,demand,sold,contracted,missed,stockLeft,supplies,audit}=r;
 return {year,capacity,demand,sold,contracted,missed,stockLeft,supplies,audit};
}
export function checkReceipts(o:Order){
 if(o.receipts===undefined)return;
 if(!Array.isArray(o.receipts)||!o.deliveries||!o.receipts.length||o.receipts.length>o.deliveries.length)
  throw Error('Некорректный архив поставок');
 for(const [i,r] of o.receipts.entries()){
  const row=o.deliveries[o.deliveries.length-o.receipts.length+i];
  if(!r?.audit||r.year!==row.year||r.contracted!==row.delivered||r.missed!==row.units-row.delivered||
     ![r.capacity,r.demand,r.sold,r.stockLeft,r.supplies].every(x=>Number.isSafeInteger(x)&&x>=0)||
     r.sold+r.contracted>r.capacity||r.sold>r.demand)throw Error('Неверные данные поставки');
  validateAudit(r);
 }
}
export function contractSummary(o:Order){
 const rows=o.deliveries;
 if(!rows||rows.length!==2)return '';
 const delivered=rows[0].delivered+rows[1].delivered,units=2*o.units;
 const fines=rows[0].fine+rows[1].fine,change=rows[1].fine-rows[0].fine;
 const diff=change===0?'Штраф не изменился':(change<0?'Штраф снизился на ':'Штраф вырос на ')+fmtMoney(Math.abs(change));
 const comparison=o.receipts?.length===2?keys.map(k=>{
  const [a,b]=o.receipts!.map(r=>r.audit![k]);
  return a||b?'<div class="kv"><span>'+causes[k]+'</span><b>'+a+' → '+b+' ед.</b></div>':'';
 }).join(''):'';
 return '<div class="depot" data-contract-total><b>Исполнено '+delivered+'/'+units+' ед. · '+Math.round(100*delivered/units)+'%</b>'+
  '<p class="mini">Штрафы за два года · '+fmtMoney(fines)+'. '+diff+'.</p>'+comparison+'</div>';
}

export type Benchmark={year:number;team:number[];capacity:number;contracted:number;profit:number};
export function benchmark(r:AnnualReport,team:number[]):Benchmark{
 return {year:r.year,team:r.audit?.stopped?[]:team,capacity:r.audit?.stopped?0:r.capacity,contracted:r.contracted,profit:r.profit};
}
export function checkBaseline(o:Order,known:(id:number)=>boolean){
 const plan=o.baseline;
 if(plan===undefined){
  if(o.receipts?.some(r=>r.actual!==undefined))throw Error('Нет прогноза поставок');
  return;
 }
 const fail=()=>{throw Error('Повреждён прогноз поставок')};
 if(!o.deliveries||!Array.isArray(plan)||plan.length!==2||(o.receipts?.length??0)!==o.deliveries.length)fail();
 function check(x:Benchmark|undefined,i:number){
  if(!x||x.year!==o.year+i+1||!Number.isSafeInteger(x.capacity)||x.capacity<0||
    !Number.isSafeInteger(x.contracted)||x.contracted<0||x.contracted>Math.min(x.capacity,o.units)||
    !Number.isSafeInteger(x.profit)||!Array.isArray(x.team)||x.team.length>8||
    new Set(x.team).size!==x.team.length||x.team.some(id=>!known(id)))fail();
 }
 for(let i=0;i<2;i++){
  check(plan[i],i);
  const r=o.receipts?.[i];
  if(!r)continue;
  check(r.actual,i);
  if(r.actual!.capacity!==(r.audit?.stopped?0:r.capacity)||r.actual!.contracted!==r.contracted)fail();
 }
}
export function baselineView(o:Order){
 if(!o.baseline)return '';
 return '<div class="depot" data-baseline><b>Прогноз от '+o.year+' г. · договор №'+o.id+'</b>'+
 o.baseline.map((a,i)=>{
  const b=o.receipts?.[i]?.actual;
  const team=(x:Benchmark)=>x.team.map(id=>'№'+id).join(', ')||'—';
  const line=(label:string,x:string|number,y?:string|number)=>'<p class="mini">'+label+' · '+x+(b?' → '+y:'')+'</p>';
  const extra=b?.team.filter(id=>!a.team.includes(id))??[];
  const absent=b?a.team.filter(id=>!b.team.includes(id)):[];
  const ids=(list:number[])=>list.map(id=>'№'+id).join(', ');
  return '<p><b>'+a.year+' г. · '+(b?'план → факт':'ожидается')+'</b></p>'+
   line('Мощность',a.capacity,b?.capacity)+line('Поставка',a.contracted,b?.contracted)+
   line('Прибыль',fmtMoney(a.profit),b&&fmtMoney(b.profit))+line('Команда',team(a),b&&team(b))+
   (extra.length?'<p class="mini">Вне плана · '+ids(extra)+'</p>':'')+
   (absent.length?'<p class="mini">Не участвовали · '+ids(absent)+'</p>':'');
 }).join('')+'</div>';
}

export function variance(o:Order){
 if(!o.baseline||o.receipts?.length!==2)return;
 let profit=0,units=0,changes=0;
 for(const [i,plan] of o.baseline.entries()){
  const actual=o.receipts[i].actual!;
  profit+=actual.profit-plan.profit;
  units+=actual.contracted-plan.contracted;
  if(plan.team.length!==actual.team.length||plan.team.some(id=>!actual.team.includes(id)))changes++;
 }
 return {profit,units,changes};
}
export function archiveStats(orders:Order[]){
 const rows=orders.flatMap(o=>o.deliveries??[]);
 const units=rows.reduce((n,x)=>n+x.units,0);
 const delivered=rows.reduce((n,x)=>n+x.delivered,0);
 const fines=rows.reduce((n,x)=>n+x.fine,0);
 const planned=orders.flatMap(o=>variance(o)??[]);
 return {units,delivered,fines,count:planned.length,profitGap:planned.reduce((n,x)=>n+x.profit,0),
  unitsGap:planned.reduce((n,x)=>n+x.units,0),changes:planned.reduce((n,x)=>n+x.changes,0)};
}
