import assert from 'node:assert/strict';
import { addRel, getRel, spawnChild, makePerson, makeWorld, worldRng } from '../src/model.mjs';
import { nature } from '../src/lineage.mjs';
import { cast } from '../src/powers.mjs';
import { witchMentoringPanel, specializedSchool, takeWitchLesson } from '../src/witchMentoring.mjs';
import { deserializeWorld, serializeWorld } from '../src/save.mjs';

const world = makeWorld(29);
world.year = 1820;
const rng = worldRng(world);
const pupil = makePerson(world,rng,{born:1800,race:'witch',region:'evermore',isPlayer:true});
const mentor = makePerson(world,rng,{born:1770,race:'witch',region:'evermore'});
const successor = makePerson(world,rng,{born:1780,race:'witch',region:'evermore'});
world.playerId = pupil.id;
pupil.money = 1000;
pupil.needs.energy = 80;
pupil.gauges.covenRep = 40;
for (const teacher of [mentor,successor]) {
  teacher.money = 0;
  teacher.needs.energy = 60;
  teacher.rank = 2;
  teacher.gauges.covenRep = 50;
  addRel(pupil,teacher,world.year,{trust:35});
  addRel(teacher,pupil,world.year,{trust:35});
}
mentor.name='Имянаставника';
const anonymous=serializeWorld(world);
assert.doesNotMatch(witchMentoringPanel(world,pupil,String),/Имянаставника|id="witch-lesson"/);
assert.match(takeWitchLesson(world,pupil,mentor.id),/недоступен/);
assert.equal(serializeWorld(world),anonymous);
getRel(pupil,mentor.id).confided=true;
getRel(pupil,successor.id).confided=true;
assert.match(witchMentoringPanel(world,pupil,String),/Имянаставника/);
const oldWorld = deserializeWorld(serializeWorld(world));
assert.equal(nature(oldWorld.people.get(pupil.id)).mentoring, undefined);
assert.match(takeWitchLesson(world,pupil,mentor.id), /Урок школы/);
assert.equal(pupil.money, 820);
assert.equal(mentor.money, 180);
assert.equal(mentor.needs.energy, 54);
assert.match(takeWitchLesson(world,pupil,successor.id), /уже пройден/);
assert.equal(successor.money, 0);
world.year++;
mentor.died = 1820;
assert.match(takeWitchLesson(world,pupil,mentor.id), /недоступен/);
assert.match(takeWitchLesson(world,pupil,successor.id), /Урок школы/);
world.year++;
assert.match(takeWitchLesson(world,pupil,successor.id), /Освоена/);
assert(specializedSchool(pupil));
const saved = serializeWorld(world);
const restored = deserializeWorld(saved);
const player = restored.people.get(pupil.id);
assert.deepEqual(nature(player).mentoring.courses[0].lessons.map(lesson=>lesson.mentorId),[mentor.id,successor.id,successor.id]);
player.stats.magic = 50;
player.gauges.mana = 100;
player.rank = 5;
assert(cast(restored,player,'spell',worldRng(restored)).ok);
assert.equal(player.stats.magic, 55);
nature(player).school = 'Природа';
assert(!specializedSchool(player));
const invalid = JSON.parse(saved);
invalid.people.find(person=>person.id===pupil.id).nature.mentoring.courses[0].lessons[0].mentorId = 9999;
assert.throws(()=>deserializeWorld(JSON.stringify(invalid)),/уроках школы/);
console.log('Школы: оплата наставнику, лимит, смерть наставника, специализация, заклинание и сохранение OK');

