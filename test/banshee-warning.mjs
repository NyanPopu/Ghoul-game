import assert from 'node:assert/strict';
import { addRel, makePerson, makeWorld, worldRng } from '../src/model.mjs';
import { expireWarning, giveWarning, relocateWithWarning } from '../src/bansheeWarning.mjs';
import { deserializeWorld, serializeWorld } from '../src/save.mjs';
import { tickFactionWars, travelArrival } from '../src/sim.mjs';

const w=makeWorld(29); w.year=1820;
const rng=worldRng(w);
const hero=makePerson(w,rng,{born:1780,race:'banshee',region:'blackforest',isPlayer:true});
const friend=makePerson(w,rng,{born:1790,race:'human',region:'blackforest'});
const other=makePerson(w,rng,{born:1795,race:'human',region:'blackforest'});
w.playerId=hero.id;
hero.gauges.sens=60;
hero.needs.energy=80;
for(const person of [friend,other]){
  addRel(hero,person,w.year,{trust:40});
  addRel(person,hero,w.year,{trust:40});
}
assert.equal(deserializeWorld(serializeWorld(w)).people.get(friend.id).nature.warning,undefined);
assert.match(giveWarning(w,hero,friend.id),/Предупреждение/);
assert.equal(hero.gauges.sens,42);
assert.equal(hero.needs.energy,72);
assert.match(giveWarning(w,hero,other.id),/уже дано/);
const saved=serializeWorld(w);
const copy=deserializeWorld(saved);
const player=copy.people.get(friend.id);
const health=player.stats.health, cash=player.money;
const safe={...rng,next:()=>0.9};
travelArrival(copy,safe,player,{name:'Тропа',danger:100},false);
assert(player.nature.warning);
const hazard={...rng,next:()=>0,range:min=>min};
assert.match(travelArrival(copy,hazard,player,{name:'Тропа',danger:100},false)[0],/благодаря предупреждению/);
assert.equal(player.stats.health,health);
assert.equal(player.money,cash);
assert.equal(player.nature.warning,undefined);
assert.match(travelArrival(copy,hazard,player,{name:'Тропа',danger:100},false)[0],/опасна/);
assert.equal(player.stats.health,health-5);

const war=deserializeWorld(saved);
const [a,b]=war.factions.values();
a.atWarWith=[b.id]; b.atWarWith=[a.id]; b.members=[friend.id];
const lines=[];
const impact={...rng,chance:prob=>prob===0.08 || prob===0.45,pick:items=>items[0]};
tickFactionWars(war,impact,lines);
assert(lines.some(line=>line.includes('благодаря предупреждению')));
assert.equal(war.people.get(friend.id).died,null);
tickFactionWars(war,impact,[]);
assert.equal(war.people.get(friend.id).died,1820);

relocateWithWarning(friend,'northwood');
relocateWithWarning(friend,'blackforest');
assert.equal(friend.nature.warning,undefined);
const expired=deserializeWorld(saved);
expired.year+=2;
expireWarning(expired,expired.people.get(friend.id));
assert.equal(expired.people.get(friend.id).nature.warning,undefined);
const bad=JSON.parse(saved);
bad.people.find(person=>person.id===friend.id).nature.warning.sourceId=9999;
assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/предупреждении банши/);
console.log('Банши: оплата, сохранение, одноразовая защита в дороге и войне, переезд и истечение срока OK');

