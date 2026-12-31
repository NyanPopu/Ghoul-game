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
import {annualFinancePanel} from '../src/annualFinance.mjs';
for(const own of [false,true]){
 const {w,p,q,room,house}=fixture();
 if(own)purchaseAsset(w,q,'n_house');
 const control=deserializeWorld(serializeWorld(w));house();yearTick(w);yearTick(control);
 const owner=p.annualFinance,worker=q.annualFinance;
 assert.equal(owner.waivedRent,control.people.get(p.id).annualFinance.assets);
 assert.equal(worker.housingSaved,worker.living-control.people.get(q.id).annualFinance.living);
 assert.equal(worker.housingSaved===0,own);
 assert.match(annualFinancePanel(q),/Экономия на проживании/);
 const saved=serializeWorld(w);deserializeWorld(saved);
 const raw=JSON.parse(saved),r=raw.people.find(x=>x.id===p.id).annualFinance;
 r.waivedRent=-1;assert.throws(()=>deserializeWorld(JSON.stringify(raw)));
 delete r.waivedRent;deserializeWorld(JSON.stringify(raw));
 yearTick(w);assert.equal(p.annualFinance.waivedRent,undefined);assert.equal(q.annualFinance.housingSaved,undefined);
}
console.log('Расходы на жильё, сверка по копии, льготы, импорт и истечение срока OK');
