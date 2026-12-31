import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng,addRel} from '../src/model.mjs';
import {yearTick} from '../src/sim.mjs';
import {switchHero} from '../src/family.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
import {mindAction,tickMind,mindPanel} from '../src/mind.mjs';
import {medicalAction,tickMedicine,medicinePanel} from '../src/medicine.mjs';
function setup(seed=39,year=2020){
 const w=makeWorld(seed);w.year=year;
 const p=makePerson(w,worldRng(w),{race:'witch',born:year-50,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=100000;p.stats.health=100;
 return {w,p};
}
for(const kind of ['bipolar','depression','psychosis','panic','anxiety','ocd']){
 const {w,p}=setup();
 p.mind={kind,phase:kind==='bipolar'?'low':'active',since:2019,severity:92,years:0,streak:0,crisis:true};
 const act=k=>mindAction(w,p,k);
 p.money=0;act('urgent');assert(!p.mind.crisis);act('visit');act('care');assert.equal(p.mind.years,0);
 p.money=5000;act('care');act('care');assert.equal(p.money,4780);assert.equal(p.mind.years,1);
 for(let i=0;i<8;i++){
  act('support');w.year++;tickMind(w,p);const old=JSON.stringify(p.mind);tickMind(w,p);assert.equal(JSON.stringify(p.mind),old);act('care');
 }
 assert.equal(p.mind.kind,kind);assert.equal(p.mind.streak,9);
 assert.deepEqual(deserializeWorld(serializeWorld(w)).people.get(p.id).mind,p.mind);
 p.mind.care=w.year+1;assert.throws(()=>deserializeWorld(serializeWorld(w)),/психического/);
}
{
 const {w,p}=setup();assert(!deserializeWorld(serializeWorld(w)).people.get(p.id).medicine);
 p.medicine={cases:[{id:'hiv',since:2019,burden:12},{id:'syphilis',since:2019,burden:13}]};
 assert(!medicinePanel(w,p).includes('ВИЧ'));medicalAction(w,p,'med-screen');assert(medicinePanel(w,p).includes('ВИЧ'));
 medicalAction(w,p,'med-treat-syphilis');medicalAction(w,p,'med-treat-hiv');medicalAction(w,p,'med-treat-hiv');
 assert.equal(p.money,99330);assert.equal(p.medicine.cases.length,1);w.year++;tickMedicine(w,p);
 assert.equal(p.medicine.cases[0].burden,0);assert.equal(p.medicine.cases[0].id,'hiv');
 assert.doesNotThrow(()=>deserializeWorld(serializeWorld(w)));
 p.medicine.cases.push({...p.medicine.cases[0]});assert.throws(()=>deserializeWorld(serializeWorld(w)),/медицинская/);
}
{
 const {w,p}=setup(2,1750);p.medicine={cases:[{id:'syphilis',since:1740,burden:60}]};
 medicalAction(w,p,'med-screen');medicalAction(w,p,'med-treat-syphilis');assert.equal(p.medicine.cases.length,1);
 assert(!medicinePanel(w,p).includes('Сифилис'));p.medicine.cases[0].id='hiv';assert.throws(()=>deserializeWorld(serializeWorld(w)));
}
let died=false,infected=false;
for(let seed=1;seed<100;seed++){
 const {w,p}=setup(seed);const child=spawnChild(w,worldRng(w),p,null,{born:1995});
 p.medicine={cases:[{id:'cancer',since:2012,diagnosed:2013,burden:95}]};
 w.wills[String(p.id)]=child.id;yearTick(w);
 if(p.died){assert.match(p.deathCause,/Рак лёгкого/);assert(switchHero(w,child.id));assert.equal(w.year,2021);
 assert.equal(deserializeWorld(serializeWorld(w)).playerId,child.id);died=true;break;}
}
assert(died);
for(let seed=1;seed<100;seed++){
 const {w,p}=setup(seed);const q=makePerson(w,worldRng(w),{born:2004,race:'human',region:p.location});
 addRel(p,q,w.year,{});addRel(q,p,w.year,{});p.rels.find(r=>r.with===q.id).type=q.rels.find(r=>r.with===p.id).type='partner';
 q.medicine={cases:[{id:'syphilis',since:2019,burden:20}]};
 medicalAction(w,p,'med-contact');assert(!p.medicine.contact);q.born=1990;
 medicalAction(w,p,'med-contact');assert.equal(q.medicine.contact,2020);
 const snapshot=JSON.stringify(p.medicine);medicalAction(w,p,'med-contact');assert.equal(JSON.stringify(p.medicine),snapshot);
 if(p.medicine.cases.length){infected=true;break;}
}
assert(infected);console.log('Психическое здоровье, кризис, ИППП, возраст, эпохи, хроническое течение, смерть и наследование OK');
