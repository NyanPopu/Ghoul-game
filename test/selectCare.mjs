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
import {fitInheritedCare,inheritAssets,inheritedCare,resumeCare,careCost} from '../src/assets.mjs';
import {switchHero} from '../src/family.mjs';
const {w,p,rng}=setup(2020);
const h=spawnChild(w,rng,p,null,{born:2010,region:p.location});
const a=buy(w,p,'v_modern_bike'),b=buy(w,p,'v_modern_car'),c=buy(w,p,'n_house');
for(const item of [a,b,c])manageAsset(w,p,item.id+':care');
inheritAssets(w,p,h);switchHero(w,h.id);w.year+=8;
h.money=Math.max(careCost(a),careCost(b));
const before=serializeWorld(w), chosen=new Set([b.id]);
const all=inheritedCare(w,h),one=inheritedCare(w,h,chosen),none=inheritedCare(w,h,new Set());
assert.deepEqual([...fitInheritedCare(w,h,new Set([b.id,a.id]))],[a.id]);
assert.deepEqual(fitInheritedCare(w,h,chosen),chosen);
assert.equal(all.warnings[0].id,b.id);
assert.equal(all.warnings[0].missing,careCost(a)+careCost(b)-h.money);
assert.deepEqual(one.warnings,[]);assert.deepEqual(none.warnings,[]);
assert.equal(all.rows[1].paid,0);assert.equal(one.rows[1].paid,careCost(b));
assert.equal(one.total,careCost(b));assert.equal(none.total,0);
resumeCare(w,h,none.key,new Set());resumeCare(w,h,all.key,chosen);
assert.equal(serializeWorld(w),before);
resumeCare(w,h,one.key,chosen);
const conflict=inheritedCare(w,h,new Set([a.id]));
assert.equal(fitInheritedCare(w,h,new Set([a.id])).size,0);
assert.equal(conflict.warnings.length,1);
assert.equal(conflict.warnings[0].id,b.id);assert.equal(conflict.warnings[0].selected,false);
assert.equal(inheritedCare(w,h,new Set()).warnings.length,0);
const x=deserializeWorld(serializeWorld(w)),owner=x.people.get(h.id);x.year++;
assert.deepEqual(owner.assetRecords.filter(item=>item.care).map(item=>item.id),[b.id]);
assert.equal(tickAssets(x,owner).upkeep,-one.paid);
assert.equal(tickAssets(x,owner).upkeep,0);
console.log('Выбор второго объекта, пустой выбор, повтор и загрузка OK')
{
 const {w,p,rng}=setup(2020);
 const h=spawnChild(w,rng,p,null,{born:2001,region:p.location});
 const flat=buy(w,p,'n_flat'),bike=buy(w,p,'v_modern_bike');
 for(const item of [flat,bike])manageAsset(w,p,item.id+':care');
 inheritAssets(w,p,h);switchHero(w,h.id);h.money=0;
 const selection=new Set([bike.id]),quote=inheritedCare(w,h,selection);
 assert.deepEqual(fitInheritedCare(w,h,new Set([flat.id,bike.id])),selection);
 assert.deepEqual(quote.warnings,[]);assert.equal(quote.rows[1].paid,careCost(bike));
 resumeCare(w,h,quote.key,selection);
 w.year++;const actual=tickAssets(w,h);
 assert.equal(actual.upkeep,-quote.paid);
 assert.equal(h.money,assetIncome(w,flat)-quote.paid);
 assert(!flat.care&&bike.care);
 console.log('Аренда без ухода оплачивает следующий объект OK')
}
import {buyCompanion,petAction,tickCompanions} from '../src/companions.mjs';
{
 const {w,p,rng}=setup(2020);
 const h=spawnChild(w,rng,p,null,{born:2001,region:p.location});
 const car=buy(w,p,'v_modern_car');
 manageAsset(w,p,car.id+':care');
 inheritAssets(w,p,h);switchHero(w,h.id);
 h.money=5000;buyCompanion(w,h,'dog');buyCompanion(w,h,'cat');
 const [dog,cat]=h.companions;
 h.money=190;
 const saved=serializeWorld(w),marked=new Set([car.id]);
 const plan=inheritedCare(w,h);
 assert.equal(plan.warnings.length,0);
 assert.deepEqual(plan.food.risks.map(r=>r.pet.id),[dog.id]);
 assert.equal(plan.food.before.extra,10);
 assert.equal(fitInheritedCare(w,h,marked).size,0);
 assert.equal(serializeWorld(w),saved);
 petAction(w,h,cat.id,'food-first');
 assert.deepEqual(inheritedCare(w,h).food.risks.map(r=>r.pet.id),[cat.id]);
 resumeCare(w,h,plan.key);assert(!car.care);
 h.money=1000;petAction(w,h,dog.id,'stock-food');h.money=248;
 const quote=inheritedCare(w,h);
 assert.equal(quote.food.after.gifts,120);assert.equal(quote.food.after.extra,0);
 assert.deepEqual(fitInheritedCare(w,h,marked),marked);
 resumeCare(w,h,quote.key);assert.equal(h.money,248);
 const x=deserializeWorld(serializeWorld(w)),owner=x.people.get(h.id);
 x.year++;tickAssets(x,owner);tickCompanions(x,owner);
 assert.equal(owner.money,0);
 assert(!owner.companions.some(c=>c.foodGift));
 assert.equal(inheritedCare(x,owner),undefined);
 console.log('Корм и уход · очерёдность, исходный дефицит, резерв и следующий год OK')
}