import {copySpell,bookPanel,bindPages} from '../src/witchBook.mjs';
import {schools,yearlyNature} from '../src/lineage.mjs';
import {publicIdentityText} from '../src/witness.mjs';
import {switchHero} from '../src/family.mjs';
const load=w=>deserializeWorld(serializeWorld(w));
{
 const w=load(world),p=w.people.get(pupil.id);
 getRel(p,mentor.id).confided=false;
 const before=serializeWorld(w);
 assert.doesNotMatch(witchMentoringPanel(w,p,String),/Имянаставника/);
 assert.equal(serializeWorld(w),before);
 assert(specializedSchool(p));
 assert.equal(publicIdentityText('1820: Урок школы «Стихии» · Староеимя Фамилия.'),'1820: Урок школы «Стихии».');
 assert.equal(publicIdentityText('Урок школы «Свет» для Староеимя Фамилия.'),'Урок школы «Свет».');
 const power=p.needs.energy;
 p.gauges.mana=100;
 cast(w,p,'spell',worldRng(w));p.nature.school=schools[1];
 assert.match(copySpell(w,p,w.year,0),/−3/);
 assert.equal(p.needs.energy,power-3);
}
function schoolWorld(child=true){
 const w=makeWorld(75);w.year=2000;
 const r=worldRng(w),p=makePerson(w,r,{born:1980,isPlayer:true,race:'witch',region:'evermore'});
 w.playerId=p.id;
 const q=child?spawnChild(w,r,p,null,{born:1999,forceRace:'human'}):null;
 p.gauges.mana=100;p.needs.energy=80;p.stats.health=80;
 return {w,p,q,r};
}
{
 const {w,p,r}=schoolWorld(false);
 p.born=1987;
 assert(cast(w,p,'spell',r).ok);assert(!p.nature.folio);
 p.born=1986;p.gauges.mana=0;
 assert(!cast(w,p,'spell',r).ok);assert(!p.nature.folio);
 p.gauges.mana=80;assert(cast(w,p,'spell',r).ok);
 assert.match(copySpell(w,p,1999,0),/высохли/);
 p.needs.energy=5;copySpell(w,p,2000,0);assert(!p.nature.folio.pages.length);
 p.needs.energy=80;w.year++;copySpell(w,p,2001,0);assert(!p.nature.folio.pages.length);
 assert(cast(w,p,'spell',r).ok);p.nature.school=schools[1];
 assert(cast(w,p,'spell',r).ok);
 assert.match(copySpell(w,p,2001,0),/Сначала/);
 copySpell(w,p,2001,1);assert.equal(p.nature.folio.pages[0].school,1);
 assert.match(bindPages(w,p,2001,'garden'),/с 16/);
}
{
 const {w,p,q,r}=schoolWorld();
 for(const [i,name] of schools.entries()){
  p.needs.energy=80;p.gauges.mana=90;p.nature.school=name;
  assert(cast(w,p,'spell',r).ok);const start=p.needs.energy;
  assert.equal(p.nature.folio.trace.school,i);
  assert.match(copySpell(w,p,w.year,i),/Заполнена/);
  const old=serializeWorld(w);copySpell(w,p,w.year,i);bookPanel(w,p);assert.equal(serializeWorld(w),old);
  assert.equal(p.needs.energy,start-6);
  assert.equal(load(w).people.get(p.id).nature.folio.pages.length,i+1);
  w.year++;
 }
 assert.equal(p.nature.folio.pages.length,10);
 assert(cast(w,p,'spell',r).ok);assert(!p.nature.folio.trace);
 const before=serializeWorld(w);
 bindPages(w,p,w.year,'thread','99999');bindPages(w,p,w.year,'door','forged');
 bindPages(w,p,w.year,'candle');bindPages(w,p,w.year,'fake');
 assert.equal(before,serializeWorld(w));
 for(const k of ['garden','veil','thread','door','candle']){
  const x=load(w),a=x.people.get(p.id),b=x.people.get(q.id);
  b.location=a.location;a.visited=['northwood','evermore'];a.location='evermore';b.location='evermore';
  a.stats.health=60;a.needs.energy=30;a.stats.suspicion=60;a.stats.reputation=40;
  a.rank=5;a.gauges.mana=90;a.gauges.mastery=20;
  if(k==='candle')assert(cast(x,a,'familiar',worldRng(x)).ok);
  const target=k==='thread'?String(b.id):k==='door'?'northwood':'';
  a.gauges.mana=11;bindPages(x,a,x.year,k,target);assert.equal(a.nature.folio.rite,undefined);
  a.gauges.mana=90;
  if(k==='thread'){
   a.stats.health=5;bindPages(x,a,x.year,k,target);assert.equal(a.gauges.mana,90);a.stats.health=60;
  }
  bindPages(x,a,x.year,k,target);assert.equal(a.gauges.mana,78);
  const after=serializeWorld(x);bindPages(x,a,x.year,'garden');assert.equal(serializeWorld(x),after);
  const y=load(load(x)),z=y.people.get(a.id);
  assert.equal(z.nature.folio.rite.id,k);assert.equal(y.year,w.year);assert.equal(x.nextId,w.nextId);
  assert.match(bindPages(y,z,y.year,k,target),/уже проведён/);
  if(k==='garden'){assert.equal(z.stats.health,68);assert.equal(z.needs.energy,48);}
  if(k==='veil'){assert.equal(z.stats.suspicion,45);assert.equal(z.stats.reputation,44);}
  if(k==='door')assert.equal(z.location,'northwood');
  if(k==='candle'){assert.equal(z.nature.familiar.bond,35);assert.equal(z.gauges.mastery,28);}
  if(k==='thread'){
   assert.equal(z.stats.health,55);assert(switchHero(y,b.id));
   const replay=load(load(y)),kid=replay.people.get(b.id);
   assert.equal(kid.nature.ward,w.year+4);
   kid.stats.health=50;kid.stats.suspicion=30;replay.year++;yearlyNature(replay,kid);
   assert.equal(kid.stats.health,56);assert.equal(kid.stats.suspicion,27);
   assert.equal(load(replay).people.get(kid.id).stats.health,56);
  }
  for(const change of [f=>f.pages[0].school=1,f=>f.pages[0].year++,f=>f.rite.year++,f=>f.rite.id='bad',f=>f.rite.target=99999]){
   const d=JSON.parse(after);change(d.people.find(x=>x.id===p.id).nature.folio);
   assert.throws(()=>deserializeWorld(JSON.stringify(d)),/гримуара/);
  }
 }
}
console.log('Гримуар · 10 школ, 5 обрядов, цена, тайна наставника, смена героя и защита OK');

