import assert from 'node:assert/strict';
import { addRel, getRel, makePerson, makeWorld, worldRng } from '../src/model.mjs';
import { festivalGate, festivals, joinFestival, nextFestivalYear } from '../src/festivals.mjs';
import { deserializeWorld, serializeWorld } from '../src/save.mjs';

const world = makeWorld(42);
world.year = 1899;
world.flags.worldStart = 1899;
const rng = worldRng(world);
const person = makePerson(world, rng, { born: 1879, race: 'human', region: 'silvercoast', isPlayer: true });
const friend = makePerson(world, rng, { born: 1878, race: 'siren', region: 'silvercoast' });
world.playerId = person.id;
person.money = 200;
person.needs.energy = 60;
person.needs.mood = 50;
person.stats.reputation = 50;
addRel(person, friend, world.year, { trust: 45, affection: 10 });
addRel(friend, person, world.year, { trust: 45, affection: 10 });
const original = festivals.find(festival => festival.title === 'Фонари прилива');
const replacement = festivals.find(festival => festival.title === 'Неделя маяков');
const forest = festivals.find(festival => festival.region === 'blackforest');
assert.equal(nextFestivalYear(original, 1899), 1899);
assert.equal(nextFestivalYear(original, 1900), undefined);
assert.equal(nextFestivalYear(replacement, 1899), 1900);
assert.equal(nextFestivalYear(forest, 1201), 1203);
assert.match(festivalGate(world, { ...person, location: 'northwood' }, original), /регионе/);
assert.match(festivalGate(world, { ...person, born: 1898 }, original), /6 лет/);
assert.match(festivalGate(world, { ...person, money: 0 }, original), /Нужно/);

const owner = [...world.factions.values()].find(faction => faction.key === 'tide');
assert(owner);
owner.atWarWith = [999];
assert.match(joinFestival(world, person), /отменён/);
assert.equal(person.money, 200);
owner.atWarWith = [];
const affection = getRel(friend, person.id).affection;
assert.match(joinFestival(world, person), /Фонари прилива/);
assert.equal(person.money, 170);
assert.equal(person.needs.energy, 54);
assert.equal(person.needs.mood, 56);
assert.equal(person.stats.reputation, 52);
assert.equal(getRel(friend, person.id).affection, affection + 2);
assert.deepEqual(world.history.at(-1).people, [person.id, friend.id]);

const restored = deserializeWorld(serializeWorld(world));
const player = restored.people.get(person.id);
assert.match(joinFestival(restored, player), /Уже посещено/);
restored.year = 1900;
assert.match(joinFestival(restored, player), /Неделя маяков/);
assert.equal(player.money, 120);
console.log('Праздники: календарь, смена эпох, регион, возраст, война, эффекты и сохранение OK');

