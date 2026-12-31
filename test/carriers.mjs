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
import {carriers} from '../src/carriers.mjs';
for(const [year,old,next] of [[1700,'wagon','coach'],[1900,'coach','car'],[2000,'car','moderncar'],[2100,null,'aether'],[2150,'moderncar','portal']]){
 const has=(y,id)=>carriers(y).some(x=>x.code===id);
 if(old){assert(has(year-1,old));assert(!has(year,old));}
 assert(!has(year-1,next));assert(has(year,next));
}
for(let year=1200;year<=2300;year++)assert(carriers(year).some(x=>x.capacity>=10));
const {w,p,v,t,a,b,act}=setup();
const hire=(n,id)=>freight(w,p,v,t,n,0,id);
assert(!hire(5,'wagon'));assert(hire(5,'modernbike').fee<hire(5,'moderncar').fee);
const send=q=>act('ship',b.id,q.key);
send(hire(10,'modernbike'));assert.equal(b.stock,0);
const before=p.money,q=hire(5,'modernbike');send(q);send(q);
assert.equal(p.money,before-q.fee);assert.equal(b.stock,5);
w.year=1999;purchaseAsset(w,p,'v_car');const old=hire(10,'car');w.year++;send(old);assert.equal(b.stock,5);
send(freight(w,p,v,t,10,ownedAssets(w,p)[0].id));assert.equal(b.stock,15);
console.log('Эпохи, тарифы, лимиты, повторное нажатие и старый транспорт OK');
assert.equal(carriers(1199)[0].code,'porters');
