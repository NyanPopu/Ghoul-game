import assert from 'node:assert/strict';
import { makePerson, makeWorld, spawnChild, worldRng } from '../src/model.mjs';
import { takeFallenTrial } from '../src/fallenTrial.mjs';
import { deserializeWorld, serializeWorld } from '../src/save.mjs';

const w=makeWorld(29); w.year=1820;
const rng=worldRng(w);
const hero=makePerson(w,rng,{born:1780,race:'fallen',region:'oldtown',isPlayer:true});
const child=spawnChild(w,rng,hero,null,{born:1802,forceRace:'human'});
w.playerId=hero.id;
hero.money=500; hero.needs.energy=80;
hero.gauges.holy=20; hero.gauges.dark=70;
assert(!deserializeWorld(serializeWorld(w)).people.get(hero.id).nature.fallenTrial);
assert.match(takeFallenTrial(w,hero,'light'),/регион/);
hero.location='evermore';
assert.match(takeFallenTrial(w,hero,'dark'),/регион/);
assert.match(takeFallenTrial(w,hero,'light'),/баланс 74/);
assert.equal(hero.gauges.holy,32); assert.equal(hero.gauges.dark,58);
assert.equal(hero.money,280); assert.equal(hero.needs.energy,68);
assert.equal(w.year,1820); assert.equal(child.parents[0],hero.id);
const c=deserializeWorld(serializeWorld(w));
const p=c.people.get(hero.id);
p.location='forgotten';
p.gauges.holy=60; p.gauges.dark=42;
assert.match(takeFallenTrial(c,p,'dark'),/уже пройдено/);
c.year++;
const susp=p.stats.suspicion;
assert.match(takeFallenTrial(c,p,'dark'),/баланс 100/);
assert.equal(p.gauges.holy,51); assert.equal(p.gauges.dark,51);
assert.equal(p.stats.suspicion,susp+5); assert.equal(p.money,280);
const bad=JSON.parse(serializeWorld(c));
bad.people.find(person=>person.id===hero.id).nature.fallenTrial.year++;
assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/испытании падшего/);
console.log('Падшие: баланс, расходы, регионы, смена стороны, хронология и родство OK');

