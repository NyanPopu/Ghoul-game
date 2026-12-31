import assert from 'node:assert/strict';
import {makeWorld,worldRng,makePerson} from '../src/model.mjs';
import {careerAction} from '../src/careers.mjs';
import {buyCompanion,petAction,reclaimBlock} from '../src/companions.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
function setup(){
 const w=makeWorld(74);w.year=2025;
 const p=makePerson(w,worldRng(w),{race:'human',born:1990,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=100000;p.needs.energy=100;
 return {w,p};
}
for(const job of ['job_med_Хирург','job_film_Режиссёр'])for(const i of [0,1])for(const j of [0,1]){
 const {w,p}=setup();p.job=job;careerAction(w,p,'project'+i);careerAction(w,p,'project'+j);
 assert.equal(p.needs.energy,88);
 const v=deserializeWorld(serializeWorld(w)),q=v.people.get(p.id);
 v.year++;const axis=j?'people':'academic',before=q.rep[axis];careerAction(v,q,'project'+j);assert.equal(q.rep[axis],before+12);
 v.year++;careerAction(v,q,'project0');assert.equal(q.needs.energy,76);
 q.life.work.project.finished=w.year;assert.throws(()=>deserializeWorld(serializeWorld(v)),/проект/);
}
const {w,p}=setup();buyCompanion(w,p,'dog');const c=p.companions[0];
petAction(w,p,c.id,'stock-food');assert(c.foodGift);petAction(w,p,c.id,'shelter');
const snap=serializeWorld(w);
w.year+=3;assert(reclaimBlock(w,p,c));w.year--;
c.born=w.year-c.lifeSpan;assert(reclaimBlock(w,p,c));c.born=w.year-2;
for(let i=0;i<8;i++)buyCompanion(w,p,'cat');
assert.match(reclaimBlock(w,p,c),/восемь/);
const v=deserializeWorld(snap),q=v.people.get(p.id);v.year+=2;
const pet=q.companions[0];v.playerId=null;assert(reclaimBlock(v,q,pet));v.playerId=q.id;
petAction(v,q,c.id,'reclaim');const after=serializeWorld(v);
petAction(v,q,c.id,'reclaim');assert.equal(serializeWorld(v),after);
assert.equal(pet.status,'home');assert(!pet.foodGift);assert.deepEqual(pet.owners,c.owners);
assert.equal(q.pets.length,1);assert.equal(deserializeWorld(after).people.get(q.id).companions[0].id,c.id);
console.log('Восемь путей проектов, срок приюта, возраст, лимит, опекун, история, импорт OK');
