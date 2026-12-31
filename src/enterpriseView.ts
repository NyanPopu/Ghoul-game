import {replacementPanel} from './replacement';
import {lessonHistory} from './lessonArchive';
export {lessonHistory};
import {archiveStats,variance,baselineView,contractSummary,auditView} from './deliveryAudit';
import {carriers} from './carriers';
import {homes,sites} from './depot';
import {ownedAssets,canMaintain,repairAmount,repairCost,fleet,afterJourney,rentalValue,assetIncome} from './assets';
import type {World,Person} from './types';
import {local,regionName,PROPERTY_BY_ID} from './data';
import {fmtMoney} from './core';
import {esc} from './journal';
import {reassignment,inheritedPosition,familyLesson,hiringPreview,hiringFee,staffSuccession,wholesale,retention,purchaseRank,procurement,planShifts,legacyDispatch,localSupplyOffer,firstDeliveryQuote,orderBudget,relocationGrant,transferOffer,payroll,type Role,dispatcher,freight,supplyQuote,outstanding,type Order,type Venture,prices,supplies,roles,forecast,contractOffer,warehouse,staffLimit,inputCost,staffWage,available,trainingFee,hiringCandidates,saleAmount,employmentOf,ensureEnterprise} from './enterprise';
const kv=(name:string,value:string|number)=>'<div class="kv"><span>'+name+'</span><b>'+value+'</b></div>';
const disabled=(w:World,p:Person)=>!!w.pending||(p.jailedUntil??0)>w.year||w.year-p.born<18;
function procurementView(w:World,p:Person,v:Venture,btn:(act:string,label:string,dis?:boolean,target?:string,value?:string)=>string){
 const rows=procurement(w,p,v);
 if(!rows.length)return '';
 const recommendation=(priority:'delivery'|'profit')=>{
  const ranked=purchaseRank(rows,priority),best=ranked[0],current=ranked.find(x=>x.row.current);
  const delta=current?best.profit-current.profit:0;
  return '<div class="mini" data-best="'+priority+'" data-index="'+best.index+'"'+(priority==='profit'?' hidden':'')+'>'+
   '<b>'+best.row.title+'</b> · '+(best.row.second?'две поставки':'одна поставка')+
   kv('Недопоставка',best.missed+' ед.')+kv('Прибыль',fmtMoney(best.profit))+
   (best.row.current?'Режим уже выбран.':current?kv('К текущей прибыли',(delta>0?'+':'')+fmtMoney(delta)):'')+
   (best.debt?kv(best.row.second?'Итоговый долг':'Новый долг',fmtMoney(best.debt)):'')+
   (best.row.removes?' ⚠ Резерв будет снят.':'')+'</div>';
 };
 return '<details data-procurement class="enterprise-section"><summary>Сравнить режимы закупки</summary>'+
 '<p class="mini">Прогноз на '+rows[0].report.year+' г. · '+fmtMoney(rows[0].unit)+' за единицу. Учитывается выбранный график. Состав команды и рынок могут измениться. Ручной режим использует склад без новых покупок.</p>'+
 '<label>Сколько оставить семье после каждой поставки?'+
 '<input data-cash-floor type="number" min="0" step="1" value="0" inputmode="numeric" style="box-sizing:border-box;width:100%;padding:8px;background:white;color:#202337"></label>'+
 '<p class="mini">Проверка только для этого предприятия. Деньги не блокируются. Другие доходы и расходы не учтены.</p>'+
 '<p class="mini" aria-live="polite" data-cash-count></p>'+
 '<label>Приоритет прогноза<select data-priority style="width:100%;max-width:100%;color:#202337;background:#fff;padding:8px"><option value="delivery">Меньше недопоставок</option><option value="profit">Больше прибыли</option></select></label>'+
 '<div aria-live="polite">'+recommendation('delivery')+recommendation('profit')+'</div>'+
 '<p class="mini">Рекомендация показана первой. Режим изменится только после подтверждения.</p>'+
 '<div data-ranked>'+rows.map(({key,title,second,report:r,debt,left,unit,current,removes,cash},index)=>
 '<div class="depot" data-option="'+index+'"><b>'+title+(current?' · выбран':'')+'</b>'+
 kv('Наличные · '+r.year,fmtMoney(cash.first))+(second?kv('Наличные · '+second.year,fmtMoney(cash.last)):'')+
 '<p class="mini" data-low="'+cash.low+'" data-new-debt="'+cash.newDebt+'"></p>'+
 kv('Закупка',r.supplies/unit+' ед. · '+fmtMoney(r.supplies))+kv('Недопоставка',r.missed+' ед.')+
 kv('Штраф',fmtMoney(r.penalties))+kv('Прибыль',fmtMoney(r.profit))+
 (left===undefined?kv('На складе',r.stockLeft+' ед.'):kv('На вторую партию',left+'/'+v.detail!.order!.units+' ед.'))+
 (debt?'<p class="mini">При текущей наличности долг вырастет на '+fmtMoney(debt)+'.</p>':'')+
 (second?kv('Мощность по годам',r.capacity+' → '+second.capacity+' ед.')+
 second.departures.map(x=>{
  const q=w.people.get(x.id);
  const options=current?retention(w,p,v,x.id,rows[index]):[];
  const compare=options.length?'<details data-retention><summary>Как сохранить сотрудника</summary>'+
   '<p class="mini">Каждый вариант рассчитан отдельно. Наличные указаны за два года с учётом затрат на выбранное действие. Другие расходы семьи исключены.</p>'+
   kv('Сейчас · поставки',r.contracted+' / '+second.contracted+' ед.')+kv('Изменение наличных',fmtMoney(second.delta))+
   options.map(o=>{
    const title=o.action==='familyLesson'?'Семейный урок · −15 энергии владельца':o.course?'Обучение · '+fmtMoney(o.fee):o.action==='bonus'?'Премия · '+fmtMoney(o.fee):o.action==='short'?'Смена 60%':'Полная смена';
    return '<div class="box"><b>'+title+'</b><p class="mini">'+(o.stays?'Останется на вторую поставку':'Риск ухода сохранится')+'</p>'+
      (o.course?'<p class="mini" data-course>Квалификация '+o.course.level+'/3 · энергия '+o.course.energy+'/100 · лояльность +5.'+(o.course.energy<20?' Из-за усталости вклад в первую поставку снизится на 20% относительно полной энергии.':'')+'</p>':'')+
      kv('Мощность первого года',o.first.capacity+' ед.')+
      kv('Поставки по годам',o.first.contracted+' / '+o.second.contracted+' ед.')+kv('Мощность второго года',o.second.capacity+' ед.')+
      kv('Изменение наличных',fmtMoney(o.delta))+kv('Долг к концу срока',fmtMoney(o.second.debt))+
      btn('retain',title,false,String(x.id),o.key)+'</div>';
   }).join('')+'</details>':'';
  return '<div class="mini" data-departure="'+x.id+'" style="overflow-wrap:anywhere"><b>'+esc(q?q.name+' '+q.surname:'Работник №'+x.id)+' · '+roles[x.role].name+'</b><br>'+
   (x.eligible?'Риск ухода после первой поставки. Лояльность '+x.before+' → '+x.after+' из 100. Порог ухода — ниже 20. Рассмотрите премию или смену графика в разделе «Персонал».':'Сотрудник недоступен уже для первой поставки.')+'</div>'+compare;
 }).join('')+'<details data-second><summary>Вторая поставка · '+second.year+' г.</summary>'+
 (second.suspended?'<p class="mini">Из-за долга производство остановится.</p>':'')+
 kv('Цена закупки',fmtMoney(second.cost))+kv('Закупка',fmtMoney(second.supplies))+
 kv('Поставка',second.contracted+'/'+v.detail!.order!.units+' ед.')+kv('Штраф',fmtMoney(second.penalties))+
 kv('Долг к концу срока',fmtMoney(second.debt))+kv('Изменение наличных за два года',fmtMoney(second.delta))+'</details>'+
 kv('Недопоставка за два года',(r.missed+second.missed)+' ед.')+kv('Прибыль за два года',fmtMoney(r.profit+second.profit)):'')+
 (removes?'<p class="mini">⚠ Автозакупка снимет резерв второй партии.</p>':'')+
 (current&&second&&!v.detail!.order!.baseline?btn('baseline','Сохранить прогноз двух поставок',false,String(v.detail!.order!.id),key):'')+
 (current?'':'<div class="row-actions">'+btn('procure','Постоянно',false,'',key)+btn('temporary','До конца заказа',false,'',key)+'</div>')+'</div>').join('')+
 '</div><p class="mini">Лимит действует ежегодно. Если он ещё не задан, предложена стоимость нехватки для ближайшей поставки. Деньги учитываются при годовом расчёте. Прогноз исключает прочие доходы и расходы семьи. Лимит на обе партии рассчитан с запасом на полную вторую поставку и сохраняется после договора только при постоянном выборе.</p></details>';
}
function shiftView(w:World,p:Person,v:Venture,id?:number){
 const plan=planShifts(w,p,v,id);
 if(!plan)return '';
 const {before:a,after:b,changes}=plan;
 if(!changes.length)return '<p class="mini muted">Среди графиков без увеличения недопоставки текущий уже даёт наибольшую прогнозную прибыль.</p>';
 const pair=(x:number,y:number,money=false)=>money?fmtMoney(x)+' → '+fmtMoney(y):x+' → '+y;
 return '<details data-shift-report="'+(id??'team')+'"><summary>'+(id?'Прогноз при смене графика':'Подобрать график всей команды')+'</summary>'+
 '<p class="mini">Сейчас → после изменения · '+b.year+' г. При текущих ценах, запасах и составе команды.</p>'+
 changes.map(e=>'<div class="mini">'+esc(w.people.get(e.personId)!.name+' '+w.people.get(e.personId)!.surname)+' №'+e.personId+' · '+(e.shift==='short'?'60%':'100%')+'</div>').join('')+
 kv('Фонд оплаты',pair(a.wages,b.wages,true))+kv('Мощность',pair(a.capacity,b.capacity))+
 kv('Продажи',pair(a.sold,b.sold))+kv('Поставка',pair(a.contracted,b.contracted))+
 kv('Штраф',pair(a.penalties,b.penalties,true))+kv('Остаток',pair(a.stockLeft,b.stockLeft))+
 kv('Прибыль',pair(a.profit,b.profit,true))+
 (id?'':'<p class="mini">Максимум прибыли без увеличения недопоставки. Сокращённая смена уменьшает оклад сотрудника до 60%.</p>')+'</details>';
}
export function archive(w:World,latest:Order,previous:Order[]=[],changes:NonNullable<Venture['detail']>['handovers']=[]){
 const inherited=new Map<number,number[]>();
 for(const h of changes){
  if(h.orderId===undefined)continue;
  const years=inherited.get(h.orderId)??[];
  years.push(h.year);
  inherited.set(h.orderId,years);
 }
 const orders=[latest,...previous];
 const signed=(n:number,money=false)=>(n>0?'+':'')+(money?fmtMoney(n):String(n));
 const filters=['Все договоры','С недопоставкой','Со сменой команды','Прибыль ниже плана','Переданы по наследству'];
 const entries=orders.map(o=>{
  const diff=variance(o);
  const flags=[true,o.deliveries!.some(x=>x.delivered<x.units),!!diff?.changes,!!diff&&diff.profit<0,inherited.has(o.id)];
  return {o,diff,flags};
 });
 const showFilters=previous.length||inherited.has(latest.id);
 const selector=showFilters?'<label>Архив договоров<select data-order-filter style="width:100%;padding:8px;color:#202337;background:white">'+
 filters.map((text,i)=>'<option value="'+i+'">'+text+'</option>').join('')+'</select></label>':'';
 const totals=showFilters?filters.map((_,i)=>{
  const list=entries.filter(x=>x.flags[i]).map(x=>x.o),s=archiveStats(list);
  return '<div class="depot" data-archive-total="'+i+'"'+(i?' hidden':'')+'>'+
   (i===4&&list.length?'<p class="mini">Итог за весь срок, включая поставки до наследования. Каждый договор учтён один раз.</p>':'')+
   (list.length?'<b>Договоров · '+list.length+'</b>'+kv('Исполнено',s.delivered+'/'+s.units+' ед.')+kv('Штрафы',fmtMoney(s.fines))+
   (s.count?'<p class="mini">Факт минус план · договоров с прогнозом '+s.count+'</p>'+
    kv('Прибыль предприятия',signed(s.profitGap,true))+kv('Поставки',signed(s.unitsGap)+' ед.')+
    kv('Партий с другой командой',s.changes):'Нет сохранённых прогнозов.'):'Таких договоров нет.')+'</div>';
 }).join(''):'';
 return '<div data-order-shelf>'+selector+'<div aria-live="polite">'+totals+'</div>'+entries.map(({o,diff,flags})=>
  '<details class="contract-archive" data-filters="'+flags.map(Number).join('')+'" data-contract-id="'+o.id+'"><summary>Завершён договор №'+o.id+' · '+o.year+'–'+o.due+
  (diff?' · с прогнозом':'')+'</summary>'+
  (diff?kv('Прибыль к плану',signed(diff.profit,true))+kv('Объём к плану',signed(diff.units)+' ед.'):'')+
  (inherited.has(o.id)?kv('Годы передачи дела',inherited.get(o.id)!.join(' → ')):'')+
  receipts(w,o)+'</details>').join('')+'</div>';
}
function receipts(w:World,o:Order){
 const bills=o.invoices??[];
 const summary=bills.length?'<details data-invoices><summary>Оптовые накладные · '+fmtMoney(bills.reduce((n,b)=>n+b.total,0))+'</summary>'+
 bills.map((b,i)=>{
  const payer=w.people.get(b.payer)!;
  return '<div class="depot" data-invoice><b>'+b.year+' г. · №'+o.id+' / '+(i+1)+'</b>'+
   '<p class="mini">Плательщик · '+esc(payer.name+' '+payer.surname)+' №'+payer.id+'</p>'+
   kv(b.count+' ед. · скидка 15%',fmtMoney(b.goods))+
   kv('Доставка · '+regionName(b.hub)+(b.discount?' · скидка '+b.discount+'%':''),fmtMoney(b.freight))+
   '<p class="mini">'+esc(b.trips.join(' · '))+'</p>'+kv('Оплачено',fmtMoney(b.total))+'</div>';
 }).join('')+'<p class="mini">Оплачено при закупке. Повторного списания при поставке нет.</p></details>':'';
 return summary+baselineView(o)+contractSummary(o)+(o.deliveries??[]).map(x=>kv(x.year+' г. · '+x.delivered+'/'+x.units+' ед.',x.fine?'Штраф '+fmtMoney(x.fine):'Выполнено')+auditView(o.receipts?.find(r=>r.year===x.year)?.audit)).join('');
}
function incomingFreight(w:World,p:Person,dest:Venture,btn:(act:string,label:string,dis?:boolean,target?:string,value?:string)=>string){
 const sources=p.ventures!.filter(source=>source!==dest);
 if(!sources.length)return '';
 const all=supplyQuote(w,dest),first=firstDeliveryQuote(w,p,dest);
 const modes=[{code:'first',count:first?.count??0,label:'Только первая партия'},{code:'cover',count:all?.count??0,label:'Весь оставшийся объём'}];
 const vehicles=[0,...fleet(w,p).map(vehicle=>vehicle.id)];
 const groups=modes.filter(mode=>mode.count>0).map(mode=>{
  const offers=sources.flatMap(source=>vehicles.flatMap(id=>{
   const offer=freight(w,p,source,dest,mode.count,id,mode.code);
   return offer?[{source,offer}]:[];
  })).sort((a,b)=>Number(!!a.offer.reason)-Number(!!b.offer.reason)||a.offer.fee-b.offer.fee||a.source.detail!.id-b.source.detail!.id);
  if(!offers.length)return '';
  return '<div class="depot"><b>'+mode.label+' · '+mode.count+' ед.</b>'+
   offers.map(({source,offer})=>{
    const car=offer.vehicle;
    const method=car?PROPERTY_BY_ID.get(car.catalogId)!.name+' №'+car.id+' · '+car.condition.toFixed(1)+'% → '+afterJourney(car).toFixed(1)+'%':
     'Наём · '+offer.trips!.join(' + ');
    return '<div class="mini" data-incoming-cost="'+offer.fee+'">'+
     '<p>'+esc(regionName(source.region)+' · '+method+(offer.reason?' · '+offer.reason:''))+'</p>'+
     btn('receiveShipment','Принять рейс · '+fmtMoney(offer.fee),!!offer.reason,String(source.detail!.id),offer.key)+'</div>';
   }).join('')+'</div>';
 }).join('');
 return groups?'<details data-incoming-freight><summary>Доставка с моих складов</summary>'+groups+'</details>':'';
}
// The remaining quantity distinguishes handovers before and after settlement in the same year.
function inheritedOrder(v:Venture,id:number|undefined,units:number){
 const d=v.detail!;
 const o=[d.order,d.completed,...(d.previous??[])].find(a=>a&&a.id===id);
 const unknown='<p class="mini">Итог недоступен в архиве</p>';
 if(!o)return unknown;
 const start=2-units/o.units;
 if(!o.deliveries)return o===d.order?kv('Срок заказа',o.due+' г.'):unknown;
 if((start!==0&&start!==1)||start>o.deliveries.length)return unknown;
 const rows=o.deliveries.slice(start);
 const missed=rows.reduce((n,r)=>n+r.units-r.delivered,0);
 const state=o===d.order?'В работе':missed?'Завершён с недопоставкой':'Выполнен полностью';
 return '<div data-order-outcome>'+kv('После передачи',state)+
  rows.map(r=>kv('Поставка · '+r.year+' г.',r.delivered+' из '+r.units+' ед.')).join('')+
  (missed?kv('Недопоставка',missed+' ед.')+kv('Штраф по договору',fmtMoney(rows.reduce((n,r)=>n+r.fine,0))):'')+
  (o===d.order?kv('Следующая партия',o.due+' г.'):'')+'</div>';
}
function handoverTeam(v:Venture,team?:{personId:number;role:Role}[]){
 if(!team)return '<p class="mini">Состав при передаче неизвестен</p>';
 const current=v.detail!.staff;
 const original=new Set(team.map(e=>e.personId));
 const retained=current.filter(e=>original.has(e.personId)).length;
 return '<details data-handover-team><summary>Команда при передаче · '+team.length+'</summary>'+
  (team.length?kv('В штате сейчас из прежней команды',retained+' из '+team.length):'<p>При передаче сотрудников не было.</p>')+
  kv('Новые сотрудники',current.length-retained)+
  team.map(e=>{
   const now=current.find(r=>r.personId===e.personId);
   return '<p class="mini">№'+e.personId+' · '+roles[e.role].name+' → '+
    (!now?'вне штата':now.role===e.role?'та же должность':roles[now.role].name)+'</p>';
  }).join('')+'</details>';
}
export function lineageView(w:World,v:Venture){
 const d=v.detail!;
 const changes=new Map(d.handovers?.map(x=>[x.index,x]));
 return '<details data-lineage><summary>Владельцы предприятия · '+d.owners.length+'</summary>'+
  d.owners.map((id,i)=>{
   const q=w.people.get(id)!,x=changes.get(i);
   const date=x?x.year+' г.':i?'Год перехода неизвестен':'Первый известный владелец';
   return '<div class="depot" data-holder><b>'+esc(q.name+' '+q.surname)+' №'+id+'</b>'+
    '<p class="mini">'+date+(i===d.owners.length-1?' · сейчас':'')+'</p>'+
    (x?(x.formerRole?kv('Прежняя должность наследника',roles[x.formerRole].name):'')+handoverTeam(v,x.team)+kv('На складе при передаче',x.stock+' ед.')+kv('Долг при передаче',fmtMoney(x.debt))+
     (x.units?kv('Заказ №'+x.orderId+' · оставалось',x.units+' ед.')+inheritedOrder(v,x.orderId,x.units):'Без открытого заказа'):'')+'</div>';
  }).reverse().join('')+'</details>';
}
export function roleContracts(w:World,p:Person,shop:number,id:number){
 const v=p.ventures?.find(v=>v.detail?.id===shop);
 if(!v)return '';
 const plan=reassignment(w,p,v,id,true),base=plan?.baseline;
 if(!base)return '';
 const cash=(a:number,b:number)=>fmtMoney(a)+' → '+fmtMoney(b);
 const exits=(list:typeof base.departures)=>list.map(e=>'№'+e.id).join(', ')||'нет';
 return '<p class="mini">Обе партии · без смены → после назначения. Учтены склад, долг и уход сотрудников. Другие расходы семьи исключены.</p>'+
  plan.options.map(({role,contract:c})=>!c?'':'<div class="depot" data-role-contract="'+role+'"><b>'+roles[role].name+'</b>'+
   base.baseline.map((r,i)=>kv(r.year+' г. · поставка',r.contracted+' → '+c.baseline[i].contracted+' ед.')+
     kv('Прибыль',cash(r.profit,c.baseline[i].profit))).join('')+
   kv('Уход до второй партии',exits(base.departures)+' → '+exits(c.departures))+
   kv('Остаток склада',base.stock+' → '+c.stock+' ед.')+kv('Долг',cash(base.debt,c.debt))+
   kv('Изменение денег владельца',cash(base.delta,c.delta))+'</div>').join('');
}
function reassignmentView(w:World,p:Person,v:Venture,id:number){
 const plan=reassignment(w,p,v,id);
 if(!plan)return '';
 const {before,initial,options}=plan;
 const slot=inheritedPosition(v);
 const pair=(a:number,b:number)=>a+' → '+b;
 const amount=(a:number,b:number)=>fmtMoney(a)+' → '+fmtMoney(b);
 return '<details data-role-preview="'+id+'"><summary>Смена должности · прогноз на '+before.year+' г.</summary>'+
  '<p class="mini">При нынешнем рынке и графике. Скидка на доставку показана отдельно. Для назначения выберите должность под прогнозом.</p>'+
  options.map(({role,after,discount})=>'<div class="depot" data-role-option="'+role+'"><b>'+roles[role].name+'</b>'+
   (slot?.missing&&slot.role===role?'<p class="mini">До прежнего состава останется '+(slot.missing-1)+'.</p>':'')+
   kv('Мощность',pair(before.capacity,after.capacity))+kv('Спрос',pair(before.demand,after.demand))+
   kv('Зарплаты',amount(before.wages,after.wages))+kv('Скидка за логистику',initial+'% → '+discount+'%')+
   (v.detail?.order?kv('По заказу',pair(before.contracted,after.contracted))+kv('Штрафы',amount(before.penalties,after.penalties)):'')+
   kv('Остаток на складе',pair(before.stockLeft,after.stockLeft))+kv('Прибыль',amount(before.profit,after.profit))+'</div>').join('')+
  (v.detail?.order?.deliveries?.length===0?'<div data-role-orders="'+v.detail.id+'"></div>':'')+'</details>';
}

