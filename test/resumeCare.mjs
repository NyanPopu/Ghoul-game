import assert from 'node:assert/strict'
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs'
import {PROPERTY_BY_ID, PROPERTY_CATALOG} from '../src/data.mjs'
import {canBuyNew,purchaseAsset,grantAsset,ownedAssets,assetAge,assetValue,assetSale,tickAssets,manageAsset,repairCost,bestTransport,wearTravel,assetIncome,migrateAssets,sellAsset} from '../src/assets.mjs'
import {serializeWorld,deserializeWorld} from '../src/save.mjs'
import {yearTick,killPerson} from '../src/sim.mjs'
import {fare} from '../src/atlas.mjs'
function setup(year=1200){
 const w=makeWorld(1820);w.year=year;w.flags.worldStart=year;
 const rng=worldRng(w),p=makePerson(w,rng,{race:'vampire',born:year-35,region:'northwood',isPlayer:true,gender:'f'})
 w.playerId=p.id;p.money=1000000;p.stats.health=100;p.needs.energy=100
 return {w,p,rng}
}
const stock=(year,id)=>canBuyNew(year,PROPERTY_BY_ID.get(id))
function next(w,p,n){for(let i=0;i<n;i++){w.year++;tickAssets(w,p)}}
const buy=(w,p,id)=>{assert.match(purchaseAsset(w,p,id),/Куплено/);return ownedAssets(w,p).find(a=>a.catalogId===id)}
import {inheritAssets,inheritedCare,resumeCare,careCost} from '../src/assets.mjs';
import {switchHero} from '../src/family.mjs';
const {w,p,rng}=setup(2020);
const h=spawnChild(w,rng,p,null,{born:2010,region:p.location});
const a=buy(w,p,'n_house'),b=buy(w,p,'v_modern_car'),c=buy(w,p,'v_modern_bike');
for(const item of [a,b,c])manageAsset(w,p,item.id+':care');
manageAsset(w,p,c.id+':store');
inheritAssets(w,p,h);switchHero(w,h.id);assert(!inheritedCare(w,h));
w.year+=8;h.money=100000;
const stale=inheritedCare(w,h);
h.location='oldtown';resumeCare(w,h,stale.key);assert(!a.care);
h.money=careCost(a,h.location);
const snap=serializeWorld(w),plan=inheritedCare(w,h);
assert.equal(serializeWorld(w),snap);assert.equal(plan.rows.length,2);
assert(plan.rows[0].remote>0);assert.equal(plan.paid,h.money);assert.equal(plan.rows[1].paid,0);
w.pending={};resumeCare(w,h,plan.key);assert(!a.care);w.pending=null;
resumeCare(w,h,plan.key);assert(!c.care&&a.care&&b.care);assert.equal(h.money,plan.paid);
const saved=serializeWorld(w);resumeCare(w,h,plan.key);assert.equal(serializeWorld(w),saved);
const x=deserializeWorld(saved),owner=x.people.get(h.id);x.year++;
assert.equal(tickAssets(x,owner).upkeep,-plan.paid);
assert.equal(tickAssets(x,owner).upkeep,0);
for(const row of plan.rows){
 const actual=owner.assetRecords.find(item=>item.id===row.id);
 assert.equal(actual.condition,row.condition);assert.equal(actual.care.last.paid,row.paid);
}
console.log('Наследство · возраст, регион, порядок оплаты, нехватка средств, повтор OK');
