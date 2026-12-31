import assert from 'node:assert/strict';
import { makePerson, makeWorld, spawnChild, worldRng } from '../src/model.mjs';
import { useVolume } from '../src/lichArchive.mjs';
import { cast } from '../src/powers.mjs';
import { deserializeWorld, serializeWorld } from '../src/save.mjs';
import { killPerson } from '../src/sim.mjs';

const w = makeWorld(29);
w.year = 1820;
const rng = worldRng(w);
const lich = makePerson(w,rng,{born:1780,race:'lich',region:'oldtown',isPlayer:true});
const heir = spawnChild(w,rng,lich,null,{born:1802,forceRace:'human'});
w.playerId = lich.id;
lich.rank = 2;
lich.gauges.anchor = 20;
lich.gauges.necroPower = 100;
lich.needs.energy = 80;
assert.equal(deserializeWorld(serializeWorld(w)).people.get(lich.id).nature.memoryVolumes,undefined);
assert(cast(w,lich,'soulStore',rng).ok);
const first = lich.nature.memoryVolumes[0];
assert.equal(first.authorId,lich.id);
assert.equal(first.year,1820);
assert(first.fragment.length>0);
assert.match(useVolume(w,lich,first.id,'family'),/наследства/);
assert.match(useVolume(w,lich,first.id,'restore'),/защищён/);
w.year += 10;
lich.gauges.necroPower = 100;
assert(cast(w,lich,'soulStore',rng).ok);
const second = lich.nature.memoryVolumes[1];
assert.match(useVolume(w,lich,second.id,'restore'),/Прочность \+35/);
assert.equal(lich.gauges.anchor,55);
assert.equal(lich.needs.energy,70);
assert.match(useVolume(w,lich,second.id,'restore'),/уже отдано/);
assert.match(useVolume(w,lich,first.id,'family'),/личную/);
assert.match(useVolume(w,lich,first.id,'restore'),/в этом году/);
useVolume(w,lich,first.id,'family');
lich.gauges.anchor = 0;
const copy = deserializeWorld(serializeWorld(w));
const hero = copy.people.get(lich.id);
copy.wills[hero.id] = heir.id;
killPerson(copy,worldRng(copy),hero,'Якорь жизни разрушен');
assert.deepEqual(hero.nature.memoryVolumes.map(x=>x.id),[second.id]);
const family = copy.people.get(heir.id);
assert.deepEqual(family.nature.memoryVolumes.map(x=>x.id),[first.id]);
assert.match(useVolume(copy,family,first.id,'restore'),/чтения/);
assert.doesNotThrow(()=>deserializeWorld(serializeWorld(copy)));
const bad = JSON.parse(serializeWorld(copy));
bad.people.find(person=>person.id===heir.id).nature.memoryVolumes[0].id = hero.id;
assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/архиве воспоминаний/);
console.log('Архив лича: происхождение, восстановление якоря, лимит, наследование, сохранение и уникальные ID OK');

