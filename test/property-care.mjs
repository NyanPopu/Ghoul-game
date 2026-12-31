import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs';
import {purchaseAsset,ownedAssets,manageAsset,tickAssets,careCost,sellAsset} from '../src/assets.mjs';
import {listAsset,buyUsed} from '../src/assetMarket.mjs';
import {yearTick,killPerson} from '../src/sim.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
const setup=(year=1700)=>{
 const w=makeWorld(29);w.year=year;
 const p=makePerson(w,worldRng(w),{race:'witch',born:year-25,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=1000000;p.stats.health=100;
 for(const r of w.regions)w.flags['marketSeeded_'+r.id]=true;
 return {w,p};
};
function buy(w,p,id){assert.match(purchaseAsset(w,p,id),/Куплено/);return ownedAssets(w,p).find(a=>a.catalogId===id);}
{
 const {w,p}=setup();const a=buy(w,p,'n_house'),cash=p.money,fee=careCost(a,p.location);
 assert.equal(fee,80);assert.match(manageAsset(w,p,a.id+':care'),/подключён/);assert.equal(p.money,cash);
 w.year++;assert.equal(tickAssets(w,p).upkeep,-80);assert.equal(p.money,cash-80);assert.equal(a.condition,99.85);
 assert.equal(tickAssets(w,p).upkeep,0);
 p.location='oldtown';w.year++;assert.equal(careCost(a,p.location),120);
 assert.equal(tickAssets(w,p).upkeep,-120);assert.equal(p.money,cash-200);assert.equal(a.condition,99.7);
 assert.deepEqual(a.care.last,{year:w.year,paid:120,region:'oldtown'});
 p.location='northwood';assert.doesNotThrow(()=>deserializeWorld(serializeWorld(w)));
 const bad=JSON.parse(serializeWorld(w));bad.people[0].assetRecords[0].care.last.region='northwood';
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/уходе за недвижимостью/);
 p.money=0;w.year++;assert.equal(tickAssets(w,p).upkeep,0);assert.equal(a.condition,99.15);
 p.money=100000;listAsset(w,p,a.id+':fixed');w.year++;
 assert.equal(tickAssets(w,p).upkeep,0);assert.equal(a.condition,99.05);
 const buyer=makePerson(w,worldRng(w),{race:'witch',born:1680,region:p.location});buyer.money=1000000;
 buyUsed(w,buyer,String(a.id));assert(ownedAssets(w,buyer).includes(a));assert(!a.care);
 manageAsset(w,buyer,a.id+':care');sellAsset(w,buyer,String(a.id));assert(!a.care);
}
{
 const {w,p}=setup(2020);const a=buy(w,p,'n_house'),car=buy(w,p,'v_modern_car');
 manageAsset(w,p,a.id+':care');manageAsset(w,p,car.id+':care');
 yearTick(w);assert.equal(p.annualFinance.upkeep,-248);assert.equal(a.condition,99.85);assert.equal(car.condition,99.4);
 const child=spawnChild(w,worldRng(w),p,null,{born:w.year-5});
 killPerson(w,worldRng(w),p,'Проверка');
 assert(ownedAssets(w,child).includes(a));assert(!a.care);assert(!car.care);
 assert.equal(tickAssets(w,child).upkeep,0);deserializeWorld(serializeWorld(w));
}
{
 const {w,p}=setup(2020);p.race='siren';p.location='silvercoast';
 const dome=buy(w,p,'s_dome');assert.match(manageAsset(w,p,dome.id+':care'),/недоступно/);
}
console.log('Недвижимость: местный и удалённый тариф, дефицит, рынок, наследство, общий отчёт и исключение купола OK');
