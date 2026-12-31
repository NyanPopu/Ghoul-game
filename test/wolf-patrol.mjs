import assert from 'node:assert/strict';
import { addRel, getRel, makeWorld, makePerson, worldRng } from '../src/model.mjs';
import { lunarYear } from '../src/lineage.mjs';
import { patrolPanel, patrolRegion } from '../src/wolfPatrol.mjs';
import { deserializeWorld, serializeWorld } from '../src/save.mjs';

const w=makeWorld(29); w.year=1820;
const rng=worldRng(w);
const hero=makePerson(w,rng,{born:1780,race:'werewolf',region:'oldtown',isPlayer:true});
const partner=makePerson(w,rng,{born:1790,race:'werewolf',region:'oldtown'});
w.playerId=hero.id;
for(const person of [hero,partner]){
  person.gauges.pack=50;
  person.gauges.control=80;
  person.needs.energy=80;
}
addRel(hero,partner,w.year,{trust:40});
addRel(partner,hero,w.year,{trust:40});
assert(!patrolPanel(w,hero,x=>x).includes('patrol-partner'));
assert.match(patrolRegion(w,hero,partner.id,0),/региона/);
getRel(hero,partner.id).confided=true;
const region=w.regions.find(place=>place.id==='oldtown');
const faction=[...w.factions.values()].find(group=>group.key===region.factionKey);
const danger=region.danger;
const trust=getRel(partner,hero.id).trust;
const phases=lunarYear(w.year);
const month=phases.indexOf(Math.max(...phases));
const energy=phases[month]>=75?16:12;
const safety=phases[month]>=75?4:2;
assert(danger>=safety);
assert(!deserializeWorld(serializeWorld(w)).people.get(hero.id).nature.patrol);
faction.atWarWith=[999];
assert.match(patrolRegion(w,hero,partner.id,month),/войны/);
assert.equal(hero.needs.energy,80);
faction.atWarWith=[];
partner.location='northwood';
assert.match(patrolRegion(w,hero,partner.id,month),/региона/);
partner.location='oldtown';
partner.gauges.control=5;
assert.match(patrolRegion(w,hero,partner.id,month),/контроль/);
partner.gauges.control=80;
assert.match(patrolPanel(w,hero,x=>x),/лун/);
assert.match(patrolRegion(w,hero,partner.id,month),/Опасность/);
assert.equal(hero.needs.energy,80-energy);
assert.equal(partner.needs.energy,80-energy);
assert.equal(getRel(partner,hero.id).trust,trust+4);
assert.equal(region.danger,danger-safety);
assert.equal(w.year,1820);
assert.match(patrolRegion(w,partner,hero.id,month),/уже состоялся/);
const copy=deserializeWorld(serializeWorld(w));
assert.equal(copy.people.get(hero.id).nature.patrol.partnerId,partner.id);
assert.equal(copy.people.get(partner.id).nature.patrol.partnerId,hero.id);
const bad=JSON.parse(serializeWorld(copy));
bad.people.find(p=>p.id===hero.id).nature.patrol.month=12;
assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/патруле стаи/);
console.log('Патруль: календарь, война, переезд, лунный контроль, энергия обоих и сохранение OK');
import {moonGuide} from '../src/wolfPatrol.mjs';
import {switchHero} from '../src/family.mjs';
{
 const w=makeWorld(29);w.year=1820;const r=worldRng(w);
 const a=makePerson(w,r,{born:1770,race:'werewolf',region:'oldtown',isPlayer:true});
 const b=makePerson(w,r,{born:1798,race:'werewolf',region:'oldtown'});
 a.children.push(b.id);b.parents.push(a.id);w.playerId=a.id;
 for(const [x,y] of [[a,b],[b,a]]){addRel(x,y,w.year,{trust:60});x.gauges.pack=50;x.needs.energy=80}
 a.gauges.control=80;b.gauges.control=48;
 getRel(a,b.id).confided=true;
 const offer=()=>moonGuide(w,a,b.id,month);
 assert(!offer());getRel(b,a.id).confided=true;
 assert.equal(offer().mentor.id,a.id);assert.equal(moonGuide(w,b,a.id,month).pupil.id,b.id);
 assert(!moonGuide(w,a,b.id,phases.indexOf(Math.min(...phases))));
 getRel(b,a.id).trust=49;assert(!offer());getRel(b,a.id).trust=50;
 a.needs.energy=23;const before=serializeWorld(w);patrolRegion(w,a,b.id,month,true);assert.equal(serializeWorld(w),before);
 a.needs.energy=80;assert.match(patrolRegion(w,a,b.id,month,true),/Наставник/);
 assert.equal(a.needs.energy,56);assert.equal(b.needs.energy,64);assert.equal(b.gauges.control,54);
 assert(switchHero(w,b.id));const saved=serializeWorld(w),loaded=deserializeWorld(saved);
 patrolRegion(loaded,loaded.people.get(b.id),a.id,month,true);
 assert.equal(serializeWorld(loaded),saved);
 const bad=JSON.parse(saved);bad.people.find(o=>o.id===b.id).nature.patrol.mentorId=99999;
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/патруле/);
 console.log('Семейный патруль · взаимная тайна, луна, доверие, расходы, смена героя и импорт OK');
}