import {spawnChild} from '../src/model.mjs';
import {landingAction,tickLandings} from '../src/landing.mjs';
import {benchAnswer,benchPanel,tickBenches} from '../src/benches.mjs';
import {appointments} from '../src/agenda.mjs';
import {keyAction,keyPanel,tickKeys} from '../src/landingKey.mjs';
import {switchHero} from '../src/family.mjs';
import {archive} from '../src/familyView.mjs';
import {historyText,publicIdentityText} from '../src/journal.mjs';
import {killPerson} from '../src/sim.mjs';
{
  const fresh=w=>deserializeWorld(serializeWorld(w)),site=w=>w.regions.find(r=>r.id==='silvercoast');
  const get=w=>site(w).landingKey;
  function setup(volunteer=false){
    const w=makeWorld(72);w.year=1889;
    const r=worldRng(w),p=makePerson(w,r,{born:1840,race:'human',region:'silvercoast',isPlayer:true});
    const q=spawnChild(w,r,p,null,{born:1860,forceRace:'human'});
    w.playerId=p.id;
    p.money=300;p.needs.energy=100;q.needs.energy=90;q.stats.health=80;
    getRel(p,q.id).trust=getRel(q,p.id).trust=95;
    landingAction(w,p,p.location,1889,'chest',q.id);
    for(let i=0;i<10;i++){
      w.year++;tickLandings(w,[]);
      if(w.year===1891&&!volunteer)landingAction(w,p,p.location,w.year,'chest');
    }
    q.name='ИмяДоПереезда';
    return {w,p,q};
  }
  for(const volunteer of [true,false]){
    const {w,p,q}=setup(volunteer);
    const call=(act='give')=>keyAction(w,p,p.location,1899,q.id,act);
    const start=structuredClone(site(w).landing);
    call();assert(!get(w));
    joinFestival(w,p);
    const past=structuredClone(w.history),text=p.bio.at(-1).text;
    q.name='НовоеИмя';
    assert.doesNotMatch(historyText(w.history.at(-1),w),/ИмяДоПереезда/);
    assert.doesNotMatch(publicIdentityText(text),/ИмяДоПереезда/);
    assert.doesNotMatch(archive(w,p),/ИмяДоПереезда/);
    assert.match(keyPanel(w,p),/НовоеИмя/);
    keyAction(w,p,p.location,w.year,p.id,'give');assert(!get(w));
    for(let i=0;i<2;i++){call();joinFestival(w,p)}
    assert.equal(p.money,270);assert.equal(get(w).firstYear,1200);
    const next=fresh(fresh(w));next.year++;site(next).danger=41;
    const pay=next.people.get(p.id).money;
    for(let i=0;i<3;i++)tickKeys(next,[]);
    const a=next.people.get(p.id),b=next.people.get(q.id);
    assert.equal(get(next).result.kind,volunteer?'home':'show');
    assert.equal(site(next).danger,volunteer?41:35);assert.equal(a.money,pay);
    assert.match(keyPanel(next,a,true),/Фонари прилива/);
    assert.deepEqual(next.history.slice(0,past.length),past);
    assert.deepEqual(site(next).landing,start);
    assert.equal(next.history.filter(h=>h.keyRegion).length,2);
    const after=fresh(next);tickKeys(after,[]);
    assert.deepEqual(get(after),get(next));assert.equal(after.history.filter(h=>h.keyRegion).length,2);
    const current=fresh(w);
    assert(switchHero(current,q.id));
    keyAction(current,current.people.get(q.id),p.location,1899,q.id,'back');
    keyAction(current,current.people.get(q.id),p.location,1899,q.id,'show');
    const chosen=fresh(current);chosen.year++;tickKeys(chosen,[]);
    assert.equal(get(fresh(chosen)).result.kind,'back');
    for(const outcome of ['away','lost','silent','back']){
      const y=fresh(w),kid=y.people.get(q.id);
      if(outcome==='away')kid.location='evermore';
      if(outcome==='lost')killPerson(y,worldRng(y),kid,'Проверка');
      if(outcome==='silent')assert(switchHero(y,kid.id));
      if(outcome==='back')getRel(kid,p.id).grudge=60;
      y.year++;tickKeys(y,[]);assert.equal(get(fresh(y)).result.kind,outcome);
    }
    for(const edit of [n=>delete n.result,n=>n.firstYear=1900,n=>n.guest=n.giver,n=>n.result.safer=20]){
      const z=fresh(next);edit(get(z));assert.throws(()=>fresh(z),/ключе от пристани/);
    }
  }
  {
    const {w,p,q}=setup();
    const entry=x=>site(x).benches, list=x=>x.history.filter(h=>h.benchRegion);
    const step=x=>{x.year++;tickKeys(x,[]);tickBenches(x,[]);tickBenches(x,[]);return x};
    const reply=(x,act)=>benchAnswer(x,x.people.get(x.playerId),p.location,x.year,q.id,act);
    const normal=step(step(fresh(w)));
    assert.equal(entry(normal).kind,'work');
    assert.equal(entry(normal).year,1901);
    const grudge=fresh(w);
    getRel(grudge.people.get(q.id),p.id).grudge=80;
    assert(!entry(step(step(grudge))));
    joinFestival(w,p);keyAction(w,p,p.location,w.year,q.id,'give');
    getRel(q,p.id).grudge=45;
    step(w);step(w);assert(!entry(w));
    const key=structuredClone(get(w)),past=structuredClone(w.history);
    step(w);
    assert.deepEqual(entry(w),{region:p.location,year:1902,from:q.id,to:p.id,kind:'peace',reason:'key'});
    assert.equal(list(w).length,1);assert.equal(get(w).result.kind,'back');
    const before=serializeWorld(w);
    assert(appointments(w,p).some(x=>x.title==='Две скамьи'&&x.date===1902));
    assert.doesNotMatch(benchPanel(w,p),/ИмяДоПереезда/);
    benchAnswer(w,p,p.location,w.year-1,q.id,'letter');
    benchAnswer(w,p,p.location,w.year,p.id,'meet');
    assert.equal(serializeWorld(w),before);
    for(const outcome of ['peace','work','letter','apart','no','quiet','lost','npc','remote','fear']){
      const x=fresh(outcome==='work'?normal:w),a=x.people.get(p.id),b=x.people.get(q.id);
      if(outcome==='npc'||outcome==='remote'||outcome==='fear'){
        assert(switchHero(x,b.id));reply(x,'meet');assert(!entry(x).choice);
        if(outcome==='remote')b.location='evermore';
        if(outcome==='fear')getRel(a,b.id).fear=80;
      }else if(outcome!=='quiet'){
        const answer=['letter','no'].includes(outcome)?outcome:'meet';
        reply(x,answer);reply(x,'no');assert.equal(entry(x).choice,answer);
        if(outcome==='apart')b.location='evermore';
        if(outcome==='lost')killPerson(x,worldRng(x),b,'Проверка');
        if(outcome==='peace')assert(switchHero(x,b.id));
      }
      const y=step(fresh(fresh(x)));
      const expected=({npc:'peace',remote:'letter',fear:'no'})[outcome]??outcome;
      assert.equal(entry(y).result.kind,expected);
      if(outcome==='peace'){
        assert.equal(getRel(y.people.get(b.id),a.id).grudge,25);
        assert.equal(y.people.get(p.id).money,270);
        assert.deepEqual(get(y),key);assert.deepEqual(y.history.slice(0,past.length),past);
      }
      const z=fresh(y),snap=serializeWorld(z);
      assert(!benchPanel(z,z.people.get(z.playerId),true).includes('data-bench='));
      tickBenches(z,[]);reply(z,'letter');assert.equal(serializeWorld(z),snap);
      assert.deepEqual(list(step(z)),list(y));assert.equal(list(z).length,2);
      for(const edit of [n=>delete n.result,n=>n.year++,n=>n.from=n.to,n=>n.result.kind='bad',n=>n.region='never']){
        const bad=fresh(y);edit(entry(bad));assert.throws(()=>fresh(bad),/письмо/);
      }
    }
    console.log('Две скамьи · память, выбор, разлука, молчание, уход, повтор и инициатива семьи OK');
  }
  console.log('Ключ · единая цена, реальная встреча, выбор участника, память помощника, переезд, утрата и смена эпохи OK');
}
