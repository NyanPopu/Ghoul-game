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
{
 const {w,p,heir,a,v,d,act,rng}=setup();
 const bad=JSON.parse(serializeWorld(w));bad.people.find(x=>x.id===p.id).ventures[0].detail.depotId=heir.id;
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/привязка склада/);
 killPerson(w,rng,p,'Проверка');assert.equal(heir.ventures[0].detail.depotId,a.id);assert.equal(assetIncome(w,a),0);
 const copy=deserializeWorld(serializeWorld(w));yearTick(copy);
 const q=copy.people.get(heir.id);assert.equal(q.annualFinance.assets,0);assert.equal(q.annualFinance.business,q.ventures[0].detail.last.ownerDelta);
}
for(const action of ['unstore','sale','market','gift','wear']){
 const {w,p,heir,a,v,d,act}=setup();
 if(action==='unstore')act('unstore');
 if(action==='sale')sellAsset(w,p,String(a.id));
 if(action==='market')listAsset(w,p,a.id+':fixed');
 if(action==='gift')transferAsset(w,p,heir,a,0);
 if(action==='wear'){a.condition=25;yearTick(w);}
 assert(!d.depotId);assert.equal(warehouse(v),60);
 if(action!=='wear'){
  assert.equal(d.stock,75);assert.equal(d.excess,15);act('stock',undefined,'10');assert.equal(d.stock,75);
  const copy=deserializeWorld(serializeWorld(w));yearTick(copy);
  assert.equal(copy.people.get(p.id).ventures[0].detail.excess,undefined);
 }
 assert.doesNotThrow(()=>deserializeWorld(serializeWorld(w)));
}
console.log('Склад в здании, аренда, избыток запасов, рынок, износ, наследование, финансы и ID OK');
