import type {World,Person} from './types';
import {PROPERTY_BY_ID} from './data';
import {fmtMoney} from './core';
import {assetAge,assetValue,rarities} from './assets';
import {offers,offerPrice,nextBid,highBid,sellerNet,type Offer} from './assetMarket';
type Esc=(text:string)=>string;
export function marketPanel(w:World,p:Person,esc:Esc){
 const all=offers(w);
 const local=all.filter(o=>o.listing.region===p.location).sort((a,b)=>a.listing.mode===b.listing.mode?a.asset.id-b.asset.id:a.listing.mode==='auction'?1:b.listing.mode==='auction'?-1:a.listing.mode==='dealer'?-1:1);
 const mine=all.filter(o=>o.holder===p&&o.listing.mode!=='dealer');
 const bidding=all.filter(o=>o.listing.bid?.personId===p.id);
 const region=(id:string)=>w.regions.find(r=>r.id===id)?.name??id;
 const name=(o:Offer)=>esc((o.asset.nickname?o.asset.nickname+' · ':'')+PROPERTY_BY_ID.get(o.asset.catalogId)!.name);
 const held=bidding.reduce((s,o)=>s+o.listing.bid!.amount,0);
 const card=(o:Offer)=>{
  const {holder,asset:a,listing:l}=o,d=PROPERTY_BY_ID.get(a.catalogId)!;
  const own=holder===p&&l.mode!=='dealer',leading=l.bid?.personId===p.id;
  const price=l.mode==='auction'?nextBid(l):offerPrice(w,o);
  const title=l.mode==='dealer'?'Антикварный торговец':own?'Твоё объявление':esc(holder.name+' '+holder.surname);
  const mode=l.mode==='auction'?'Аукцион':l.mode==='dealer'?'У торговца':'Прямая продажа';
  return `<article class="asset-card market-card">
  <div class="asset-top"><span class="asset-icon">${d.icon??'🏺'}</span><div class="asset-main"><strong>${name(o)}</strong><small>${mode} · ${rarities[d.rarity??'ordinary']}</small></div><b class="asset-value">${fmtMoney(price)}</b></div>
  <div class="asset-meta"><span>${title}</span><span>№${a.id} · ${a.madeYear} г. · ${assetAge(w,a)} лет</span></div>
  <div class="asset-meta"><span>Состояние: ${Number(a.condition.toFixed(2)).toLocaleString('ru-RU')}%</span><span>Оценка: ${fmtMoney(assetValue(w,a))}</span></div>
  ${l.mode==='auction'?`<div class="asset-meta"><span>Окончание: ${l.closes} г.</span><b>${l.bid?'Лидер: '+fmtMoney(l.bid.amount):'Ставок пока нет'}</b></div>`:l.mode==='fixed'?`<div class="asset-meta"><span>До ${l.closes} г.</span>${own?'<span>После комиссии: '+fmtMoney(sellerNet(price))+'</span>':''}</div>`:''}
  <details class="asset-provenance"><summary>Происхождение · ${a.owners.length} известных владельцев</summary>${a.initialStock?'<div>Раннее происхождение неизвестно.</div>':''}${a.owners.map(o=>{const x=w.people.get(o.id);return '<div>'+esc(x?x.name+' '+x.surname:'Неизвестный владелец')+' · '+o.year+' г.</div>';}).join('')}</details>
  <div class="asset-controls">
  ${own?`<button class="mbtn small" data-market-cancel="${a.id}" ${l.bid?'disabled':''}>Снять предложение</button>`:l.mode==='auction'?(leading?'<b class="asset-gain">Твоя ставка лидирует</b>':`<button class="mbtn small" data-market-bid="${a.id}:min" ${p.money<price?'disabled':''}>Ставка · ${fmtMoney(price)}</button><button class="mbtn small" data-market-bid="${a.id}:high" ${p.money<highBid(l)?'disabled':''}>Повышенная · ${fmtMoney(highBid(l))}</button>`):`<button class="mbtn small" data-market-buy="${a.id}" ${p.money<price?'disabled':''}>Купить · ${fmtMoney(price)}</button>`}
  </div></article>`;
 };
 return `<div class="sectionbar sub">Вторичный рынок · ${esc(region(p.location))}</div>
 <div class="box market-summary"><div class="boxtitle">Антикварная лавка и аукционы</div>
 <div class="kv"><span>Местные предложения</span><b>${local.length}</b></div><div class="kv"><span>Мои объявления</span><b>${mine.length}</b></div><div class="kv"><span>Зарезервировано на торгах</span><b>${fmtMoney(held)}</b></div>
 <p class="asset-explainer">Вторичная продажа сохраняет тот же экземпляр и год выпуска. Торги заканчиваются при переходе года; перебитая ставка возвращается. Комиссия продавца 5%.</p>
 ${bidding.map(o=>`<div class="market-pending"><b>${name(o)} · ${fmtMoney(o.listing.bid!.amount)}</b><small>${esc(region(o.listing.region))} · итог ${o.listing.closes} г.</small></div>`).join('')}
 ${mine.filter(o=>o.listing.region!==p.location).map(o=>`<div class="market-pending"><b>${name(o)}</b><small>${esc(region(o.listing.region))} · до ${o.listing.closes} г.</small><button class="mbtn small" data-market-cancel="${o.asset.id}" ${o.listing.bid?'disabled':''}>Снять</button></div>`).join('')}
 </div>
 ${local.length?local.map(card).join(''):'<div class="empty">Сейчас нет местных предложений. Выставь собственную вещь или проживи год.</div>'}`;
}
