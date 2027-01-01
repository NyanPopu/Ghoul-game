import assert from 'node:assert/strict';
import { addRel, getRel, makePerson, makeWorld, spawnChild, worldRng } from '../src/model.mjs';
import { holdCouncil } from '../src/hybridCouncil.mjs';
import { deserializeWorld, serializeWorld } from '../src/save.mjs';
import { killPerson } from '../src/sim.mjs';

const w=makeWorld(29); w.year=1820;
const rng=worldRng(w);
const a=makePerson(w,rng,{born:1760,race:'vampire',region:'oldtown'});
const b=makePerson(w,rng,{born:1760,race:'werewolf',region:'oldtown'});
const hero=spawnChild(w,rng,a,b,{born:1780,forceRace:'hybrid'});
const stranger=makePerson(w,rng,{born:1760,race:'vampire',region:'oldtown'});
hero.isPlayer=true; w.playerId=hero.id;
hero.nature.origins=['vampire','werewolf']; hero.nature.awake=true;
hero.gauges.first=30; hero.gauges.second=60; hero.gauges.stabilityG=50;
for(const person of [hero,a,b,stranger])person.needs.energy=80;
for(const person of [a,b,stranger]){
  addRel(hero,person,w.year,{trust:40}); addRel(person,hero,w.year,{trust:40});
}
const old=deserializeWorld(serializeWorld(w));
assert(!old.people.get(hero.id).nature.council);
assert.match(holdCouncil(w,hero,stranger.id,b.id),/родственника/);
b.location='northwood';
assert.match(holdCouncil(w,hero,a.id,b.id),/регионе/);
b.location='oldtown';
const trust=getRel(a,hero.id).trust;
const next=w.nextId;
assert.match(holdCouncil(w,hero,a.id,b.id),/слабая линия \+12/);
assert.equal(hero.gauges.first,42);assert.equal(hero.gauges.second,60);assert.equal(hero.gauges.stabilityG,62);
assert.equal(hero.needs.energy,65);assert.equal(a.needs.energy,74);assert.equal(b.needs.energy,74);
assert.equal(getRel(a,hero.id).trust,trust+4);
assert.equal(w.nextId,next);assert.equal(w.year,1820);
assert.deepEqual(hero.parents,[a.id,b.id]);
const saved=serializeWorld(w), copy=deserializeWorld(saved);
const player=copy.people.get(hero.id);
assert.deepEqual(player.nature.council,{year:1820,region:'oldtown',firstId:a.id,secondId:b.id});
assert.match(holdCouncil(copy,player,a.id,b.id),/уже проведён/);
copy.year++;
killPerson(copy,worldRng(copy),copy.people.get(b.id),'Проверка');
assert.match(holdCouncil(copy,player,a.id,b.id),/живых/);
assert.doesNotThrow(()=>deserializeWorld(serializeWorld(copy)));
const bad=JSON.parse(saved);
bad.people.find(person=>person.id===hero.id).nature.council.secondId=9999;
assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/совете рода/);
console.log('Совет рода: родственники, затраты, переезд, смерть, общий год, ID и сохранение OK');

