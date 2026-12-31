import {detachSite} from './depot';
import type {World,Person} from './types';
import type {Rng} from './core';
import {fmtMoney,makeRng} from './core';
import {PROPERTY_CATALOG,PROPERTY_BY_ID} from './data';
import {ownedAssets,assetValue,marketable,transferAsset,clearAssetListing,noteAsset,ageCondition,availableFrom,availableTo,seedAsset,type OwnedAsset,type AssetListing} from './assets';

export type Offer={holder:Person;asset:OwnedAsset;listing:AssetListing};
const free=(w:World,p:Person)=>p.died==null&&(p.jailedUntil??0)<=w.year;
const allowed=(w:World,p:Person)=>free(w,p)&&!w.pending;
const marketName=(a:OwnedAsset)=>PROPERTY_BY_ID.get(a.catalogId)!.name;
export function offers(w:World,region?:string):Offer[]{
 const result:Offer[]=[];
 for(const holder of w.people.values())for(const asset of holder.assetRecords??[]){
  const listing=asset.listing;if(listing&&(!region||listing.region===region))result.push({holder,asset,listing});
 }
 return result;
}
export const offerPrice=(w:World,o:Offer)=>o.listing.mode==='dealer'?Math.max(1,Math.ceil(assetValue(w,o.asset)*1.05)):o.listing.asking;
export const nextBid=(l:AssetListing)=>l.bid?l.bid.amount+Math.max(1,Math.ceil(l.bid.amount*.08)):l.asking;
export const highBid=(l:AssetListing)=>Math.ceil(nextBid(l)*1.2);
export const sellerNet=(price:number)=>Math.floor(price*.95);
function publish(w:World,p:Person,a:OwnedAsset,mode:'fixed'|'auction'){
 if(a.listing||!marketable(a)||a.status!=='owned'||a.madeYear>w.year||assetValue(w,a)<=0)return false;
 const d=PROPERTY_BY_ID.get(a.catalogId)!;
 const region=d.region==='__global__'?p.location:d.region;
 if(region!==p.location)return false;
 detachSite(w,a);
 a.listing={mode,region,opened:w.year,asking:Math.max(1,Math.ceil(assetValue(w,a)*(mode==='fixed'?1:.8))),closes:w.year+(mode==='fixed'?3:1)};
 return true;
}
export function listAsset(w:World,p:Person,key:string){
 const [id,mode]=key.split(':');const a=ownedAssets(w,p).find(a=>String(a.id)===id);
 if(!allowed(w,p)||!a||!(mode==='fixed'||mode==='auction')||!publish(w,p,a,mode))return 'Предложение недоступно';
 return noteAsset(w,p,(mode==='auction'?'Выставлено на торги · ':'Выставлено на продажу · ')+marketName(a)+' · '+fmtMoney(a.listing!.asking)+'.');
}
export function cancelOffer(w:World,p:Person,id:string){
 const a=ownedAssets(w,p).find(a=>String(a.id)===id);
 if(!allowed(w,p)||!a?.listing||a.listing.mode==='dealer'||a.listing.bid)return 'Снять предложение нельзя: уже принята ставка или нет предложения';
 clearAssetListing(w,a);return noteAsset(w,p,'Предложение снято · '+marketName(a)+'.');
}
function findOffer(w:World,id:string){return offers(w).find(o=>String(o.asset.id)===id);}
function accessible(w:World,p:Person,o:Offer){return allowed(w,p)&&o.listing.region===p.location&&o.asset.madeYear<=w.year&&
 (o.listing.mode==='dealer'||o.holder!==p&&o.holder.died==null&&(o.listing.closes??0)>w.year);}
