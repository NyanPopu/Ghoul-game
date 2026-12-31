import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs';
import {business} from '../src/markets.mjs';
import {manageEnterprise,forecast,warehouse} from '../src/enterprise.mjs';
import {assetIncome,purchaseAsset,ownedAssets,transferAsset,sellAsset} from '../src/assets.mjs';
import {listAsset} from '../src/assetMarket.mjs';
import {killPerson,yearTick} from '../src/sim.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
function setup(){
 const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
 const p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=200000;
 const heir=spawnChild(w,rng,p,null,{born:1990,region:p.location});w.wills[p.id]=heir.id;
 business(w,p,'open');purchaseAsset(w,p,'n_mill');
 const a=ownedAssets(w,p)[0],v=p.ventures[0],d=v.detail;
 const act=(action,id,value)=>manageEnterprise(w,p,v,action,id,value);
 const rent=assetIncome(w,a),cost=forecast(w,v).overhead;
 assert(rent>0);act('depot',a.id);assert.equal(d.depotId,a.id);assert.equal(assetIncome(w,a),0);
 assert.equal(warehouse(v),90);assert(forecast(w,v).overhead<cost);
 for(let i=0;i<3;i++)act('stock',undefined,'25');
 assert.equal(d.stock,75);return {w,p,heir,a,v,d,act,rng};
}
import {batchRepair,repairOptions} from '../src/repairs.mjs';
import {usable} from '../src/assets.mjs';
for(const mode of ['pay','sell','inherit']){
 const {w,p,heir,a,v,d,rng}=setup();p.money=200000;
 purchaseAsset(w,p,'v_modern_car');const car=ownedAssets(w,p).find(x=>x.catalogId==='v_modern_car');
 car.condition=0;a.condition=25;
 const rows=repairOptions(w,p),keys=rows.map(r=>r.key);
 assert.equal(rows.length,2);assert.equal(rows[0].after,25);assert.match(rows[1].use,/Склад/);
 if(mode==='sell'){sellAsset(w,p,String(car.id));batchRepair(w,p,keys);assert.equal(a.condition,25);continue;}
 if(mode==='inherit'){killPerson(w,rng,p,'Проверка');w.playerId=heir.id;batchRepair(w,heir,keys);assert.equal(car.condition,0);assert.equal(repairOptions(w,heir).length,2);continue;}
 const cost=rows[0].cost+rows[1].cost;p.money=cost-1;batchRepair(w,p,keys);assert.equal(car.condition,0);
 p.money=cost;batchRepair(w,p,[keys[0],keys[0]]);assert.equal(p.money,cost);
 a.condition=30;batchRepair(w,p,keys);assert.equal(p.money,cost);a.condition=25;
 batchRepair(w,p,keys);assert.equal(p.money,0);assert(usable(w,car));assert.equal(d.depotId,a.id);assert.equal(d.stock,75);
 const snap=serializeWorld(w);batchRepair(w,p,keys);assert.equal(serializeWorld(w),snap);
 const copy=deserializeWorld(snap);assert(!repairOptions(copy,copy.people.get(p.id)).length);
}
console.log('Общий ремонт, 25%, склад, наследование, продажа, сумма, повтор OK');