import {studyPage,tickFolios,pageFree} from '../src/witchBook.mjs';
import {killPerson,yearTick} from '../src/sim.mjs';
{
 // Семейный экземпляр проходит через человека, внучка не знала автора.
 const w=makeWorld(61);w.year=1990;
 const r=worldRng(w),author=makePerson(w,r,{isPlayer:true,race:'witch',born:1932,region:'evermore'});
 w.playerId=author.id;author.name='НезнакомоеИмя';
 const branch=spawnChild(w,r,author,null,{born:1972,forceRace:'human'});
 for(const school of [1,3]){
  author.gauges.mana=90;author.needs.energy=80;author.nature.school=schools[school];
  assert(cast(w,author,'spell',r).ok);
  copySpell(w,author,w.year,school);w.year++;
 }
 const original=JSON.stringify(author.nature.folio);
 killPerson(w,r,author,'Старость');assert(switchHero(w,branch.id));
 w.year=2000;
 const reader=spawnChild(w,r,branch,null,{born:2000,forceRace:'witch'});
 const sister=spawnChild(w,r,branch,null,{born:1998,forceRace:'witch'});
 const stranger=makePerson(w,r,{born:1972,race:'witch'});
 assert(switchHero(w,reader.id));w.year=2013;
 reader.gauges.mana=100;reader.needs.energy=80;
 assert.match(studyPage(w,reader,w.year,1),/14/);
 w.year++;reader.gauges.mana=7;
 assert.match(studyPage(w,reader,w.year,1),/Нужно/);
 reader.gauges.mana=90;
 assert(cast(w,reader,'spell',r).ok);copySpell(w,reader,w.year,0);
 assert.match(studyPage(w,reader,w.year,1),/запись/);
 w.year++;reader.gauges.mana=90;reader.needs.energy=80;
 assert(cast(w,reader,'spell',r).ok);reader.nature.school=schools[2];assert(cast(w,reader,'spell',r).ok);
 const clean=serializeWorld(w),ui=bookPanel(w,reader);
 assert.match(ui,/data-study-page/);assert.doesNotMatch(ui,/НезнакомоеИмя|1990|1991/);
 bookPanel(w,reader);studyPage(w,reader,w.year,8);studyPage(w,sister,w.year,1);
 studyPage(w,reader,w.year-1,1);assert(serializeWorld(w)===clean);
 const mana=reader.gauges.mana,energy=reader.needs.energy;
 assert.match(studyPage(w,reader,w.year,1),/2016/);
 assert.equal(reader.gauges.mana,mana-8);assert.equal(reader.needs.energy,energy-8);
 assert(!pageFree(w,reader));assert(!reader.nature.folio.trace);
 const paid=serializeWorld(w);
 studyPage(w,reader,w.year,3);copySpell(w,reader,w.year,2);tickFolios(w,[]);
 assert(serializeWorld(w)===paid);
 assert(switchHero(w,branch.id));
 const resumed=load(load(w)),npc=resumed.people.get(reader.id);
 const archive=structuredClone(resumed.history);
 assert.equal(resumed.year,2015);assert.equal(resumed.nextId,w.nextId);
 assert.equal(npc.gauges.mana,mana-8);assert.equal(npc.needs.energy,energy-8);
 assert.deepEqual(npc.nature.folio.study,{author:author.id,written:1990,school:1,start:2015});
 assert(!getRel(npc,author.id));
 yearTick(resumed);
 assert.equal(resumed.year,2016);assert.equal(npc.nature.folio.study.result,'restored');
 assert.deepEqual(npc.nature.folio.pages,[{year:2014,school:0},{year:2016,school:1}]);
 assert(!pageFree(resumed,npc));assert(!getRel(npc,author.id));
 assert.deepEqual(resumed.history.slice(0,archive.length),archive);
 const records=resumed.history.filter(x=>x.title==='Строки под пеплом');
 assert.equal(records.length,1);assert.deepEqual(records[0].people,[npc.id]);
 assert.doesNotMatch(JSON.stringify(records),/НезнакомоеИмя|Ведьма|Природа/);
 assert.equal(JSON.stringify(resumed.people.get(author.id).nature.folio),original);
 assert(switchHero(resumed,npc.id));
 const replay=load(load(resumed)),p=replay.people.get(npc.id);
 const old=serializeWorld(replay);tickFolios(replay,[]);bookPanel(replay,p);
 assert(serializeWorld(replay)===old);
 p.gauges.mana=8;p.needs.energy=50;assert.match(bindPages(replay,p,2016,'garden'),/9 резерва/);
 p.gauges.mana=9;bindPages(replay,p,2016,'garden');assert.equal(p.gauges.mana,0);
 assert.equal(load(replay).people.get(p.id).nature.folio.pages.length,2);
 yearTick(replay);assert.equal(replay.history.filter(x=>x.title==='Строки под пеплом').length,1);
 assert.match(studyPage(replay,p,2017,3),/За жизнь/);
 // Исходный том доступен другим потомкам. Незнакомец вне родства ничего не получает.
 const side=deserializeWorld(paid),sib=side.people.get(sister.id);assert(switchHero(side,sib.id));
 sib.needs.energy=sib.gauges.mana=80;studyPage(side,sib,side.year,3);
 assert.equal(sib.nature.folio.study.written,1991);
 assert.doesNotMatch(bookPanel(side,side.people.get(stranger.id)),/Строки под пеплом/);
 const lost=deserializeWorld(paid);
 killPerson(lost,worldRng(lost),lost.people.get(reader.id),'Проверка');
 assert(switchHero(lost,branch.id));yearTick(lost);
 const late=load(lost).people.get(reader.id);
 assert.equal(late.nature.folio.study.result,'lost');assert.equal(late.nature.folio.pages.length,1);
 assert(!lost.history.some(x=>x.title==='Строки под пеплом'));
 for(const patch of [{author:stranger.id},{written:1991},{school:7},{result:'restored'},{start:2016},{start:2014}]){
   const data=JSON.parse(paid);Object.assign(data.people.find(x=>x.id===p.id).nature.folio.study,patch);
   assert.throws(()=>deserializeWorld(JSON.stringify(data)),/гримуара/);
 }
 const malformed=JSON.parse(old);delete malformed.people.find(x=>x.id===p.id).nature.folio.study.result;
 assert.throws(()=>deserializeWorld(JSON.stringify(malformed)),/гримуара/);
}
console.log('Строки под пеплом · три поколения, два читателя, источник, гибель, единый год и цена обряда OK');

