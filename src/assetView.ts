import {tenant,depotOwner} from './depot';
import type {World,Person} from './types';
import {PROPERTY_BY_ID, PROPERTY_CATALOG, propertyEffectText} from './data';
import {fmtMoney} from './core';
import {inheritedCare,propertyPortfolio,assetAge,assetValue,assetSale,ownedAssets,rentalValue,assetIncome,repairCost,repairAmount,rarities,seasonLabel,availableFrom,canBuyNew,usable,marketable,careEligible,careRemote,careCost} from './assets';
type Esc=(text:string)=>string;
export function inheritedCareView(w:World,p:Person,esc:Esc,selection?:ReadonlySet<number>){
 const plan=inheritedCare(w,p,selection);
 if(!plan)return '';
 return `<details class="box" data-care-plan><summary>Возобновить уход за наследством · ${plan.rows.length}</summary>
 <p class="mini">Только доступные объекты, которые обслуживал прежний владелец. Сейчас деньги не списываются.</p>
 ${plan.rows.map(r=>`<div class="depot"><label class="repair-item"><input type="checkbox" data-care-id="${r.id}" ${r.selected?'checked':''}><span>${esc(r.name)} №${r.id}</span></label>
 <div class="mini">${fmtMoney(r.fee)}/год${r.remote?' · в том числе управляющий '+fmtMoney(r.remote):''}</div>
 <div class="mini">${!r.selected?'Без ухода':r.paid?'Оплата возможна':'Не хватит денег, уход будет пропущен'} · состояние ${r.condition.toFixed(2)}%</div></div>`).join('')}
 <p>За ${plan.year} г. · ${fmtMoney(plan.paid)} из ${fmtMoney(plan.total)}</p>
 ${plan.food.after.rows.length?`<div class="depot" data-care-food><b>Корм после расходов на имущество</b>
 <p class="mini">Из наличных без подключения · ${fmtMoney(plan.food.before.paid)}<br>С выбранным уходом · ${fmtMoney(plan.food.after.paid)}<br>Запас корма · ${fmtMoney(plan.food.after.gifts)}</p>
 ${plan.food.after.extra?`<p class="mini">Чтобы накормить всех, после ухода потребуется ещё ${fmtMoney(plan.food.after.extra)}.</p>`:''}</div>`:''}
 <div>${plan.warnings.length||plan.food.risks.length?`<div role="status" class="depot" data-care-warning>
 ${plan.food.risks.length?`<b>Из-за ухода не хватит на корм</b>
 ${plan.food.risks.map(r=>`<p class="mini">${esc(r.pet.name)} №${r.pet.id} · стоимость корма ${fmtMoney(r.cost)}</p>`).join('')}`:''}
 ${plan.warnings.length?'<b>На уход не хватит денег</b>':''}
 ${plan.warnings.map(r=>`<p class="mini">${r.selected?'Выбранный объект':'Действующий уход останется без оплаты'} · ${esc(r.name)} №${r.id}<br>К моменту оплаты есть ${fmtMoney(r.available)} из ${fmtMoney(r.fee)}. Не хватает ${fmtMoney(r.missing)}.</p>`).join('')}
 <span class="mini">Пропущенные платежи не создают долг. Измените выбор, чтобы пересчитать прогноз.</span></div>
 <button type="button" class="mbtn small" data-fit-care>Подобрать по бюджету</button>
 <p class="mini">Из отмеченных объектов в порядке списка оставим те, на которые хватает денег без потери действующего ухода и доступного питания питомцев. Выбор можно изменить до подтверждения.</p>`:''}</div>
 <p class="mini">Прогноз учитывает текущие наличные, аренду и порядок оплаты ухода. Другие доходы и расходы могут изменить результат. Отключить уход можно в карточке каждого объекта.</p>
 <button class="mbtn small" data-resume-care="${esc(plan.key)}" ${plan.total?"":"disabled"}>${plan.total?"Подключить за "+fmtMoney(plan.total)+"/год":"Выберите имущество"}</button></details>`;
}
export function assetPanel(w:World,p:Person,esc:Esc){
 const assets=ownedAssets(w,p);
 const portfolio=propertyPortfolio(w,p);
 const archive=(p.assetRecords??[]).filter(a=>a.status!=='owned').slice(-20).reverse();
 const former=[...w.people.values()].filter(x=>x.id!==p.id).flatMap(holder=>(holder.assetRecords??[]).filter(a=>a.owners.some(o=>o.id===p.id)).map(a=>({holder,a}))).sort((x,y)=>y.a.acquiredYear-x.a.acquiredYear).slice(0,20);
 const rows=assets.map(a=>{
  const d=PROPERTY_BY_ID.get(a.catalogId)!;
  const n=assetAge(w,a),value=assetValue(w,a),sale=assetSale(w,a),future=a.madeYear>w.year;
  const inherited=a.owners[a.owners.length-1]?.inheritance;
  const worth=value-(inherited?.value??a.cost);
  const locked=!!a.listing;
  const regionOk=d.region==='__global__'||d.region===p.location;
  const type=d.kind==='vehicle'?'Транспорт':d.kind==='collection'?'Коллекция':'Владение';
  const portable=d.kind==='vehicle'||d.kind==='collection';
  const resident=tenant(w,a);
  const forecast=portfolio.properties.get(a.id);
  const horse=a.catalogId==='v_horse';
  const history=a.owners.map(o=>{
   const owner=w.people.get(o.id),info=o.inheritance;
   return esc(owner?owner.name+' '+owner.surname:'Неизвестный владелец')+' №'+o.id+' · '+o.year+' г.'+
    (info?'<p class="mini" data-inheritance>Наследство · '+info.condition+'% · '+fmtMoney(info.value)+
     (info.stored?' · на консервации':'')+(info.care?' · уход отключён при передаче':'')+'</p>':'');
  });
  return `<article class="asset-card">
  <div class="asset-top"><span class="asset-icon">${d.icon??(d.kind==='vehicle'?'🚗':d.kind==='collection'?'🖼️':'🏠')}</span><div class="asset-main"><strong>${esc(a.nickname?a.nickname+" · "+d.name:d.name)}</strong><small>${type} · ${rarities[d.rarity??'ordinary']}${!horse&&n>=100?(d.rarity&&d.rarity!=='ordinary'?' · Антиквариат':' · Старинное'):!horse&&n>=25?' · Винтаж':''}</small></div><b class="asset-value">${fmtMoney(value)}</b></div>
  ${resident?'<div class="mini">Служебное жильё · сотрудник №'+resident.personId+' до '+(w.year+1)+' г. · аренда приостановлена · '+fmtMoney(rentalValue(w,a))+'/год</div>':''}
  <div class="asset-meta"><span>Выпуск: ${a.madeYear} г.${a.legacy?' (оценочно)':''}</span><span>${future?'Ещё не создано':n+' лет'}</span><span>№${a.id}</span></div>
  <div class="asset-meta"><span>Состояние</span><b>${Number(a.condition.toFixed(2)).toLocaleString('ru-RU')}%</b></div><div class="asset-track"><i style="width:${a.condition}%;background:${a.condition>=70?'#65b6a1':a.condition>=25?'#d9b36b':'#de7887'}"></i></div>
  <div class="asset-meta"><span>${inherited?'Унаследовано':'Приобретено'} · ${a.acquiredYear} г. · ${inherited?'оценка '+fmtMoney(inherited.value):a.initialStock&&a.owners.length===1?'исходное владение':fmtMoney(a.cost)}</span><b class="${worth>=0?'asset-gain':'asset-loss'}">${worth>=0?'+':'−'}${fmtMoney(Math.abs(worth))}</b></div>
  <div class="asset-meta"><span>${future?'Технология недоступна':locked?'Выставлено на рынке · использование приостановлено':a.stored?'На консервации · без эффектов':depotOwner(w,a)?'Склад предприятия · без аренды':usable(w,a)?'Используется':'Требуется восстановление'}${d.kind==='vehicle'?' · поездок '+a.journeys:''}</span>${assetIncome(w,a)?'<span>+'+fmtMoney(assetIncome(w,a))+'/год</span>':''}</div>
  ${usable(w,a)&&propertyEffectText(d)?'<small>'+esc(propertyEffectText(d))+' (зависит от состояния)</small>':''}
  ${careEligible(a)&&a.care?`<div class="asset-meta"><span>${careRemote(a,p.location)?'Управляющий':'Ежегодный уход'} · ${fmtMoney(careCost(a,p.location))}/год</span><b>${future||locked||a.stored||a.condition<25?'Приостановлен':a.care.last?.year===w.year?a.care.last.paid?'Оплачен '+fmtMoney(a.care.last.paid):'Не оплачен':'Подключён'}</b></div>`:''}
  ${forecast?`<details data-property-forecast><summary>Чистый доход за ${forecast.year} г. · ${fmtMoney(forecast.net)}</summary>
    <div class="asset-meta"><span>${forecast.use}</span><b>${fmtMoney(forecast.income)}</b></div>
    <div class="asset-meta"><span>Уход</span><b>${fmtMoney(forecast.paid)}</b></div>
    ${forecast.remote?'<div class="mini">В тарифе доплата за другой регион · '+fmtMoney(forecast.remote)+'</div>':''}
    ${forecast.fee&&!forecast.paid?'<div class="mini">При текущем остатке денег уход не оплачен.</div>':''}
    ${forecast.alternative?`<div class="mini" data-care-alternative>
      ${a.care?'Если отключить уход':'Если подключить уход'}
      <div class="asset-meta"><span>Аренда / уход</span><b>${fmtMoney(forecast.alternative.income)} / ${fmtMoney(forecast.alternative.paid)}</b></div>
      <div class="asset-meta"><span>Чистый доход</span><b>${fmtMoney(forecast.alternative.net)}</b></div>
      <div class="asset-meta"><span>Состояние</span><b>${forecast.alternative.condition.toFixed(2)}%</b></div>
      ${forecast.alternative.fee&&!forecast.alternative.paid?'На уход не хватит денег.':''}
    </div>`:''}
    <div class="mini">Состояние после износа · ${forecast.condition.toFixed(2)}%. Учтён порядок начислений и оплаты ухода по имуществу.</div>
  </details>`:''}
  <details class="asset-provenance"><summary>История владельцев · ${a.owners.length}</summary>${a.initialStock?'<div>Происхождение до первого известного владельца неизвестно.</div>':''}${history.map(x=>'<div>'+x+'</div>').join('')}${(a.trades??[]).map(t=>'<div>'+t.year+' г. · '+(t.mode==='dealer'?'Торговец':t.mode==='auction'?'Аукцион':t.mode==='gift'?'Подарок':'Продажа')+' · '+fmtMoney(t.price)+'</div>').join('')}</details>
  <div class="asset-controls">
  ${portable&&!horse?`<button class="mbtn small" data-asset-action="${a.id}:store"  ${future||locked?'disabled':''}>${a.stored?'Использовать':'Хранить'}</button>`:''}
  ${!horse?`<button class="mbtn small" data-asset-action="${a.id}:repair" ${future||locked||a.condition>=100||a.restoredYear===w.year?'disabled':''} title="До +${Number(repairAmount(a).toFixed(2)).toLocaleString('ru-RU')}% состояния">${a.restoredYear===w.year?'Восстановлено':a.condition>=100?'Идеальное состояние':'Восстановить · '+fmtMoney(repairCost(a))}</button>`:''}
  ${careEligible(a)&&w.year-p.born>=18?`<button class="mbtn small" data-asset-action="${a.id}:care" ${future||locked?'disabled':''}>${a.care?'Отключить уход':'Уход · '+fmtMoney(careCost(a,p.location))+'/год'}</button>`:''}
  <button class="mbtn small" data-sell-property="${a.id}"  ${future||locked?'disabled':''}>Продать · ${fmtMoney(sale)}</button>
  ${!locked&&!future&&w.year-p.born>=6?`<button class="mbtn small" data-asset-name="${a.id}">Имя вещи</button>`:''}
  ${marketable(a)&&!locked&&regionOk&&!future?`<button class="mbtn small" data-market-list="${a.id}:fixed">Выставить · ${fmtMoney(value)}</button><button class="mbtn small" data-market-list="${a.id}:auction">Аукцион · от ${fmtMoney(Math.ceil(value*.8))}</button>`:''}
  ${locked?`<button class="mbtn small" data-market-cancel="${a.id}" ${a.listing?.bid?'disabled':''}>Снять с продажи</button>`:''}
  </div></article>`;
 });
 return `<div class="sectionbar sub">Имущество · ${assets.length} · оценка ${fmtMoney(assets.reduce((s,a)=>s+assetValue(w,a),0))}</div>
 ${inheritedCareView(w,p,esc)}
 <div class="asset-explainer">Редкости с возрастом могут дорожать. Хранение замедляет износ, но отключает использование. Ежегодный уход за транспортом сокращает обычный износ с 2,4 до 0,6 пункта при своевременной оплате. Уход за недвижимостью сокращает износ с 0,55 до 0,15 пункта; управляющий в другом регионе стоит на 50% дороже. Подводный купол имеет отдельное обслуживание. Настройка сбрасывается при смене владельца. Быстрый выкуп — 70% оценки. Объявление или аукцион — комиссия 5% при сделке.</div>
 ${portfolio.properties.size?`<div class="box" data-property-portfolio>
  <div class="boxtitle">Недвижимость · прогноз на ${portfolio.year} г.</div>
  <div class="asset-meta"><span>Аренда</span><b>${fmtMoney(portfolio.income)}</b></div>
  <div class="asset-meta"><span>Уход</span><b>${fmtMoney(portfolio.paid)}</b></div>
  <div class="asset-meta"><span>Чистый доход</span><b>${fmtMoney(portfolio.net)}</b></div>
  ${portfolio.unfunded?'<p class="mini">Не хватит на уход за объектами · '+portfolio.unfunded+'</p>':''}
  <p class="mini">При текущих деньгах, назначении объектов и рынке. Зарплата, сделки и другие события года не учтены.</p>
 </div>`:''}
 ${rows.join('')||'<div class="empty">Нет имущества.</div>'}
 ${archive.length?`<details class="box asset-provenance"><summary>Архив имущества · ${archive.length} последних</summary>${archive.map(a=>`<div class="asset-meta"><span>${esc(PROPERTY_BY_ID.get(a.catalogId)!.name)} · №${a.id}</span><span>${a.status==='sold'?(a.listing?.mode==='dealer'?'У торговца':'Продано'):a.status==='retired'?'Выбыло':'Без наследника'} · ${a.endYear} г.</span></div>`).join('')}</details>`:''}
 ${former.length?`<details class="box asset-provenance"><summary>Бывшее имущество · ${former.length} последних</summary>${former.map(({holder,a})=>`<div class="asset-calendar-row"><span>${esc(PROPERTY_BY_ID.get(a.catalogId)!.name)} · №${a.id}<small>${a.madeYear} г. · ${a.status==='sold'?'У торговца':a.status==='owned'?'Владелец: '+esc(holder.name+' '+holder.surname):'Выбыло'}</small></span><b>${a.acquiredYear} г.</b></div>`).join('')}</details>`:''}`;
}
export function shopCalendar(w:World,esc:Esc){
 const items=PROPERTY_CATALOG.__global__.filter(d=>d.kind==='vehicle'||d.availableFrom!==undefined).sort((a,b)=>availableFrom(a)-availableFrom(b));
 return `<details class="box asset-provenance asset-calendar"><summary>Календарь технологий и предметов</summary><p>Новые экземпляры появляются и исчезают с рынка по игровым годам. Уже приобретённое имущество остаётся у владельцев.</p>${items.map(d=>`<div class="asset-calendar-row"><span>${d.icon??'📦'} ${esc(d.name)}<small>${seasonLabel(d)} г.</small></span><b class="${canBuyNew(w.year,d)?'asset-gain':''}">${canBuyNew(w.year,d)?'В продаже':w.year<availableFrom(d)?'Ещё нет':'Не производится'}</b></div>`).join('')}</details>`;
}