export function replacementView(v:Venture){
 const slot=inheritedPosition(v);
 if(!slot)return '';
 const full=v.detail!.staff.length>=staffLimit(v);
 return '<div class="depot" data-inherited-position><b>Должность наследника · '+slot.year+' г.</b>'+
  kv(roles[slot.role].name+' · до передачи → сейчас',slot.target+' → '+slot.current)+
  '<p class="mini">'+(!slot.missing?'Численность восстановлена.':
   'До прежнего состава не хватает '+slot.missing+'. '+(full?'Все места заняты. Можно изменить должность сотрудника.':
   'Можно сменить должность сотрудника или сравнить условия найма.'))+'</p></div>';
}
export function businessView(w:World,p:Person){
 const off=disabled(w,p);
 const body=(p.ventures??[]).map((v,i)=>{
  const d=ensureEnterprise(w,p,v),f=forecast(w,v),first=firstDeliveryQuote(w,p,v),cover=orderBudget(w,v),r=d.last,offer=contractOffer(w,v),value=saleAmount(w,v);
  const btn=(act:string,label:string,dis=false,target='',value='')=>'<button class="mbtn small" data-enterprise="'+[i,act,target,value].join(':')+'"'+(off||dis?' disabled':'')+'>'+label+'</button>';
  const standard=(a:string,l:string,dis=false)=>'<button class="mbtn small" data-biz="'+a+'_'+i+'"'+(off||dis?' disabled':'')+'>'+l+'</button>';
  const bulk=wholesale(w,p,v),quote=supplyQuote(w,v),agent=dispatcher(w,v);
  const schedule=planShifts(w,p,v);
  const reports=(d.dispatches??[]).filter(r=>r.year>=w.year-1);
  const candidates=d.staff.length<staffLimit(v)?hiringCandidates(w,p,v):[];
  return '<div class="box life-panel enterprise-card"><div class="boxtitle">'+esc(local[v.region][3])+' · '+v.level+'/4</div>'+
   '<div class="mini muted">'+esc(regionName(v.region))+' · основано '+v.since+' г. · предприятие №'+d.id+'</div>'+
   lineageView(w,v)+lessonHistory(w,v)+kv('Последняя прибыль',fmtMoney(v.profit))+kv('Прогноз результата',fmtMoney(f.profit))+kv('Задолженность',fmtMoney(d.debt))+kv('Склад',d.stock+'/'+warehouse(v)+' ед.')+kv('Качество',Math.round(d.quality)+'/100')+
   kv('Накладные расходы по прогнозу',fmtMoney(f.overhead))+
   (reports.length?'<details class="shipping-report"><summary>Расходы на доставку</summary>'+
    '<p class="mini">Отправки с этого склада. Сборная партия считается один раз. Оплачено из личных средств, расходы уже списаны.</p>'+
    reports.map(r=>'<b>'+r.year+' г.</b>'+kv('Отправлено партий',r.orders)+kv('Единиц товара',r.units)+
     kv('Оплачено',fmtMoney(r.paid))+kv('Экономия управляющего',fmtMoney(r.saved))+
     ([['Свой транспорт',r.own],['Наёмные перевозчики',r.hired],['Способ не указан',legacyDispatch(r)]] as const).map(([label,counts])=>
      counts?.orders?kv(label,counts.orders+' парт. · '+counts.units+' ед. · '+fmtMoney(counts.paid)):'').join('')).join('')+'</details>':'')+
   (agent?kv('Наёмная доставка · −'+agent.discount+'%',esc(agent.person.name+' '+agent.person.surname)):'')+
   ((p.ventures?.length??0)>1?'<details data-freight-panel="'+d.id+'"><summary>Доставка между складами</summary><p class="mini">Рейс оплачивается из личных средств. Свой транспорт экономит 40% базового тарифа и изнашивается за одну поездку.</p>'+
    ownedAssets(w,p).filter(a=>canMaintain(a)&&a.condition<25&&!a.listing&&!a.stored&&a.madeYear<=w.year).map(a=>{
     const cost=repairCost(a),repaired=a.condition+repairAmount(a);
     const reason=a.restoredYear===w.year?'Ремонт уже выполнен в этом году':p.money<cost?'Не хватает денег':'';
     return '<div class="depot" data-freight-repair><b>'+esc(PROPERTY_BY_ID.get(a.catalogId)!.name)+' №'+a.id+'</b>'+
      '<p class="mini">Для рейса нужно 25% состояния. После ремонта · '+repaired.toFixed(1)+'%.</p>'+
      '<button class="mbtn small" data-asset-action="'+a.id+':repair"'+(off||reason?' disabled':'')+'>Ремонт · '+fmtMoney(cost)+'</button>'+
      (reason?'<p class="mini">'+reason+'</p>':'')+'</div>';
    }).join('')+
    p.ventures!.filter(t=>t.region!==v.region).map(t=>{
     const b=t.detail!;
     const need=supplyQuote(w,t);
     const one=firstDeliveryQuote(w,p,t);
     const single=one&&freight(w,p,v,t,one.count,0,'first');
     const exact=need?.count?freight(w,p,v,t,need.count,0,'cover'):undefined;
     const legs=freight(w,p,v,t,5,0)!.legs;
     const comparison=(hire:NonNullable<typeof single>,mode:'first'|'cover')=>{
      const first=mode==='first',localOffer=localSupplyOffer(w,p,t,first)!;
      const options=[{
       cost:localOffer.cost,reason:localOffer.reason,
       html:btn('compareBuy','Купить на месте · '+fmtMoney(localOffer.cost),!!localOffer.reason,String(b.id),(first?'first_':'all_')+localOffer.key),
       detail:localOffer.reason
      },{
       cost:hire.fee,reason:hire.reason,
       html:btn('ship',(first?'Отправить первую партию':'Доставить под заказ')+' · '+fmtMoney(hire.fee),!!hire.reason,String(b.id),hire.key),
       detail:hire.reason||'Наём · '+hire.trips!.join(' + ')
      }];
      const rows=fleet(w,p).flatMap(vehicle=>{
       const own=freight(w,p,v,t,hire.n,vehicle.id,mode);
       if(!own)return [];
       const name=PROPERTY_BY_ID.get(vehicle.catalogId)!.name+' №'+vehicle.id;
       const wear=vehicle.condition.toFixed(1)+'% → '+afterJourney(vehicle).toFixed(1)+'%';
       return [{cost:own.fee,reason:own.reason,detail:name+' · '+wear+(own.reason?' · '+own.reason:''),html:btn('ship','Свой рейс · '+fmtMoney(own.fee),!!own.reason,String(b.id),own.key),own:true}];
      });
      return '<div class="depot" data-supply-comparison '+(first?'data-first-ship':'')+'><b>'+
       (first?'Первая поставка':'Под заказ')+' №'+b.order!.id+' · '+hire.n+' ед.</b>'+
       '<p class="mini">Прямые расходы без стоимости запасов и износа. Со склада уйдёт ровно '+hire.n+' ед.</p>'+
       [...options,...rows].sort((a,b)=>Number(!!a.reason)-Number(!!b.reason)||a.cost-b.cost).map(option=>
        '<div class="mini" '+('own' in option?(first?'data-first-own':'data-order-own'):'')+' data-supply-cost="'+option.cost+'">'+
        (option.detail?'<p>'+esc(option.detail)+'</p>':'')+option.html+'</div>').join('')+'</div>';
     };
     return '<p><b>'+esc(regionName(t.region))+' · предприятие №'+b.id+'</b><br>Длина маршрута · '+legs+'</p>'+
      (single?comparison(single,'first'):'')+
      (exact?comparison(exact,'cover'):'')+
      [...fleet(w,p),...carriers(w.year)].map(option=>{
       const a='catalogId' in option?option:null;
       const hire='code' in option?option:null;
       const status=a?esc(PROPERTY_BY_ID.get(a.catalogId)!.name)+' №'+a.id+' · '+a.condition.toFixed(1)+'% → '+afterJourney(a).toFixed(1)+'%'+
        (afterJourney(a)<25?' · после рейса потребуется уход':''):'Наём · '+esc(hire!.name)+' · до '+hire!.capacity+' ед.';
       return '<div class="depot"><b>'+status+'</b>'+[5,10].map(n=>{
        const q=freight(w,p,v,t,n,a?.id??0,hire?.code)!;
        return '<div class="mini">'+(q.reason||'Здесь '+d.stock+' → '+(d.stock-n)+' · там '+b.stock+' → '+(b.stock+n))+'</div>'+
         btn('ship','Отправить '+n+' ед. · '+fmtMoney(q.fee),!!q.reason,String(b.id),q.key);
       }).join('')+'</div>';
      }).join('')+
      '<div class="depot"><b>Сборная доставка</b><p class="mini">Самое дешёвое сочетание наёмных рейсов. Оплата всей партии сразу.</p>'+
      [15,20].map(n=>{
       const q=freight(w,p,v,t,n,0,'batch')!;
       return '<div class="mini">'+esc(q.trips!.join(' + '))+'<br>'+
         (q.reason||'Здесь '+d.stock+' → '+(d.stock-n)+' · там '+b.stock+' → '+(b.stock+n))+'</div>'+
         btn('ship','Отправить '+n+' ед. · '+fmtMoney(q.fee),!!q.reason,String(b.id),q.key);
      }).join('')+'</div>';
    }).join('')+'</details>':'')+
   (d.excess?'<div class="mini">Сверх вместимости · '+d.excess+' ед. Запасы сохраняются до продажи. Новые закупки требуют свободного места.</div>':'')+
   (d.depotId?'<div class="depot"><div class="mini">Склад №'+d.depotId+' · 30 дополнительных мест, расходы ниже на 30%, аренда приостановлена.</div><div class="row-actions">'+btn('unstore','Освободить здание')+'</div></div>':
    sites(w,p,v).map(a=>'<div class="depot"><div class="mini">'+esc(PROPERTY_BY_ID.get(a.catalogId)!.name)+' №'+a.id+' · ещё 30 мест и −30% накладных расходов. Аренда '+fmtMoney(assetIncome(w,a))+'/год прекратится. Продажа или износ ниже 25% освободят здание.</div><div class="row-actions">'+btn('depot','Использовать под склад',false,String(a.id))+'</div></div>').join(''))+
   (d.debt>=v.level*15000?'<div class="mini">⚠️ Производство приостановлено из-за задолженности.</div>':'')+
   '<div class="row-actions">'+standard('grow','Расширить · $6 000',v.level>=4||p.money<6000)+standard('sell','Продать · '+fmtMoney(value),value<0&&p.money<-value)+btn('repay','Погасить долг',!d.debt||p.money<=0)+'</div>'+
   '<details class="enterprise-section" open><summary>Производство и сбыт</summary>'+
   kv('Цены',prices[d.price].name)+'<div class="row-actions">'+Object.entries(prices).map(([id,x])=>btn('price',x.name,d.price===id,'',id)).join('')+'</div>'+
   '<div class="mini muted">Доступные цены увеличивают спрос, премиальные — выручку с единицы, но снижают спрос.</div>'+
   (d.restoreSupply?'<div class="depot" data-restore><b>Временно · заказ №'+d.restoreSupply.orderId+'</b>'+
    '<p class="mini">После последней поставки вернутся '+supplies[d.restoreSupply.supply]+' · '+(d.restoreSupply.budget===undefined?'без лимита':'лимит '+fmtMoney(d.restoreSupply.budget))+'. Изменения графика не отменятся. Снятый резерв не восстанавливается.</p>'+
    '<div class="row-actions">'+btn('restoreSupply','Вернуть прежние настройки',false,String(d.restoreSupply.orderId))+btn('keepSupply','Оставить текущие постоянно',false,String(d.restoreSupply.orderId))+'</div></div>':'')+
   kv('Снабжение',supplies[d.supply])+'<div class="row-actions">'+Object.entries(supplies).map(([id,label])=>btn('supply',label,d.supply===id,'',id)).join('')+'</div>'+
   '<div class="row-actions">'+[10,25].map(n=>btn('stock','Закупить '+n+' ед. · '+fmtMoney(n*inputCost(w,v)),p.money<n*inputCost(w,v)||d.stock+n>warehouse(v),'',String(n))).join('')+'</div>'+
   (d.supply==='automatic'?'<div class="supply-budget">'+
    kv('Лимит за год',d.budget===undefined?'Без лимита':fmtMoney(d.budget))+
    '<label class="field">Расходы на автозакупку, $<input id="budget-'+d.id+'" inputmode="numeric" maxlength="7" placeholder="Например, 1500" value="'+(d.budget??'')+'"></label>'+
    '<div class="row-actions">'+btn('budget','Применить лимит',false,'','apply')+btn('budget','Снять лимит',d.budget===undefined,'','none')+'</div>'+
    kv('Цена единицы сейчас',fmtMoney(inputCost(w,v)))+kv('Прогноз закупки',f.supplies/inputCost(w,v)+' ед. · '+fmtMoney(f.supplies))+
    (d.order?kv('Недопоставка и штраф',f.missed+' ед. · '+fmtMoney(f.penalties)):'')+
    (cover?'<div class="depot" data-coverage><b>Ближайшая поставка · №'+d.order!.id+'</b>'+
     (cover.reason?'<p class="mini">'+cover.reason+'</p>':
      kv('Нужно купить',cover.count+' ед. · '+fmtMoney(cover.amount))+
      kv('Штраф по прогнозу',fmtMoney(cover.before.penalties)+' → '+fmtMoney(cover.after.penalties))+
      '<p class="mini">По сегодняшним ценам. Лимит не включает дополнительные закупки для розницы. Деньги спишутся при закупке.</p>'+
      btn('orderLimit','Поднять лимит до '+fmtMoney(cover.amount),false,'',cover.key))+'</div>':'')+
    '<div class="mini muted">Ноль отключает автоматические покупки. Сначала используется склад. Цена может измениться к следующему году. Лимит действует каждый год.</div></div>':
    '<div class="mini muted">Ручные закупки оплачиваются сразу. Лимит автозакупки временно не действует.</div>')+
   '<div class="row-actions">'+btn('quality','Качество +10 · $900',d.qualityYear===w.year||d.quality>=100||p.money<900||p.needs.energy<8)+btn('promotion','Продвижение · $700',d.promotionYear===w.year||p.money<700)+'</div>'+
   kv('Производственная мощность',f.capacity+' ед.')+kv('Спрос розницы',f.demand+' ед.')+kv('Прогноз продаж',f.sold+' ед.')+kv('Расходы на зарплаты',fmtMoney(f.wages))+'</details>'+
   '<details class="enterprise-section" open><summary>Заказы</summary>'+
   (d.order?'<div class="mini contract-status">'+(d.order.deliveries?'Договор':'Заказ')+' №'+d.order.id+' · '+d.order.units+' ед. к '+d.order.due+' г.</div>'+
    procurementView(w,p,v,btn)+receipts(w,d.order)+kv('Оплата за единицу',fmtMoney(d.order.price))+kv('Прогноз ближайшей поставки',f.contracted+'/'+d.order.units)+
    kv('Прогноз штрафа',fmtMoney(f.penalties))+kv('Неустойка за единицу',fmtMoney(d.order.penalty))+
    kv('Осталось поставить',outstanding(d.order)+' ед.')+kv('Удержание при продаже',fmtMoney(outstanding(d.order)*d.order.penalty)):
    '<div class="mini">Каждый год по '+offer.units+' ед. · первая поставка в '+offer.due+' г. Цена за единицу '+fmtMoney(offer.price)+', штраф за недостачу '+fmtMoney(offer.penalty)+'/ед. Цена фиксируется на весь срок.</div><div class="row-actions">'+
    btn('order','Заказ на год',d.debt>=v.level*15000)+btn('contract','Договор на два года',d.debt>=v.level*15000)+'</div>')+
   (quote?.count?incomingFreight(w,p,v,btn):'')+
   (quote&&d.order?'<div class="order-stock">'+
    (first?'<div class="depot" data-first-batch><b>Только первая поставка</b>'+
      kv('Штраф за первый год',fmtMoney(first.before.penalties)+' → '+fmtMoney(first.after.penalties))+
      (first.reason?'<p class="mini">'+first.reason+'</p>':kv('Останется денег',fmtMoney(p.money-first.cost)))+
      '<div class="row-actions">'+btn('firstBatch','Купить '+first.count+' ед. · '+fmtMoney(first.cost),!!first.reason,'',first.key)+'</div>'+
      '<p class="mini">Вторая партия не оплачена. Если купить её заранее, включите резерв, чтобы товар не ушёл в розницу.</p></div>':'')+
    kv('Для всех поставок не хватает',quote.count+' ед.')+
    (quote.count?'<div class="row-actions">'+btn('cover','Докупить '+quote.count+' ед. · '+fmtMoney(quote.cost),quote.cost>p.money||quote.count>quote.space)+'</div>':'')+
    (bulk?'<div class="depot" data-wholesale><b>Опт · '+bulk.count+' ед. из региона «'+regionName(bulk.hub)+'»</b>'+
      kv('Товар со скидкой 15%',fmtMoney(bulk.goods))+kv('Все рейсы',fmtMoney(bulk.freight))+
      '<p class="mini">'+esc(bulk.trips.join(' · '))+'</p>'+kv('Сверх заказа',bulk.extra+' ед.')+
      kv(bulk.saving>=0?'Экономия с доставкой':'Дороже точной закупки',fmtMoney(Math.abs(bulk.saving)))+
      (bulk.reason?'<p class="mini">'+bulk.reason+'</p>':'')+
      btn('wholesale','Купить с доставкой · '+fmtMoney(bulk.total),!!bulk.reason,'',bulk.key)+'</div>':'')+
    (d.order.deliveries?.length===0?
     kv('Резерв на второй год',(f.reserved??0)+'/'+d.order.units+' ед.')+
     '<div class="row-actions">'+btn('reserve',d.order.reserve?'Снять резерв':'Зарезервировать вторую партию')+'</div>'+
     '<div class="mini muted">После первой поставки резерв останется на складе. Автозакупка снимает резерв.</div>':'')+
    kv('Прогноз розницы',f.sold+' ед.')+kv('Остаток после продаж',f.stockLeft+' ед.')+'</div>':'')+
   (d.completed?archive(w,d.completed,d.previous,d.handovers):'')+
   '<div class="mini muted">Заказы имеют приоритет перед розницей; недопоставка штрафуется.</div></details>'+
   '<details class="enterprise-section" open><summary>Персонал · '+d.staff.length+'/'+staffLimit(v)+'</summary>'+
   replacementView(v)+replacementPanel(w,v,candidates)+shiftView(w,p,v)+(schedule?.changes.length?btn('planShifts','Применить график команды',false,'',schedule.key):'')+
   (d.staff.length?d.staff.map(e=>{
    const q=w.people.get(e.personId);
    const unavailable=!available(w,v,e)||d.debt>=v.level*15000;
    const short=e.shift==='short',level=q?.tradeSkill?.level??0;
    const grant=relocationGrant(w,p,v,e);
    const room=e.homeId?p.assetRecords?.find(a=>a.id===e.homeId):undefined;
    const trained=q?.tradeSkill?.year===w.year;
    const lesson=familyLesson(w,p,v,e.personId);
    return '<div class="employee-line"><button class="mbtn small" data-person="'+e.personId+'">'+esc(q?q.name+' '+q.surname:'Работник №'+e.personId)+'</button>'+kv('Должность',roles[e.role].name)+kv('Зарплата в год',fmtMoney(staffWage(w,e)))+kv('Лояльность',Math.round(e.loyalty)+'/100')+
     kv('Смена',short?'Сокращённая · 60%':'Полная')+kv('Квалификация',level+'/3')+kv('Энергия',Math.round(q?.needs.energy??0)+'/100')+
     '<div class="mini muted">Сокращённая смена даёт 60% оклада и вклада в дело, +6 энергии и +3 лояльности. Полная расходует 4 энергии. При энергии ниже 20 вклад снижается на 20%.</div>'+
     shiftView(w,p,v,e.personId)+
     '<div class="row-actions">'+btn('shift',short?'Вернуть полную смену':'Сократить смену',unavailable,String(e.personId),short?'full':'short')+
     btn('train',level>=3?'Высшая квалификация':trained?'Обучение пройдено':'Обучить · '+fmtMoney(trainingFee(w)),unavailable||level>=3||trained||p.money<trainingFee(w)||(q?.needs.energy??0)<8,String(e.personId))+'</div>'+
     '<div class="mini muted">Курс раз в год расходует 8 энергии и даёт +10% к базовому вкладу за уровень. Навык сохраняется после увольнения.</div>'+
     (lesson?'<div class="depot" data-family-lesson><b>Семейное наставничество</b>'+
      '<p class="mini">Один урок в год на все предприятия. Заменяет платный курс. Энергия владельца −15, сотрудника −8. Квалификация +1 в пределах уровня предприятия, лояльность +5, взаимное доверие +4.</p>'+
      (lesson.reason?'<p class="mini">'+lesson.reason+'</p>':btn('familyLesson','Провести урок',false,String(e.personId),lesson.key))+'</div>':'')+
     (grant?'<div class="depot"><b>Помощь после переезда</b><p class="mini">Пособие или жильё один раз в год перевода. Деньги получит сотрудник. Лояльность +6.</p>'+
      btn('grant','Выплатить · '+fmtMoney(grant.amount),p.money<grant.amount,String(e.personId),grant.key)+'</div>':
      q?.grantYear===w.year?'<div class="mini">Пособие на обустройство выплачено</div>':'')+
     (room?'<div class="mini">Служебное жильё №'+room.id+' до '+(w.year+1)+' г. · без аренды '+fmtMoney(rentalValue(w,room))+'/год</div>':
      grant?homes(w,p,v).map(a=>'<div class="depot">'+esc(PROPERTY_BY_ID.get(a.catalogId)!.name)+' №'+a.id+
       '<p class="mini">До '+(w.year+1)+' г. · отказ от аренды по текущей ставке '+fmtMoney(assetIncome(w,a))+'/год. Лояльность +10. Расходы сотрудника ниже на 40% без суммирования с собственным жильём.</p>'+
       btn('house','Заселить',!available(w,v,e),String(e.personId),[d.id,a.id,w.year,p.id].join('_'))+'</div>').join(''):'')+
     (e.role==='manager'?kv('Логистика',(q?.logistics?.level??0)+'/3')+
      '<div class="mini">Каждый уровень снижает стоимость наёмной доставки на 5%. Учитывается лучший доступный управляющий. Курс раз в год, расход 8 энергии.</div>'+
      btn('logistics',q?.logistics?.level===3?'Логистика освоена':q?.logistics?.year===w.year?'Курс пройден':'Курс логистики · '+fmtMoney(trainingFee(w)),unavailable||q?.logistics?.level===3||q?.logistics?.year===w.year||(q?.needs.energy??0)<8||p.money<trainingFee(w),String(e.personId)):'')+
     (p.ventures??[]).map(t=>{
      const o=transferOffer(w,p,v,t,e.personId);
      if(!o)return '';
      return '<details class="transfer"><summary>Перевод · '+esc(regionName(t.region))+' №'+t.detail!.id+'</summary>'+
       kv('Оклад в год',fmtMoney(o.wage))+kv('Доверие',o.trust+' / нужно '+o.required)+
       (o.children.length?'<div class="mini">Вместе с сотрудником · '+o.children.map(c=>esc(c.name+' '+c.surname)+' №'+c.id).join(', ')+'. Доплата за детей включена · '+fmtMoney(o.supplement)+'</div>':'')+
       '<div class="mini">'+(o.home?'Семья остаётся здесь. ':o.reunion?'Переезд к семье. ':'')+
       (o.reason||'Сотрудник согласен. Должность и смена сохранятся.')+'</div>'+
       btn('transfer','Перевести · '+fmtMoney(o.fee),!!o.reason,String(e.personId),o.key)+
       fleet(w,p).map(car=>{
        const alt=transferOffer(w,p,v,t,e.personId,car.id)!;
        return '<div class="depot"><b>'+esc(PROPERTY_BY_ID.get(car.catalogId)!.name)+' №'+car.id+'</b>'+
         '<div class="mini">Мест · '+alt.seats+' / нужно '+(1+alt.children.length)+' · состояние '+car.condition.toFixed(1)+'% → '+afterJourney(car).toFixed(1)+'%<br>'+
         (alt.reason||'Экономия '+fmtMoney(alt.saving)+(afterJourney(car)<25?' · после поездки потребуется уход':''))+'</div>'+
         btn('transfer','На своём транспорте · '+fmtMoney(alt.fee),!!alt.reason,String(e.personId),alt.key)+'</div>';
       }).join('')+'</details>';
     }).join('')+
     reassignmentView(w,p,v,e.personId)+
     '<div class="row-actions">'+Object.entries(roles).map(([id,x])=>btn('role',x.name,e.role===id,String(e.personId),id)).join('')+btn('bonus','Премия · $500',e.bonusYear===w.year||p.money<500,String(e.personId))+btn('fire','Уволить',false,String(e.personId))+'</div></div>';
   }).join(''):'<div class="mini muted">Без сотрудников работает базовая мощность предприятия.</div>')+
   (candidates.length?'<div class="employee-line hiring" data-shop-index="'+i+'"><label>Кандидаты из региона · '+candidates.length+
    '<select aria-label="Выбрать сотрудника" style="width:100%;min-width:0;background:#fff;color:#182335;padding:10px;border-radius:8px">'+
    candidates.map(q=>'<option value="'+q.id+'" data-info="'+(w.year-q.born)+' лет · Квалификация '+(q.tradeSkill?.level??0)+'/3 · Логистика '+(q.logistics?.level??0)+'/3 · Энергия '+Math.round(q.needs.energy)+'/100">'+esc(q.name+' '+q.surname)+' №'+q.id+'</option>').join('')+
    '</select></label><p class="mini candidate-info"></p><div data-hire-options></div>'+workerPanel(candidates,v)+'<p class="mini">Оформление · '+fmtMoney(hiringFee)+' один раз. Выберите должность для найма. На кнопках указан годовой оклад.</p>'+
    '<div class="row-actions">'+Object.entries(roles).map(([id,role])=>btn('hire',role.name+' · '+fmtMoney(payroll(w,id as Role))+'/год',p.money<hiringFee||d.debt>=v.level*15000,String(candidates[0].id),id)).join('')+'</div></div>':d.staff.length>=staffLimit(v)?'<div class="mini muted">Все места заняты. Расширь предприятие.</div>':'<div class="mini muted">Сейчас нет свободных взрослых жителей региона. Возможны новые кандидаты после годового перехода.</div>')+
   '<div class="mini muted">Мастера увеличивают мощность, продавцы — спрос, управляющие — оба показателя. Зарплата поступает реальным NPC.</div></details>'+
   (r?'<details class="enterprise-section"><summary>Отчёт за '+r.year+' г.</summary>'+kv('Розничные продажи',r.sold+' ед.')+(r.reserved?kv('Оставлено на второй год',r.reserved+' ед.'):'')+kv('По заказам',r.contracted+' ед.')+kv('Недопоставка',r.missed+' ед.')+auditView(r.audit)+kv('Выручка',fmtMoney(r.revenue))+kv('Автозакупки',fmtMoney(r.supplies))+kv('Зарплаты',fmtMoney(r.wages))+kv('Постоянные расходы',fmtMoney(r.overhead))+kv('Неустойки',fmtMoney(r.penalties))+kv('Результат',fmtMoney(r.profit))+kv('Погашение долга из прибыли',fmtMoney(r.debtPaid))+kv('Изменение личных денег',fmtMoney(r.ownerDelta))+'</details>':'')+
   '<details class="enterprise-section"><summary>История предприятия</summary>'+d.history.slice().reverse().map(e=>'<div class="mini">'+e.year+' · '+esc(e.text)+'</div>').join('')+'</details></div>';
 }).join('');
 const open=(p.ventures??[]).some(v=>v.region===p.location);
 return '<div class="sectionbar sub">Предприятия · '+(p.ventures?.length??0)+'</div>'+body+
  '<div class="box life-panel"><div class="boxtitle">Открыть своё дело</div><div class="mini">'+esc(regionName(p.location))+' · '+esc(local[p.location]?.[3]??'')+'</div>'+
  (open?'<div class="mini muted">В регионе уже есть твоё предприятие. Можно открыть новое после переезда.</div>':'<div class="row-actions"><button class="mbtn small" data-biz="open"'+(off||p.money<12000?' disabled':'')+'>Открыть · $12 000</button></div><div class="mini muted">Предприятие наследуется. Война, неподходящие цены и нехватка товаров способны привести к убыткам.</div>')+'</div>';
}
export function employmentView(w:World,p:Person){
 const e=employmentOf(w,p);if(!e)return '';
 return '<div class="box life-panel"><div class="boxtitle">Трудовой договор</div>'+
 kv('Предприятие',esc(local[e.v.region][3]))+kv('Владелец',esc(e.owner.name+' '+e.owner.surname))+kv('Должность',roles[e.employee.role].name)+kv('Годовой оклад',fmtMoney(staffWage(w,e.employee)))+kv('Смена',e.employee.shift==='short'?'Сокращённая':'Полная')+kv('Квалификация',(p.tradeSkill?.level??0)+'/3')+kv('Лояльность',Math.round(e.employee.loyalty)+'/100')+
 '<div class="mini muted">Оклад входит в расходы предприятия. При переезде, заключении или закрытии предприятия договор прекращается.</div><div class="row-actions"><button class="mbtn small" data-enterprise-leave'+(w.pending||(p.jailedUntil??0)>w.year?' disabled':'')+'>Расторгнуть договор</button></div></div>';
}

