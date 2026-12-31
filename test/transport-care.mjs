import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs';
import {purchaseAsset,ownedAssets,manageAsset,tickAssets,careCost,wearTravel,sellAsset} from '../src/assets.mjs';
import {listAsset,buyUsed,tickAssetMarket} from '../src/assetMarket.mjs';
import {yearTick,killPerson} from '../src/sim.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
function setup(year=2020){
 const w=makeWorld(29);w.year=year;
 const p=makePerson(w,worldRng(w),{race:'witch',born:year-25,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=1000000;p.stats.health=100;
 for(const r of w.regions)w.flags['marketSeeded_'+r.id]=true;
 return {w,p};
}
const buy=(w,p,id)=>{assert.match(purchaseAsset(w,p,id),/Куплено/);return ownedAssets(w,p).find(a=>a.catalogId===id);};
{
 const {w,p}=setup();const a=buy(w,p,'v_modern_car'),fee=careCost(a),cash=p.money;
 assert.match(manageAsset(w,p,a.id+':care'),/подключён/);
 assert.equal(p.money,cash);assert.equal(a.condition,100);
 assert.equal(tickAssets(w,p).upkeep,0);
 w.year++;assert.equal(tickAssets(w,p).upkeep,-fee);assert.equal(a.condition,99.4);
 assert.equal(p.money,cash-fee);assert.equal(a.care.last.paid,fee);
 assert.equal(tickAssets(w,p).upkeep,0);
 wearTravel(w,p);assert.equal(a.condition,97.9);
 const copy=deserializeWorld(serializeWorld(w));assert.deepEqual(copy.people.get(p.id).assetRecords[0].care,a.care);
 const bad=JSON.parse(serializeWorld(w));bad.people[0].assetRecords[0].care.last.paid=fee+1;
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/уходе за транспортом/);
 p.money=0;w.year++;assert.equal(tickAssets(w,p).upkeep,0);assert.equal(a.condition,95.5);assert.equal(a.care.last.paid,0);
 p.money=10000;manageAsset(w,p,a.id+':store');w.year++;assert.equal(tickAssets(w,p).upkeep,0);assert.equal(a.condition,95.4);
 manageAsset(w,p,a.id+':store');a.condition=20;w.year++;assert.equal(tickAssets(w,p).upkeep,0);assert.equal(a.condition,17.6);
 manageAsset(w,p,a.id+':care');assert(!a.care);
}
{
 const {w,p}=setup(1799),a=buy(w,p,'v_broom');
 assert.match(purchaseAsset(w,p,'v_modern_car'),/не производится/);
 manageAsset(w,p,a.id+':care');yearTick(w);
 assert.equal(w.year,1800);assert.equal(a.condition,99.4);assert.equal(p.annualFinance.upkeep,-careCost(a));
 // Устаревший транспорт обслуживается, но покупка нового исторического экземпляра невозможна.
 assert.match(purchaseAsset(w,p,'v_broom'),/не производится/);
 const child=spawnChild(w,worldRng(w),p,null,{born:w.year-5});
 killPerson(w,worldRng(w),p,'Проверка');
 assert(ownedAssets(w,child).includes(a));assert(!a.care);
 assert.match(manageAsset(w,child,a.id+':care'),/недоступно/);
 deserializeWorld(serializeWorld(w));
}
{
 const {w,p}=setup();const a=buy(w,p,'v_modern_car');manageAsset(w,p,a.id+':care');
 const q=makePerson(w,worldRng(w),{race:'witch',born:1990,region:p.location});q.money=1000000;
 listAsset(w,p,a.id+':fixed');w.year++;assert.equal(tickAssets(w,p).upkeep,0);assert.equal(a.condition,99.9);
 buyUsed(w,q,String(a.id));assert(ownedAssets(w,q).includes(a));assert(!a.care);
 manageAsset(w,q,a.id+':care');sellAsset(w,q,String(a.id));assert(!a.care);
}
{
 const {w,p}=setup(1450),a=buy(w,p,'v_horse');
 assert.match(manageAsset(w,p,a.id+':care'),/недоступно/);
 const legacy=deserializeWorld(serializeWorld(w));assert(!legacy.people.get(p.id).assetRecords[0].care);
}
console.log('Уход: оплата и износ, дефицит, консервация, поездка, эпохи, наследство, продажа, старый и повреждённый импорт OK');
