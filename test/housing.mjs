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
import {getRel} from '../src/model.mjs';
import {hireEmployee,transferOffer} from '../src/enterprise.mjs';
import {tenant} from '../src/depot.mjs';
import {ageCondition} from '../src/assets.mjs';
function fixture(){
 const ctx=setup(),{w,p,v,t,a,rng}=ctx;
 const q=makePerson(w,rng,{race:'witch',born:1970,region:t.region});q.money=50000;
 hireEmployee(w,p,t,q.id,'manager');getRel(q,p.id).trust=95;
 manageEnterprise(w,p,t,'transfer',q.id,transferOffer(w,p,t,v,q.id).key);
 p.location=v.region;purchaseAsset(w,p,'n_flat');
 const room=ownedAssets(w,p)[0],e=a.staff[0],key=[a.id,room.id,w.year,p.id].join('_');
 const house=()=>ctx.act('house',q.id,key);
 assert(assetIncome(w,room)>0);return {...ctx,q,e,room,house};
}
for(const op of ['year','sale','market','fire','wear','inherit']){
 const {w,p,q,e,room,house,act,rng,heir}=fixture();
 const control=deserializeWorld(serializeWorld(w));
 house();house();assert.equal(e.loyalty,75);assert.equal(assetIncome(w,room),0);
 const bad=JSON.parse(serializeWorld(w));bad.people.find(x=>x.id===p.id).ventures[0].detail.staff[0].homeId=q.id;
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)));
 if(op==='year'){
  yearTick(control);yearTick(w);
  assert(q.annualFinance.living>control.people.get(q.id).annualFinance.living);
  assert.equal(p.annualFinance.assets,0);assert(assetIncome(w,room)>0);
 }
 if(op==='sale')sellAsset(w,p,String(room.id));
 if(op==='market')listAsset(w,p,room.id+':fixed');
 if(op==='fire')act('fire',q.id);
 if(op==='wear'){room.condition=25;room.madeYear--;room.lastYear--;ageCondition(w,p,room);}
 if(op==='inherit'){killPerson(w,rng,p,'Проверка');assert.equal(q.employment.ownerId,heir.id);assert(tenant(w,room));}
 else assert(!tenant(w,room),op);
 deserializeWorld(serializeWorld(w));
}
console.log('Жильё, расходы, аренда, ID, рынок, износ, наследование и увольнение OK');