import {readVision,warningPanel,spendWarning} from '../src/bansheeWarning.mjs';
import {tickVisions,weighVision} from '../src/bansheeVision.mjs';
import {spawnChild,getRel} from '../src/model.mjs';
import {switchHero} from '../src/family.mjs';
import {join} from '../src/territories.mjs';
import {killPerson,yearTick} from '../src/sim.mjs';
const restore=w=>deserializeWorld(serializeWorld(w));
const last=p=>p.nature.visions.at(-1);
function omen(fighting=false) {
 const w=makeWorld(29);w.year=1820;
 const r=worldRng(w);
 const p=makePerson(w,r,{born:1780,race:'banshee',region:'blackforest',isPlayer:true});
 const q=spawnChild(w,r,p,null,{born:1800,forceRace:'human',region:'blackforest'});
 w.playerId=p.id;
 p.name='Тайноезвучание';q.name='Прежнееимя';
 p.gauges.sens=60;p.gauges.afterlife=40;p.gauges.voice=50;
 p.needs.energy=80;p.stats.suspicion=45;
 q.traits=['stubborn'];
 const link=getRel(q,p.id);link.trust=42;link.fear=10;
 const [left,right]=w.factions.values();
 if(fighting){
   join(w,q,right);left.atWarWith=[right.id];right.atWarWith=[left.id];
 }
 return {w,p,q,r,link,left,right};
}
{
 const {w,p,q,link}=omen();
 const start=w.nextId;
 const before=serializeWorld(w);
 assert.match(readVision(w,p,99999),/недоступен/);
 assert.equal(serializeWorld(w),before);
 p.gauges.afterlife=7;readVision(w,p,q.id);assert.equal(p.gauges.afterlife,7);
 p.gauges.afterlife=40;
 assert.match(readVision(w,p,q.id),/колеса/);assert.equal(p.gauges.afterlife,32);
 assert.equal(p.gauges.sens,60);assert.equal(p.needs.energy,80);
 readVision(w,p,q.id);assert.equal(p.gauges.afterlife,32);
 assert.match(weighVision(w,p,q.id,1819,'check'),/недоступно/);
 assert.equal(p.gauges.voice,50);
 assert.match(weighVision(w,p,q.id,w.year,'check'),/дорогу/);
 weighVision(w,p,q.id,w.year,'check');assert.equal(p.gauges.voice,38);
 assert.match(giveWarning(w,p,q.id),/прислушались/);
 assert.equal(link.trust,45);assert.equal(link.fear,10);assert.equal(p.gauges.sens,42);assert.equal(p.needs.energy,72);
 assert(!link.confided);assert.equal(last(p).reaction,'trust');
 assert(switchHero(w,q.id));const copy=restore(restore(w));
 const seer=copy.people.get(p.id),kid=copy.people.get(q.id);
 const first=structuredClone(copy.history);
 assert.equal(copy.nextId,start);assert.equal(copy.year,1820);
 assert.equal(serializeWorld(copy).includes('Получено предупреждение от Тайноезвучание'),false);
 assert.match(travelArrival(copy,hazard,kid,{name:'Перевал',danger:100},false)[0],/Знак сбылся/);
 assert.equal(last(seer).end.kind,'matched');assert.equal(getRel(kid,p.id).trust,55);
 assert.equal(getRel(kid,p.id).fear,5);
 assert.deepEqual(copy.history.slice(0,first.length),first);
 assert.equal(copy.history.filter(e=>e.title==='Предупреждение сработало').length,1);
 assert(!JSON.stringify(copy.history.filter(e=>e.vision)).includes('Прежнееимя'));
 assert(!JSON.stringify(copy.history.filter(e=>e.vision)).includes('Тайноезвучание'));
 const saved=restore(copy),a=saved.people.get(p.id),b=saved.people.get(q.id);
 assert(!spendWarning(saved,b,'road'));assert.equal(getRel(b,p.id).trust,55);
 const prior=serializeWorld(saved);warningPanel(saved,a,String);assert.equal(serializeWorld(saved),prior);
 for(const edit of [v=>v.year++,v=>v.target=p.id,v=>v.sides=[1,999999],v=>v.end.kind='other',v=>v.end.year+=3]){
   const d=JSON.parse(prior);edit(d.people.find(x=>x.id===p.id).nature.visions[0]);
   assert.throws(()=>deserializeWorld(JSON.stringify(d)),/предчувствие/);
 }
}
for(const type of ['faction','road']){
 const {w,p,q,left,right,link}=omen(true);
 assert.match(readVision(w,p,q.id),/тени/);
 assert.deepEqual(last(p).sides,[right.id,left.id]);right.name='Другое название';
 giveWarning(w,p,q.id);assert.equal(link.fear,14);assert.equal(p.stats.suspicion,49);
 if(type==='faction'){
   tickFactionWars(w,impact,[]);assert.equal(q.died,null);
   assert.deepEqual(last(p).end.clash,[left.id,right.id]);
   assert.equal(last(p).end.kind,'matched');assert.equal(link.trust,52);
 }else{
   const hp=q.stats.health;
   travelArrival(w,hazard,q,{name:'Тропа',danger:100},false);
   assert.equal(last(p).end.kind,'other');assert.equal(link.trust,46);assert.equal(q.stats.health,hp);
 }
 assert.deepEqual(last(restore(w).people.get(p.id)),last(p));
}
for(const kind of ['quiet','loss','separated','silent','fade']){
 const {w,p,q,r,link}=omen();readVision(w,p,q.id);
 if(kind==='silent'){
   weighVision(w,p,q.id,w.year,'quiet');giveWarning(w,p,q.id);
   assert.equal(p.stats.suspicion,40);assert.equal(p.needs.energy,80);assert(!q.nature?.warning);
 }else if(kind!=='fade')giveWarning(w,p,q.id);
 if(kind==='separated'){relocateWithWarning(q,'northwood');relocateWithWarning(q,'blackforest');}
 if(kind==='loss')killPerson(w,r,q,'Проверка');
 w.year++;tickVisions(w);tickVisions(w);
 if(kind==='quiet'){
   assert(!last(p).end);w.year++;tickVisions(w);tickVisions(w);
   assert.equal(link.trust,38);expireWarning(w,q);
 }
 assert.equal(last(restore(w).people.get(p.id)).end.kind,kind);
}
{
 const {w,p,q}=omen();
 readVision(w,p,q.id);giveWarning(w,p,q.id);
 yearTick(w);yearTick(w);
 assert.equal(last(restore(w).people.get(p.id)).end.kind,'quiet');
}
console.log('Звон в стекле · проверка, доверие, точный конфликт, иная угроза, молчание, срок и смена героя OK');

