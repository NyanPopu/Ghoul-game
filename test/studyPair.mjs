import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng,addRel,getRel} from '../src/model.mjs';
import {studyPair,studyAction,schoolInfo} from '../src/life.mjs';
import {switchHero} from '../src/family.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
const w=makeWorld(127),r=worldRng(w);
const parent=makePerson(w,r,{born:w.year-40,race:'human',region:'northwood'});
function pupil(age){
 const a=spawnChild(w,r,parent,null,{born:w.year-age,region:'northwood'});
 a.school='town_school';a.needs.energy=80;return a;
}
const p=pupil(12),third=pupil(11),q=pupil(10);
p.isPlayer=true;w.playerId=p.id;
addRel(p,q,w.year,{});addRel(q,p,w.year,{});
getRel(p,q.id).trust=40;getRel(q,p.id).affection=40;
const snap=serializeWorld(w);
for(const patch of [{location:'oldtown'},{school:null},{died:w.year},{born:w.year-16},{jailedUntil:w.year+1},{rels:[]},{needs:{energy:11}}]){
 const x=deserializeWorld(snap),a=x.people.get(p.id),b=x.people.get(q.id);
 Object.assign(b,patch);const initial=JSON.stringify([a,b]);
 studyPair(x,a,b.id);assert.equal(JSON.stringify([a,b]),initial);
}
studyPair(w,p,999999);studyPair(w,p,p.id);
studyPair(w,p,q.id);
assert.equal(getRel(p,q.id).trust,50);assert.equal(getRel(q,p.id).affection,54);
assert.equal(third.needs.energy,80);
assert(switchHero(w,q.id));studyPair(w,p,third.id);studyAction(w,q,'prepare');
const x=deserializeWorld(serializeWorld(w));
studyAction(x,x.people.get(q.id),'classmate');
for(const a of [p,q]){
 const b=x.people.get(a.id);assert.equal(b.needs.energy,68);assert.equal(schoolInfo(b).grade,66);
}
assert.equal(x.nextId,w.nextId);
console.log('Выбор ученика, лимит обоих, смена героя и импорт OK');
