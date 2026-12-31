import assert from 'node:assert/strict'
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs'
import {purchaseAsset,ownedAssets,sellAsset,assetSale,assetValue,assetAge,manageAsset,usable} from '../src/assets.mjs'
import {offers,offerPrice,buyUsed,listAsset,cancelOffer,bidAsset,nextBid,highBid,sellerNet,tickAssetMarket,seedMarkets} from '../src/assetMarket.mjs'
import {serializeWorld,deserializeWorld} from '../src/save.mjs'
import {killPerson,yearTick} from '../src/sim.mjs'
import {PROPERTY_BY_ID} from '../src/data.mjs'
const quiet={next:()=>0,range:(a)=>a,int:(a)=>a,pick:a=>a[0],chance:()=>false}
const eager={...quiet,next:()=>.99,chance:()=>true}
function setup(year=1550){
 const w=makeWorld(97);w.year=year;w.flags.worldStart=year
 const rng=worldRng(w),p=makePerson(w,rng,{race:'vampire',born:year-25,region:'northwood',isPlayer:true,gender:'f'}),q=makePerson(w,rng,{race:'vampire',born:year-35,region:'northwood',gender:'m'})
 w.playerId=p.id;p.money=1000000;q.money=1000000;p.stats.health=q.stats.health=100;
 for(const r of w.regions)w.flags['marketSeeded_'+r.id]=true
 return {w,p,q,rng}
}
const buy=(w,p,id)=>{assert.match(purchaseAsset(w,p,id),/Куплено/);return ownedAssets(w,p).find(a=>a.catalogId===id)}
const checkID=(w,id)=>assert.equal([...w.people.values()].flatMap(x=>x.assetRecords??[]).filter(a=>a.id===id).length,1)
{
 const {w,p,q}=setup(1750),a=buy(w,p,'v_broom'),id=a.id;
 const oldMoney=p.money,sale=assetSale(w,a);sellAsset(w,p,String(id))
 assert.equal(p.money,oldMoney+sale);const o=offers(w,p.location).find(o=>o.asset.id===id);assert(o);assert.equal(o.listing.mode,'dealer')
 const price=offerPrice(w,o),money=q.money;buyUsed(w,q,String(id))
 assert.equal(q.money,money-price);assert.equal(p.money,oldMoney+sale);assert.equal(ownedAssets(w,q)[0],a);assert.equal(a.madeYear,1750);assert.deepEqual(a.owners.map(o=>o.id),[p.id,q.id]);assert.equal(a.trades.length,2)
 checkID(w,id);assert(!offers(w).some(o=>o.asset.id===id));assert.equal(deserializeWorld(serializeWorld(w)).people.get(q.id).assetRecords[0].id,id)
 console.log('Выкуп торговцем и повторная покупка: тот же экземпляр, цена, история, отсутствие двойной выплаты OK')
}
{
 const {w,p,q}=setup(),a=buy(w,p,'v_broom'),id=a.id;
 const balance=p.money;listAsset(w,p,id+':fixed');assert(!usable(w,a));assert.match(sellAsset(w,p,String(id)),/недоступна/);assert.match(manageAsset(w,p,id+':store'),/недоступно/);assert.equal(p.money,balance)
 const price=a.listing.asking;assert.match(buyUsed(w,p,String(id)),/недоступно/);
 q.location='oldtown';assert.match(buyUsed(w,q,String(id)),/недоступно/);q.location=p.location;
 const qMoney=q.money;buyUsed(w,q,String(id));assert.equal(p.money,balance+sellerNet(price));assert.equal(q.money,qMoney-price);assert.equal(ownedAssets(w,q)[0],a);checkID(w,id)
 console.log('Прямое объявление: блокировка, регион, комиссия, покупка у реального владельца OK')
}
{
 const {w,p,q}=setup(),a=buy(w,q,'v_broom'),id=a.id;listAsset(w,q,id+':auction')
 const amount=highBid(a.listing),balance=p.money,qBalance=q.money;
 bidAsset(w,p,id+':high');assert.equal(p.money,balance-amount);assert.equal(a.listing.bid.personId,p.id);assert.match(cancelOffer(w,q,String(id)),/нельзя/)
 const copy=deserializeWorld(serializeWorld(w)),cp=copy.people.get(p.id),cq=copy.people.get(q.id);
 assert.equal(offers(copy)[0].listing.bid.amount,amount);assert.equal(cp.money,balance-amount);
 copy.year++;tickAssetMarket(copy,quiet);assert.equal(cp.money,balance-amount);assert.equal(cq.money,qBalance+sellerNet(amount));const acquired=ownedAssets(copy,cp).find(x=>x.id===id);assert(acquired);assert.equal(acquired.madeYear,1550);checkID(copy,id)
 console.log('Аукцион: резерв, невозможность отмены со ставкой, сохранение, расчёт без повторного списания OK')
}
{
 const {w,p,q,rng}=setup(),a=buy(w,q,'v_broom'),id=a.id;listAsset(w,q,id+':auction');
 const rival=makePerson(w,rng,{race:'vampire',born:w.year-25,region:p.location,gender:'f'});rival.money=1000000;
 const balance=p.money,amount=nextBid(a.listing),rivalBalance=rival.money;bidAsset(w,p,id+':min');const next=nextBid(a.listing);
 assert(next>amount);w.year++;tickAssetMarket(w,eager);
 assert.equal(p.money,balance);assert.equal(rival.money,rivalBalance-next);assert(ownedAssets(w,rival).includes(a));checkID(w,id)
 console.log('Конкурент-NPC перебивает ставку: возврат игроку, реальное списание у конкурента OK')
}
{
 const {w,p,q,rng}=setup(),a=buy(w,q,'v_broom'),id=a.id;listAsset(w,q,id+':auction');const original=p.money;bidAsset(w,p,id+':min')
 const heir=spawnChild(w,rng,p,null,{born:w.year-5});w.wills[String(p.id)]=heir.id
 const amount=nextBid({ ...a.listing,bid:undefined});assert(p.money<original)
 killPerson(w,rng,p,'Проверка смерти покупателя');assert(!a.listing.bid);assert(heir.money>=original);assert.equal(p.money,0)
 const copy=deserializeWorld(serializeWorld(w));assert(!offers(copy).find(o=>o.asset.id===id).listing.bid);
 console.log('Смерть покупателя: резерв возвращается до наследования OK')
}
{
 const {w,p,q,rng}=setup(),a=buy(w,q,'v_broom'),id=a.id;listAsset(w,q,id+':auction');const balance=p.money;bidAsset(w,p,id+':min')
 const heir=spawnChild(w,rng,q,null,{born:w.year-5});w.wills[String(q.id)]=heir.id;killPerson(w,rng,q,'Проверка смерти продавца')
 assert.equal(p.money,balance);assert(ownedAssets(w,heir).includes(a));assert(!a.listing);checkID(w,id);deserializeWorld(serializeWorld(w));
 console.log('Смерть продавца: аукцион отменён, ставка возвращена, экземпляр наследуется OK')
}
{
 const {w,p,q}=setup();const a=buy(w,q,'v_broom');listAsset(w,q,a.id+':auction');p.money=0;q.money=0;w.year++;tickAssetMarket(w,quiet);assert(!a.listing);assert(ownedAssets(w,q).includes(a));
 q.money=1000000;const b=buy(w,q,'v_carriage');listAsset(w,q,b.id+':fixed');const closes=b.listing.closes;w.year=closes;tickAssetMarket(w,quiet);assert(!b.listing);assert(ownedAssets(w,q).includes(b));
 console.log('Аукцион без ставок и истечение объявления возвращают вещь владельцу OK')
}

