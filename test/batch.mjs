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
import {hirePlan} from '../src/enterprise.mjs';
import {carriers} from '../src/carriers.mjs';
import {eraOfYear} from '../src/data.mjs';
for(const year of [1200,1700,1899,1900,2000,2100,2150]){
 const options=carriers(year);
 for(const legs of [1,5,12]){
  const min=n=>Math.min(...options.filter(c=>c.capacity>=n).map(c=>Math.ceil((20+legs*(6+2*n))*eraOfYear(year).tech*c.rate)));
  const ten=Math.min(min(10),2*min(5));
  assert.equal(hirePlan(year,legs,15).cost,ten+min(5));
  assert.equal(hirePlan(year,legs,20).cost,2*ten);
 }
}
const {w,p,v,t,a,b,act}=setup();
const quote=n=>freight(w,p,v,t,n,0,'batch');
const send=q=>act('ship',b.id,q.key);
const q=quote(20);
assert.equal(quote(15).trips.length,2);
assert(!freight(w,p,v,t,20,0,'moderncar'));
p.money=q.fee-1;send(q);assert.equal(a.stock,25);
p.money=q.fee;b.stock=45;send(quote(20));assert.equal(b.stock,45);
b.stock=0;act('contract');act('reserve');send(quote(20));assert.equal(a.stock,25);
act('reserve');w.year++;send(q);assert.equal(b.stock,0);
w.year--;send(q);send(q);
assert.deepEqual([a.stock,b.stock,p.money],[5,20,0]);
deserializeWorld(serializeWorld(w));console.log('Сборная доставка, оптимальная стоимость, резерв и единое списание OK');
