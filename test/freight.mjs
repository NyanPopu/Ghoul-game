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
{
 const {w,p,heir,rng,v,t,a,b,act,quote}=setup();
 const hired=quote();purchaseAsset(w,p,'v_modern_car');const q=quote(),car=q.vehicle;
 assert(q.fee<hired.fee);const cash=p.money,seq=w.nextId;
 for(const id of [a.id,heir.id,-1])act('ship',id,q.key);
 p.money=0;act('ship',b.id,q.key);p.money=cash;
 assert.equal(car.journeys,0);assert.equal(a.stock,25);
 act('ship',b.id,q.key);act('ship',b.id,q.key);
 assert.deepEqual([p.money,a.stock,b.stock,car.journeys,w.nextId],[cash-q.fee,20,5,1,seq]);
 assert.match(b.history.at(-1).text,/Получено/);
 const old=quote(10);sellAsset(w,p,String(car.id));act('ship',b.id,old.key);assert.equal(a.stock,20);
 act('ship',b.id,quote(10).key);assert.equal(b.stock,15);
 killPerson(w,rng,p,'Проверка');
 const loaded=deserializeWorld(serializeWorld(w)).people.get(heir.id);
 assert.deepEqual(loaded.ventures.map(x=>[x.detail.id,x.detail.stock]),[[a.id,10],[b.id,15]]);
}
{
 const {w,p,v,t,a,b,act,quote}=setup();
 b.stock=56;assert.match(quote().reason,/места/);b.stock=0;
 act('contract');act('reserve');assert(a.order.reserve);assert.match(quote().reason,/резерв/);
 act('ship',b.id,quote().key);assert.equal(b.stock,0);
 act('reserve');a.stock=72;a.excess=12;
 act('ship',b.id,quote(10).key);assert.equal(a.excess,2);
 act('ship',b.id,quote().key);assert.equal(a.excess,undefined);
 const fee=quote().fee;w.year=1500;assert.notEqual(quote().fee,fee);
}
console.log('Доставка, резерв, ID, износ, переполнение, эпохи, наследование OK');
