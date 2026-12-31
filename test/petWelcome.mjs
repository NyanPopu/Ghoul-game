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
import {inheritCompanions} from '../src/companions.mjs';
const {w,p,q,dog,cat}=setup();inheritCompanions(w,p,q);
q.needs.energy=5;petAction(w,q,dog.id,'settle');assert.equal(dog.bond,45);
q.needs.energy=20;q.location='oldtown';petAction(w,q,dog.id,'settle');
assert.equal(q.needs.energy,20);
q.location=p.location;petAction(w,q,dog.id,'settle');petAction(w,q,dog.id,'settle');
assert.equal(q.needs.energy,14);assert.equal(dog.bond,51);
assert.equal(cat.bond,45);assert.equal(cat.arrival.settled,undefined);
const snap=serializeWorld(w);
const x=deserializeWorld(snap),owner=x.people.get(q.id);
petAction(x,owner,dog.id,'settle');assert.equal(owner.needs.energy,14);
petAction(x,owner,cat.id,'shelter');petAction(x,owner,cat.id,'settle');assert.equal(owner.needs.energy,14);
const bad=JSON.parse(snap);bad.people.find(o=>o.id===q.id).companions[0].arrival.settled='yes';
assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/переезде питомца/);
w.year++;petAction(w,q,cat.id,'settle');assert.equal(cat.bond,45);
console.log('Помощь в новом доме, энергия, переезд, приют, год и загрузка OK');
