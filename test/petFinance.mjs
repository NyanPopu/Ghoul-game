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
import {openAnnualFinance,closeAnnualFinance,recordFamilyExpense} from '../src/annualFinance.mjs';
for(const vet of [false,true]){
 const {w,p,q,dog}=setup();q.money=1000;
 if(vet)dog.health=25;
 const reports=openAnnualFinance(w);w.year++;
 tickFamilyEvents(w,[p,q],{next:()=>0,chance:()=>true,pick:x=>x[0]},(id,cost,kind)=>recordFamilyExpense(reports.get(id),cost,kind));
 closeAnnualFinance(w,reports);
 const expected=vet?360:120;
 const report=q.annualFinance;
 assert.equal(report.family,-expected);
 assert.equal(report[vet?'familyVet':'familyFood'],expected);
 assert.equal(report.otherCash,0);assert.equal(q.money,1000-expected);
 const snap=serializeWorld(w);assert.deepEqual(deserializeWorld(snap).people.get(q.id).annualFinance,report);
 const bad=JSON.parse(snap);bad.people.find(o=>o.id===q.id).annualFinance.familyVet=expected+1;
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/финансовый отчёт/);
}
console.log('Корм и ветеринар в отчёте, сверка баланса и проверка импорта OK');
import {yearTick} from '../src/sim.mjs';
let observed=false;
for(let seed=1;seed<=100&&!observed;seed++){
 const {w,p,q,dog}=setup();w.seed=seed;
 dog.health=28;q.money=100000;
 yearTick(w);
 if(!q.annualFinance?.familyVet)continue;
 assert.equal(q.annualFinance.familyVet,360);
 assert(q.annualFinance.family<=-360);
 assert.equal(dog.vetYear,w.year);
 deserializeWorld(serializeWorld(w));
 observed=true;
}
assert(observed,'Ожидался ветеринарный визит при обычном годовом переходе');
