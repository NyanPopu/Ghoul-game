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
for(const mode of ['home','away','shelter','legacy','crisis']){
 const {w,p,q,dog,cat}=setup();
 inheritCompanions(w,p,q);q.money=1000;
 p.needs.energy=80;
 if(mode==='legacy')for(const c of q.companions)delete c.arrival;
 if(mode==='shelter')petAction(w,q,cat.id,'shelter');
 if(mode==='away')q.location='oldtown';
 if(mode==='crisis')q.mind={crisis:true};
 const save=serializeWorld(w);
 if(mode==='home'){
  const bad=JSON.parse(save);bad.people.find(o=>o.id===q.id).companions[0].arrival.year=w.year+1;
  assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/переезде питомца/);
 }
 w.year++;w.playerId=q.id;q.isPlayer=true;p.isPlayer=false;
 const run=()=>tickFamilyEvents(w,[p,q],{next:()=>0,chance:()=>true,pick:x=>x[0]});
 const next=w.nextId;
 run();run();
 const happened=['home','shelter'].includes(mode);
 assert.equal(dog.bond,happened?53:45);
 assert.equal(cat.bond,mode==='home'?53:45);
 assert.equal(w.history.filter(h=>h.title.includes('помог питомцам освоиться')).length,Number(happened));
 if(mode==='crisis')delete q.mind;
 assert.equal(w.nextId,next);deserializeWorld(serializeWorld(w));
}
console.log('Питомцы после наследования, смена региона, приют, кризис и повтор OK');
