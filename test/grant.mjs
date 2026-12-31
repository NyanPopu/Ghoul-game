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
import {relocationGrant} from '../src/enterprise.mjs';
for(const choice of ['cash','room']){
 const {w,p,q,v,e,room,house,act,heir,rng}=fixture();
 const offer=relocationGrant(w,p,v,e),give=()=>act('grant',q.id,offer.key);
 const cash=p.money,before=q.money;
 p.money=offer.amount-1;give();assert.equal(q.money,before);p.money=cash;
 act('grant',heir.id,offer.key);assert.equal(p.money,cash);
 if(choice==='room'){house();give();assert.equal(q.money,before);continue;}
 give();give();house();assert.equal(e.homeId,undefined);assert.equal(e.loyalty,71);
 assert.equal(q.money,before+offer.amount);assert.equal(p.money,cash-offer.amount);
 const bad=JSON.parse(serializeWorld(w));bad.people.find(x=>x.id===q.id).housedYear=w.year;
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)));
 act('fire',q.id);hireEmployee(w,p,v,q.id);give();assert.equal(q.money,before+offer.amount);
 killPerson(w,rng,p,'Проверка');
 assert(!relocationGrant(w,heir,v,v.detail.staff[0]));
 deserializeWorld(serializeWorld(w));
}
console.log('Пособие, баланс, взаимоисключение, повторный наём и наследование OK');