export function successionHint(w:World,p:Person,h:Person){
 const v=p.ventures?.find(v=>v.detail?.staff.some(e=>e.personId===h.id));
 const shift=v&&staffSuccession(w,v,h);
 if(!shift)return '';
 const {role,before,after}=shift;
 return '<span class="hint" data-staff-exit>Освободится должность «'+role+'» · мощность '+before.capacity+' → '+after.capacity+
  ' ед. · прибыль '+fmtMoney(before.profit)+' → '+fmtMoney(after.profit)+'</span>';
}

function staffComparison(w:World,v:Venture,h:Person){
 const plan=staffSuccession(w,v,h);
 if(!plan)return '';
 const {before,after,role,staff}=plan;
 const pair=(a:number,b:number,money=false)=>money?fmtMoney(a)+' → '+fmtMoney(b):a+' → '+b;
 return '<div data-staff-projection><p>Наследник станет владельцем. Освободится должность «'+role+'». В штате останется '+staff+'.</p>'+
  '<p class="mini">Прогноз на '+after.year+' г. с сотрудником и после его ухода при том же рынке, складе и заказе.</p>'+
  kv('Мощность, ед.',pair(before.capacity,after.capacity))+kv('Спрос, ед.',pair(before.demand,after.demand))+
  kv('Зарплаты',pair(before.wages,after.wages,true))+
  (v.detail?.order?kv('По заказу, ед.',pair(before.contracted,after.contracted))+kv('Штрафы',pair(before.penalties,after.penalties,true)):'')+
  kv('Прибыль',pair(before.profit,after.profit,true))+'</div>';
}