import {glassArchive,glassPanel,learnGlass,spendGlass} from '../src/glassMemory.mjs';
import {archive} from '../src/familyView.mjs';
import {relatives} from '../src/family.mjs';
import {leave} from '../src/territories.mjs';
const crossing={name:'Мост',danger:100};
function familyMemory(war=false,other=false){
 const f=omen(war),{w,p,q,r}=f;
 const key={seer:p.id,issued:w.year,parent:q.id};
 readVision(w,p,q.id);giveWarning(w,p,q.id);
 if(war&&!other)tickFactionWars(w,impact,[]);
 else travelArrival(w,hazard,q,crossing,false);
 const child=spawnChild(w,r,q,null,{born:1816,forceRace:'human'});
 getRel(q,child.id).trust=55;
 child.needs.energy=60;
 assert(switchHero(w,child.id));
 return {...f,child,key};
}
{
 const {w,p,q,child:c,key}=familyMemory();
 assert.match(learnGlass(w,c,key),/14 лет/);
 w.year=1830;
 getRel(q,c.id).trust=49;
 assert.match(learnGlass(w,c,key),/доверие/);getRel(q,c.id).trust=50;
 c.location='northwood';assert.match(learnGlass(w,c,key),/регионе/);c.location=q.location;
 c.needs.energy=5;assert.match(learnGlass(w,c,key),/энергии/);c.needs.energy=60;
 assert.match(learnGlass(w,c,{...key,issued:1819}),/Нет такой/);
 assert.equal(c.needs.energy,60);assert(!c.nature.glass);
 const before=serializeWorld(w);
 assert.match(glassPanel(w,c),/Расспросить/);
 assert.doesNotMatch(glassArchive(w,relatives(w,c)),/Тайноезвучание|Прежнееимя|банши/);
 assert.match(archive(w,c),/Осколки в раме/);
 assert.equal(serializeWorld(w),before);
 const past=structuredClone(w.history);
 learnGlass(w,c,key);learnGlass(w,c,key);
 assert.equal(c.needs.energy,54);assert.deepEqual(c.nature.glass,{...key,learned:1830});
 c.location='northwood';
 assert.match(travelArrival(w,hazard,c,crossing,false)[0],/опасна/);
 c.location=q.location;
 travelArrival(w,safe,c,crossing,false);
 assert.equal(c.nature.glass.spent,undefined);
 assert(switchHero(w,p.id));
 addRel(p,c,w.year,{trust:80});addRel(c,p,w.year,{trust:80});
 assert.match(giveWarning(w,p,c.id),/Предупреждение/);
 assert(switchHero(w,c.id));
 const saved=restore(restore(w)),kid=saved.people.get(c.id);
 assert.match(travelArrival(saved,hazard,kid,crossing,false)[0],/предупреждению/);
 assert.equal(kid.nature.glass.spent,undefined);
 const hp=kid.stats.health;
 assert.match(travelArrival(saved,hazard,kid,crossing,false)[0],/Осколок погас/);
 assert.equal(kid.stats.health,hp);assert.equal(kid.nature.glass.spent,1830);
 const back=restore(saved),again=back.people.get(c.id);
 assert.match(travelArrival(back,hazard,again,crossing,false)[0],/опасна/);
 assert.equal(again.stats.health,hp-5);
 assert.equal(back.history.filter(x=>x.type==='Семейная память').length,2);
 assert.deepEqual(back.history.slice(0,past.length),past);
 assert.equal(back.year,1830);assert.equal(back.nextId,w.nextId);
 assert.deepEqual(last(back.people.get(p.id)),last(p));
 for(const patch of [{parent:999999},{seer:q.id},{issued:1821},{learned:1829},{spent:1831},{spent:1820},{spent:null}]){
  const d=JSON.parse(serializeWorld(back));Object.assign(d.people.find(x=>x.id===c.id).nature.glass,patch);
  assert.throws(()=>deserializeWorld(JSON.stringify(d)),/осколке/);
 }
}
{
 const {w,p,q,r}=omen();
 readVision(w,p,q.id);giveWarning(w,p,q.id);travelArrival(w,hazard,q,crossing,false);
 killPerson(w,r,p,'Проверка');assert(switchHero(w,q.id));w.year++;
 const c=spawnChild(w,r,q,null,{forceRace:'human'});
 killPerson(w,r,q,'Проверка');assert(switchHero(w,c.id));
 w.year+=14;
 c.needs.energy=35;
 const copy=restore(restore(w)),kid=copy.people.get(c.id);
 const kin=relatives(copy,kid);
 assert(!getRel(kid,p.id));assert.match(glassPanel(copy,kid),/Изучить личные записи/);
 assert.match(learnGlass(copy,kid,{parent:q.id,seer:p.id,issued:1820}),/архиве/);
 assert(!getRel(kid,p.id));assert.equal(kid.needs.energy,29);
 assert.match(glassArchive(copy,kin),/1835 г. · урок/);
 assert.equal(copy.history.filter(e=>e.title==='Предупреждение сработало').length,1);
 assert.equal(restore(copy).people.get(c.id).nature.glass.learned,1835);
}
{
 const {w,p,q,child:c,key,left,right}=familyMemory(true);
 w.year=1833;learnGlass(w,c,key);leave(w,q);join(w,c,right);assert(switchHero(w,q.id));
 left.name='Новая дружина';right.name='Вторая дружина';
 assert.equal(spendGlass(w,c,'faction',[left.id,[...w.factions.keys()][2]]),undefined);
 assert.equal(spendGlass(w,c,'road'),undefined);
 const copy=restore(w),kid=copy.people.get(c.id),lines=[];
 tickFactionWars(copy,impact,lines);
 assert(lines.some(x=>x.includes('Осколок погас')));assert.equal(kid.died,null);
 assert.equal(kid.nature.glass.spent,1833);
 assert.deepEqual(last(copy.people.get(p.id)).sides,[right.id,left.id]);
 tickFactionWars(copy,impact,[]);assert.equal(kid.died,1833);
 assert.equal(restore(copy).people.get(c.id).nature.glass.spent,1833);
}
{
 const {w,child:c,key}=familyMemory(true,true);
 w.year=1830;assert.equal(glassPanel(w,c),'');assert.equal(glassArchive(w,relatives(w,c)),'');
 assert.match(learnGlass(w,c,key),/Нет такой/);
}
console.log('Осколок в раме · три поколения, архив, два вида угроз, приоритет предупреждения, нет встреч задним числом OK');

