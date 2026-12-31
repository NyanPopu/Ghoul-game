import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs';
import {business} from '../src/markets.mjs';
import {freight,manageEnterprise,forecast,warehouse} from '../src/enterprise.mjs';
import {assetIncome,purchaseAsset,ownedAssets,transferAsset,sellAsset} from '../src/assets.mjs';
import {listAsset} from '../src/assetMarket.mjs';
import {killPerson,yearTick} from '../src/sim.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
function setup(){
 const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
 const p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=200000;
 const heir=spawnChild(w,rng,p,null,{born:1990,region:p.location});w.wills[p.id]=heir.id;
 business(w,p,'open');p.location='oldtown';business(w,p,'open');
 const [v,t]=p.ventures,a=v.detail,b=t.detail;
 const act=(op,id,key)=>manageEnterprise(w,p,v,op,id,key);
 act('supply',undefined,'manual');act('stock',undefined,'25');
 return {w,p,heir,rng,v,t,a,b,act,quote:(n=5)=>freight(w,p,v,t,n)};
}
import {hireEmployee} from '../src/enterprise.mjs';
const {w,p,v,t,a,b,act,heir,rng}=setup();
const worker=makePerson(w,rng,{race:'witch',born:1970,region:v.region});
worker.needs.energy=80;hireEmployee(w,p,v,worker.id,'manager');act('logistics',worker.id);
const send=q=>act('ship',b.id,q.key);
const batch=freight(w,p,v,t,15,0,'batch');
send(batch);send(batch);assert(batch.base>batch.fee);
purchaseAsset(w,p,'v_modern_car');const own=freight(w,p,v,t,5);
send(own);assert.equal(b.dispatches,undefined);
assert.deepEqual(a.dispatches,[{year:2020,orders:2,units:20,paid:batch.fee+own.fee,saved:batch.base-batch.fee,own:{orders:1,units:5,paid:own.fee},hired:{orders:1,units:15,paid:batch.fee}}]);
for(const year of [2021,2022]){
 w.year=year;a.stock=10;send(freight(w,p,v,t,5,0));
}
assert.deepEqual(a.dispatches.map(x=>x.year),[2022,2021]);
const bad=JSON.parse(serializeWorld(w));bad.people.find(x=>x.id===p.id).ventures[0].detail.dispatches[0].saved=999999;
assert.throws(()=>deserializeWorld(JSON.stringify(bad)));
killPerson(w,rng,p,'Проверка');
const copy=deserializeWorld(serializeWorld(w));assert.deepEqual(copy.people.get(heir.id).ventures[0].detail.dispatches,a.dispatches);
console.log('Два периода, экономия, повтор, личная машина, наследование, импорт OK');
