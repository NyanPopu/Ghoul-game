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
import {hireEmployee,dispatcher,trainingFee} from '../src/enterprise.mjs';
const {w,p,v,t,a,b,act,heir,rng}=setup();
const worker=()=>makePerson(w,rng,{race:'witch',born:1970,region:v.region});
import {getRel} from '../src/model.mjs';
import {transferOffer,staffWage} from '../src/enterprise.mjs';
const q=worker();hireEmployee(w,p,v,q.id,'manager');q.logistics={level:1,year:w.year};
getRel(q,p.id).trust=90;
const quote=()=>transferOffer(w,p,v,t,q.id),send=o=>act('transfer',q.id,o.key);
const base=quote().fee;
const kid=spawnChild(w,rng,q,null,{born:2011,region:q.location});
kid.school='Школа';
const first=quote(),cash=p.money;
assert.equal(first.fee,base+Math.ceil(base/2));
const partner=worker(),baby=spawnChild(w,rng,q,partner,{born:2019,region:q.location});
send(first);send(quote());assert.equal(p.money,cash);assert.match(quote().reason,/разлуку/);
partner.location=t.region;send(first);assert.equal(p.money,cash);
const offer=quote();p.money=offer.fee-1;send(offer);assert.equal(kid.location,v.region);
p.money=cash;const next=w.nextId;send(offer);send(offer);
assert.equal(p.money,cash-offer.fee);assert.equal(w.nextId,next);
const copy=deserializeWorld(serializeWorld(w));
for(const c of [kid,baby,q]){
 const r=copy.people.get(c.id);
 assert.equal(r.location,t.region);assert.deepEqual(r.parents,c.parents);assert.equal(r.born,c.born);
}
assert.equal(copy.people.get(kid.id).school,'Школа');
console.log('Совместный переезд, согласие семьи, дети, оплата и импорт OK');
