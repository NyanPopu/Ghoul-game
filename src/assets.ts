import {foodForecast} from './companions';
import {tenant,depotOwner,detachSite} from './depot';
import {advanceLair,validateLair,type LairProject} from './dragonLair';
// Отдельный экземпляр имущества: дата, состояние, цена и история одного ID.
import type {World,Person,Property,StatName} from './types';
import {ERAS, PROPERTY_BY_ID} from './data';
import {clamp,fmtMoney} from './core';
import {rent} from './markets';

export interface AssetListing {
 mode:'dealer'|'fixed'|'auction'; region:string; opened:number; asking:number; closes?:number;
 bid?:{personId:number;amount:number;year:number};
}
export interface TradeRecord {year:number;region:string;mode:'dealer'|'fixed'|'auction'|'gift';from:number;to?:number;price:number}
export interface OwnedAsset {
 id:number; catalogId:string; madeYear:number; acquiredYear:number; cost:number; condition:number;
 stored:boolean; status:'owned'|'sold'|'retired'|'unclaimed';
 owners:{id:number;year:number;inheritance?:{condition:number;value:number;stored:boolean;care:boolean}}[]; lastYear:number; restoredYear?:number; endYear?:number;
 lairProject?:LairProject;
 care?: {since:number;last?:{year:number;paid:number;region?:string}};
 legacy?:boolean; journeys:number; listing?:AssetListing; trades?:TradeRecord[]; initialStock?:boolean; nickname?:string;
}
export const rarities={ordinary:'Обычное',unusual:'Необычное',rare:'Редкое',legendary:'Легендарное'} as const;
export const availableFrom=(d:Property)=>d.availableFrom??ERAS[d.eraFrom??0]?.start??1200;
export const availableTo=(d:Property)=>d.availableTo??(d.eraTo==null?Infinity:(ERAS[d.eraTo+1]?.start??Infinity)-1);
export const canBuyNew=(year:number,d:Property)=>year>=availableFrom(d)&&year<=availableTo(d);
export const seasonLabel=(d:Property)=>Number.isFinite(availableTo(d))?availableFrom(d)+'–'+availableTo(d):'с '+availableFrom(d);
const isHorse=(a:OwnedAsset)=>a.catalogId==='v_horse';
export const canMaintain=(a:OwnedAsset)=>PROPERTY_BY_ID.get(a.catalogId)?.kind==='vehicle'&&!isHorse(a);
export const canMaintainProperty=(a:OwnedAsset)=>{
 const d=PROPERTY_BY_ID.get(a.catalogId);
 return !!d&&a.catalogId!=='s_dome'&&['house','flat','estate','tower','lab'].includes(d.kind);
};
export const careRemote=(a:OwnedAsset,location:string)=>canMaintainProperty(a)&&PROPERTY_BY_ID.get(a.catalogId)!.region!==location;
export const careCost=(a:OwnedAsset,location?:string)=>{
 const d=PROPERTY_BY_ID.get(a.catalogId)!;
 const realEstate=canMaintainProperty(a);
 const base=Math.max(40,Math.ceil(d.price*(realEstate?.002:.004)));
 return realEstate&&location&&careRemote(a,location)?Math.ceil(base*1.5):base;
};
export const careEligible=(a:OwnedAsset)=>canMaintain(a)||canMaintainProperty(a);
const isPortable=(d:Property)=>d.kind==='vehicle'||d.kind==='collection';
export const marketable=(a:OwnedAsset)=>{const d=PROPERTY_BY_ID.get(a.catalogId);return !!d&&!d.eventOnly&&!isHorse(a);};
const alive=(w:World,p:Person)=>p.died==null&&!w.pending&&(p.jailedUntil??0)<=w.year;
const age=(w:World,a:OwnedAsset)=>Math.max(0,w.year-a.madeYear);
export const assetAge=age;
export const noteAsset=(w:World,p:Person,msg:string)=>{
 p.bio.push({year:w.year,text:msg});
 if(p.bio.length>120)p.bio.splice(0,p.bio.length-120);
 if(p.isPlayer){w.log.push(w.year+'|'+msg);w.playerChronicle.push(w.year+': '+msg);}
 return msg;
};
function create(w:World,p:Person,d:Property,legacy=false):OwnedAsset{
 // Старые сохранения не знали даты покупки. Используем доступную биографию,
 // иначе приблизительную дату в допустимом периоде, не выдавая её за точную.
 const oldNames:Record<string,string>={v_car:'Автомобиль',v_bike:'Мотоцикл',v_bicycle:'Велосипед',v_drone:'Дрон'};
 const known=legacy?p.bio.filter(b=>b.year>=p.born&&b.year<=w.year&&
  (b.text.includes(d.name)||oldNames[d.id]&&b.text.toLowerCase().includes(oldNames[d.id].toLowerCase()))&&/Купил|Куплено/.test(b.text)).slice(-1)[0]?.year:undefined;
 const acquired=known??w.year;
 // В старой версии современные машины и исторические модели имели общий тип.
 // Если дата покупки относится к современности, не превращаем их в искусственный антиквариат.
 if(legacy&&acquired>=2000){
  const equivalents:Record<string,string>={v_car:'v_modern_car',v_bike:'v_modern_bike',v_bicycle:'v_city_bike'};
  const modern=PROPERTY_BY_ID.get(equivalents[d.id]);
  if(modern&&canBuyNew(acquired,modern))d=modern;
 }
 const made=legacy?Math.max(availableFrom(d),Math.min(availableTo(d),acquired)):w.year;
 return {id:w.nextId++,catalogId:d.id,madeYear:made,acquiredYear:acquired,cost:d.price,condition:legacy?Math.max(40,100-Math.max(0,w.year-made)*.15):100,stored:false,status:'owned',owners:[{id:p.id,year:acquired}],lastYear:w.year,legacy:legacy||undefined,journeys:0};
}
function sync(p:Person){p.properties=(p.assetRecords??[]).filter(a=>a.status==='owned').map(a=>a.catalogId);}
export function migrateAssets(w:World,p:Person){
 if(p.assetRecords!==undefined)return;
 if(!p.properties.length)return;
 p.assetRecords=p.properties.flatMap(id=>{const d=PROPERTY_BY_ID.get(id);return d?[create(w,p,d,true)]:[];});
 sync(p);
}
export function ownedAssets(w:World,p:Person){migrateAssets(w,p);return (p.assetRecords??[]).filter(a=>a.status==='owned');}
export function assetValue(w:World,a:OwnedAsset){
 const d=PROPERTY_BY_ID.get(a.catalogId);
 if(!d||a.madeYear>w.year||a.status==='retired')return 0;
 const n=age(w,a), condition=.15+.85*a.condition/100;
 if(isHorse(a))return n>=25?0:Math.round(d.price*Math.max(.1,1-n*.035)*condition);
 const rarity=d.rarity??'ordinary';
 const collectible=rarity!=='ordinary';
 // Редкие вещи сначала изнашиваются; после 25 лет коллекционная премия растёт
 // при сохранённом состоянии. Обычная техника остаётся расходуемым имуществом.
 const normal=isPortable(d)?Math.max(d.kind==='vehicle'?.16:.3,1-n*(d.kind==='vehicle'?.024:.012)):1;
 const factor=collectible ? (n<25 ? 1-n*.008 : Math.min(rarity==='legendary'?15:rarity==='rare'?9:5,.8+(n-25)*({unusual:.014,rare:.029,legendary:.045}[rarity as Exclude<typeof rarity,'ordinary'>]))) : normal;
 return Math.max(0,Math.round(d.price*factor*condition));
}
export const assetSale=(w:World,a:OwnedAsset)=>Math.floor(assetValue(w,a)*.7);
export const usable=(w:World,a:OwnedAsset)=>a.status==='owned'&&!a.listing&&a.madeYear<=w.year&&!a.stored&&a.condition>=25&&(!isHorse(a)||age(w,a)<25);
export const rentalValue=(w:World,a:OwnedAsset)=>Math.round(rent(w,a.catalogId)*a.condition/100);
export const assetIncome=(w:World,a:OwnedAsset)=>usable(w,a)&&!depotOwner(w,a)&&!tenant(w,a)?rentalValue(w,a):0;
export const hasHome=(w:World,p:Person)=>ownedAssets(w,p).some(a=>{const d=PROPERTY_BY_ID.get(a.catalogId)!;return usable(w,a)&&!tenant(w,a)&&d.region===p.location&&!isPortable(d);});
export function purchaseAsset(w:World,p:Person,id:string){
 const d=PROPERTY_BY_ID.get(id);
 if(!alive(w,p)||!d||d.eventOnly||d.region!=='__global__'&&d.region!==p.location)return 'Покупка недоступна';
 if(!canBuyNew(w.year,d))return 'В этом году предмет не производится';
 if(ownedAssets(w,p).some(a=>a.catalogId===id))return 'У тебя уже есть такой предмет';
 if(p.money<d.price)return 'Не хватает денег';
 p.money-=d.price;
 (p.assetRecords??=[]).push(create(w,p,d));sync(p);
 return noteAsset(w,p,'Куплено · '+d.name+' · '+fmtMoney(d.price)+'.');
}
// Сюжетные владения не продаются как новые товары, но также получают экземпляр.
export function grantAsset(w:World,p:Person,id:string){
 const d=PROPERTY_BY_ID.get(id);
 if(!d?.eventOnly||p.died!=null||!canBuyNew(w.year,d)||ownedAssets(w,p).some(a=>a.catalogId===id))return null;
 const a=create(w,p,d);a.cost=0;(p.assetRecords??=[]).push(a);sync(p);return a;
}
export function sellAsset(w:World,p:Person,id:string){
 const a=ownedAssets(w,p).find(a=>String(a.id)===id||a.catalogId===id);
 if(!alive(w,p)||!a||a.listing||a.madeYear>w.year)return 'Продажа недоступна';
 const amount=assetSale(w,a);detachSite(w,a);delete a.care;a.status='sold';a.endYear=w.year;p.money+=amount;
 if(marketable(a)&&amount>0){
  const d=PROPERTY_BY_ID.get(a.catalogId)!;const region=d.region==='__global__'?p.location:d.region;
  a.listing={mode:'dealer',region,opened:w.year,asking:Math.max(1,Math.ceil(assetValue(w,a)*1.05))};
  (a.trades??=[]).push({year:w.year,region,mode:'dealer',from:p.id,price:amount});
 }
 sync(p);
 return noteAsset(w,p,'Продано · '+PROPERTY_BY_ID.get(a.catalogId)!.name+' · '+fmtMoney(amount)+'.');
}
export const repairAmount=(a:OwnedAsset)=>Math.min(25,100-a.condition);
export const repairCost=(a:OwnedAsset)=>Math.ceil(PROPERTY_BY_ID.get(a.catalogId)!.price*repairAmount(a)*.003);
export function manageAsset(w:World,p:Person,key:string){
 const [id,action]=key.split(':'),a=ownedAssets(w,p).find(x=>String(x.id)===id);
 if(!alive(w,p)||!a||a.listing||a.madeYear>w.year)return 'Действие недоступно';
 const d=PROPERTY_BY_ID.get(a.catalogId)!;
 if(action==='care'&&careEligible(a)&&w.year-p.born>=18){
  if(a.care){delete a.care;return noteAsset(w,p,d.name+' · ежегодный уход отключён.');}
  a.care={since:w.year};
  return noteAsset(w,p,d.name+' · ежегодный уход '+fmtMoney(careCost(a,p.location))+' подключён со следующего года.');
 }
 if(action==='store'&&isPortable(d)&&!isHorse(a)){a.stored=!a.stored;return noteAsset(w,p,d.name+' · '+(a.stored?'на консервации, не используется.':'возвращено в пользование.'));}
 if(action==='repair'&&!isHorse(a)){
  if(a.restoredYear===w.year)return 'Реставрация доступна раз в год';
  if(a.condition>=100)return 'Состояние уже идеальное';
  const cost=repairCost(a);if(p.money<cost)return 'Не хватает денег на реставрацию';
  p.money-=cost;a.condition=Math.min(100,a.condition+repairAmount(a));a.restoredYear=w.year;
  return noteAsset(w,p,'Восстановлено · '+d.name+' · −'+fmtMoney(cost)+'.');
 }
 return 'Действие недоступно';
}
export function fleet(w:World,p:Person){
 return ownedAssets(w,p).filter(a=>PROPERTY_BY_ID.get(a.catalogId)?.kind==='vehicle'&&usable(w,a)).sort((a,b)=>a.condition===b.condition?a.id-b.id:b.condition-a.condition);
}
export function bestTransport(w:World,p:Person){return fleet(w,p)[0];}
export function afterJourney(a:OwnedAsset){
 return Math.max(0,a.condition-(isHorse(a)?.5:1.5));
}
export function wearTravel(w:World,p:Person,id?:number){
 const a=id===undefined?bestTransport(w,p):fleet(w,p).find(x=>x.id===id);if(!a)return null;
 a.journeys++;a.condition=afterJourney(a);
 return a;
}
function conditionAfterWear(w:World,a:OwnedAsset,years:number,wearDiscount=0){
 const d=PROPERTY_BY_ID.get(a.catalogId)!;
 const wear=(a.stored||a.listing)?.10:d.kind==='vehicle'?2.4:d.kind==='collection'?.65:.55;
 return Math.max(0,Math.round((a.condition-wear*Math.min(years,Math.max(0,w.year-a.madeYear))+wearDiscount)*100)/100);
}
function scheduledCareFee(w:World,p:Person,a:OwnedAsset){
 return a.care&&careEligible(a)&&p.died==null&&w.year-p.born>=18&&usable(w,a)&&
     w.year>a.lastYear&&w.year>a.care.since&&w.year>a.madeYear?careCost(a,p.location):0;
}
const careDiscount=(a:OwnedAsset)=>canMaintainProperty(a)?.4:1.8;
function forecastAsset(next:World,p:Person,a:OwnedAsset,cash:number){
 const fee=scheduledCareFee(next,p,a),paid=cash>=fee?fee:0;
 const years=next.year-a.lastYear;
 const condition=years>0?conditionAfterWear(next,a,years,paid?careDiscount(a):0):a.condition;
 const projected={...a,condition};
 const income=years>0?assetIncome(next,projected):0;
 const use=depotOwner(next,projected)?'Склад предприятия':tenant(next,projected)?'Служебное жильё':
  !usable(next,projected)?'Аренда приостановлена':income?'Аренда':'Без арендного дохода';
 return {year:next.year,fee,paid,income,net:income-paid,condition,use,remote:fee?fee-careCost(a):0};
}
export function propertyForecast(w:World,p:Person,a:OwnedAsset){
 if(!canMaintainProperty(a)||a.status!=='owned')return;
 return forecastAsset({...w,year:w.year+1},p,a,p.money);
}
export function propertyPortfolio(w:World,p:Person){
 const next={...w,year:w.year+1};
 const properties=new Map<number,ReturnType<typeof forecastAsset>&{alternative?:ReturnType<typeof forecastAsset>}>();
 const missed:number[]=[];
 let service=0,rent=0,shelter=false;
 let cash=p.money,income=0,paid=0,unfunded=0;
 for(const asset of p.assetRecords??[]){
  if(asset.status!=='owned')continue;
  const line=forecastAsset(next,p,asset,cash);
  if(line.fee&&!line.paid)missed.push(asset.id);
  service+=line.paid;rent+=line.income;
  if(asset.catalogId==='s_dome'&&asset.lastYear<next.year&&usable(next,{...asset,condition:line.condition}))shelter=true;
  if(canMaintainProperty(asset)){
   const canSwitch=p.died==null&&w.year-p.born>=18&&!asset.listing&&asset.madeYear<=w.year;
   const alternative=canSwitch?forecastAsset(next,p,{...asset,care:asset.care?undefined:{since:w.year}},cash):undefined;
   properties.set(asset.id,{...line,alternative});
  }
  cash+=line.net;
  if(!canMaintainProperty(asset))continue;
  income+=line.income;paid+=line.paid;
  if(line.fee>line.paid)unfunded++;
 }
 const dome=shelterCost(p,cash,shelter);
 return {year:next.year,properties,income,paid,net:income-paid,unfunded,
  household:{service,rent,missed,dome,cash:cash-dome}};
}
function projectedWear(w:World,a:OwnedAsset,wearDiscount=0){
 const years=w.year-a.lastYear;
 if(years<=0||a.madeYear>w.year)return;
 const retired=isHorse(a)&&age(w,a)>=25;
 return {retired,condition:retired?0:conditionAfterWear(w,a,years,wearDiscount)};
}

