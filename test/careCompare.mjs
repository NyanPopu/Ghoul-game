import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs';
import {purchaseAsset,ownedAssets,manageAsset,tickAssets,careCost,sellAsset} from '../src/assets.mjs';
import {listAsset,buyUsed} from '../src/assetMarket.mjs';
import {yearTick,killPerson} from '../src/sim.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
const setup=(year=1700)=>{
 const w=makeWorld(29);w.year=year;
 const p=makePerson(w,worldRng(w),{race:'witch',born:year-25,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=1000000;p.stats.health=100;
 for(const r of w.regions)w.flags['marketSeeded_'+r.id]=true;
 return {w,p};
};
function buy(w,p,id){assert.match(purchaseAsset(w,p,id),/Куплено/);return ownedAssets(w,p).find(a=>a.catalogId===id);}
import {propertyPortfolio} from '../src/assets.mjs';
for(const initial of [false,true])for(const funded of [false,true]){
 const {w,p}=setup(2020),a=buy(w,p,'n_flat'),b=buy(w,p,'n_mill');
 const id=b.id+':care';
 if(initial)manageAsset(w,p,id);
 if(!funded)p.money=0;
 const snapshot=serializeWorld(w);
 const line=propertyPortfolio(w,p).properties.get(b.id);
 assert(line.alternative);
 assert.equal(serializeWorld(w),snapshot);
 const x=deserializeWorld(snapshot),o=x.people.get(p.id);
 manageAsset(x,o,id);
 assert.equal(propertyPortfolio(x,o).properties.get(b.id).net,line.alternative.net);
 x.year++;tickAssets(x,o);
 assert.equal(o.assetRecords[1].condition,line.alternative.condition);
 assert.equal(o.assetRecords[1].care?.last?.paid??0,line.alternative.paid);
 sellAsset(w,p,String(b.id));
 assert.match(manageAsset(w,p,id),/недоступно/);
 assert(!propertyPortfolio(w,p).properties.has(b.id));
}
console.log('Сравнение ухода, проверка года, продажа и неизменность сохранения OK');