import {answerSecond,tickSecond,secondBonus,secondPanel,secondDue} from '../src/secondVoice.mjs';
function letter(kind='matched'){
  const ctx=omen(kind==='other'),{w,p,q}=ctx;
  readVision(w,p,q.id);
  if(kind==='silent')weighVision(w,p,q.id,w.year,'quiet');
  else giveWarning(w,p,q.id);
  if(kind==='quiet'){
    w.year+=2;tickVisions(w);expireWarning(w,q);
  }else if(kind!=='silent')spendWarning(w,q,'road');
  assert.equal(last(p).end.kind,kind);
  w.year++;tickSecond(w);assert(!q.nature?.reflections);
  w.year++;tickSecond(w);tickSecond(w);
  return ctx;
}
for(const [reply,check,trust,expected] of [['trust',false,46,'trust'],['proof',false,66,'doubt'],['proof',true,30,'trust']]){
  const {w,p,q}=letter();
  const issued=last(p).year,original=structuredClone(last(p));
  assert.equal(q.nature.reflections.length,1);
  assert.match(answerSecond(w,q,p.id,issued,reply),/недоступен/);
  assert(switchHero(w,q.id));relocateWithWarning(q,'northwood');
  const before=serializeWorld(w);
  assert.match(secondDue(w,q),/ответить/);
  assert.match(secondPanel(w,q),/data-second=/);
  assert.doesNotMatch(secondPanel(w,q),/Тайноезвучание|Прежнееимя|банши/);
  for(const args of [[p.id+1,issued,reply],[p.id,issued+1,reply],[p.id,issued,'other']])
    assert.match(answerSecond(w,q,...args),/недоступен/);
  assert.equal(before,serializeWorld(w));
  assert.match(answerSecond(w,q,p.id,issued,reply),/отправлено/);
  assert.match(answerSecond(w,q,p.id,issued,'proof'),/недоступен/);
  assert.equal(secondBonus(q,p.id,check),0);
  assert(switchHero(w,p.id));
  const copy=restore(restore(w)),seer=copy.people.get(p.id),kid=copy.people.get(q.id);
  const old=structuredClone(copy.history);copy.year++;tickSecond(copy);tickSecond(copy);
  assert.deepEqual(kid.nature.reflections[0].end,{year:1823,kind:reply,auto:false});
  assert.equal(secondBonus(kid,p.id+9,check),0);
  assert.deepEqual(copy.history.slice(0,old.length),old);
  assert.equal(copy.history.filter(e=>e.secondVoice).length,2);
  assert.equal(copy.nextId,w.nextId);
  relocateWithWarning(kid,seer.location);getRel(kid,seer.id).trust=trust;
  seer.name='Новоеимя';
  readVision(copy,seer,kid.id);
  if(check)weighVision(copy,seer,kid.id,copy.year,'check');
  assert.match(giveWarning(copy,seer,kid.id),/Память о письме/);
  assert.equal(last(seer).reaction,expected);
  assert(spendWarning(copy,kid,'road'));assert(!spendWarning(copy,kid,'road'));
  const back=restore(copy);assert.deepEqual(back.people.get(p.id).nature.visions[0],original);
  for(const corrupt of [a=>a.push(a[0]),a=>a[0].seer=q.id,a=>a[0].issued++,a=>a[0].year--,a=>a[0].end.auto=true,a=>a[0].end.kind='lost']){
    const d=JSON.parse(serializeWorld(back));corrupt(d.people.find(x=>x.id===q.id).nature.reflections);
    assert.throws(()=>deserializeWorld(JSON.stringify(d)),/письмо/);
  }
}
for(const [kind,action,outcome] of [['matched','npc','trust'],['other','npc','proof'],['quiet','npc','proof'],['matched','grudge','proof'],['matched','skip','quiet'],['other','death','lost']]){
  const {w,p,q,r,link}=letter(kind);
  if(action==='grudge')link.grudge=70;
  if(['skip','death'].includes(action))assert(switchHero(w,q.id));
  if(action==='death'){answerSecond(w,q,p.id,1820,'trust');killPerson(w,r,p,'Проверка');}
  const copy=restore(w);copy.year++;tickSecond(copy);
  const back=restore(copy);back.year++;tickSecond(back);
  const rows=back.people.get(q.id).nature.reflections;
  assert.equal(rows.length,1);assert.equal(rows[0].end.kind,outcome);
  assert.equal(rows[0].end.auto,['npc','grudge'].includes(action));
  assert.equal(back.history.filter(e=>e.secondVoice).length,2);
}
assert(!letter('silent').q.nature?.reflections);
console.log('Второй голос · письмо, переезд, самостоятельный выбор, утрата, смена героя и следующая реакция OK');
