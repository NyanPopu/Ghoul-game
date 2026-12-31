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
for(const mode of ['contract','order']){
 const {w,p,heir,rng,v,t,a,b,act}=setup();
 manageEnterprise(w,p,t,'supply',undefined,'manual');
 manageEnterprise(w,p,t,mode);
 const n=mode==='contract'?28:14;
 const quote=(m=n)=>freight(w,p,v,t,m,0,'cover');
 assert(!quote(n-1));if(n===28)assert.equal(quote().reason,'Мало товара');
 a.stock=40;const initial=quote();
 b.order.id++;act('ship',b.id,initial.key);assert.equal(a.stock,40);b.order.id--;
 act('contract');act('reserve');assert.equal(quote().reason,'Товар в резерве');act('reserve');
 b.stock=3;assert(!quote());const q=quote(n-3);
 assert.equal(q.fee,hirePlan(w.year,q.legs,Math.ceil((n-3)/5)*5).cost);
 const money=p.money;
 act('ship',b.id,q.key);act('ship',b.id,q.key);
 assert.deepEqual([a.stock,b.stock,p.money],[43-n,n,money-q.fee]);
 killPerson(w,rng,p,'Проверка');
 const loaded=deserializeWorld(serializeWorld(w)).people.get(heir.id);
 assert.equal(loaded.ventures.find(x=>x.detail.id===b.id).detail.stock,n);
}
console.log('Точное пополнение, 14 и 28, резерв, смена заказа, частичные остатки и наследование OK');