import {sendBookmark,tickBookmarks,receiveBookmark,bookmarkInbox,bookmarkDates} from '../src/bookmark.mjs';
function envelope(trait,cap=false,older=false){
  const ctx=schoolWorld(false),{w,p,r}=ctx;
  p.born=older?1951:1960;p.rank=5;p.name='СтароеИмя';
  const q=spawnChild(w,r,p,null,{born:older?1972:1986,forceRace:'human',region:'evermore'});
  for(const school of [8,9,0,1]){
    p.needs.energy=80;p.gauges.mana=90;nature(p).school=schools[school];
    assert(cast(w,p,'spell',r).ok);copySpell(w,p,w.year,school);w.year++;
  }
  p.gauges.mana=100;assert(cast(w,p,'familiar',r).ok);
  p.nature.familiar.trait=trait;
  if(cap)p.gauges.mastery=p.nature.familiar.bond=100;
  const before=serializeWorld(w);sendBookmark(w,p,w.year,q.id);assert.equal(before,serializeWorld(w));
  assert.match(bindPages(w,p,w.year,'candle'),/Воск времени/);
  getRel(q,p.id).trust=65;getRel(q,p.id).grudge=0;getRel(p,q.id).trust=50;
  q.stats.health=q.stats.intelligence=q.needs.energy=42;
  return {...ctx,q};
}
for(const [trait,delta] of [['Заботливый',8],['Любопытный',7],['Неугомонный',16]]){
  const {w,p,q}=envelope(trait);
  const old=serializeWorld(w);
  assert.match(bookPanel(w,p),/data-bookmark-send/);
  sendBookmark(w,p,w.year-1,q.id);sendBookmark(w,p,w.year,12345);
  assert.equal(serializeWorld(w),old);
  const book=p.nature.folio,energy=p.needs.energy,pages=structuredClone(book.pages);
  assert.match(sendBookmark(w,p,w.year,q.id),/2005/);sendBookmark(w,p,w.year,q.id);
  assert.equal(p.needs.energy,energy-6);
  assert.equal(w.history.filter(h=>h.bookmark).length,1);
  q.name='ДругоеИмя';q.location='northwood';w.year++;
  yearlyNature(w,p);assert.equal(p.nature.familiar.bond,35);
  p.gauges.mana=90;p.stats.health=55;bindPages(w,p,w.year,'garden');
  assert.equal(book.rite.id,'garden');
  const next=load(load(w)),sender=next.people.get(p.id),receiver=next.people.get(q.id);
  tickBookmarks(next);tickBookmarks(next);
  const end=sender.nature.folio.bookmark.end;
  assert.deepEqual(end,{kind:'keep',auto:true,year:2005,gain:delta});
  assert.equal((delta===16?receiver.needs.energy:delta===8?receiver.stats.health:receiver.stats.intelligence),42+delta);
  assert.deepEqual(sender.nature.folio.pages,pages);
  assert(!getRel(receiver,sender.id).confided);
  next.year++;yearlyNature(next,sender);assert.equal(sender.nature.familiar.bond,37);
  tickBookmarks(next);assert.equal(load(next).history.filter(h=>h.bookmark).length,2);
  assert.equal(next.nextId,w.nextId);
  for(const edit of [{year:2000},{target:p.id},{gift:'bad'},{end:{...end,gain:110}}]){
    const d=JSON.parse(serializeWorld(next));Object.assign(d.people.find(x=>x.id===p.id).nature.folio.bookmark,edit);
    assert.throws(()=>deserializeWorld(JSON.stringify(d)),/закладка/);
  }
}
for(const act of ['return','grudge','skip','lost','death','keep']){
  const {w,p,q,r}=envelope('Заботливый',act==='keep');
  sendBookmark(w,p,w.year,q.id);
  if(act==='grudge')getRel(q,p.id).grudge=70;
  else if(act==='lost')killPerson(w,r,q,'Проверка');
  else{
    if(act==='death')killPerson(w,r,p,'Проверка');
    assert(switchHero(w,q.id));
  }
  const old=structuredClone(w.history),x=load(load(w));x.year++;
  const owner=x.people.get(p.id),receiver=x.people.get(q.id);
  tickBookmarks(x);tickBookmarks(x);
  if(x.playerId===q.id){
    const clean=serializeWorld(x);
    assert.match(bookmarkInbox(x,receiver),/data-bookmark-reply/);
    assert.doesNotMatch(bookmarkInbox(x,receiver),/СтароеИмя|фамильяр|ведьм/i);
    assert.equal(bookmarkDates(x,receiver).length,1);
    receiveBookmark(x,receiver,p.id,w.year-1,'keep');receiveBookmark(x,receiver,p.id,w.year,'other');
    assert.equal(serializeWorld(x),clean);
    if(act!=='skip'){
      receiveBookmark(x,receiver,p.id,w.year,act==='return'?'return':'keep');
      assert.match(receiveBookmark(x,receiver,p.id,w.year,'keep'),/недоступно/);
    }
  }
  const back=load(x);back.year++;tickBookmarks(back);
  const result=back.people.get(p.id).nature.folio.bookmark.end;
  assert.equal(result.kind,({grudge:'return',skip:'fade',lost:'loss',death:'keep'})[act]??act);
  if(result.kind==='return')assert.equal(getRel(owner,q.id).trust,58);
  if(result.kind==='keep')assert.equal(receiver.stats.health,50);
  assert.deepEqual(back.history.slice(0,old.length),old);
  assert.equal(load(back).history.filter(h=>h.bookmark).length,2);
}
console.log('Тёплая закладка · три дара, реальный обряд, переезд, утрата, самостоятельный ответ и семейный архив OK');


