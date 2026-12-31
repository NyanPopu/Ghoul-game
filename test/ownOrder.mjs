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
for(const contract of [false,true]){
 const {w,p,v,t,a,b,act}=setup();
 purchaseAsset(w,p,'v_modern_car');
 const car=ownedAssets(w,p).find(a=>a.catalogId==='v_modern_car');
 const target=(action,value)=>manageEnterprise(w,p,t,action,undefined,value);
 target('supply','manual');target(contract?'contract':'order');
 if(contract){
  target('stock','25');
  assert(!freight(w,p,v,t,3,car.id,'cover'));
  yearTick(w);w.pending=null;
  assert.equal(b.order.deliveries.length,1);
 }
 b.stock=10;a.stock=25;
 assert(!freight(w,p,v,t,5,car.id,'cover'));
 const quote=freight(w,p,v,t,4,car.id,'cover');
 assert(quote?.vehicle===car&&!quote.agent);
 const due=b.order.due;b.order.due++;
 act('ship',b.id,quote.key);assert.equal(b.stock,10);b.order.due=due;
 act('ship',b.id,quote.key);act('ship',b.id,quote.key);
 assert.equal(car.journeys,1);assert.equal(b.stock,14);
 yearTick(w);assert.equal(b.last.contracted,14);
 deserializeWorld(serializeWorld(w));
}
console.log('Разовый заказ, вторая поставка, срок, повтор и сохранение OK');
