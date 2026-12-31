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
{
 const {w,p,q,dog,cat,run}=setup();
 const trust=getRel(p,q.id).trust;
 assert.match(run()[0],/корм/);assert.equal(dog.foodGift.donor,q.id);assert(!cat.foodGift);
 assert.deepEqual(run(),[]);assert.equal(q.money,500);assert.equal(getRel(p,q.id).trust,trust+3);
 const next=deserializeWorld(serializeWorld(w));next.year++;const owner=next.people.get(p.id);
 tickCompanions(next,owner);assert.equal(owner.companions[0].hunger,65);
 assert.equal(owner.money,0);assert(!owner.companions[0].foodGift);
}
for(const change of [({p})=>p.money=150,({q})=>q.money=550,({p})=>p.mind={crisis:true},({q})=>q.location='oldtown',({q})=>q.born=2004,({q,p})=>getRel(q,p.id).trust=25]){
 const x=setup();change(x);const news=x.run();assert(!x.cat.foodGift&&!x.dog.foodGift);
 if(x.p.mind?.crisis)assert.match(news[0],/рядом/);
}
console.log('Инициатива родных, выбор питомца, годовой лимит, бюджет и приоритет поддержки OK');