import {familyChoice} from '../src/bookmark.mjs';
for(const path of ['reply','seal','move','owner','parent','loss','auto','grudge','pass']){
 const {w,p,q,r}=envelope('Любопытный',false,true);
 const k=spawnChild(w,r,q,null,{born:1992,forceRace:'human'}),young=spawnChild(w,r,q,null,{born:1993,forceRace:'human'});
 k.stats.selfControl=62;Object.assign(getRel(k,q.id),{trust:62,grudge:path==='grudge'?55:0});
 sendBookmark(w,p,2004,q.id);w.year++;tickBookmarks(w);
 const source=structuredClone(p.nature.folio.bookmark);
 assert.equal(source.end.kind,'keep');assert(switchHero(w,q.id));
 const act=(x,c,a)=>familyChoice(w,x,p.id,2004,w.year,c.id,a);
 act(q,k,'write');assert(!p.nature.folio.familyNote);
 w.year++;tickBookmarks(w);act(q,young,'write');assert(!p.nature.folio.familyNote);
 act(q,k,'write');const once=serializeWorld(w);act(q,k,'write');assert.equal(serializeWorld(w),once);
 if(!['auto','grudge','loss'].includes(path))assert(switchHero(w,k.id));
 if(path==='move')k.location='northwood';
 if(path==='owner')killPerson(w,r,p,'Проверка');
 if(path==='parent')killPerson(w,r,q,'Проверка');
 if(path==='loss')killPerson(w,r,k,'Проверка');
 const z=load(load(w)),a=z.people.get(k.id);
 assert.doesNotMatch(bookmarkInbox(z,a),/Поля семейной книги/);
 z.year++;tickBookmarks(z);tickBookmarks(z);
 if(z.playerId===a.id){
  const before=serializeWorld(z);
  assert.match(bookmarkInbox(z,a),/data-folio-act/);
  assert.doesNotMatch(bookmarkInbox(z,a),/СтароеИмя|фамильяр|ведьм/i);
  assert.equal(serializeWorld(z),before);
  if(path!=='pass'){
   familyChoice(z,a,p.id,2004,z.year,k.id,path==='seal'?'seal':'reply');
   const saved=serializeWorld(z);familyChoice(z,a,p.id,2004,z.year,k.id,'seal');assert.equal(serializeWorld(z),saved);
  }
 }
 const x=load(z);x.year++;tickBookmarks(x);tickBookmarks(x);
 const back=load(x),book=back.people.get(p.id).nature.folio;
 assert.deepEqual(book.bookmark,source);
 const kind=({grudge:'seal',loss:'lost',pass:'pass',seal:'seal'})[path]??'reply';
 assert.equal(book.familyNote.end.kind,kind,path);
 assert.equal(book.familyNote.end.gain,kind==='reply'?8:kind==='seal'?5:0);
 assert.equal(back.history.filter(h=>h.familyNote).length,2);
 assert.equal(back.history.filter(h=>h.bookmark).length,2);
 const bad=JSON.parse(serializeWorld(back));bad.people.find(x=>x.id===p.id).nature.folio.familyNote.child=p.id;
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)));
}
console.log('Поля семейной книги · три поколения, утрата, переезд, тайна, одно чтение OK');


