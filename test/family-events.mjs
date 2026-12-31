import assert from 'node:assert/strict';
import { addRel, getRel, makePerson, makeWorld, spawnChild, worldRng } from '../src/model.mjs';
import { FAMILY_EVENT, tickFamilyEvents } from '../src/familyEvents.mjs';
import { deserializeWorld, serializeWorld } from '../src/save.mjs';
import { yearTick } from '../src/sim.mjs';

const predictable = { next: () => 0, chance: () => true, pick: list => list[0] };
function setup(year = 1550) {
  const world = makeWorld(42);
  world.year = year;
  world.flags.worldStart = year - 20;
  const rng = worldRng(world);
  const parent = makePerson(world, rng, { born: year - 40, race: 'vampire', region: 'northwood' });
  const hero = spawnChild(world, rng, parent, null, { born: year - 20 });
  hero.isPlayer = true;
  world.playerId = hero.id;
  parent.money = 100;
  parent.needs.energy = 75;
  hero.needs.mood = 65;
  addRel(parent, hero, year, { trust: 45 });
  addRel(hero, parent, year, { trust: 45 });
  return { world, parent, hero };
}

{
  const { world, parent, hero } = setup();
  const affection = getRel(hero, parent.id).affection;
  const heroMoney = hero.money;
  const nextId = world.nextId;
  assert.match(tickFamilyEvents(world, [parent, hero], predictable)[0], /Семейный юбилей/);
  assert.equal(parent.money, 40);
  assert.equal(hero.money, heroMoney);
  assert.equal(hero.needs.mood, 71);
  assert.equal(world.nextId, nextId);
  assert.equal(getRel(hero, parent.id).affection, Math.min(100, affection + 5));
  assert(hero.memories.at(-1).includes('Семейный юбилей'));
  assert(parent.bio.at(-1).text.includes('Семейный юбилей'));
  assert.equal(world.history.at(-1).type, FAMILY_EVENT);
  assert.deepEqual(tickFamilyEvents(world, [parent, hero], predictable), []);
  const copy = deserializeWorld(serializeWorld(world));
  assert.deepEqual(copy.history.at(-1).people, [parent.id, hero.id]);
  assert.deepEqual(tickFamilyEvents(copy, [...copy.people.values()], predictable), []);
  assert.equal(copy.year, 1550);
}

for (const [year, title] of [[1550, 'Письмо издалека'], [1950, 'Звонок издалека'], [2024, 'Семейный видеозвонок']]) {
  const { world, parent, hero } = setup(year);
  hero.location = 'evermore';
  assert.match(tickFamilyEvents(world, [parent, hero], predictable)[0], new RegExp(title));
  assert.equal(parent.money, 100);
  assert.equal(hero.location, 'evermore');
}

for (const block of [
  (_, parent) => { parent.died = 1549; },
  (world, parent) => { parent.jailedUntil = world.year + 2; },
  (_, parent, hero) => { getRel(hero, parent.id).met = false; },
  (_, parent, hero) => { getRel(hero, parent.id).grudge = 80; },
  (_, parent) => { parent.needs.energy = 0; },
]) {
  const { world, parent, hero } = setup();
  block(world, parent, hero);
  assert.deepEqual(tickFamilyEvents(world, [parent, hero], predictable), []);
  assert(!world.history.some(event => event.type === FAMILY_EVENT));
}

{
  const { world, parent, hero } = setup();
  hero.needs.mood = 20;
  assert.match(tickFamilyEvents(world, [parent, hero], predictable)[0], /Поддержка близкого/);
  assert.equal(hero.needs.mood, 26);
}

{
  const { world } = setup();
  for (let i = 0; i < 16; i++) yearTick(world);
  assert(world.history.some(event => event.type === FAMILY_EVENT));
}

console.log('Семейные события: симуляция, юбилей, помощь, дистанция, ограничения, сохранение и отсутствие повторов OK');

for(const [year,away,expected] of [[1550,true,'Письмо поддержки'],[1970,true,'Звонок поддержки'],[2020,true,'Разговор по видеосвязи'],[2020,false,'Близкий остался рядом']]){
 const {world,parent,hero}=setup(year);
 if(away)hero.location='oldtown';
 hero.mind={since:year-1,kind:'depression',severity:86,phase:'active',years:0,streak:0,crisis:true};
 hero.stats.stability=40;
 const old=parent.money;
 const result=tickFamilyEvents(world,[parent,hero],predictable);
 assert(result[0].includes(expected));assert.equal(hero.stats.stability,44);assert.equal(parent.money,old);
 assert.equal(hero.mind.crisis,true);assert.equal(hero.mind.care,undefined);
 assert.equal(parent.needs.energy,71);
 assert.deepEqual(tickFamilyEvents(world,[parent,hero],predictable),[]);
 const copy=deserializeWorld(serializeWorld(world));assert.equal(copy.people.get(hero.id).mind.crisis,true);
}
console.log('Поддержка семьи в кризисе, дистанция, эпоха, энергия, сохранение и доступность срочной помощи OK');