// Death cancels private listings before wear. Dealer stock stays listed until distribution.
export function estateAssets(w:World,p:Person,heir?:Person){
 return (p.assetRecords??[]).filter(a=>a.status==='owned').map(a=>{
  const copy={...a};
  if(copy.listing?.mode!=='dealer')delete copy.listing;
  const wear=projectedWear(w,copy);
  if(wear)copy.condition=wear.condition;
  delete copy.listing;delete copy.care;
  if(wear?.retired)copy.status='retired';
  else if(!heir)copy.status='unclaimed';
  return {id:a.id,name:PROPERTY_BY_ID.get(a.catalogId)!.name,condition:copy.condition,
   status:copy.status,stored:a.stored,listed:!!a.listing,care:!!a.care,
   value:assetValue(w,copy),usable:usable(w,copy),future:a.madeYear>w.year};
 });
}

export function ageCondition(w:World,p:Person,a:OwnedAsset,wearDiscount=0){
 const wear=projectedWear(w,a,wearDiscount);
 if(a.lastYear<w.year)a.lastYear=w.year;
 if(!wear)return false;
 a.condition=wear.condition;
 if(wear.retired){a.status='retired';a.endYear=w.year;noteAsset(w,p,'Скакун завершил свой жизненный путь.');return false;}
 if(a.condition<25)detachSite(w,a);
 return true;
}
export const sirenShelterFee = 300;
function shelterCost(p:Person,cash:number,active:boolean){
 return active&&p.died==null&&p.race==='siren'&&p.location==='silvercoast'&&cash>=sirenShelterFee?sirenShelterFee:0;
}
export function tickAssets(w:World,p:Person){
 const all=ownedAssets(w,p);
 let shelterActive = false;
 let income=0,upkeep=0,waivedRent:number|undefined;
 for(const a of all){
  let discount=0;
  const fee=scheduledCareFee(w,p,a);
  if(fee){
   const paid=p.money>=fee?fee:0;
   a.care!.last=canMaintainProperty(a)?{year:w.year,paid,region:p.location}:{year:w.year,paid};
   if(paid){p.money-=paid;upkeep-=paid;discount=careDiscount(a);}
   if(p.isPlayer)noteAsset(w,p,PROPERTY_BY_ID.get(a.catalogId)!.name+' · '+(paid?'ежегодный уход −'+fmtMoney(paid):'не хватает денег на ежегодный уход')+'.');
  }
  if(!ageCondition(w,p,a,discount)||!usable(w,a))continue;
  const d=PROPERTY_BY_ID.get(a.catalogId)!;
  if(tenant(w,a))waivedRent=(waivedRent??0)+rentalValue(w,a);
  const earned=assetIncome(w,a);p.money+=earned;income+=earned;
  if(a.catalogId==='s_dome')shelterActive=true;
  if(a.lairProject)advanceLair(w,p,a);
  if(d.effect){const stat=d.effect.stat as StatName;p.stats[stat]=clamp(p.stats[stat]+d.effect.per*a.condition/100);}
 }
 if(shelterCost(p,p.money,shelterActive)){
  p.money-=sirenShelterFee;upkeep-=sirenShelterFee;
  p.gauges.waterPower=clamp(p.gauges.waterPower+14);
 }
 if(all.some(a=>a.status!=='owned'))sync(p);
 return {income,upkeep,waivedRent};
}
// Смена владельца без копии и без изменения года изготовления.
export function transferAsset(w:World,from:Person,to:Person,a:OwnedAsset,price:number){
 detachSite(w,a);migrateAssets(w,to);
 from.assetRecords=from.assetRecords!.filter(x=>x.id!==a.id);
 delete a.care;a.status='owned';a.acquiredYear=w.year;a.cost=price;a.lastYear=w.year;
 a.owners.push({id:to.id,year:w.year});delete a.endYear;delete a.listing;
 (to.assetRecords??=[]).push(a);sync(from);sync(to);
}
// Первоначальные вещи местных торговцев: предыстория до первого известного
// владельца неизвестна, даты не выходят за реальный календарь игрового мира.
export function seedAsset(w:World,p:Person,d:Property,madeYear:number,condition:number){
 if(p.died!=null||d.eventOnly||d.id==='v_horse'||!canBuyNew(madeYear,d)||madeYear>w.year)return null;
 migrateAssets(w,p);
 const a=create(w,p,d);a.madeYear=madeYear;a.condition=condition;a.initialStock=true;a.stored=true;
 (p.assetRecords??=[]).push(a);sync(p);return a;
}
export function clearAssetListing(w:World,a:OwnedAsset){
 const bid=a.listing?.bid;
 if(bid){const bidder=w.people.get(bid.personId);if(bidder){bidder.money+=bid.amount;noteAsset(w,bidder,'Ставка возвращена · '+fmtMoney(bid.amount)+'.');}}
 delete a.listing;
}
export function inheritAssets(w:World,from:Person,to?:Person){
 const previous=ownedAssets(w,from);
 for(const a of previous){ageCondition(w,from,a);if(a.listing)clearAssetListing(w,a);}
 const all=previous.filter(a=>a.status==='owned');sync(from);
 if(!all.length)return 0;
 if(to){migrateAssets(w,to);const transfer=new Set(all.map(a=>a.id));
  from.assetRecords=from.assetRecords!.filter(a=>!transfer.has(a.id));
  const records=to.assetRecords??=[];
  for(const a of all){
   const inheritance={condition:a.condition,value:assetValue(w,a),stored:a.stored,care:!!a.care};
   delete a.care;
   a.owners.push({id:to.id,year:w.year,inheritance});
   a.acquiredYear=w.year;a.lastYear=w.year;records.push(a);
  }
  sync(to);
 }else for(const a of all){delete a.care;a.status='unclaimed';a.endYear=w.year;}
 sync(from);return all.length;
}
export function validateAssets(w:World,ids:Set<number>){
 const year=(x:unknown)=>typeof x==='number'&&Number.isSafeInteger(x)&&x<=w.year;
 const amount=(x:unknown)=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
 for(const p of w.people.values()){
  if(!Array.isArray(p.properties)||p.properties.some(x=>typeof x!=='string'||!PROPERTY_BY_ID.has(x)))throw Error('Некорректный список имущества');
  if(p.assetRecords===undefined)continue;
  if(!Array.isArray(p.assetRecords))throw Error('Некорректные экземпляры имущества');
  for(const a of p.assetRecords){
   const d=a&&PROPERTY_BY_ID.get(a.catalogId);
   if(!d||!amount(a.id)||a.id<1||ids.has(a.id))throw Error('Повтор ID или неизвестный предмет имущества');
   if(a.legacy!==undefined&&typeof a.legacy!=='boolean'||!Number.isSafeInteger(a.madeYear)||!canBuyNew(a.madeYear,d)||!a.legacy&&a.madeYear>w.year||
    !year(a.acquiredYear)||a.acquiredYear<p.born||!year(a.lastYear)||a.lastYear<a.acquiredYear||!a.legacy&&a.madeYear>a.acquiredYear||
    !amount(a.cost)||!Number.isFinite(a.condition)||a.condition<0||a.condition>100||typeof a.stored!=='boolean'||!amount(a.journeys)||
    !['owned','sold','retired','unclaimed'].includes(a.status)||
    (a.status==='owned'?a.endYear!==undefined:!year(a.endYear))||
    a.restoredYear!==undefined&&!year(a.restoredYear)||!Array.isArray(a.owners)||!a.owners.length||
    a.owners.some((o,i)=>!o||!w.people.has(o.id)||!year(o.year)||o.year<w.people.get(o.id)!.born||i>0&&o.year<a.owners[i-1].year)||
    a.owners[a.owners.length-1]?.id!==p.id||a.owners[a.owners.length-1]?.year!==a.acquiredYear)throw Error('Некорректная история или состояние имущества');
   for(const [index,entry] of a.owners.entries()){
    const data=entry.inheritance;
    if(data===undefined)continue;
    if(!index||!data||!Number.isFinite(data.condition)||data.condition<0||data.condition>100||
      typeof data.stored!=='boolean'||typeof data.care!=='boolean'||data.care&&!careEligible(a)||
      !amount(data.value)||data.value!==assetValue({...w,year:entry.year},{...a,status:'owned',condition:data.condition}))
     throw Error('Повреждена запись наследования имущества');
   }
   if(a.care!==undefined){
    const c=a.care;
    if(!c||!careEligible(a)||a.status!=='owned'||!year(c.since)||c.since<a.acquiredYear||c.since<p.born+18||
      c.last!==undefined&&(!c.last||!year(c.last.year)||c.last.year<=c.since||c.last.year>a.lastYear||
        (canMaintainProperty(a)?!w.regions.some(r=>r.id===c.last!.region):c.last.region!==undefined)||
        c.last.paid!==0&&c.last.paid!==careCost(a,c.last.region)))throw Error(canMaintainProperty(a)?'Повреждены сведения об уходе за недвижимостью':'Повреждены сведения об уходе за транспортом');
   }
   if(a.nickname!==undefined&&(typeof a.nickname!=='string'||!a.nickname.trim()||a.nickname.length>40))throw Error('Некорректное имя имущества');
   if(a.initialStock!==undefined&&typeof a.initialStock!=='boolean')throw Error('Некорректное происхождение имущества');
   if(a.trades!==undefined&&(!Array.isArray(a.trades)||a.trades.some(t=>!t||!year(t.year)||!w.regions.some(r=>r.id===t.region)||!['dealer','fixed','auction','gift'].includes(t.mode)||t.mode==='gift'&&(t.price!==0||t.to===undefined)||!w.people.has(t.from)||t.to!==undefined&&!w.people.has(t.to)||!amount(t.price))))throw Error('Некорректная история сделок');
   if(a.listing!==undefined){
    const l=a.listing;
    if(!l||!marketable(a)||!w.regions.some(r=>r.id===l.region)||d.region!=='__global__'&&d.region!==l.region||!year(l.opened)||l.opened<a.acquiredYear||l.opened<a.madeYear||
     !amount(l.asking)||l.asking<1||!['dealer','fixed','auction'].includes(l.mode)||
     (l.mode==='dealer'?(a.status!=='sold'||l.closes!==undefined||l.bid!==undefined||a.endYear!==l.opened):
       (a.status!=='owned'||p.died!=null||l.closes!==l.opened+(l.mode==='auction'?1:3)))||
     l.bid!==undefined&&(l.mode!=='auction'||!l.bid||!w.people.has(l.bid.personId)||l.bid.personId===p.id||w.people.get(l.bid.personId)!.died!=null||!amount(l.bid.amount)||l.bid.amount<l.asking||!year(l.bid.year)||l.bid.year<l.opened||l.bid.year>(l.closes??w.year)))throw Error('Некорректное рыночное предложение');
   }
   validateLair(w,a);
   ids.add(a.id);w.nextId=Math.max(w.nextId,a.id+1);
  }
  if(JSON.stringify(p.properties)!==JSON.stringify(p.assetRecords.filter(a=>a.status==='owned').map(a=>a.catalogId)))throw Error('Нарушена связь экземпляров имущества');
 }
}

