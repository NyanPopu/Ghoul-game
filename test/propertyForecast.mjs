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
import {propertyForecast} from '../src/assets.mjs';
for(const remote of [false,true])for(const funded of [false,true]){
 const {w,p}=setup(1999),a=buy(w,p,'n_flat');
 a.condition=25.3;
 manageAsset(w,p,a.id+':care');
 if(remote)p.location='oldtown';
 if(!funded)p.money=0;
 const snapshot=serializeWorld(w);
 const expected=propertyForecast(w,p,a);assert.equal(snapshot,serializeWorld(w));
 const x=deserializeWorld(snapshot),o=x.people.get(p.id);
 x.year++;
 const result=tickAssets(x,o);
 assert.equal(expected.fee,remote?75:50);
 assert.equal(expected.net,result.income+result.upkeep);
 assert.equal(expected.condition,o.assetRecords[0].condition);
 assert.equal(expected.condition>=25,funded);
 assert.equal(expected.income>0,funded);
}
const {w,p}=setup(2020),a=buy(w,p,'n_house'),child=spawnChild(w,worldRng(w),p,null,{born:2012});
manageAsset(w,p,a.id+':care');killPerson(w,worldRng(w),p,'Проверка');
assert.equal(propertyForecast(w,child,a).fee,0);
sellAsset(w,child,String(a.id));assert(!propertyForecast(w,child,a));
console.log('Чистый доход, переход эпохи, управляющий, наследование и продажа OK');
import {business} from '../src/markets.mjs';
import {hireEmployee,manageEnterprise} from '../src/enterprise.mjs';
const world=setup(2020),owner=world.p;
business(world.w,owner,'open');
const company=owner.ventures[0],flat=buy(world.w,owner,'n_flat'),mill=buy(world.w,owner,'n_mill');
const employee=makePerson(world.w,worldRng(world.w),{race:'human',born:1990,region:'northwood'});
hireEmployee(world.w,owner,company,employee.id,'production');employee.transferYear=world.w.year;
manageEnterprise(world.w,owner,company,'house',employee.id,[company.detail.id,flat.id,world.w.year,owner.id].join('_'));
manageEnterprise(world.w,owner,company,'depot',mill.id);
for(const [asset,label] of [[flat,'Служебное жильё'],[mill,'Склад предприятия']]){
 const estimate=propertyForecast(world.w,owner,asset);
 assert.equal(estimate.use,label);assert.equal(estimate.income,0);
}