import {wingsPanel,wingsAction} from '../src/wings.mjs';
import {yearlyNature} from '../src/lineage.mjs';
import {cast} from '../src/powers.mjs';
import {switchHero} from '../src/family.mjs';
import {killPerson} from '../src/sim.mjs';
{
  const fresh=w=>deserializeWorld(serializeWorld(w));
  const owner=w=>w.people.get(hero.id),wings=w=>owner(w).nature.wings;
  const step=(w,dark)=>{
    w.year++;
    const q=owner(w);
    q.gauges.holy=50;q.gauges.dark=dark;
    yearlyNature(w,q);yearlyNature(w,q);
  };
  assert.deepEqual(wings(c).trials,[{year:1820,side:'light'},{year:1821,side:'dark'}]);
  assert.equal(wings(c).streak,0);
  for(const key of ['heal','shadowM','redeem','wingForm']){
    const z=fresh(c),q=owner(z);q.rank=4;q.gauges.holy=q.gauges.dark=60;
    assert(cast(z,q,key,worldRng(z)).ok);
    assert.equal(q.gauges.balance,100-Math.abs(q.gauges.holy-q.gauges.dark));
  }
  step(c,70);assert.equal(wings(c).streak,1);
  step(c,71);assert.equal(wings(c).streak,0);
  step(c,50);step(c,40);
  const x=fresh(fresh(c)),q=owner(x),kid=x.people.get(child.id);
  kid.location=q.location;kid.needs.energy=80;
  assert.equal(wings(x).streak,2);
  wingsAction(x,q,q.id,x.year,'share',kid.id);
  assert(!wings(x).keeper);
  step(x,30);step(x,95);
  assert.equal(wings(x).streak,3);
  assert.equal(x.history.filter(e=>e.title==='Парные перья').length,1);
  const before=serializeWorld(x);
  assert.match(wingsPanel(x,q),/Разделить право/);
  assert.equal(wingsPanel(x,kid),'');
  wingsAction(x,q,q.id,x.year-1,'share',kid.id);
  wingsAction(x,q,q.id,x.year,'share',q.id);
  wingsAction(x,q,q.id,x.year,'forgotten');
  assert.equal(serializeWorld(x),before);
  q.name='ЗабытоеИмя';
  for(let i=0;i<2;i++)wingsAction(x,q,q.id,x.year,'share',kid.id);
  assert.equal(x.history.filter(e=>e.title==='Перо на ладони').length,1);
  const to=x.regions.find(r=>r.id==='evermore');
  to.claim={by:1,year:x.year};
  wingsAction(x,q,q.id,x.year,'evermore');
  assert.equal(wings(x).flights.length,0);
  delete to.claim;
  const cost=q.needs.energy,balance=q.money;
  wingsAction(x,q,q.id,x.year,'evermore');
  assert.equal(q.needs.energy,cost-8);assert.equal(q.money,balance);
  assert.equal(q.location,'evermore');assert(q.visited.includes('evermore'));
  const living=fresh(x);
  killPerson(x,worldRng(x),q,'Проверка');
  assert(switchHero(x,kid.id));
  const y=fresh(fresh(x)),heir=y.people.get(kid.id);
  assert.equal(y.year,1827);
  assert.doesNotMatch(wingsPanel(y,heir),/ЗабытоеИмя|Падший|ангел/);
  wingsAction(y,heir,q.id,y.year,'evermore');
  assert.equal(heir.needs.energy,80);
  y.year++;
  heir.jailedUntil=1830;wingsAction(y,heir,q.id,y.year,'evermore');
  assert.equal(wings(y).flights.length,1);
  heir.jailedUntil=null;
  wingsAction(y,heir,q.id,y.year,'evermore');
  assert.equal(heir.needs.energy,72);
  assert.equal(heir.location,'evermore');
  assert.deepEqual(wings(fresh(y)).flights.map(f=>f.by),[q.id,kid.id]);
  y.year++;
  wingsAction(y,heir,q.id,y.year,'forgotten');
  assert.equal(wings(y).flights.length,2);
  assert.equal(heir.location,'evermore');
  for(const branch of ['memory','together','far','refused','lost']){
    const z=fresh(branch==='memory'?y:living),a=owner(z),b=z.people.get(kid.id);
    if(branch!=='memory'){
      assert(switchHero(z,b.id));z.year++;
      wingsAction(z,b,a.id,z.year,'evermore');
      const rel=a.rels.find(r=>r.with===b.id);rel.trust=90;rel.grudge=branch==='refused'?80:0;
      if(branch==='far')a.location='forgotten';
    }
    const original=structuredClone(wings(z).flights);
    const site=z.regions.find(x=>x.id==='evermore');site.guard=98;
    b.needs.energy=5;wingsAction(z,b,a.id,z.year,'sun');assert(!wings(z).flame);
    b.needs.energy=60;b.stats.stability=40;
    for(let i=0;i<2;i++)wingsAction(z,b,a.id,z.year,branch==='far'?'shade':'sun');
    assert.equal(b.needs.energy,54);
    if(branch==='lost')killPerson(z,worldRng(z),b,'Проверка');
    z.year++;tickFlames(z);tickFlames(z);
    assert.equal(wings(z).flame.answer,branch);
    const v=fresh(fresh(z));v.year++;tickFlames(v);tickFlames(v);
    assert.equal(wings(v).flame.result.gain,{memory:4,together:12,far:2,refused:0,lost:0}[branch]);
    assert.deepEqual(wings(fresh(v)).flights,original);
    assert.equal(v.history.filter(h=>h.title==='Два огня').length,3);
    wings(v).flame.site='wrong';assert.throws(()=>fresh(v));
  }
  for(const edit of [n=>n.keeper.person=9999,n=>n.streak=1,n=>n.flights[1].year--,n=>n.trials[0].side='dark']){
    const broken=fresh(y);edit(wings(broken));
    assert.throws(()=>fresh(broken),/парных перьях/);
  }
  console.log('Перья · точные шкалы, срыв и восстановление, общий лимит, утрата, смена героя и переезд OK');
}

import {tickFlames} from '../src/wings.mjs';