import {archivePanel} from '../src/lichArchive.mjs';
import {annotate} from '../src/margins.mjs';
import {getRel} from '../src/model.mjs';
import {switchHero} from '../src/family.mjs';
const reload=w=>deserializeWorld(serializeWorld(w));
const f=(w,id)=>w.people.get(id);
for(const first of ['place','voice']){
 let x=makeWorld(61);x.year=2020;
 const r=worldRng(x);
 const a=makePerson(x,r,{born:1800,isPlayer:true,race:'lich',region:'oldtown'});
 a.name='СкрытыйАвтор';x.playerId=a.id;a.rank=2;a.gauges.necroPower=100;
 const b=spawnChild(x,r,a,null,{born:1965,forceRace:'human'});
 const c=spawnChild(x,r,b,null,{born:1988,forceRace:'human'});
 const d=spawnChild(x,r,c,null,{born:2004,forceRace:'human'});
 for(const p of [b,c,d]){p.needs.energy=80;p.stats.stability=40;p.needs.mood=40;p.stats.intelligence=50;}
 for(const [u,v] of [[b,c],[c,d]]){getRel(u,v.id).trust=55;getRel(v,u.id).trust=55;}
 a.bio.push({year:x.year,text:'Урок у святилища · наставник ПрошлоеИмя. Обучение завершено.'});
 assert(cast(x,a,'soulStore',r).ok);
 const v=a.nature.memoryVolumes[0];
 useVolume(x,a,v.id,'family');const original=structuredClone(v);
 annotate(x,a,v.id,x.year,first,b.id);assert(!v.margins);
 x.wills[a.id]=b.id;killPerson(x,r,a,'Якорь');assert(switchHero(x,b.id));x=reload(x);
 const reader=x.people.get(b.id),other=x.people.get(c.id);
 assert.doesNotMatch(archivePanel(x,reader,String),/СкрытыйАвтор|ПрошлоеИмя/);
 const owned=reader.nature.memoryVolumes[0];
 assert.deepEqual(owned,original);
 reader.location='northwood';annotate(x,reader,v.id,x.year,'place');assert(!owned.margins);
 reader.location='oldtown';reader.needs.energy=7;annotate(x,reader,v.id,x.year,first,c.id);assert(!owned.margins);
 reader.needs.energy=80;
 getRel(other,b.id).trust=39;annotate(x,reader,v.id,x.year,'voice',c.id);assert(!owned.margins);
 getRel(other,b.id).trust=55;
 const old=serializeWorld(x),priorIntellect=reader.stats.intelligence;
 for(const key of ['invalid','voice'])annotate(x,reader,v.id,x.year,key,a.id);
 annotate(x,reader,v.id,x.year-1,first,c.id);annotate(x,other,v.id,x.year,first,b.id);
 assert(old===serializeWorld(x));
 annotate(x,reader,v.id,x.year,first,c.id);assert.equal(reader.needs.energy,72);
 if(first==='voice'){assert.equal(getRel(other,b.id).trust,61);assert.equal(other.needs.energy,76);}
 else assert.equal(reader.stats.intelligence,priorIntellect+5);
 assert.equal(owned.margins.length,1);const before=structuredClone(owned.margins[0]);
 const paid=serializeWorld(x);annotate(x,reader,v.id,x.year,first,c.id);archivePanel(x,reader,String);
 assert(serializeWorld(x)===paid);
 const second=first==='voice'?'place':'voice';x.year++;
 annotate(x,reader,v.id,x.year,second,c.id);assert.equal(owned.margins.length,1);
 x.wills[b.id]=c.id;killPerson(x,worldRng(x),reader,'Проверка');
 assert(switchHero(x,c.id));const y=reload(reload(x));
 assert.equal(x.year,y.year);assert.equal(x.nextId,y.nextId);
 const fin=f(y,c.id),listener=f(y,d.id),volume=fin.nature.memoryVolumes[0];
 assert.equal(volume.fragment,original.fragment);assert.equal(volume.id,original.id);
 assert.deepEqual(volume.margins,[before]);
 const past=structuredClone(y.history);
 const region=y.regions.find(r=>r.id===original.region),danger=region.danger,academic=fin.rep.academic;
 annotate(y,fin,v.id,y.year,first,d.id);assert.equal(volume.margins.length,1);
 annotate(y,fin,v.id,y.year,second,d.id);assert.equal(volume.margins.length,2);
 assert.deepEqual(volume.margins[0],before);assert.deepEqual(y.history.slice(0,past.length),past);
 if(second==='voice'){
   assert.equal(fin.stats.stability,50);assert.equal(listener.stats.stability,50);
   assert.equal(listener.needs.mood,52);assert.equal(listener.needs.energy,76);
 }else{
   assert.equal(region.danger,Math.max(0,danger-10));assert.equal(fin.rep.academic,academic+8);
 }
 const done=serializeWorld(y);annotate(y,fin,v.id,y.year,second,d.id);
 assert(serializeWorld(y)===done);
 for(const patch of [{reader:c.id},{kind:second},{reader:a.id},{year:2000},{region:'missing'},{kind:'voice',listener:99999}]){
    const bad=JSON.parse(done);Object.assign(bad.people.find(p=>p.id===c.id).nature.memoryVolumes[0].margins[0],patch);
    assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/полях/);
 }
 y.year++;y.wills[c.id]=d.id;killPerson(y,worldRng(y),fin,'Проверка');assert(switchHero(y,d.id));
 const z=reload(y),next=f(z,d.id),saved=serializeWorld(z);
 assert.deepEqual(next.nature.memoryVolumes[0],volume);
 assert.doesNotMatch(archivePanel(z,next,String),/data-annotate|СкрытыйАвтор|ПрошлоеИмя/);
 annotate(z,next,v.id,z.year,'place');assert(serializeWorld(z)===saved);
 assert.equal(z.history.filter(h=>h.title==='Два почерка · том №'+v.id).length,2);
}
console.log('Два почерка · обе последовательности, четыре поколения, одна развязка, сохранение оригинала OK');

