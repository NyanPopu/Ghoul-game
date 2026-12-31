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
const q=worker(),r=worker();
for(const x of [q,r]){x.needs.energy=80;hireEmployee(w,p,v,x.id,'manager');}
const quote=()=>freight(w,p,v,t,15,0,'batch');
const before=quote(),money=p.money;
act('logistics',q.id);act('logistics',q.id);
assert.equal(p.money,money-trainingFee(w));assert.equal(q.needs.energy,72);
act('logistics',r.id);assert.equal(dispatcher(w,v).discount,5);
act('ship',b.id,before.key);assert.equal(b.stock,0);
const first=quote();assert.equal(first.fee,before.fee-Math.floor(before.fee*.05));
act('role',q.id,'sales');act('ship',b.id,first.key);assert.equal(b.stock,0);
act('fire',r.id);assert(!dispatcher(w,v));assert.equal(r.logistics.level,1);
act('role',q.id,'manager');q.location=t.region;assert(!dispatcher(w,v));q.location=v.region;
purchaseAsset(w,p,'v_modern_car');assert.equal(freight(w,p,v,t,5).agent,undefined);
for(let i=0;i<3;i++){w.year++;act('logistics',q.id);}
assert.equal(dispatcher(w,v).discount,15);
const bad=JSON.parse(serializeWorld(w));bad.people.find(x=>x.id===q.id).logistics.level=4;
assert.throws(()=>deserializeWorld(JSON.stringify(bad)));
killPerson(w,rng,p,'Проверка');
const copy=deserializeWorld(serializeWorld(w));assert.equal(dispatcher(copy,copy.people.get(heir.id).ventures[0]).person.id,q.id);
console.log('Логистика, лимит, роли, смена ответственного, наследование OK');
