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
import {propertyPortfolio} from '../src/assets.mjs';
for(const balance of [0,60,200])for(const vehicleFirst of [true,false]){
 const {w,p}=setup(2020);
 const order=vehicleFirst?['v_modern_car','n_flat','n_mill']:['n_flat','n_mill','v_modern_car'];
 const assets=order.map(id=>buy(w,p,id));
 for(const a of assets)manageAsset(w,p,a.id+':care');
 p.money=balance;
 const saved=serializeWorld(w);
 const forecast=propertyPortfolio(w,p);
 assert.equal(serializeWorld(w),saved);
 const x=deserializeWorld(saved),owner=x.people.get(p.id);
 x.year++;tickAssets(x,owner);
 for(const a of owner.assetRecords.filter(r=>r.catalogId!=='v_modern_car')){
  const row=forecast.properties.get(a.id);
  assert.equal(row.paid,a.care.last.paid);
  assert.equal(row.condition,a.condition);
 }
 assert.equal(forecast.net,forecast.income-forecast.paid);
 if(!balance){assert.equal(forecast.unfunded,1);assert(forecast.paid>0);}
 sellAsset(w,p,String(assets[1].id));
 assert(!propertyPortfolio(w,p).properties.has(assets[1].id));
}
console.log('Порядок списаний, нулевой остаток, продажа, отсутствие изменений в мире OK');
import {householdPreview} from '../src/replacement.mjs';
import {buyCompanion,petAction,tickCompanions} from '../src/companions.mjs';
for(const reserve of [false,true])for(const first of [true,false]){
 const {w,p}=setup(2020);
 const ids=first?['v_modern_car','n_flat']:['n_flat','v_modern_car'];
 const assets=ids.map(id=>buy(w,p,id));
 for(const item of assets)manageAsset(w,p,item.id+':care');
 buyCompanion(w,p,'dog');buyCompanion(w,p,'cat');
 const [dog,cat]=p.companions;dog.name=cat.name='Тень';
 if(reserve)petAction(w,p,dog.id,'stock-food');
 for(const money of [0,80,120,190,500,5000]){
  const saved=serializeWorld(w),prediction=householdPreview(w,p,money);
  assert.equal(serializeWorld(w),saved);
  const x=deserializeWorld(saved),owner=x.people.get(p.id);owner.money=money;x.year++;
  const flow=tickAssets(x,owner);
  assert.equal(prediction.cash,owner.money);assert.equal(prediction.rent,flow.income);
  assert.equal(prediction.service,Math.abs(flow.upkeep));
  assert.deepEqual(prediction.missed,owner.assetRecords.filter(r=>!r.care.last.paid).map(r=>r.id));
  const cash=owner.money;tickCompanions(x,owner);
  assert.equal(owner.money,prediction.left);assert.equal(prediction.food,cash-owner.money);
  assert.equal(prediction.gifts,reserve?120:0);
  assert.deepEqual(prediction.hungry,owner.companions.filter((c,i)=>c.hunger>p.companions[i].hunger).map(c=>c.id));
 }
}
console.log('Имущество и корм · 24 сценария, тёзки, порядок аренды, подаренный корм и чистое чтение OK');
{
 const w=makeWorld(29);w.year=2020;
 const p=makePerson(w,worldRng(w),{race:'siren',born:1990,region:'silvercoast',isPlayer:true});
 w.playerId=p.id;p.money=300000;
 buy(w,p,'s_dome');buyCompanion(w,p,'cat');
 const trial=householdPreview(w,p,p.money);
 assert.equal(trial.dome,300);
 w.year++;tickAssets(w,p);tickCompanions(w,p);assert.equal(trial.left,p.money);
}

import {householdChange} from '../src/replacement.mjs';
{
 const {w,p}=setup(2020);
 buyCompanion(w,p,'dog');buyCompanion(w,p,'cat');
 const [dog,cat]=p.companions;dog.name=cat.name='Луна';
 const raw=serializeWorld(w);
 const first=householdPreview(w,p,80),second=householdPreview(w,p,120);
 const change=householdChange(first,second);
 assert.deepEqual(change.food,{lost:[cat.id],restored:[dog.id],still:[]});
 assert.equal(change.delta,0);
 assert.deepEqual(householdChange(first,first).food.still,[dog.id]);
 assert.equal(serializeWorld(w),raw);
 const car=buy(w,p,'v_modern_car'),bike=buy(w,p,'v_modern_bike');
 for(const a of [car,bike])manageAsset(w,p,a.id+':care');
 const small=householdPreview(w,p,careCost(bike)),large=householdPreview(w,p,careCost(car));
 assert.deepEqual(householdChange(small,large).care,{lost:[bike.id],restored:[car.id],still:[]});
 console.log('Равное количество пропусков · разные ID питомцев и транспорта OK');
}
