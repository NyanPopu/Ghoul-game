import assert from 'node:assert/strict';
import { addRel, makePerson, makeWorld, spawnChild, worldRng } from '../src/model.mjs';
import { switchHero } from '../src/family.mjs';
import { nature } from '../src/lineage.mjs';
import { shrineTeachingPanel, teachAtShrine } from '../src/shrineTeaching.mjs';
import { deserializeWorld, serializeWorld } from '../src/save.mjs';

const world = makeWorld(29);
world.year = 1820;
const rng = worldRng(world);
const mentor = makePerson(world,rng,{born:1780,race:'kitsune',region:'oldtown',isPlayer:true});
const pupil = spawnChild(world,rng,mentor,null,{born:1800,forceRace:'human'});
const newPupil = makePerson(world,rng,{born:1802,race:'witch',region:'oldtown'});
world.playerId = mentor.id;
mentor.money = 1000;
mentor.needs.energy = 80;
mentor.gauges.wisdom = 55;
mentor.stats.influence = 30;
pupil.stats.selfControl = 50;
pupil.stats.stability = 50;
for (const student of [pupil,newPupil]) {
  student.needs.energy = 80;
  addRel(mentor,student,world.year,{trust:40});
  addRel(student,mentor,world.year,{trust:40});
}
nature(mentor).shrine = 2;
assert.equal(nature(deserializeWorld(serializeWorld(world)).people.get(mentor.id)).shrineTeaching,undefined);
assert.match(teachAtShrine(world,mentor,pupil.id),/Урок у святилища/);
assert.equal(mentor.money,880);
assert.equal(mentor.needs.energy,68);
assert.equal(pupil.needs.energy,76);
assert.equal(pupil.stats.selfControl,54);
assert.equal(pupil.stats.stability,53);
assert.match(teachAtShrine(world,mentor,newPupil.id),/уже проведён/);
world.year++;
pupil.location = 'northwood';
assert.match(teachAtShrine(world,mentor,pupil.id),/недоступен/);
pupil.location = 'oldtown';
mentor.location = 'northwood';
assert.match(teachAtShrine(world,mentor,pupil.id),/вернуться/);
mentor.location = 'oldtown';
teachAtShrine(world,mentor,pupil.id);
world.year++;
assert.match(teachAtShrine(world,mentor,pupil.id),/Обучение завершено/);
assert.equal(mentor.stats.influence,35);
const copy = deserializeWorld(serializeWorld(world));
assert.deepEqual(nature(copy.people.get(mentor.id)).shrineTeaching.pupils[0].years,[1820,1821,1822]);
assert.match(shrineTeachingPanel(copy,copy.people.get(mentor.id),text=>text),/3\/3/);
assert(switchHero(copy,pupil.id));
assert.equal(copy.year,1822);
assert.equal(copy.people.get(pupil.id).stats.selfControl,62);
assert(switchHero(copy,mentor.id));
assert.equal(nature(copy.people.get(mentor.id)).shrineTeaching.pupils[0].id,pupil.id);

world.year++;
pupil.died = 1822;
assert.match(teachAtShrine(world,mentor,pupil.id),/недоступен/);
assert.match(teachAtShrine(world,mentor,newPupil.id),/Урок у святилища/);
assert.doesNotThrow(()=>deserializeWorld(serializeWorld(world)));
const bad = JSON.parse(serializeWorld(world));
bad.people.find(person=>person.id===mentor.id).nature.shrineTeaching.pupils[0].id = 9999;
assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/уроках святилища/);
console.log('Святилище: ученик, затраты, годовой лимит, переезд, завершение и сохранение OK');

