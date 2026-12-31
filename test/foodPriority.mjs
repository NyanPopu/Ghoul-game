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
const {w,p,q,dog,cat}=setup();p.money=130;
const ID=w.nextId;
assert.deepEqual(foodForecast(w,p).rows.map(r=>r.source),['cash','shortage']);
petAction(w,p,cat.id,'food-first');petAction(w,p,cat.id,'food-first');
assert.equal(p.money,130);assert.equal(w.nextId,ID);
assert.deepEqual(p.pets,['cat','dog']);
const saved=deserializeWorld(serializeWorld(w)),owner=saved.people.get(p.id);
assert.deepEqual(foodForecast(saved,owner).rows.map(r=>[r.pet.id,r.source]),[[cat.id,'cash'],[dog.id,'shortage']]);
const heir=saved.people.get(q.id);
inheritCompanions(saved,owner,heir);
assert.deepEqual(heir.companions.map(c=>c.id),[cat.id,dog.id]);
heir.money=130;saved.year++;tickCompanions(saved,heir);
assert.equal(heir.money,50);assert.equal(heir.companions[0].hunger,25);assert.equal(heir.companions[1].hunger,100);
console.log('Приоритет меняет кормление, ID и порядок сохраняются после наследования OK');