import {circleAction,circlePanel,tickCircles} from '../src/moonCircle.mjs';
import {tickPledges,pledgePanel} from '../src/packPledge.mjs';
import {join,leave,council} from '../src/territories.mjs';
import {spawnChild} from '../src/model.mjs';
import {killPerson} from '../src/sim.mjs';
import {appointments} from '../src/agenda.mjs';
{
  const fresh=x=>deserializeWorld(serializeWorld(x));
  const x=makeWorld(29);x.year=1820;
  const r=worldRng(x),p=makePerson(x,r,{born:1770,race:'werewolf',region:'oldtown',isPlayer:true});
  x.playerId=p.id;
  const b=spawnChild(x,r,p,null,{born:1798,forceRace:'werewolf'});
  const chief=makePerson(x,r,{born:1780,race:'human',region:'oldtown'});
  const pack=x=>[...x.factions.values()].find(f=>f.key==='pack');
  const current=x=>pack(x).circles?.at(-1);
  join(x,chief,pack(x));join(x,p,pack(x));
  chief.stats.strength=55;chief.stats.influence=45;
  for(const a of [p,b]){
    a.needs.energy=100;
    a.gauges.control=80;a.gauges.pack=50;a.gauges.moon=60;
  }
  getRel(p,b.id).trust=getRel(b,p.id).trust=55;
  getRel(p,b.id).confided=true;
  const act=(y,id)=>circleAction(y,y.people.get(y.playerId),pack(y).id,y.year,id);
  const step=y=>{y.year++;tickCircles(y,[]);tickCircles(y,[]);return y};
  act(x,'trail');assert(!current(x));
  assert.match(patrolRegion(x,p,b.id,6),/Опасность/);
  act(x,'trail');assert(!current(x));
  getRel(b,p.id).confided=true;
  const weak=fresh(x);for(const a of [p,b])weak.people.get(a.id).nature.patrol.month=3;
  act(weak,'voice');assert(!current(weak));
  const poor=fresh(x);poor.people.get(p.id).gauges.moon=24;act(poor,'trail');assert(!current(poor));
  const next=fresh(x);act(next,'voice');act(next,'trail');
  assert.equal(next.people.get(p.id).gauges.moon,35);
  assert.equal(current(next).role,'beta');
  const save=fresh(fresh(next));step(save);
  assert.equal(current(save).result.kind,'beta');
  assert.equal(save.people.get(p.id).factionRank,2);
  assert.equal(pack(save).leaderId,chief.id);
  for(const path of ['offer','aside','lost','left','hidden','manual','missed']){
    const y=fresh(x),a=y.people.get(p.id),f=pack(y);
    const old=spawnChild(y,worldRng(y),a,null,{born:1796,forceRace:'werewolf',region:a.location});
    join(y,old,f);f.leaderId=old.id;
    a.factionRank=2;a.gauges.control=100;
    old.gauges.control=90;old.gauges.pack=50;old.needs.energy=100;
    for(const rel of [getRel(a,old.id),getRel(old,a.id)])Object.assign(rel,{trust:60,grudge:20,confided:true});
    act(y,'trail');step(y);assert.equal(current(y).result.kind,'alpha');
    const original=structuredClone(current(y));
    if(path==='manual')assert(switchHero(y,old.id));
    if(path==='aside')getRel(old,a.id).grudge=70;
    if(path==='hidden')getRel(old,a.id).confided=false;

    if(path==='left')leave(y,old);
    const j=step(fresh(fresh(y))),t=pack(j).trails?.[0];
    if(path==='hidden'){assert(!t);continue}
    if(path==='lost')killPerson(j,worldRng(j),j.people.get(old.id),'Проверка');
    const view=serializeWorld(j);circlePanel(j,j.people.get(j.playerId));assert.equal(serializeWorld(j),view);
    if(path==='manual'){act(j,'invite');act(j,'apart');assert(switchHero(j,a.id))}
    if(path==='offer'||path==='manual'){
     assert.equal(t.choice,'offer');
     const lead=j.people.get(a.id),mate=j.people.get(old.id);
     mate.needs.energy=0;patrolRegion(j,lead,old.id,0);assert(!t.end);mate.needs.energy=100;
     assert.match(patrolRegion(j,lead,old.id,0),/Опасность/);
     assert.equal(getRel(mate,a.id).grudge,8);
     const paid=serializeWorld(j);patrolRegion(j,lead,old.id,0);assert.equal(serializeWorld(j),paid);
    }
    if(path==='offer')for(const scenario of ['signal','alone','auto','grudge','lost','far','silent']){
     const v=fresh(j),pup=v.people.get(b.id),parent=v.people.get(a.id);
     pup.gauges.control=60;pup.gauges.pack=50;
     if(scenario==='grudge')getRel(pup,a.id).grudge=70;
     if(!['auto','grudge'].includes(scenario))assert(switchHero(v,b.id));
     step(v);
     const state=serializeWorld(v);circlePanel(v,pup);assert.equal(serializeWorld(v),state);
     if(!['auto','grudge','silent'].includes(scenario)){
      act(v,scenario==='alone'?'alone':'signal');act(v,'alone');assert(switchHero(v,a.id));
     }
     if(scenario==='far'||scenario==='alone')pup.location='silvercoast';
     if(scenario==='lost')killPerson(v,worldRng(v),pup,'Проверка');
     const snapshot=structuredClone(pack(v).trails);
     const loaded=step(fresh(fresh(v))),out=pack(loaded).thirds[0],kind=({auto:'signal',grudge:'alone',silent:'wait'})[scenario]??scenario;
     assert.equal(out.end.kind,kind,scenario);
     assert.equal(out.end.gain,kind==='signal'?10:kind==='alone'?7:0);
     assert.deepEqual(pack(loaded).trails,snapshot);
     const again=step(fresh(loaded));assert.deepEqual(pack(again).thirds,[out]);
     assert.equal(again.history.filter(e=>e.thirdTrace).length,1);
    }
    const after=step(fresh(j));
    assert.deepEqual(current(after),original);
    assert.equal(pack(after).trails[0].end.kind,['manual','offer'].includes(path)?'paired':path);
    assert.equal(after.history.filter(h=>h.wolfTrail).length,1);
    const corrupt=JSON.parse(serializeWorld(after)),tr=corrupt.factions.find(g=>g.id===f.id).trails;
    tr.push(tr[0]);assert.throws(()=>deserializeWorld(JSON.stringify(corrupt)));
  }
  for(const outcome of ['alpha','fail','gone','left','changed','busy','lost','npc','silence']){
    const y=fresh(x),a=y.people.get(p.id),peer=y.people.get(b.id),f=pack(y);
    a.factionRank=2;a.gauges.control=70;
    act(y,'trail');assert.equal(current(y).role,'alpha');
    const before=serializeWorld(y);assert.match(circlePanel(y,a),/через год|итог в/);assert.equal(before,serializeWorld(y));
    if(outcome==='busy')f.decision=y.year+1;
    if(outcome==='gone')killPerson(y,worldRng(y),peer,'Проверка');
    else if(outcome==='lost'){killPerson(y,worldRng(y),a,'Проверка');assert(switchHero(y,b.id));}
    else if(outcome==='left')leave(y,a);
    else if(outcome==='changed')f.leaderId=a.id;
    else if(outcome!=='npc'){
      assert(switchHero(y,b.id));
      assert(appointments(y,peer).some(s=>s.title==='Круг большой луны'&&s.date===1820));
      if(outcome!=='silence'){
        act(y,outcome==='fail'?'no':'yes');act(y,'no');
      }
    }
    const z=step(fresh(fresh(y))),v=current(z).result;
    const expected=({gone:'fail',npc:'alpha',silence:'fail'})[outcome]??outcome;
    assert.equal(v.kind,expected);
    assert.equal(pack(z).leaderId,['alpha','changed'].includes(expected)?p.id:chief.id);
    if(expected==='alpha')assert.equal(pack(z).decision,1821);
    assert.equal(z.history.filter(h=>h.circle).length,2);
    if(outcome==='npc'){
      const petition=x=>pack(x).pledges?.at(-1);
      const next=x=>{x.year++;tickPledges(x,[]);tickPledges(x,[]);return x};
      const start=next(fresh(z));
      assert.equal(petition(start).wish,'ally');
      const region=x=>x.regions.find(r=>r.id===petition(x).region);
      const leader=x=>x.people.get(p.id);
      const remembered=x=>x.history.filter(h=>h.pledge);
      for(const kind of ['kept','other','change','lost','wait','border']){
        const m=fresh(start),v=leader(m),c=petition(m);
        const snapshot=serializeWorld(m);
        assert.match(pledgePanel(m,v),/Слово дозорного/);assert.equal(serializeWorld(m),snapshot);
        const rel=getRel(m.people.get(b.id),v.id);
        rel.trust=50;
        v.money=1499;council(m,v,region(m),'ally');
        assert.equal(v.money,1499);assert(!c.policy);
        if(['kept','other'].includes(kind)){
          v.money=5000;
          const choose=kind==='kept'?region(m):m.regions.find(r=>r.factionKey==='council');
          council(m,v,choose,'ally');council(m,v,region(m),'ally');
          assert.equal(v.money,3500);assert.equal(c.policy.region,choose.id);
          assert(switchHero(m,b.id));
        }
        if(kind==='change')leave(m,v);
        if(kind==='lost')killPerson(m,worldRng(m),m.people.get(b.id),'Проверка');
        if(kind==='border')region(m).factionKey='infernal';
        if(kind==='wait'){next(m);assert(!petition(m).end);}
        const done=next(fresh(fresh(m)));
        assert.equal(petition(done).end.kind,kind);
        if(kind==='lost')assert.equal(done.people.get(b.id).died,m.year);
        else assert.equal(getRel(done.people.get(b.id),p.id).trust,({kept:60,other:46,wait:47})[kind]??50);
        assert.equal(remembered(done).length,2);
        const after=next(fresh(done));
        assert.deepEqual(petition(after),petition(done));assert.deepEqual(remembered(after),remembered(done));
        assert.deepEqual(current(after),current(z));
        for(const edit of [n=>delete n.end,n=>n.target=99999,n=>n.start++,n=>n.peer=n.leader]){
          const bad=fresh(done);edit(petition(bad));assert.throws(()=>fresh(bad),/просьба дозорного/);
        }
      }
      for(const target of ['fortify','invest','truce']){
        const m=fresh(z),f=pack(m),v=leader(m),r=m.regions.find(x=>x.id==='oldtown');
        if(target==='truce'){
          const g=[...m.factions.values()].find(x=>x.key===r.factionKey);
          g.atWarWith.push(f.id);f.atWarWith.push(g.id);
        }else{r.factionKey='pack';r.danger=target==='fortify'?70:20;}
        next(m);v.money=5000;f.treasury=3000;
        assert.equal(petition(m).wish,target);
        council(m,v,r,target);council(m,v,r,target);
        assert.equal(f.treasury,target==='fortify'?1800:3000);
        assert.equal(v.money,target==='invest'?2500:5000);
        assert.equal(petition(next(fresh(m))).end.kind,'kept');
      }
      console.log('Дозорный · четыре просьбы, шесть исходов, цена и единственная реакция после импорта OK');
    }
    if(outcome==='lost'){
      const legacy=fresh(z);
      current(legacy).result.score=null;
      const fixed=fresh(legacy);
      assert.equal(current(fixed).result.score,0);
      assert.deepEqual(fixed.history,z.history);
    }
    const persisted=fresh(z);step(persisted);assert.deepEqual(current(persisted),current(z));
    assert.equal(persisted.history.filter(h=>h.circle).length,2);
    for(const edit of [n=>delete n.result,n=>n.month=3,n=>n.pack++,n=>n.candidate=n.peer,n=>n.result.score=250]){
      const bad=fresh(z);edit(current(bad));assert.throws(()=>fresh(bad),/лунного круга/);
    }
  }
  console.log('Круг · патруль, поддержка, полномочия, смерть, смена власти и две загрузки OK');
}