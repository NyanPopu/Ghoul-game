import assert from 'node:assert/strict'
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs'
import {PROPERTY_BY_ID, PROPERTY_CATALOG} from '../src/data.mjs'
import {canBuyNew,purchaseAsset,grantAsset,ownedAssets,assetAge,assetValue,assetSale,tickAssets,manageAsset,repairCost,bestTransport,wearTravel,assetIncome,migrateAssets,sellAsset} from '../src/assets.mjs'
import {serializeWorld,deserializeWorld} from '../src/save.mjs'
import {yearTick,killPerson} from '../src/sim.mjs'
import {fare} from '../src/atlas.mjs'
function setup(year=1200){
 const w=makeWorld(1820);w.year=year;w.flags.worldStart=year;
 const rng=worldRng(w),p=makePerson(w,rng,{race:'vampire',born:year-25,region:'northwood',isPlayer:true,gender:'f'})
 w.playerId=p.id;p.money=1000000;p.stats.health=100;p.needs.energy=100
 return {w,p,rng}
}
const stock=(year,id)=>canBuyNew(year,PROPERTY_BY_ID.get(id))
function next(w,p,n){for(let i=0;i<n;i++){w.year++;tickAssets(w,p)}}
const buy=(w,p,id)=>{assert.match(purchaseAsset(w,p,id),/Куплено/);return ownedAssets(w,p).find(a=>a.catalogId===id)}
import {estateAssets} from '../src/assets.mjs';
import {listAsset} from '../src/assetMarket.mjs';
import {willAssets} from '../src/familyView.mjs';
for(const withHeir of [true,false]){
 const {w,p,rng}=setup(1550);
 const h=withHeir?spawnChild(w,rng,p,null,{born:1548,region:p.location}):undefined;
 const horse=buy(w,p,'v_horse'),home=buy(w,p,'n_house'),car=buy(w,p,'v_carriage'),broom=buy(w,p,'v_broom');
 manageAsset(w,p,home.id+':care');manageAsset(w,p,car.id+':store');listAsset(w,p,broom.id+':auction');
 w.year+=25;
 const snap=serializeWorld(w),rows=estateAssets(w,p,h),html=willAssets(w,p,h);
 assert.equal(serializeWorld(w),snap);assert.equal(rows.length,4);
 assert.match(html,/Консервация сохранится|Без наследника/);
 assert.match(html,/Объявление снимут/);assert.match(html,/уход отключится/);
 killPerson(w,rng,p,'Проверка');
 for(const r of rows){
  const a=[...(p.assetRecords??[]),...(h?.assetRecords??[])].find(x=>x.id===r.id);
  assert.equal(a.condition,r.condition);assert.equal(a.status,r.status);
  assert(!a.listing&&!a.care);assert.equal(a.stored,r.stored);assert.equal(assetValue(w,a),r.value);
  if(h&&a.id!==horse.id)assert.equal(a.owners.at(-1).id,h.id);
 }
 assert.equal(horse.status,'retired');deserializeWorld(serializeWorld(w));
}
console.log('Завещание · износ, скакун, объявления, уход, консервация и ID OK');