import {answerSign,signPanel,tickSigns} from '../src/thresholdStory.mjs';
import {RACE_LIST,RACES} from '../src/races.mjs';
import {switchHero} from '../src/family.mjs';
import {known} from '../src/portrait.mjs';
for(const race of RACE_LIST){
 const w=makeWorld(42);w.year=2020;const rng=worldRng(w);
 const p=makePerson(w,rng,{born:1980,race,region:'northwood',isPlayer:true});w.playerId=p.id;
 const q=spawnChild(w,rng,p,null,{born:2000,region:p.location});
 addRel(p,q,w.year,{trust:70});addRel(q,p,w.year,{trust:70});p.stats.intelligence=40;
 q.traits=['curious'];p.needs.energy=40;
 const old=serializeWorld(w);assert.match(signPanel(w,p),/data-sign-act/);assert.equal(serializeWorld(w),old);
 answerSign(w,p,q.id,'study');assert.equal(p.needs.energy,28);
 answerSign(w,p,q.id,'study');assert.equal(p.needs.energy,28);
 assert(!known(q,p));assert(switchHero(w,q.id));assert(!known(q,p));
 const x=deserializeWorld(serializeWorld(deserializeWorld(serializeWorld(w)))),a=x.people.get(p.id);
 const before=JSON.stringify(a.gauges);
 x.year++;tickSigns(x);
 assert.equal(a.threshold.result,'find');
 if(race==='human')assert.equal(a.stats.intelligence,46);else assert.notEqual(JSON.stringify(a.gauges),before);
 assert(!known(x.people.get(q.id),a));
 const stable=serializeWorld(x);tickSigns(x);assert.equal(serializeWorld(x),stable);
 assert.equal(x.history.filter(e=>e.title==='Знак на пороге').length,2);
 const bad=JSON.parse(stable);delete bad.people.find(o=>o.id===p.id).threshold.result;
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/семейная история/);
}
for(const mode of ['guard','wait','apart','loss']){
 const {world:w,parent:q,hero:p}=setup();
 q.traits=['loyal'];getRel(q,p.id).trust=mode==='wait'?0:80;
 answerSign(w,p,q.id,mode==='guard'?'open':'hide');
 assert.equal(known(q,p),mode==='guard');
 if(mode==='apart')q.location='oldtown';
 if(mode==='loss')q.died=w.year;
 w.year++;tickSigns(w);assert.equal(p.threshold.result,mode);
}
console.log('Знак на пороге · 16 вариантов, пять исходов, секрет, две загрузки и смена героя OK');
import {replyToKin} from '../src/thresholdStory.mjs';
for(const mode of ['listen','decline','expired','apart','dead','distrust','switch','cautious']){
 const {world:w,parent:q,hero:p}=setup();
 q.traits=mode==='cautious'?['paranoid']:['loyal'];p.needs.energy=80;
 getRel(q,p.id).trust=65;
 answerSign(w,p,q.id,'study');w.year++;tickSigns(w);
 if(mode==='dead')q.died=w.year;
 if(mode==='apart')q.location='oldtown';
 if(mode==='distrust')getRel(q,p.id).trust=49;
 if(mode==='switch')assert(switchHero(w,q.id));
 const news=[];w.year++;tickSigns(w,news);
 if(!['listen','decline','expired'].includes(mode)){assert(!p.threshold.reply);continue}
 assert.equal(p.threshold.reply,'offered');assert.equal(news.length,1);
 const x=deserializeWorld(serializeWorld(w)),a=x.people.get(p.id),b=x.people.get(q.id);
 const before=serializeWorld(x);assert.match(signPanel(x,a),/data-private-talk/);
 assert(!known(a,b));tickSigns(x);assert.equal(serializeWorld(x),before);
 if(mode==='expired'){x.year++;tickSigns(x);assert.equal(a.threshold.reply,'expired');}
 else replyToKin(x,a,b.id,mode);
 const done=serializeWorld(x);replyToKin(x,a,b.id,'listen');tickSigns(x);
 assert.equal(serializeWorld(x),done);assert.equal(known(a,b),mode==='listen');
 const y=deserializeWorld(done);assert.equal(known(y.people.get(p.id),y.people.get(q.id)),mode==='listen');
}
console.log('Ответная тайна · характер, доверие, согласие, смерть, смена героя и истечение OK');