export function willShop(p:Person,primary?:Person,w?:World){
 if(!p.ventures?.length)return '';
 return '<details data-will-shop><summary>Предприятия и обязательства · '+p.ventures.length+'</summary>'+
 '<p class="mini">'+(primary?'Получатель · '+esc(primary.name+' '+primary.surname)+' №'+primary.id+
 '. Долги останутся у предприятий.':'Живых наследников нет. Предприятия закроются.')+'</p>'+
 p.ventures.map(v=>{
  const d=v.detail,o=d?.order;
  return '<div class="depot"><b>'+esc(local[v.region][3])+(d?' №'+d.id:'')+'</b>'+
   kv('Склад',(d?.stock??0)+' ед.')+kv('Долг предприятия',fmtMoney(d?.debt??0))+
   (o?kv('Заказ №'+o.id+' · осталось',outstanding(o)+' ед.')+kv('Следующая поставка',o.due+' г.')+
    kv('Не хватает на весь заказ',Math.max(0,outstanding(o)-d!.stock)+' ед.'):'Нет открытого заказа')+
   (primary&&w?staffComparison(w,v,primary):primary&&d?.staff.some(e=>e.personId===primary.id)?'<p class="mini">Наследник покинет штат при передаче предприятия.</p>':'')+'</div>';
 }).join('')+'</details>';
}

