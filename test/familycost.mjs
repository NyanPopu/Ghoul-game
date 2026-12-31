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
 return {w,p,q};
}
import {openAnnualFinance,closeAnnualFinance,validateAnnualFinance} from '../src/annualFinance.mjs';
import {yearTick} from '../src/sim.mjs';
for(const price of [120,60,30,0]){
 const {w,p,q}=setup();
 if(price!==120)p.money=1000;
 if(price===60)p.born=1971;
 if(!price)q.money=0;
 p.needs.mood=70;
 const reports=openAnnualFinance(w);w.year++;
 const run=()=>tickFamilyEvents(w,[p,q],{next:()=>0,chance:()=>true,pick:x=>x[0]},(id,cost)=>reports.get(id).family-=cost);
 run();run();closeAnnualFinance(w,reports);
 const r=q.annualFinance;
 assert.equal(r.family,-price||0);assert.equal(r.otherCash,0);assert.equal(r.closingCash,r.openingCash-price);
 assert.equal(p.annualFinance.family,0);validateAnnualFinance(q,w.year);
 const raw=JSON.parse(serializeWorld(w)),old=raw.people.find(x=>x.id===q.id).annualFinance;
 old.otherCash+=old.family;delete old.family;
 const restored=deserializeWorld(JSON.stringify(raw)).people.get(q.id).annualFinance;
 assert.equal(restored.family,0);assert.equal(restored.closingCash,r.closingCash);
 old.family=100;assert.throws(()=>deserializeWorld(JSON.stringify(raw)));
}
let found=false;
for(let seed=1;seed<60&&!found;seed++){
 const {w,p,q}=setup();w.seed=seed;q.money=2000;yearTick(w);
 if(q.annualFinance.family<0){
  found=true;validateAnnualFinance(q,w.year);
  assert.equal(p.annualFinance.family,0);
  deserializeWorld(serializeWorld(w));
 }
}
assert(found);
console.log('Годовые расходы семьи, юбилей, ужин, корм, миграция и баланс OK');
