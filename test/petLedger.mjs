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
import {giveVet,vetRecipients,giveFood} from '../src/familyWalk.mjs';
import {aidBook} from '../src/familyRepair.mjs';
for(const automatic of [true,false])for(const service of ['vet','food']){
 const {w,p,q,dog,run}=setup();if(!automatic)w.playerId=q.id;q.money=1000;
 dog.health=service==='vet'?30:90;
 const key=vetRecipients(w,q).find(row=>row.c===dog).key;
 const act=automatic?run:service==='vet'?()=>giveVet(w,q,key):()=>giveFood(w,q,p.id+':'+dog.id);
 if(!automatic){q.money=0;act();assert.equal(aidBook(w,q),'');q.money=1000;}
 act();act();
 const cost=service==='vet'?360:120;
 const x=deserializeWorld(serializeWorld(w));
 const records=x.history.filter(e=>e.petAid);
 assert.equal(records.length,1);assert.deepEqual(records[0].people,[q.id,p.id]);
 assert.deepEqual(records[0].petAid,{pet:dog.id,kind:'dog',service,cost,automatic});
 assert.equal(x.people.get(q.id).money,1000-cost);
 for(const id of [p.id,q.id])assert.equal(aidBook(x,x.people.get(id)).split('data-pet-expense').length,2);
 if(service==='vet'){
  p.money=1000;petAction(w,p,dog.id,'vet');assert.equal(p.money,1000);
  x.history.push(records[0]);assert.throws(()=>deserializeWorld(serializeWorld(x)),/Повторная/);x.history.pop();
 }
 records[0].petAid.cost++;assert.throws(()=>deserializeWorld(serializeWorld(x)),/помощи питомцу/);
}
console.log('Журнал · обе стороны, корм, лечение, инициатива, повтор, баланс и импорт OK');