// Replay the same asset order as tickAssets without changing the saved world.
export function inheritedCare(w:World,p:Person,selection?:ReadonlySet<number>){
 if(w.playerId!==p.id||w.people.get(p.id)!==p||!alive(w,p)||w.year-p.born<18)return;
 const next={...w,year:w.year+1};
 let cash=p.money,total=0,paid=0;
 let originalCash=p.money;
 const warnings=[];
 const rows=[];
 for(const a of p.assetRecords??[]){
  if(a.status!=='owned')continue;
  const last=a.owners[a.owners.length-1];
  const renew=last.id===p.id&&last.inheritance?.care&&!a.care&&careEligible(a)&&usable(w,a);
  const selected=!!renew&&(!selection||selection.has(a.id));
  const line=forecastAsset(next,p,selected?{...a,care:{since:w.year}}:a,cash);
  const original=selected||originalCash!==cash?forecastAsset(next,p,a,originalCash):line;
  // Compare the same ID before rent is credited. A missed fee is not a debt.
  if(line.fee&&!line.paid&&(selected||original.paid)){
   warnings.push({id:a.id,name:PROPERTY_BY_ID.get(a.catalogId)!.name,selected,
    fee:line.fee,available:cash,missing:line.fee-cash});
  }
  originalCash+=original.net;
  cash+=line.net;
  if(!renew)continue;
  if(!selected){
   const fee=careCost(a,p.location);
   rows.push({id:a.id,name:PROPERTY_BY_ID.get(a.catalogId)!.name,selected,fee,paid:0,
    remote:fee-careCost(a),condition:line.condition,owners:a.owners.length});
   continue;
  }
  total+=line.fee;paid+=line.paid;
  rows.push({id:a.id,name:PROPERTY_BY_ID.get(a.catalogId)!.name,selected,fee:line.fee,paid:line.paid,
   remote:line.remote,condition:line.condition,owners:a.owners.length});
 }
 if(!rows.length)return;
 const before=foodForecast(w,{...p,money:originalCash});
 const after=foodForecast(w,{...p,money:cash});
 const funded=new Set(before.rows.filter(r=>r.source!=='shortage').map(r=>r.pet.id));
 const foodRisks=after.rows.filter(r=>r.source==='shortage'&&funded.has(r.pet.id));
 const food={before,after,risks:foodRisks};
 const key=[w.year,p.id,p.location,p.money,originalCash,cash,
  ...after.rows.map(r=>[r.pet.id,r.source,funded.has(r.pet.id)].join('_')),...warnings.map(r=>[r.id,r.missing].join("_")),...rows.map(r=>[r.id,+r.selected,r.owners,r.fee,r.paid,r.condition].join('_'))].join('|');
 return {rows,total,paid,warnings,food,key,year:next.year};
}
export function resumeCare(w:World,p:Person,key:string,selection?:ReadonlySet<number>){
 const plan=inheritedCare(w,p,selection);
 if(!plan?.total||plan.key!==key)return 'Условия изменились. Проверьте стоимость ухода заново.';
 const chosen=plan.rows.filter(row=>row.selected);
 for(const row of chosen)manageAsset(w,p,row.id+':care');
 return 'Уход возобновлён · объектов '+chosen.length+'. Первое списание возможно в '+plan.year+' г.';
}

// Prefer earlier marked assets. Each trial includes all existing commitments,
// including those later in the ledger. Never write to the saved owner.
export function fitInheritedCare(w:World,p:Person,marked:ReadonlySet<number>){
 const kept=new Set<number>();
 for(const row of inheritedCare(w,p,marked)?.rows??[]){
  if(!row.selected)continue;
  kept.add(row.id);
  const trial=inheritedCare(w,p,kept);
  if(!trial||trial.warnings.length||trial.food.risks.length)kept.delete(row.id);
 }
 return kept;
}
