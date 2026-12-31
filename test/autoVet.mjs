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
for(const mode of ['vet','crisis','expensive','already','absent']){
 const {w,p,q,dog,cat}=setup();
 dog.health=34;cat.health=24;q.money=1000;
 if(mode==='crisis')p.mind={crisis:true};
 if(mode==='expensive')q.money=620;
 if(mode==='already'){dog.vetYear=w.year;cat.vetYear=w.year;}
 if(mode==='absent')q.location='oldtown';
 const costs=[];
 const rng={next:()=>0,chance:()=>true,pick:x=>x[0]};
 tickFamilyEvents(w,[p,q],rng,(...args)=>costs.push(args));
 const after=q.money;
 tickFamilyEvents(w,[p,q],rng,(...args)=>costs.push(args));
 assert.equal(q.money,after);
 assert.equal(cat.health,mode==='vet'?54:24);
 assert.equal(dog.health,34);
 if(mode==='crisis')assert.match(w.history.at(-1).title,/остался рядом/);
 if(mode==='vet'){
  assert.deepEqual(costs,[[q.id,240,'vet']]);
  assert.equal(q.money,760);assert.equal(cat.vetYear,w.year);
  assert.match(w.history.at(-1).title,/ветеринара/);
  const x=deserializeWorld(serializeWorld(w));
  assert.equal(x.people.get(p.id).companions[1].health,54);
 }
}
console.log('Самостоятельная помощь, выбор питомца, отчёт, бюджет и кризис OK');
