import {propertyPortfolio} from './assets';
import {foodForecast} from './companions';
import type {World,Person} from './types';
import {projectedCash,available,hiringFee,hiringPreview,inheritedPosition,reassignment,roles,staffLimit,type Venture} from './enterprise';
import {fmtMoney} from './core';
import {esc} from './journal';

export function replacementPanel(w:World,v:Venture,candidates:Person[]){
 const d=v.detail,slot=inheritedPosition(v);
 if(!d||!slot?.missing||d.debt>=v.level*15000)return '';
 const staff=d.staff.filter(e=>e.role!==slot.role&&available(w,v,e));
 if(!staff.length&&!candidates.length)return '';
 const pick=(key:string,label:string,rows:{id:number;title:string}[])=>!rows.length?'':'<label>'+label+
  '<select data-'+key+' style="width:100%;min-width:0;background:white;color:#182335;padding:8px;border-radius:8px">'+
  rows.map(r=>'<option value="'+r.id+'">'+esc(r.title)+' №'+r.id+'</option>').join('')+'</select></label>';
 return '<details class="depot" data-replace="'+d.id+'"><summary>Кого назначить · '+roles[slot.role].name+'</summary>'+
  pick('external','Кандидат',candidates.map(q=>({id:q.id,title:q.name+' '+q.surname})))+
  pick('internal','Сотрудник',staff.map(e=>({id:e.personId,title:roles[e.role].name})))+
  '<label>Минимальный запас денег<input type="number" min="0" step="1" value="0" inputmode="numeric" data-replace-floor style="width:100%;box-sizing:border-box;background:white;color:#182335;padding:8px"></label>'+
  '<p class="mini">Проверка учитывает только это предприятие. Деньги не резервируются.</p>'+
  '<div data-offers aria-live="polite"></div></details>';
}

export function replacements(w:World,p:Person,v:Venture,external:number,internal:number){
 const slot=inheritedPosition(v),d=v.detail;
 if(!slot?.missing||!d||d.owners[d.owners.length-1]!==p.id||!p.ventures?.includes(v))return;
 const full=d.staff.length>=staffLimit(v);
 const outside=full||p.money<hiringFee?undefined:hiringPreview(w,p,v,external);
 const inside=reassignment(w,p,v,internal,true);
 const preview=outside??inside;
 const unchanged=preview&&projectedCash(p.money,preview.before,preview.baseline).cash;
 const hire=outside?.options.find(r=>r.role===slot.role);
 const move=inside?.options.find(r=>r.role===slot.role);
 function budget(option:typeof hire,fee:number){
  if(!option)return;
  const now=p.money-fee;
  const {cash}=projectedCash(now,option.after,option.contract);
  return {...cash,now,low:Math.min(now,cash.low)};
 }
 return {role:slot.role,hire,move,full,unchanged,externalCash:budget(hire,hiringFee),internalCash:budget(move,0)};
}

export function householdPreview(w:World,p:Person,money:number){
 const {household:h}=propertyPortfolio(w,{...p,money});
 const food=foodForecast(w,{...p,money:h.cash});
 return {...h,food:food.paid,gifts:food.gifts,
  hungry:food.rows.filter(r=>r.source==='shortage').map(r=>r.pet.id),
  left:h.cash-food.paid};
}

type Household=ReturnType<typeof householdPreview>;
export function householdChange(before:Household,after:Household){
 const difference=(was:number[],now:number[])=>{
  const old=new Set(was),current=new Set(now);
  return {lost:now.filter(id=>!old.has(id)),restored:was.filter(id=>!current.has(id)),still:now.filter(id=>old.has(id))};
 };
 return {delta:after.left-before.left,care:difference(before.missed,after.missed),food:difference(before.hungry,after.hungry)};
}