import {lightLantern,spendLight,lanternPanel,tickLanterns} from '../src/shrineLantern.mjs';
import {getRel} from '../src/model.mjs';
import {killPerson,yearTick} from '../src/sim.mjs';
import {cast} from '../src/powers.mjs';
import {diary,publicIdentityText} from '../src/journal.mjs';
import {archivePanel,recordVolume} from '../src/lichArchive.mjs';
import {relocateWithWarning} from '../src/bansheeWarning.mjs';
const reload=w=>deserializeWorld(serializeWorld(w));
const fixture=(tails=9)=>{
 const w=makeWorld(29);w.year=1820;
 const r=worldRng(w);
 const p=makePerson(w,r,{isPlayer:true,born:1720,race:'kitsune',region:'oldtown'});
 const q=spawnChild(w,r,p,null,{born:1780,forceRace:'human'});
 const child=spawnChild(w,r,q,null,{born:1814,forceRace:'human'});
 w.playerId=p.id;p.money=1000;p.needs.energy=80;p.stats.stability=45;
 p.rank=3;p.gauges.tails=tails;p.gauges.wisdom=55;p.gauges.spirit=75;nature(p).shrine=2;
 q.needs.energy=80;q.stats.stability=40;child.stats.stability=30;child.needs.mood=60;
 getRel(q,p.id).trust=55;
 for(let i=0;i<3;i++){
   if(i)w.year++;
   const old=serializeWorld(w);lightLantern(w,p,w.year,q.id,r);assert(serializeWorld(w)===old);
   assert.match(teachAtShrine(w,p,q.id),/Урок у святилища/);
 }
 return {w,p,q,child,r};
};
for(const [tails,count] of [[5,1],[7,2],[9,3]]){
 const {w,p,q,r,child}=fixture(tails);
 const light=()=>lightLantern(w,p,w.year,q.id,r);
 p.gauges.spirit=29;light();assert(!q.nature.lantern);p.gauges.spirit=75;
 q.location='northwood';light();assert.equal(p.gauges.spirit,75);q.location=p.location;
 const money=p.money,lessons=structuredClone(p.nature.shrineTeaching);
 assert.match(light(),/Огонь запечатан/);assert.equal(p.gauges.spirit,45);
 assert.equal(p.stats.stability,59);assert.equal(p.money,money);
 assert(!cast(w,p,'spiritFire',r).ok);
 assert.deepEqual(p.nature.shrineTeaching,lessons);
 assert(!q.nature.lantern.arrival);
 assert.equal(q.nature.lantern.graduation,1822);
 const sealed=serializeWorld(w);light();tickLanterns(w,[]);assert(serializeWorld(w)===sealed);
 const x=reload(reload(w)),recipient=x.people.get(q.id);
 x.year++;const val=recipient.stats.stability;tickLanterns(x,[]);
 assert.equal(recipient.stats.stability,val+5);
 const before=serializeWorld(x);
 tickLanterns(x,[]);lanternPanel(x,recipient);assert(serializeWorld(x)===before);
 assert(switchHero(x,q.id));const other=x.people.get(child.id);
 const trust=getRel(other,q.id).trust,trust2=getRel(recipient,other.id).trust;
 const powers=()=>recipient.nature.lantern.uses.length;
 assert.equal(powers(),0);
 spendLight(x,recipient,x.year,'home');spendLight(x,recipient,x.year,'share',600);
 spendLight(x,recipient,x.year-1,'share',other.id);assert.equal(powers(),0);
 spendLight(x,recipient,x.year,'share',other.id);assert.equal(powers(),1);
 assert.equal(other.stats.stability,40);assert.equal(other.needs.mood,72);
 assert.equal(getRel(other,q.id).trust,Math.min(100,trust+4));assert.equal(getRel(recipient,other.id).trust,Math.min(100,trust2+4));
 const paid=serializeWorld(x);spendLight(x,recipient,x.year,'share',other.id);assert(serializeWorld(x)===paid);
 relocateWithWarning(recipient,'northwood');x.year++;
 recipient.jailedUntil=x.year+1;spendLight(x,recipient,x.year,'home');assert.equal(powers(),1);recipient.jailedUntil=null;
 const funds=recipient.money;spendLight(x,recipient,x.year,'home');assert.equal(powers(),Math.min(count,2));
 assert.equal(recipient.money,funds);assert.equal(recipient.location,count===1?'northwood':'oldtown');
 x.year++;spendLight(x,recipient,x.year,'share',other.id);assert.equal(powers(),count);
 x.year++;spendLight(x,recipient,x.year,'share',other.id);assert.equal(powers(),count);
 const restored=reload(x);assert.equal(restored.people.get(q.id).nature.lantern.uses.length,count);
 assert(switchHero(restored,p.id));const caster=restored.people.get(p.id);
 const old=serializeWorld(restored);
 lightLantern(restored,caster,restored.year,q.id,worldRng(restored));assert(serializeWorld(restored)===old);
 for(const patch of [{teacher:q.id},{graduation:1777},{lit:1820},{tails:11},{uses:[{year:1822,target:child.id}]},
    {uses:[{year:1823,target:child.id},{year:1823,origin:'northwood'}]},{arrival:'lost'}]){
   const bad=JSON.parse(old);Object.assign(bad.people.find(t=>t.id===q.id).nature.lantern,patch);
   assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/фонаре/);
 }
}
for(const dead of ['teacher','student']){
 const {w,p,q,r}=fixture();
 lightLantern(w,p,w.year,q.id,r);
 if(dead==='teacher'){killPerson(w,r,p,'Проверка');assert(switchHero(w,q.id));}
 else killPerson(w,r,q,'Проверка');
 const x=reload(reload(w));assert.equal(x.year,1822);assert.equal(x.nextId,w.nextId);
 const early=structuredClone(x.history);
 yearTick(x);
 assert.deepEqual(x.history.slice(0,early.length),early);
 assert.equal(x.people.get(q.id).nature.lantern.arrival,dead==='teacher'?'given':'lost');
 const after=reload(x);tickLanterns(after,[]);yearTick(after);
 assert.equal(after.history.filter(h=>h.title==='Огни возвращения').length,1);
}
{
 const w=makeWorld(30);w.year=1899;
 const p=makePerson(w,worldRng(w),{isPlayer:true,race:'lich',born:1700,region:'oldtown'});w.playerId=p.id;
 const text='Урок у святилища · наставник ЗакрытоеИмя Рода. Обучение завершено.';
 p.bio.push({year:w.year,text});recordVolume(w,p);
 const old=serializeWorld(w);
 assert.doesNotMatch(diary(w,p)+archivePanel(w,p,String)+publicIdentityText('1899: '+text),/ЗакрытоеИмя/);
 assert.equal(p.bio.at(-1).text,text);assert(serializeWorld(w)===old);
}
console.log('Фонарь · три урока, смерть, перенос, цены, огни, переезд, родство и закрытые имена OK');

