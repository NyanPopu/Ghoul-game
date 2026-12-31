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
import {inheritAssets,transferAsset} from '../src/assets.mjs';
import {assetPanel} from '../src/assetView.mjs';
const {w,p,rng}=setup(1550);
const first=spawnChild(w,rng,p,null,{born:1548,region:p.location});
let nextOwner;
const a=buy(w,p,'v_carriage');manageAsset(w,p,a.id+':care');manageAsset(w,p,a.id+':store');
w.year=1570;nextOwner=spawnChild(w,rng,first,null,{born:1568,region:p.location});inheritAssets(w,p,first);
const receipt=structuredClone(a.owners[1].inheritance);
assert.deepEqual(receipt,{condition:98,value:assetValue(w,a),stored:true,care:true});
assert(!a.care);assert.match(assetPanel(w,first,x=>x),/Унаследовано/);
manageAsset(w,first,a.id+':store');w.year=1580;inheritAssets(w,first,nextOwner);
assert.deepEqual(a.owners[1].inheritance,receipt);assert.equal(a.owners[2].inheritance.condition,74);
const snap=serializeWorld(w);
const copy=deserializeWorld(snap);assert.deepEqual(copy.people.get(nextOwner.id).assetRecords[0].owners,a.owners);
for(const patch of [{value:-1},{value:receipt.value+1},{condition:101},{care:'yes'}]){
 const bad=JSON.parse(snap);Object.assign(bad.people.find(x=>x.id===nextOwner.id).assetRecords[0].owners[1].inheritance,patch);
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/наследования имущества/);
}
transferAsset(w,nextOwner,p,a,400);
assert(!a.owners.at(-1).inheritance);assert.deepEqual(a.owners[1].inheritance,receipt);
deserializeWorld(serializeWorld(w));
console.log('Две передачи, оценка, состояние, новый покупатель, валидация OK');