export function replacementTable(w:World,p:Person,v:Venture,external:number,internal:number){
 const plan=replacements(w,p,v,external,internal);
 if(!plan)return 'Состав изменился. Откройте предприятие заново.';
 const {hire,move,full,unchanged,externalCash:a,internalCash:b}=plan;
 const warning=(name:string,amount?:typeof a)=>amount?
  '<p class="mini" data-minimum="'+amount.low+'" data-new-debt="'+amount.newDebt+'"><b>'+name+'</b> · <span></span></p>':'';
 const row=(title:string,a?:string|number,b?:string|number)=>'<div class="hire-line"><span>'+title+'</span><b>'+(a??'—')+'</b><b>'+(b??'—')+'</b></div>';
 const money=(n?:number)=>n===undefined?undefined:fmtMoney(n);
 const home=(option:typeof a)=>option&&householdPreview(w,p,option.first);
 const left=home(a),right=home(b),base=unchanged&&householdPreview(w,p,unchanged.first);
 const ids=(items?:number[])=>items&&(items.length?items.map(id=>'№'+id).join(', '):'нет');
 const active=[left,right,base].some(h=>h&&(h.rent||h.service||h.food||h.gifts||h.dome||h.missed.length||h.hungry.length));
 const signed=(n:number)=>(n>0?'+':'')+fmtMoney(n);
 const changes=(title:string,h?:Household)=>{
  if(!h||!base)return '';
  const c=householdChange(base,h);
  const items=(label:string,d:typeof c.food)=>d.lost.length||d.restored.length||d.still.length?
   '<p class="mini"><b>'+label+'</b>'+
    (d.lost.length?'<br>Не хватит после назначения · '+ids(d.lost):'')+
    (d.restored.length?'<br>Снова оплачено · '+ids(d.restored):'')+
    (d.still.length?'<br>По-прежнему не хватает · '+ids(d.still):'')+'</p>':'';
  return '<p><b>'+title+' · '+signed(c.delta)+'</b></p>'+items('Уход',c.care)+items('Корм',c.food);
 };
 const comparison=base&&unchanged?'<details data-unchanged><summary>Если оставить прежний штат</summary>'+
  '<p class="mini">После расчёта предприятия в '+(w.year+1)+' г. останется '+fmtMoney(unchanged.first)+
  (hire?.contract||move?.contract?' · в '+(w.year+2)+' г. '+fmtMoney(unchanged.last):'')+'. Новый долг за срок · '+fmtMoney(unchanged.newDebt)+'.</p>'+
  (active?'<p class="mini">С учётом ухода, аренды и корма на конец первого года · '+fmtMoney(base.left)+
    '. Ниже показана разница с этим остатком.</p>'+changes('Наём',left)+changes('Смена роли',right):'')+'</details>':'';
 const household=active?'<div data-home-impact><strong>Уход и корм · '+(w.year+1)+' г.</strong>'+
  '<p class="mini">Отдельная оценка после расчёта предприятия. Включены действующий уход, аренда и питание. Остальные доходы и расходы семьи не учитываются.</p>'+
  row('Вариант','Наём','Смена роли')+
  row('Аренда',money(left?.rent),money(right?.rent))+
  row('Обслуживание',money(left?.service),money(right?.service))+
  (left?.dome||right?.dome?row('Купол',money(left?.dome),money(right?.dome)):'')+
  row('Без ухода',ids(left?.missed),ids(right?.missed))+
  row('Покупка корма',money(left?.food),money(right?.food))+
  (left?.gifts||right?.gifts?row('Корм из запаса',money(left?.gifts),money(right?.gifts)):'')+
  row('Без корма',ids(left?.hungry),ids(right?.hungry))+
  row('Остаток',money(left?.left),money(right?.left))+'</div>':'';
 const x=hire?.contract,y=move?.contract,both=x??y;
 const reason=full?'Все места заняты.':p.money<hiringFee?'Для оформления не хватает '+fmtMoney(hiringFee-p.money)+'.':'Нет доступного кандидата.';
 const action=(act:string,title:string)=>'<button type="button" class="mbtn small" data-appoint="'+act+'"'+
  (w.pending||p.died!=null||w.year-p.born<18||(p.jailedUntil??0)>w.year?' disabled':'')+'>'+title+'</button>';
 return '<div class="hire-grid">'+(!hire?'<p class="mini">'+reason+'</p>':'')+(!move?'<p class="mini">Нет сотрудника для переназначения.</p>':'')+
  row('Вариант','Наём','Смена роли')+row('Оформление',hire&&money(hiringFee),move&&money(0))+
  '<strong>Прогноз на '+(w.year+1)+' г.</strong>'+
  row('Сразу после решения',money(a?.now),money(b?.now))+
  row('Оклады',money(hire?.after.wages),money(move?.after.wages))+
  row('Мощность',hire?.after.capacity,move?.after.capacity)+row('Спрос',hire?.after.demand,move?.after.demand)+
  row('Прибыль',money(hire?.after.profit),money(move?.after.profit))+
  (v.detail?.order?row('По заказу',hire?.after.contracted,move?.after.contracted):'')+
  (both?'<strong>Итог за две поставки</strong>'+row('Вторая партия',x?.contracted,y?.contracted)+
   row('Склад',x?.stock,y?.stock)+row('Долг',money(x?.debt),money(y?.debt))+
   row('Изменение денег',x&&money(x.delta-hiringFee),money(y?.delta))+
   '<p class="mini">Оформление уже учтено в изменении денег. Прочие расходы семьи исключены.</p>':'')+
  '<strong>Деньги владельца</strong>'+
  row('Конец '+(w.year+1)+' г.',money(a?.first),money(b?.first))+
  (both?row('Конец '+(w.year+2)+' г.',money(a?.last),money(b?.last)):'')+
  row('Новый долг',money(a?.newDebt),money(b?.newDebt))+
  warning('Наём',a)+warning('Переназначение',b)+household+comparison+
  '</div><div class="row-actions">'+(hire?action('hire','Нанять №'+external+' · '+fmtMoney(hiringFee)):'')+
  (move?action('role','Назначить №'+internal):'')+'</div>';
}