import {ritual} from '../src/natureView.mjs';
import {passVerse,songPanel} from '../src/refrain.mjs';
import {switchHero} from '../src/family.mjs';
import {publicIdentityText} from '../src/journal.mjs';
{
  const fresh=w=>deserializeWorld(serializeWorld(w)),song=w=>w.people.get(hero.id).nature.refrain;
  assert.equal(publicIdentityText('1820: Совет двух линий · Старое Имя.'),'1820: Семейный совет помог близкому человеку.');
  assert.match(publicIdentityText('Совет двух линий · слабая линия +12, устойчивость +12.'),/слабая линия/);
  for(const first of [0,1]){
    const z=deserializeWorld(saved),p=z.people.get(hero.id);
    const original=structuredClone(p.nature.council);
    const child=spawnChild(z,worldRng(z),p,null,{born:1797,forceRace:'human'});
    const next=spawnChild(z,worldRng(z),child,null,{born:1814,forceRace:'vampire'});
    delete child.nature.latent;
    getRel(child,p.id).trust=48;getRel(next,child.id).trust=60;
    const power=p.gauges.stabilityG;
    ritual(z,p,'gift'+first);ritual(z,p,'gift'+(1-first));
    assert(!song(z).second);assert.equal(p.gauges.stabilityG,power-5);
    z.year++;
    p.gauges.first=34;p.gauges.second=65;
    holdCouncil(z,p,a.id,b.id);assert.equal(p.nature.council.year,1821);
    ritual(z,p,'gift'+first);assert(!song(z).second);
    z.year=1830;ritual(z,p,'gift'+(1-first));
    assert.deepEqual(song(z).source,original);assert.equal(song(z).second.year,1830);
    const prior=serializeWorld(z);
    passVerse(z,p,p.id,z.year,'pass',stranger.id);
    passVerse(z,p,p.id,z.year,'sing');
    assert.equal(serializeWorld(z),prior);
    child.location='northwood';passVerse(z,p,p.id,z.year,'pass',child.id);
    assert.equal(song(z).chain.length,0);
    child.location=p.location;getRel(child,p.id).trust=34;
    passVerse(z,p,p.id,z.year,'pass',child.id);
    assert.equal(song(z).chain.length,0);
    getRel(child,p.id).trust=35;
    for(let i=0;i<2;i++)passVerse(z,p,p.id,z.year,'pass',child.id);
    assert.equal(song(z).chain.length,1);
    killPerson(z,worldRng(z),p,'Проверка');
    assert(switchHero(z,child.id));
    passVerse(z,child,p.id,z.year,'pass',next.id);assert.equal(song(z).chain.length,1);
    z.year++;
    const archive=serializeWorld(z);
    passVerse(z,child,p.id,z.year,'sing');
    for(let i=0;i<2;i++)assert.doesNotMatch(songPanel(z,child),/вампир|оборотень|data-verse="sing"/i);
    assert.equal(serializeWorld(z),archive);
    passVerse(z,child,p.id,z.year,'pass',next.id);
    assert(switchHero(z,next.id));
    assert.equal(song(z).chain.length,2);
    z.year++;
    const round=fresh(fresh(z)),last=round.people.get(next.id);
    assert.deepEqual(song(round).source,original);
    last.nature.inheritedYear=round.year;
    passVerse(round,last,p.id,round.year,'sing');assert(!song(round).played);
    round.year++;last.needs.energy=14;
    passVerse(round,last,p.id,round.year,'sing');assert(!song(round).played);
    last.needs.energy=50;last.stats.health=40;last.stats.agility=45;
    for(let i=0;i<2;i++)passVerse(round,last,p.id,round.year,'sing');
    assert.equal(last.stats.health,58);assert.equal(last.stats.agility,50);assert.equal(last.needs.energy,35);
    assert.equal(last.nature.inheritedYear,round.year);
    assert.equal(round.history.filter(h=>h.title==='Третья чашка').length,1);
    assert.deepEqual(song(fresh(round)),song(round));
    for(const mode of ['table','post']){
      const m=fresh(round),host=m.people.get(last.id),source=m.people.get(p.id);
      const old=structuredClone(song(m));m.year++;
      host.location=original.region;host.needs.energy=45;host.needs.mood=20;host.stats.stability=20;
      const one=m.people.get(original.firstId),two=m.people.get(original.secondId);
      for(const q of [one,two]){q.location=original.region;Object.assign(getRel(q,source.id),{trust:80,grudge:0});}
      two.location='northwood';one.name=two.name='СтароеИмя';
      for(let j=0;j<2;j++)passVerse(m,host,p.id,m.year,mode);
      assert.equal(host.needs.energy,39);assert(switchHero(m,child.id));
      const saved=fresh(fresh(m));
      for(let i=0;i<4;i++){saved.year++;tickSupper(saved);tickSupper(saved);}
      const {supper,...base}=song(saved);
      assert.deepEqual(base,old);
      assert.deepEqual(supper.answers,mode==='table'?['arrive','decline']:['letter','letter']);
      assert.equal(supper.result.gain,mode==='table'?9:12);
      assert.equal(saved.history.filter(e=>e.title==='Место для гостя').length,4);
      const raw=serializeWorld(saved);assert.doesNotMatch(songPanel(saved,saved.people.get(child.id)),/СтароеИмя|вампир|оборотень/i);
      assert.equal(serializeWorld(saved),raw);
      killPerson(m,worldRng(m),one,'Проверка');m.year++;tickSupper(m);assert.equal(song(m).supper.answers[0],'gone');
      song(saved).supper.result.gain=999;assert.throws(()=>fresh(saved));
    }
    for(const edit of [n=>n.chain[1].holder=child.id,n=>n.played.year=1820,n=>n.source.firstId=9999,n=>n.second.index=first]){
      const broken=fresh(round);edit(song(broken));assert.throws(()=>fresh(broken),/песни|совете рода/);
    }
  }
  console.log('Две чашки · порядок партий, старый совет, скрытая передача через человека и единый дар OK');
}

import {tickSupper} from '../src/refrain.mjs';