export function hiringComparison(w:World,p:Person,index:number,id:number){
 const v=p.ventures?.[index];
 const plan=v&&hiringPreview(w,p,v,id);
 if(!plan)return '';
 const slot=v&&inheritedPosition(v);
 const {before,baseline,discount,options}=plan;
 const pair=(a:number,b:number)=>a+' → '+b;
 const money=(a:number,b:number)=>fmtMoney(a)+' → '+fmtMoney(b);
 return '<details data-hire-compare><summary>Сравнить должности · '+before.year+' г.</summary>'+
  '<p class="mini">До и после найма при нынешнем рынке. Оформление оплачивается отдельно. Скидка действует на наёмную доставку и не включена в прибыль.</p>'+
  (baseline?'<p class="mini">В итогах за две поставки учтены плата за наём, остаток склада и смена эпохи. Другие доходы и расходы владельца исключены. План заказа не изменится.</p>':'')+
  options.map(({role,after,contract,discount:next})=>'<div class="depot" data-hire-role="'+role+'"><b>'+roles[role].name+'</b>'+
    (slot?.missing&&slot.role===role?'<p class="mini" data-cover-role>До прежнего состава после найма останется '+(slot.missing-1)+'.</p>':'')+
    kv('Мощность',pair(before.capacity,after.capacity))+kv('Спрос',pair(before.demand,after.demand))+
    kv('Выпуск',pair(before.sold+before.contracted,after.sold+after.contracted))+
    (v?.detail?.order?kv('По заказу',pair(before.contracted,after.contracted))+kv('Штрафы',money(before.penalties,after.penalties)):'')+
    kv('Зарплаты',money(before.wages,after.wages))+kv('Скидка на доставку',discount+'% → '+next+'%')+
    kv('Прибыль',money(before.profit,after.profit))+
    (baseline&&contract?'<div data-hire-contract><b>Две поставки · без найма → с наймом</b>'+
      contract.baseline.map((r,i)=>kv(r.year+' г. · выполнено',pair(baseline.baseline[i].contracted,r.contracted)+' из '+v!.detail!.order!.units)+
       kv('Прибыль за год',money(baseline.baseline[i].profit,r.profit))).join('')+
      kv('Остаток склада',pair(baseline.stock,contract.stock))+
      kv('Долг предприятия',money(baseline.debt,contract.debt))+
      kv('Деньги владельца',money(p.money+baseline.delta,p.money-hiringFee+contract.delta))+'</div>':
      baseline?'<p class="mini">Не хватает денег на оформление. Итоги двух поставок с наймом недоступны.</p>':'')+'</div>').join('')+'</details>';
}