import {appointments,agenda} from '../src/agenda.mjs';
import {landingAction,landingPanel,tickLandings} from '../src/landing.mjs';
import {killPerson} from '../src/sim.mjs';
{
  const fresh=w=>deserializeWorld(serializeWorld(w)),home=w=>w.regions.find(r=>r.id==='oldtown');
  const story=w=>home(w).landing,archive=w=>w.history.filter(h=>h.landingId==='oldtown');
  const act=(w,key,id)=>landingAction(w,w.people.get(w.playerId),'oldtown',w.year,key,id);
  const until=(w,to)=>{while(w.year<to){w.year++;tickLandings(w,[]);tickLandings(w,[])}return w};
  const w=makeWorld(72);w.year=1997;
  const r=worldRng(w),p=makePerson(w,r,{born:1940,race:'human',region:'oldtown',isPlayer:true});
  w.playerId=p.id;
  const q=spawnChild(w,r,p,null,{born:1961,forceRace:'vampire'});
  const c=spawnChild(w,r,q,null,{born:1979,forceRace:'human'});
  const outsider=makePerson(w,r,{born:1961,race:'human',region:'oldtown'});
  p.name=q.name=outsider.name='ОдноИмя';
  p.needs.energy=q.needs.energy=c.needs.energy=80;
  getRel(q,p.id).trust=34;
  act(w,'people',q.id);act(w,'people',outsider.id);
  assert(!story(w));assert.equal(p.needs.energy,80);
  getRel(q,p.id).trust=80;q.stats.health=80;
  act(w,'people',q.id);act(w,'chest',q.id);
  assert.equal(p.needs.energy,70);assert.equal(story(w).aim,'people');
  const untouched=serializeWorld(w);
  assert.equal(appointments(w,p).find(a=>a.title==='Пристань без реки').date,1999);
  assert.equal(agenda(w,outsider),'');
  assert.doesNotMatch(agenda(w,p),/ОдноИмя/);
  assert.equal(serializeWorld(w),untouched);
  const distant=fresh(w);
  distant.people.get(q.id).location='evermore';
  until(distant,1999);assert.equal(story(distant).reply.choice,'map');
  act(distant,'chest');act(distant,'people');
  assert.equal(distant.people.get(p.id).needs.energy,62);
  until(distant,2006);assert.equal(story(fresh(distant)).end.kind,'archive');
  const decline=fresh(w);
  getRel(decline.people.get(q.id),p.id).grudge=50;
  until(decline,1999);assert.equal(story(decline).reply.choice,'no');
  act(decline,'people');until(decline,2006);
  assert.equal(story(fresh(decline)).end.kind,'rescue');
  const idle=fresh(w);
  killPerson(idle,worldRng(idle),idle.people.get(q.id),'Проверка');
  idle.people.get(c.id).location='northwood';
  until(idle,2003);
  assert.equal(story(idle).reply.choice,'gone');assert.equal(story(idle).vacant,2003);
  const replay=fresh(idle);
  replay.people.get(c.id).location='oldtown';
  tickLandings(replay,[]);assert(!story(replay).work);
  until(replay,2006);assert.equal(story(fresh(replay)).end.kind,'field');
  const manual=fresh(w);assert(switchHero(manual,q.id));act(manual,'no');act(manual,'stay');
  until(manual,1999);act(manual,'chest');
  assert(!story(manual).work);assert.deepEqual(story(fresh(manual)).reply,{manual:true,year:1997,choice:'no'});
  const auto=fresh(w);auto.people.get(c.id).location='northwood';
  until(auto,2003);
  assert.deepEqual(story(auto).work,{year:2003,by:q.id,aim:'people',manual:false});
  assert.equal(auto.people.get(q.id).needs.energy,72);
  until(w,1999);assert.equal(story(w).reply.choice,'stay');
  act(w,'chest');
  const first=structuredClone(archive(w));
  killPerson(w,r,p,'Проверка');assert(switchHero(w,c.id));
  const heir=until(fresh(fresh(w)),2003),active=heir.people.get(c.id);
  act(heir,'extra');act(heir,'extra');
  assert.equal(active.needs.energy,68);assert.equal(story(heir).extra.by,c.id);
  assert.equal(heir.year,2003);
  home(heir).danger=7;home(heir).wealth=99;
  const resumed=until(fresh(fresh(heir)),2006);
  const before=serializeWorld(resumed);
  assert.equal(appointments(resumed,resumed.people.get(c.id)).find(a=>a.title==='Пристань без реки').archive,true);
  assert.deepEqual(story(resumed).end,{year:2006,kind:'both',safer:7,richer:1});
  assert.deepEqual(archive(resumed).slice(0,first.length),first);
  for(let i=0;i<2;i++){
    const panel=landingPanel(resumed,resumed.people.get(c.id),true);
    assert.match(panel,/Возвращение воды/);
    assert.doesNotMatch(panel,/ОдноИмя|data-landing=|вампир/i);
    assert.equal(landingPanel(resumed,resumed.people.get(outsider.id),true),'');
    tickLandings(resumed,[]);
  }
  assert.equal(serializeWorld(resumed),before);
  const later=until(fresh(resumed),2008);
  assert(!appointments(later,later.people.get(c.id)).some(a=>a.title==='Пристань без реки'));
  assert.deepEqual(archive(later),archive(resumed));assert.equal(archive(later).length,5);
  for(const edit of [n=>delete n.end,n=>n.reply.year=2060,n=>n.kin=outsider.id,
     n=>n.extra.by=p.id,n=>n.end.safer=75,n=>n.region='northwood']){
    const z=fresh(resumed);edit(story(z));assert.throws(()=>fresh(z),/пристани/);
  }
  console.log('Пристань · 9 лет, четыре развязки, свой ответ и выбор NPC, утрата, смена эпохи и одна запись финала OK');
}
