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
for(const action of ['year','shelter','inherit','gift']){
 const {w,p,q,dog,cat,run}=setup();
 petAction(w,p,dog.id,'stock-food');assert(!dog.foodGift);
 if(action==='gift'){run();p.money=120;petAction(w,p,dog.id,'stock-food');assert.equal(p.money,120);continue;}
 p.money=120;
 const next=w.nextId;
 petAction(w,p,dog.id,'stock-food');petAction(w,p,dog.id,'stock-food');
 assert.equal(p.money,0);assert.equal(dog.foodGift.donor,p.id);assert.equal(w.nextId,next);
 if(action==='shelter'){
  petAction(w,p,dog.id,'shelter');assert(!dog.foodGift);assert.equal(p.money,0);continue;
 }
 if(action==='inherit'){inheritCompanions(w,p,q);q.money=0;}
 const id=action==='inherit'?q.id:p.id;
 const copy=deserializeWorld(serializeWorld(w)),owner=copy.people.get(id);
 assert.equal(foodForecast(copy,owner).rows[0].source,'gift');
 copy.year++;tickCompanions(copy,owner);
 assert.equal(owner.money,0);assert.equal(owner.companions[0].hunger,65);
 assert(!owner.companions[0].foodGift);assert.equal(owner.companions[1].hunger,70);
}
console.log('Предоплата, семейный запас, наследование, приют, ID и расчёт года OK');