function transaction(w:World,o:Offer,buyer:Person,price:number,escrow=false){
 const {holder,asset,listing}=o;const name=marketName(asset);
 if(!escrow)buyer.money-=price;
 if(listing.mode!=='dealer')holder.money+=sellerNet(price);
 (asset.trades??=[]).push({year:w.year,region:listing.region,mode:listing.mode,from:holder.id,to:buyer.id,price});
 transferAsset(w,holder,buyer,asset,price);
 const message=(listing.mode==='auction'?'Победа на аукционе · ':'Куплено на вторичном рынке · ')+name+' · '+fmtMoney(price)+'.';
 noteAsset(w,buyer,message);
 if(listing.mode!=='dealer')noteAsset(w,holder,(listing.mode==='auction'?'Продано на аукционе · ':'Продано на вторичном рынке · ')+name+' · '+fmtMoney(sellerNet(price))+' после комиссии.');
 w.history.push({year:w.year,type:'Экономика',title:'Сделка · '+name,text:'Экземпляр №'+asset.id+' · '+fmtMoney(price)+(listing.mode==='dealer'?' · торговец':' · '+holder.name+' '+holder.surname)+' → '+buyer.name+' '+buyer.surname+'.',people:holder.id===buyer.id?[buyer.id]:[holder.id,buyer.id]});
 if(w.history.length>4000)w.history.splice(0,1500);
 return message;
}
export function buyUsed(w:World,p:Person,id:string){
 const o=findOffer(w,id);
 if(!o||o.listing.mode==='auction'||!accessible(w,p,o))return 'Предложение недоступно';
 const price=offerPrice(w,o);if(p.money<price)return 'Не хватает наличных';
 return transaction(w,o,p,price);
}
function acceptBid(w:World,o:Offer,p:Person,amount:number){
 const l=o.listing;
 if(l.bid?.personId===p.id||p.money<amount||!Number.isSafeInteger(amount)||amount<nextBid(l))return false;
 if(l.bid){const old=w.people.get(l.bid.personId);if(old){old.money+=l.bid.amount;noteAsset(w,old,'Твою ставку перебили · '+marketName(o.asset)+' · возвращено '+fmtMoney(l.bid.amount)+'.');}}
 p.money-=amount;l.bid={personId:p.id,amount,year:w.year};
 return true;
}
export function bidAsset(w:World,p:Person,key:string){
 const [id,kind]=key.split(':');const o=findOffer(w,id);
 if(!o||o.listing.mode!=='auction'||!accessible(w,p,o)||!['min','high'].includes(kind))return 'Торги недоступны';
 const l=o.listing;if(l.bid?.personId===p.id)return 'Твоя ставка уже лидирует';
 const amount=kind==='high'?highBid(l):nextBid(l);
 if(!acceptBid(w,o,p,amount))return 'Не хватает наличных для ставки';
 return noteAsset(w,p,'Ставка принята · '+marketName(o.asset)+' · '+fmtMoney(amount)+' зарезервировано до '+l.closes+' г.');
}
// При смерти возврат залога происходит до расчёта наследства.
// Активные объявления снимаются, имущество наследуется обычным способом.
export function cancelMarketForDeath(w:World,p:Person){
 for(const o of offers(w)){
  if(o.holder===p&&o.listing.mode!=='dealer'){clearAssetListing(w,o.asset);continue;}
  if(o.listing.bid?.personId===p.id){
   p.money+=o.listing.bid.amount;delete o.listing.bid;
  }
 }
}
// Один раз на населённый регион добавляем стартовый ассортимент у существующих жителей.
// Это исходное имущество мира, а не ежегодная генерация бесконечных антикварных копий.
export function seedMarkets(w:World){
 for(const region of w.regions){
  const flag='marketSeeded_'+region.id;if(w.flags[flag])continue;
  const residents=[...w.people.values()].filter(p=>!p.isPlayer&&p.location===region.id&&free(w,p)&&w.year-p.born>=18);
  if(!residents.length)continue;
  w.flags[flag]=true;
  const rng=makeRng((w.seed^region.id.split('').reduce((s,c)=>s*31+c.charCodeAt(0),0))>>>0);
  const defs=PROPERTY_CATALOG.__global__.filter(d=>!d.eventOnly&&d.id!=='v_horse'&&availableFrom(d)<=w.year);
  if(!defs.length)continue;
  const historical=defs.filter(d=>availableTo(d)<w.year||w.year-availableFrom(d)>=25&&d.rarity&&d.rarity!=='ordinary');
  const first=rng.pick(historical.length?historical:defs);
  const options=defs.filter(d=>d.id!==first.id);
  for(const [index,d] of [first,options.length?rng.pick(options):first].entries()){
   const owner=residents[index%residents.length];if(ownedAssets(w,owner).some(a=>a.catalogId===d.id))continue;
   const made=Math.max(availableFrom(d),Math.min(availableTo(d),w.year-(historical.includes(d)?rng.range(25,160):rng.range(0,12))));
   const a=seedAsset(w,owner,d,made,rng.range(60,95));if(a)publish(w,owner,a,index===0?'fixed':'auction');
  }
 }
}
// При импорте просроченного объявления (например, после прерванного
// перехода года) завершаем его ровно один раз, не создавая новых ставок.
export function recoverExpiredOffers(w:World){
 for(const o of offers(w)){
  const l=o.listing;if(l.mode==='dealer'||l.closes!>w.year)continue;
  ageCondition(w,o.holder,o.asset);
  const buyer=l.mode==='auction'&&l.bid?w.people.get(l.bid.personId):undefined;
  if(buyer&&buyer.died==null&&l.bid)transaction(w,o,buyer,l.bid.amount,true);
  else clearAssetListing(w,o.asset);
 }
}
function npcEligible(w:World,p:Person,o:Offer,amount:number){
 return !p.isPlayer&&p.id!==o.holder.id&&p.id!==o.listing.bid?.personId&&free(w,p)&&p.location===o.listing.region&&w.year-p.born>=18&&p.money>=amount&&
 p.properties.length<4&&!p.properties.includes(o.asset.catalogId);
}
export function tickAssetMarket(w:World,rng:Rng){
 const news:string[]=[];seedMarkets(w);
 const residents=new Map<string,Person[]>();
 for(const p of w.people.values())if(p.died==null){const list=residents.get(p.location)??[];list.push(p);residents.set(p.location,list);}
 const current=offers(w);
 // Обработка только экземпляров с объявлением — в том числе выкупленных торговцем.
 for(const o of current){
  const {listing:l,asset:a,holder}=o;
  ageCondition(w,holder,a);
  if(l.mode==='auction'&&l.closes!<=w.year){
   const amount=nextBid(l),value=assetValue(w,a);
   const rival=(residents.get(l.region)??[]).find(p=>npcEligible(w,p,o,amount)&&amount<=Math.round(value*(.85+rng.next()*.4)));
   if(rival){
    const wasPlayer=l.bid&&w.people.get(l.bid.personId)?.isPlayer;
    const returned=l.bid?.amount??0;
    if(acceptBid(w,o,rival,amount)&&wasPlayer)news.push('Твою ставку перебили · '+marketName(a)+' · возвращено '+fmtMoney(returned)+'.');
   }
   const buyer=l.bid&&w.people.get(l.bid.personId);
   if(buyer&&buyer.died==null&&l.bid){
    const price=l.bid.amount,playerInvolved=buyer.isPlayer||holder.isPlayer;
    const message=transaction(w,o,buyer,price,true);
    if(playerInvolved)news.push(buyer.isPlayer?message:'Твои торги завершены · '+marketName(a)+' · '+fmtMoney(sellerNet(price))+'.');
   }else{clearAssetListing(w,a);if(holder.isPlayer)news.push(noteAsset(w,holder,'Аукцион завершён без покупателя · '+marketName(a)+'.'));}
   continue;
  }
  if(l.mode==='fixed'&&l.closes!<=w.year){clearAssetListing(w,a);if(holder.isPlayer)news.push(noteAsset(w,holder,'Срок продажи истёк · '+marketName(a)+'.'));continue;}
  if(l.mode==='auction')continue;
  const amount=offerPrice(w,o);
  if(rng.chance(.3)){
   const buyer=(residents.get(l.region)??[]).find(p=>npcEligible(w,p,o,amount)&&p.money>=amount*1.35);
   if(buyer){transaction(w,o,buyer,amount);if(holder.isPlayer&&l.mode==='fixed')news.push('Твоё имущество купил(а) '+buyer.name+' · '+fmtMoney(sellerNet(amount))+'.');}
  }
 }
 // Небольшое число реальных NPC ежегодно выставляет собственные вещи.
 const counts=new Map<string,number>();for(const o of offers(w))counts.set(o.listing.region,(counts.get(o.listing.region)??0)+1);
 for(const [region,people] of residents){
  let count=counts.get(region)??0;if(count>=5)continue;
  for(const p of people){
   if(p.isPlayer||!free(w,p)||w.year-p.born<18||!rng.chance(.09))continue;
   const candidates=ownedAssets(w,p).filter(a=>!a.listing&&marketable(a)&&a.madeYear<=w.year&&w.year-a.acquiredYear>=1);
   if(candidates.length&&publish(w,p,rng.pick(candidates),rng.chance(.25)?'auction':'fixed')){if(++count>=5)break;}
  }
 }
 return news;
}
