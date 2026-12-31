import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng,addRel,getRel} from '../src/model.mjs';
import {buyCompanion,petAction} from '../src/companions.mjs';
import {familyWalk,walkPartners} from '../src/familyWalk.mjs';
import {killPerson} from '../src/sim.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
import {tickFamilyEvents} from "../src/familyEvents.mjs";
import {tickCompanions} from "../src/companions.mjs";
function setup(){
const w=makeWorld(74);w.year=2020;
const rng=worldRng(w),p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
w.playerId=p.id;p.money=10000;
const q=spawnChild(w,rng,p,null,{born:1990,region:p.location});
const stranger=makePerson(w,rng,{born:1980,race:'human',region:p.location});
for(const r of [q,stranger]){addRel(p,r,w.year,{trust:40});addRel(r,p,w.year,{trust:40});r.needs.energy=80;}
 buyCompanion(w,p,'dog');buyCompanion(w,p,'cat');
 p.money=0;q.money=620;
 const [dog,cat]=p.companions;dog.hunger=80;cat.hunger=40;
 const run=()=>tickFamilyEvents(w,[p,q],{next:()=>0,chance:()=>true,pick:x=>x[0]});
 return {w,p,q,dog,cat,run};
}
import {foodForecast,inheritCompanions} from '../src/companions.mjs';
for(const gift of [false,true])for(const cash of [0,90,200]){
 const {w,p,q,dog,cat,run}=setup();
 if(gift)run();
 p.money=cash;
 const snap=serializeWorld(w),forecast=foodForecast(w,p);
 assert.equal(serializeWorld(w),snap);
 assert.deepEqual(forecast.rows.map(r=>r.pet.id),[dog.id,cat.id]);
 const copy=deserializeWorld(snap),owner=copy.people.get(p.id);
 copy.year++;tickCompanions(copy,owner);
 assert.equal(cash-owner.money,forecast.paid);
 for(const row of forecast.rows){
  const pet=owner.companions.find(x=>x.id===row.pet.id);
  const hunger=row.pet.hunger+(row.source==='shortage'?30:-15);
  assert.equal(pet.hunger,Math.max(0,Math.min(100,hunger)));
 }
 assert.equal(forecast.extra,Math.max(0,(gift?80:200)-cash));
 inheritCompanions(w,p,q);
 assert.equal(foodForecast(w,q).rows[0].source==='gift',gift);
}
console.log('Корм, семейный запас, порядок оплаты, наследование и сохранение OK');
