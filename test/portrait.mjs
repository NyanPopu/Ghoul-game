import assert from 'node:assert/strict';
import {makeWorld,makePerson,worldRng,addRel} from '../src/model.mjs';
import {civilian,known,appeal,reciprocates,portrait,face} from '../src/portrait.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
const w=makeWorld(51);w.year=2020;const rng=worldRng(w);
const count=Array.from({length:20000},()=>civilian(rng)).filter(r=>r!=='human').length;
assert(count>480&&count<720);console.log('Редкие NPC',count,'/20000');
const p=makePerson(w,rng,{born:1980,race:'human',isPlayer:true});w.playerId=p.id;
let positive=0,negative=0;
for(let i=0;i<120;i++){
 const q=makePerson(w,rng,{born:1990,race:'witch'});addRel(q,p,w.year,{trust:25,affection:43});
 Object.assign(p.face,{weight:130,height:160,muscle:10});
 const first=appeal(p,q,w.year);
 assert.equal(appeal(p,q,2006),0);
 if(!reciprocates(p,q,w.year))negative++;
 addRel(q,p,w.year,{trust:50,affection:45});assert(reciprocates(p,q,w.year));
 Object.assign(p.face,{weight:88,height:190,muscle:90});
 if(appeal(p,q,w.year)>first)positive++;
 assert(!known(p,q));
}
assert(positive>50&&positive<115&&negative>0);
const snap=serializeWorld(w),copy=deserializeWorld(snap);
assert.equal(portrait(p,2020),portrait(copy.people.get(p.id),2020));
const raw=JSON.parse(snap);raw.people[0].face.height=-1;assert.throws(()=>deserializeWorld(JSON.stringify(raw)));
delete raw.people[0].face;assert(face(deserializeWorld(JSON.stringify(raw)).people.get(p.id)));
console.log('Вкусы, близость, возраст, старые и повреждённые сохранения OK');
import {introduction} from '../src/portrait.mjs';
const full=introduction(p,w.year);
Object.assign(p.face,{weight:130,height:160,muscle:10});
assert(introduction(p,w.year)<full);assert.equal(introduction(p,1995),0);

import {draw,haircuts,editor} from '../src/portrait.mjs';
import {activity,styleOptions} from '../src/everyday.mjs';
for(const gender of ['m','f']){
 const a=makePerson(w,rng,{gender,born:1994,race:'human',isPlayer:true});
 w.playerId=a.id;a.money=500;a.needs.energy=100;
 const f=a.face;f.beard=2;
 assert.deepEqual(styleOptions(w,'hair'),haircuts(gender));
 assert.equal(new Set(haircuts(gender).map((_,style)=>draw({...f,style},25,60,gender))).size,6);
 assert.notEqual(draw(f,25,60,'m'),draw(f,25,60,'f'));
 assert.equal(portrait(a,2020).includes('data-beard'),gender==='m');
 assert(!portrait(a,2011).includes('data-beard'));
 assert(editor(f,gender).includes(haircuts(gender)[0]));
 activity(w,a,'haircut',haircuts(gender)[3]);
 assert.equal(face(a).style,3);
 const old=serializeWorld(w);portrait(a,2020);assert.equal(serializeWorld(w),old);
 const b=deserializeWorld(old).people.get(a.id);
 assert.equal(portrait(a,2020),portrait(b,2020));
 delete b.face.beard;b.everyday.hair='Косы';assert.equal(face(b).style,2);
}
console.log('Два набора причёсок, борода с 18 лет, салон и загрузка OK');