import {divert,decoyPanel,decoyOptions} from '../src/decoy.mjs';
import {yearlyNature} from '../src/lineage.mjs';
function snow(success=true,tails=1){
 const w=makeWorld(29);w.year=2020;
 const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,race:'kitsune',born:1970,region:'oldtown'});
 const q=spawnChild(w,r,p,null,{born:2000,forceRace:'human',region:'oldtown'});
 const a=spawnChild(w,r,p,null,{born:1990,forceRace:'kitsune',region:'oldtown'});
 w.playerId=p.id;
 for(const x of [a,p]){
  x.rank=3;x.gauges.spirit=90;x.gauges.tails=tails;x.stats.suspicion=60;
  assert(cast(w,x,'illusionK',{chance:()=>success}).ok);
 }
 q.stats.suspicion=30;getRel(q,p.id).trust=64;getRel(q,p.id).grudge=5;
 addRel(q,a,w.year,{trust:60});addRel(a,q,w.year,{trust:60});
 return {w,p,q,a};
}
{
 const {w,p,q}=snow(false);
 assert.equal(p.stats.suspicion,69);assert(!p.nature.masks);
 const clean=serializeWorld(w);divert(w,p,w.year,2021,q.id,'snow');
 assert.doesNotMatch(decoyPanel(w,p),/data-decoy=/);assert.equal(serializeWorld(w),clean);
}
for(const [way,grudge,trust] of [['snow',0,64],['turn',0,70],['turn',50,60]]){
 const {w,p,q,a}=snow();
 getRel(q,p.id).grudge=grudge;p.name='ИсчезнувшееИмя';
 const old=serializeWorld(w);
 assert.match(decoyOptions(w,p,q.id),/Увести погоню/);
 for(const args of [[2019,2021,q.id,way],[2020,2022,q.id,way],[2020,2021,q.id,'no'],[2020,2021,p.id,way]])divert(w,p,...args);
 assert.equal(serializeWorld(w),old);
 const doIt=()=>divert(w,p,w.year,2021,q.id,way);
 q.location='northwood';doIt();q.location='oldtown';
 p.stats.suspicion=94;divert(w,p,w.year,2021,q.id,'turn');p.stats.suspicion=55;
 assert.equal(serializeWorld(w),old);
 doIt();assert.equal(p.nature.masks,2020);assert.equal(p.gauges.spirit,70);
 assert.equal(p.stats.suspicion,way==='turn'?62:55);assert.equal(q.stats.suspicion,way==='turn'?18:25);
 assert.equal(getRel(q,p.id).trust,trust);assert(!getRel(q,p.id).confided);
 assert.equal(w.history.filter(e=>e.decoy).length,1);
 const now=serializeWorld(w);doIt();assert.equal(serializeWorld(w),now);
 assert(switchHero(w,a.id));
 const y=reload(reload(w)),h=y.people.get(a.id),k=y.people.get(p.id);
 assert.equal(y.year,2020);assert.equal(y.nextId,w.nextId);
 assert.doesNotMatch(decoyPanel(y,k)+JSON.stringify(y.history.filter(e=>e.decoy)),/ИсчезнувшееИмя|кицунэ/i);
 assert.equal(decoyOptions(y,h,q.id),'');divert(y,h,2020,2021,q.id,'snow');assert.equal(h.nature.masks,2021);
 const pre=k.stats.suspicion,preOther=h.stats.suspicion;
 y.year++;yearlyNature(y,k);yearlyNature(y,h);
 assert.equal(k.stats.suspicion,pre);assert.equal(h.stats.suspicion,preOther-5);
 for(const patch of [{year:2021},{target:p.id},{until:2018},{help:90},{trust:50},{way:'fake'}]){
   const bad=JSON.parse(now);
   Object.assign(bad.people.find(t=>t.id===p.id).nature.decoys[0],patch);
   assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/втором силуэте/);
 }
}
{
 const {w,p,q}=snow(true,9);
 assert.equal(p.nature.masks,2024);divert(w,p,w.year,2024,q.id,'snow');
 assert.equal(p.nature.masks,2023);divert(w,p,w.year,2023,q.id,'turn');
 assert.equal(p.nature.masks,2023);w.year++;yearlyNature(w,p);
 assert.equal(p.stats.suspicion,35);divert(w,p,w.year,2023,q.id,'turn');
 assert.equal(p.nature.masks,2022);assert.equal(reload(w).people.get(p.id).nature.decoys.length,2);
}
console.log('Второй силуэт · провал, два пути, обида, год защиты, другой герой и единый лимит OK');