for(const path of ['leaf','map','wind','parent','apart','decline','grudge','memory','loss','away']){
 const {w,p,q,r}=envelope(path==='leaf'?'Заботливый':path==='wind'?'Неугомонный':'Любопытный',false,true);
 const k=spawnChild(w,r,q,null,{born:1992,forceRace:'human',region:q.location});
 const step=u=>{u.year++;tickBookmarks(u);tickBookmarks(u)};
 const choice=(who,act)=>familyChoice(w,who,p.id,2004,w.year,k.id,act);
 sendBookmark(w,p,2004,q.id);step(w);assert(switchHero(w,q.id));step(w);
 choice(q,'write');assert(switchHero(w,k.id));step(w);
 choice(k,path==='leaf'?'seal':'reply');step(w);
 const source=structuredClone(p.nature.folio.familyNote);
 k.stats.stability=60;k.needs.mood=60;k.needs.energy=5;
 Object.assign(getRel(q,k.id),{trust:70,grudge:path==='grudge'?50:0});
 w.regions.find(x=>x.id===k.location).danger=30;
 choice(k,'solo');assert(!p.nature.folio.secondHand);
 k.needs.energy=40;
 const clean=serializeWorld(w);assert.match(bookmarkInbox(w,k),/Второй почерк/);assert.equal(serializeWorld(w),clean);
 if(path==='leaf'){
  choice(k,'invite');assert(!p.nature.folio.secondHand);
  choice(k,'solo');assert.doesNotMatch(bookmarkInbox(w,q),/Второй почерк/);
 }else choice(k,'invite');
 choice(k,'solo');assert.equal(k.needs.energy,34);
 if(['parent','decline','loss'].includes(path)){
  assert(switchHero(w,q.id));choice(q,path==='decline'?'decline':'join');choice(q,'decline');
 }
 if(path==='apart')q.location='northwood';
 if(path==='away')k.location='northwood';
 if(path==='memory')killPerson(w,r,q,'Проверка');
 if(path==='loss')killPerson(w,r,k,'Проверка');
 const z=load(load(w));step(z);
 const book=z.people.get(p.id).nature.folio,h=book.secondHand;
 const expected=({leaf:'solo',apart:'apart',decline:'declined',grudge:'declined',away:'away',loss:'loss',memory:'memory'})[path]??'both';
 assert.equal(h.end.kind,expected,path);
 assert.equal(h.end.gain,path==='leaf'?6:path==='wind'?13:['away','loss'].includes(path)?0:expected==='both'?7:4);
 assert.deepEqual(book.familyNote,source);
 const final=load(z);step(final);assert.deepEqual(final.people.get(p.id).nature.folio.secondHand,h);
 assert.equal(final.history.filter(e=>e.title==='Второй почерк').length,2);
 const bad=JSON.parse(serializeWorld(final));bad.people.find(x=>x.id===p.id).nature.folio.secondHand.end.gain=100;
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)));
}
console.log('Второй почерк · три дара, личный выбор, решение родителя, отъезд и утрата OK');