import {tickRace} from '../src/sim.mjs';
import {recoverLine,linePanel,lineDate} from '../src/lostLine.mjs';
function faded(){
 const w=makeWorld(61);w.year=2020;
 const r=worldRng(w);
 const a=makePerson(w,r,{isPlayer:true,born:1790,race:'lich',region:'oldtown'});
 a.name='СкрытыйАвтор';w.playerId=a.id;a.rank=2;a.gauges.necroPower=100;
 const b=spawnChild(w,r,a,null,{born:1950,forceRace:'human',region:'oldtown'});
 const c=spawnChild(w,r,b,null,{born:1980,forceRace:'lich',region:'oldtown'});
 const d=spawnChild(w,r,c,null,{born:2000,forceRace:'human',region:'oldtown'});
 const twin=spawnChild(w,r,c,null,{born:2001,forceRace:'human',region:'oldtown'});
 for(const p of [b,c,d,twin]){p.needs.energy=80;p.stats.health=100;p.money=100000;p.stats.intelligence=51;}
 d.name=twin.name='Мира';getRel(d,c.id).trust=65;
 a.bio.push({year:w.year,text:'Урок у святилища · наставник ПрошлоеИмя. Обучение завершено.'});
 cast(w,a,'soulStore',r);const v=a.nature.memoryVolumes[0];
 useVolume(w,a,v.id,'family');
 w.wills[a.id]=b.id;killPerson(w,r,a,'Якорь');switchHero(w,b.id);
 annotate(w,b,v.id,w.year,'place');
 w.year++;w.wills[b.id]=c.id;killPerson(w,r,b,'Якорь');switchHero(w,c.id);
 annotate(w,c,v.id,w.year,'voice',d.id);
 c.stats.intelligence=51;c.gauges.mind=10;c.gauges.anchor=99;
 c.memories.push('забыл(а) важное воспоминание');
 assert.equal(v.margins.length,2);
 assert(!lineDate(reload(w),c));
 w.year++;
 return {w,c,d,v,twin};
}
function forceLoss(w,c){tickRace(w,{range:()=>0,chance:()=>true},c);}
for(const way of ['place','voice']){
 const {w,c,d,v,twin}=faded();
 c.stats.intelligence=way==='place'?2:51;
 const old=c.stats.intelligence;
 forceLoss(w,c);
 assert.equal(c.stats.intelligence,Math.max(0,old-3));
 const loss=Math.min(3,old),past=structuredClone(w.history),volume=structuredClone(v);
 assert.deepEqual(c.nature.lostLines,[{year:w.year,lost:loss}]);
 const original=serializeWorld(w);
 assert.equal(lineDate(w,c).date,w.year);
 assert.doesNotMatch(archivePanel(w,c,String),/СкрытыйАвтор|ПрошлоеИмя/);
 for(const args of [[w.year-1,v.id,way],[w.year,v.id+1,way],[w.year,v.id,'invalid']])recoverLine(w,c,...args);
 assert.equal(serializeWorld(w),original);
 d.location='northwood';recoverLine(w,c,w.year,v.id,'voice');
 d.location='oldtown';c.location='northwood';recoverLine(w,c,w.year,v.id,'place');c.location='oldtown';
 assert.equal(serializeWorld(w),original);
 const y=reload(reload(w)),p=f(y,c.id),q=f(y,d.id);
 const before=structuredClone([p.rep,p.needs,p.gauges,p.stats.stability,q.needs,q.stats,q.rels]);
 assert.match(recoverLine(y,p,y.year,v.id,way),/интеллект/);
 assert.equal(p.stats.intelligence,old);assert.equal(y.year,w.year);assert.equal(y.nextId,w.nextId);
 assert.deepEqual(p.nature.memoryVolumes[0],volume);
 assert.deepEqual(y.history.slice(0,past.length),past);
 assert.deepEqual([p.rep,p.needs,p.gauges,p.stats.stability,q.needs,q.stats,q.rels],before);
 const done=serializeWorld(y);
 for(const path of ['voice','place'])recoverLine(y,p,y.year,v.id,path);
 linePanel(y,p);assert.equal(serializeWorld(y),done);
 assert.equal(y.history.filter(e=>e.lostLine).length,1);
 for(const patch of [{listener:twin.id},{volume:99999},{gain:4},{method:'wrong'}]){
  const broken=JSON.parse(done);
  Object.assign(broken.people.find(x=>x.id===p.id).nature.lostLines[0].recovery,patch);
  assert.throws(()=>deserializeWorld(JSON.stringify(broken)),/пропавшей строке/);
 }
 y.wills[p.id]=q.id;killPerson(y,worldRng(y),p,'Проверка');assert(switchHero(y,q.id));
 const z=reload(y);assert.deepEqual(f(z,q.id).nature.memoryVolumes[0],volume);
 assert(!lineDate(z,f(z,q.id)));assert.equal(z.history.filter(e=>e.lostLine).length,1);
}
{
 const {w,c,d,v}=faded();
 forceLoss(w,c);killPerson(w,worldRng(w),d,'Проверка');
 assert.match(recoverLine(w,c,w.year,v.id,'voice'),/нет в живых/);
 assert.equal(c.stats.intelligence,48);w.year++;
 assert.equal(lineDate(w,c),undefined);recoverLine(w,c,w.year,v.id,'place');assert.equal(c.stats.intelligence,48);
 c.stats.intelligence=0;forceLoss(w,c);assert.equal(c.nature.lostLines.length,1);
}
{
 const {w,c,d,v}=faded();forceLoss(w,c);
 w.wills[c.id]=d.id;killPerson(w,worldRng(w),c,'Проверка');assert(switchHero(w,d.id));
 const y=reload(w),owner=f(y,d.id),old=serializeWorld(y);
 recoverLine(y,owner,y.year,v.id,'place');assert.equal(serializeWorld(y),old);
 assert.equal(f(y,c.id).nature.lostLines[0].recovery,undefined);
}
console.log('Пропавшая строка · 2/3 очка, два пути, тёзки, пропуск, смерть, наследство и приватность OK');