export function compareWorkers(w:World,p:Person,v:Venture,first:number,second:number,role:string){
 if(first===second)return '';
 const option=(id:number)=>hiringPreview(w,p,v,id)?.options.find(r=>r.role===role);
 const a=option(first),b=option(second);
 if(!a||!b)return '';
 const row=(label:string,x:number,y:number,money=false)=>{
  const fmt=money?fmtMoney:String;
  return '<div class="hire-line"><span>'+label+'</span><b>'+fmt(x)+'</b><b>'+fmt(y)+'</b></div>';
 };
 const x=a.contract,y=b.contract;
 return '<div class="hire-grid"><div class="hire-line"><span>'+a.after.year+' г.</span><b>№'+first+'</b><b>№'+second+'</b></div>'+
  row('Мощность',a.after.capacity,b.after.capacity)+row('Выпуск',a.after.sold+a.after.contracted,b.after.sold+b.after.contracted)+
  row('Скидка на доставку, %',a.discount,b.discount)+row('Прибыль',a.after.profit,b.after.profit,true)+
  (x&&y?'<strong>Две поставки</strong>'+x.baseline.map((r,i)=>row(r.year+' г. · отгрузка',r.contracted,y.baseline[i].contracted)+
   row('Прибыль',r.profit,y.baseline[i].profit,true)).join('')+
   row('Склад',x.stock,y.stock)+row('Долг',x.debt,y.debt,true)+
   row('Деньги владельца',p.money-hiringFee+x.delta,p.money-hiringFee+y.delta,true):'')+
  '</div><p class="mini">Скидка касается наёмной доставки. Сравнение не оформляет договор.</p>'+
  '<button class="mbtn small" type="button" data-use-worker>Выбрать №'+second+' для найма</button>';
}

export function workerPanel(candidates:Person[],v?:Venture){
 const slot=v&&inheritedPosition(v);
 if(candidates.length<2)return '';
 return '<details data-worker-panel><summary>Сравнить двух кандидатов</summary>'+
  '<label>Должность<select data-pair-role>'+Object.entries(roles).map(([id,r])=>'<option value="'+id+'"'+(slot?.missing&&slot.role===id?' selected':'')+'>'+r.name+'</option>').join('')+'</select></label>'+
  '<label>Второй кандидат<select data-pair-id>'+candidates.map(q=>'<option value="'+q.id+'">'+esc(q.name+' '+q.surname)+' №'+q.id+'</option>').join('')+'</select></label>'+
  '<div data-pair-result aria-live="polite"></div></details>';
}
