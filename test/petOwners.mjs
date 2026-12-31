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
import {inheritCompanions,petOwnershipYears} from '../src/companions.mjs';
import {companionPanel} from '../src/societyView.mjs';
const {w,p,q,dog}=setup();
const heir=spawnChild(w,worldRng(w),q,null,{born:2010});
inheritCompanions(w,p,q);w.year++;
inheritCompanions(w,q,heir);w.year++;
assert.deepEqual(dog.owners,[p.id,q.id,heir.id]);
assert.deepEqual(petOwnershipYears(dog),[2020,2020,2021]);
const snap=serializeWorld(w);
const copy=deserializeWorld(snap),owner=copy.people.get(heir.id),pet=owner.companions[0];
assert.deepEqual(petOwnershipYears(pet),[2020,2020,2021]);
delete pet.ownerYears;
assert.deepEqual(petOwnershipYears(pet),[2020,null,2021]);
petAction(copy,owner,pet.id,'shelter');
assert(companionPanel(copy,owner).includes('год неизвестен'));
const bad=JSON.parse(snap);bad.people.find(o=>o.id===heir.id).companions[0].ownerYears[1]=2022;
assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/хронология хозяев/);
console.log('Несколько хозяев, старые даты, архив и проверка хронологии OK');
