import assert from 'node:assert/strict';
import {makeWorld,makePerson,worldRng,addRel,getRel} from '../src/model.mjs';
import {studyPair} from '../src/life.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
import {tickFamilyEvents} from '../src/familyEvents.mjs';
import {yearTick} from '../src/sim.mjs';
const w=makeWorld(29);w.year=2020;
const pupil=isPlayer=>makePerson(w,worldRng(w),{born:2008,race:'human',region:'northwood',isPlayer});
const p=pupil(true),q=pupil(false);w.playerId=p.id;
p.school=q.school='town_school';p.needs.energy=q.needs.energy=80;
for(const [a,b] of [[p,q],[q,p]]){
 addRel(a,b,w.year,{});Object.assign(getRel(a,b.id),{type:'acquaintance',trust:35,affection:47});
}
studyPair(w,p,q.id);
const snap=serializeWorld(w);
for(const patch of [{peer:p.id},{peer:3333},{year:2019},{school:'invalid'}]){
 const bad=JSON.parse(snap);Object.assign(bad.people.find(a=>a.id===p.id).life.pair,patch);
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)));
}
for(const mode of ['apart','split','same','dead','enemy','lost','sim']){
 const x=deserializeWorld(snap),a=x.people.get(p.id),b=x.people.get(q.id);
 if(mode==='apart')b.location='oldtown';
 if(mode==='split')b.school=null;
 if(mode==='dead')b.died=x.year;
 if(mode==='enemy')getRel(b,a.id).type='enemy';
 if(mode==='lost')getRel(a,b.id).met=false;
 if(mode==='sim')yearTick(x);else{x.year++;tickFamilyEvents(x,[]);}
 tickFamilyEvents(x,[]);
 assert(!a.life.pair&&!b.life.pair);
 const rows=x.history.filter(h=>h.title==='Год после совместного занятия');
 assert.equal(rows.length,['dead','enemy','lost'].includes(mode)?0:1,mode);
 if(mode==='apart')assert.match(rows[0].text,/Письмо/);
 if(mode==='split')assert.match(rows[0].text,/Пути/);
 if(mode==='same'){
  assert.equal(getRel(a,b.id).type,'friend');assert.equal(getRel(b,a.id).type,'friend');
  assert.equal(getRel(a,b.id).trust,50);
  deserializeWorld(serializeWorld(x));
 }
}
console.log('Год спустя, дружба, переезд, выпуск, утрата, ID и полный год OK');