{
 const {w,p,q}=setup(2024);
 delete w.flags['marketSeeded_northwood'];seedMarkets(w);const stock=offers(w,p.location);assert(stock.length>=1);
 const ids=stock.map(o=>o.asset.id);seedMarkets(w);assert.deepEqual(offers(w,p.location).map(o=>o.asset.id),ids);
 for(const o of stock){const a=o.asset;assert(a.initialStock);assert(a.madeYear<=w.year);assert.equal(a.owners[0].id,q.id)}
 const raw=JSON.parse(serializeWorld(w));raw.version=9;
 const copy=deserializeWorld(JSON.stringify(raw));assert.equal(copy.version,11);
 assert.deepEqual(offers(copy,p.location).map(o=>o.asset.id),ids)
 const old=JSON.parse(serializeWorld(w));old.version=9;for(const x of old.people)for(const a of x.assetRecords??[]){delete a.listing;delete a.trades;delete a.initialStock;}
 assert.equal(deserializeWorld(JSON.stringify(old)).version,11)
 const bad=JSON.parse(serializeWorld(w));bad.people.find(x=>x.id===q.id).assetRecords[0].listing.region='bad';assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/предложение/)
 console.log('Стартовый исторический ассортимент, уникальность, миграция v9, повреждённое объявление отклоняется OK')
}
{
 const {w,p,q}=setup(1799),a=buy(w,q,'v_broom'),id=a.id;listAsset(w,q,id+':auction');const money=p.money;
 bidAsset(w,p,id+':high');const amount=a.listing.bid.amount;
 yearTick(w);assert.equal(w.year,1800);assert(p.assetRecords.some(x=>x.id===id&&x.madeYear===1799));assert(!offers(w).some(o=>o.asset.id===id));deserializeWorld(serializeWorld(w))
 console.log('Годовой переход: покупка исторической модели после конца производства OK')
}
{
 const {w,p,q}=setup(),a=buy(w,q,'v_broom'),id=a.id;listAsset(w,q,id+':auction');bidAsset(w,p,id+':high');const amount=a.listing.bid.amount,playerMoney=p.money,sellerMoney=q.money;
 w.year+=3;const copy=deserializeWorld(serializeWorld(w));assert.equal(copy.people.get(p.id).money,playerMoney);assert.equal(copy.people.get(q.id).money,sellerMoney+sellerNet(amount));assert(!offers(copy).some(o=>o.asset.id===id));assert(ownedAssets(copy,copy.people.get(p.id)).some(x=>x.id===id));const twice=deserializeWorld(serializeWorld(copy));assert.equal(twice.people.get(q.id).money,sellerMoney+sellerNet(amount));
 console.log('Восстановление просроченных торгов при загрузке ровно один раз OK')
}
