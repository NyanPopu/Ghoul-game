import {tickEchoes,answerEcho,echoPanel} from '../src/echo.mjs';
import assert from 'node:assert/strict';
import { addRel, getRel, makePerson, makeWorld, spawnChild, worldRng } from '../src/model.mjs';
import { changeIdentity, identityGate } from '../src/vampireIdentity.mjs';
import { nature, yearlyNature } from '../src/lineage.mjs';
import { purchaseAsset, ownedAssets } from '../src/assets.mjs';
import { deserializeWorld, serializeWorld } from '../src/save.mjs';
import { killPerson } from '../src/sim.mjs';

const world = makeWorld(29);
world.year = 1820;
const rng = worldRng(world);
const hero = makePerson(world,rng,{born:1760,race:'vampire',region:'northwood',isPlayer:true});
world.playerId = hero.id;
const child = spawnChild(world,rng,hero,null,{born:1790,forceRace:'human'});
const friend = makePerson(world,rng,{born:1790,race:'human',region:'northwood'});
for (const other of [friend, child]) {
  addRel(hero, other, world.year, { trust: 40 });
  addRel(other, hero, world.year, { trust: 40 });
}
hero.money = 100000;
hero.stats.suspicion = 70;
hero.needs.energy = 80;
purchaseAsset(world, hero, 'n_cottage');
const house = ownedAssets(world, hero)[0];
assert(house);
const old = hero.name;
const surname = hero.surname;
const relativeTrust = getRel(child, hero.id).trust;
const friendTrust = getRel(friend, hero.id).trust;
const nextId = world.nextId;
assert.match(changeIdentity(world, hero, '<script>'), /Допустимы/);
assert.equal(hero.needs.energy, 80);
assert.match(changeIdentity(world, hero, 'Аурелия-Ночь'), /Новая личина/);
assert.equal(hero.name, 'Аурелия-Ночь');
assert.equal(hero.surname, surname);
assert.equal(world.nextId, nextId);
assert.equal(world.year, 1820);
assert.equal(hero.stats.suspicion, 40);
assert.equal(hero.needs.energy, 70);
assert.equal(getRel(friend, hero.id).trust, friendTrust - 8);
assert.equal(getRel(child, hero.id).trust, relativeTrust);
assert.equal(ownedAssets(world, hero)[0].id, house.id);
assert.deepEqual(nature(hero).formerNames, [{ name: old, year: 1820 }]);
assert.match(identityGate(world, hero, false), /1832/);
yearlyNature(world, hero);
assert.equal(hero.stats.suspicion, 40);
const serialized = serializeWorld(world);
const restored = deserializeWorld(serialized);
const restoredHero = restored.people.get(hero.id);
assert.equal(restoredHero.name, hero.name);
assert.equal(restoredHero.children[0], child.id);
assert.equal(restored.people.get(child.id).parents[0], hero.id);
assert.equal(nature(restoredHero).formerNames[0].name, old);
const invalid = JSON.parse(serialized);
invalid.people.find(person => person.id === hero.id).nature.formerNames[0].year = 1821;
assert.throws(() => deserializeWorld(JSON.stringify(invalid)), /прежних именах/);
restored.year = 1832;
assert.match(changeIdentity(restored, restoredHero), /Документы обновлены/);
assert.equal(restoredHero.stats.suspicion, 28);
assert.equal(nature(restoredHero).formerNames.length, 1);
const legacy = JSON.parse(serializeWorld(restored));
delete legacy.people.find(person => person.id === hero.id).nature.formerNames;
assert.equal(nature(deserializeWorld(JSON.stringify(legacy)).people.get(hero.id)).identity, 1832);
restored.wills[hero.id] = child.id;
killPerson(restored,worldRng(restored),restoredHero,'Проверка наследства');
assert(ownedAssets(restored, restored.people.get(child.id)).some(asset => asset.id === house.id));
console.log('Личины: ограничения, имена, родство, доверие, наследство и сохранение OK');

import {switchHero} from '../src/family.mjs';
import {yearTick} from '../src/sim.mjs';
import {identityPanel} from '../src/vampireIdentity.mjs';
import {witnessInbox,replyToArchive,tickWitnesses,witnessCandidates,publicIdentityText} from '../src/witness.mjs';
const reload=w=>deserializeWorld(serializeWorld(w));
function scene(){
 const w=makeWorld(74);w.year=2020;
 const r=worldRng(w),p=makePerson(w,r,{race:'vampire',born:1960,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.name='Староеимя';p.stats.suspicion=60;p.needs.energy=80;
 const q=spawnChild(w,r,p,null,{born:1990,forceRace:'human',region:p.location});
 const f=makePerson(w,r,{born:1994,race:'human',region:p.location});
 for(const a of [q,f]){
   addRel(p,a,w.year,{trust:80});addRel(a,p,w.year,{trust:65});
   getRel(p,a.id).trust=55;getRel(a,p.id).trust=51;a.traits=['loyal'];
 }
 return {w,p,q,f,r};
}
const last=p=>p.nature.formerNames.at(-1).witness;
const story=w=>w.history.filter(e=>e.title==='Свидетель новой жизни');
{
 const {w,p,q,f}=scene();
 const r=getRel(p,f.id),back=getRel(f,p.id);
 for(const [obj,key,value] of [[p,'born',1961],[f,'born',2003],[f,'location','oldtown'],[f,'jailedUntil',2022],
    [r,'met',false],[back,'met',false],[r,'trust',49],[f,'died',2019],[w,'pending',{}]]) {
   const before=obj[key];obj[key]=value;
   changeIdentity(w,p,'Элиан',f.id);
   assert.equal(p.needs.energy,80);assert.equal(p.name,'Староеимя');assert(!back.confided);
   obj[key]=before;
 }
 assert.equal(witnessCandidates(w,p).length,2);
 f.race='witch';assert(witnessCandidates(w,p).includes(f));f.race='human';
 assert.match(changeIdentity(w,p,undefined,q.id),/недоступен/);
 assert.match(changeIdentity(w,p,'Элиан',f.id),/Ответ через год/);
 assert.equal(back.trust,51);assert.equal(back.confided,true);
 assert.equal(getRel(q,p.id).trust,51);
 assert.equal(w.playerChronicle.some(t=>t.includes('Староеимя')),false);
 assert(!JSON.stringify(story(w)).includes('Староеимя'));
 assert(!publicIdentityText('2020: Новая личина · Староеимя → Элиан. Подозрения −30.').includes('Староеимя'));
 assert(!publicIdentityText('Документы обновлены на имя Староеимя. Подозрения −12.').includes('Староеимя'));
 const original=structuredClone(story(w)[0]);
 assert(switchHero(w,q.id));assert.equal(identityPanel(w,p,String),'');
 const restored=reload(reload(w));assert.equal(restored.year,2020);
 const owner=restored.people.get(p.id);
 restored.year++;restored.people.get(f.id).name='Другоеимя';
 tickWitnesses(restored);
 assert.equal(last(owner).result,'cover');assert.equal(owner.stats.suspicion,18);
 assert.equal(getRel(owner,f.id).trust,63);
 assert.deepEqual(story(restored)[0],original);assert.equal(story(restored).length,2);
 const again=reload(restored);tickWitnesses(again);again.year++;tickWitnesses(again);
 assert.deepEqual(story(again),story(restored));assert.equal(again.people.get(p.id).stats.suspicion,18);
 const bad=reload(w);last(bad.people.get(p.id)).id=900000;
 assert.throws(()=>reload(bad),/свидетел/);
 last(owner).resolved=2019;assert.throws(()=>reload(restored),/свидетел/);
}
for(const outcome of ['report','quiet','loss','ownerLoss']){
 const {w,p,q,r}=scene();q.traits=outcome==='report'?['coward']:[];getRel(q,p.id).trust=45;
 changeIdentity(w,p,'Элиан',q.id);
 if(outcome==='loss')killPerson(w,r,q,'Старость');
 if(outcome==='ownerLoss'){killPerson(w,r,p,'Старость');assert(switchHero(w,q.id));}
 w.year++;tickWitnesses(w);
 assert.equal(last(p).result,outcome==='ownerLoss'?'loss':outcome);
 assert.equal(p.stats.suspicion,outcome==='report'?48:30);assert.equal(story(reload(w)).length,2);
}
{
 const {w,p,q}=scene();
 changeIdentity(w,p,'Элиан',q.id);
 assert(switchHero(w,q.id));const loaded=reload(w);
 yearTick(loaded);
 const a=loaded.people.get(p.id),b=loaded.people.get(q.id);
 assert.equal(last(a).result,'offered');assert.equal(loaded.year,2021);
 const id=loaded.nextId;const before=serializeWorld(loaded);
 assert.match(witnessInbox(loaded,b),/data-archive-reply/);assert(!witnessInbox(loaded,b).includes('Староеимя'));
 assert.equal(serializeWorld(loaded),before);
 const copy=reload(loaded);copy.year++;tickWitnesses(copy);assert.equal(last(copy.people.get(p.id)).result,'quiet');reload(copy);
 loaded.pending=null;
 assert.match(replyToArchive(loaded,b,p.id,2020,'loss'),/недоступен/);
 assert.match(replyToArchive(loaded,b,p.id,2019,'report'),/недоступен/);
 const level=a.stats.suspicion;
 assert.match(replyToArchive(loaded,b,p.id,2020,'report'),/архив/);
 assert.match(replyToArchive(loaded,b,p.id,2020,'cover'),/недоступен/);
 assert.equal(a.stats.suspicion,level+18);assert.equal(loaded.nextId,id);
 assert.equal(story(reload(loaded)).length,2);
}
console.log('Свидетель · согласие, тайна, смена героя, решения NPC, смерть и единый срок OK');

import {hearingPanel,respondHearing,tickHearings} from '../src/vampireHearing.mjs';
import {join} from '../src/territories.mjs';
function councilScene(cover=true){
 const a=scene(),{w,p,q,f}=a;
 const council=[...w.factions.values()].find(x=>x.key==='council');
 join(w,f,council);
 if(!cover)getRel(q,p.id).trust=15;
 p.gauges.blood=60;p.stats.influence=25;p.stats.humanity=44;p.stats.selfControl=35;
 changeIdentity(w,p,'Элиан',q.id);
 w.year++;tickWitnesses(w);
 return {...a,council};
}
for(const who of ['owner','witness']){
 const {w,p,q,r}=scene();
 changeIdentity(w,p,'Элиан',q.id);
 killPerson(w,r,who==='owner'?p:q,'Старость');
 if(who==='owner')assert(switchHero(w,q.id));
 const saved=reload(reload(w));saved.year++;tickWitnesses(saved);
 assert.equal(last(saved.people.get(p.id)).result,'loss');
 assert.equal(story(reload(saved)).length,2);
}
for(const verdict of ['oath','free','seal','defend']){
 const cover=['oath','free'].includes(verdict);
 const {w,p,q,f,council:c}=councilScene(cover);
 const id=w.nextId,opened=w.year,first=structuredClone(w.history.at(-1)),power=c.power,rep=c.rep;
 const s=last(p);
 assert.equal(s.hearing.chair,f.id);assert.equal(s.hearing.faction,c.id);
 assert.equal(first.hearing.faction,c.id);assert(!JSON.stringify(first).includes('Староеимя'));
 const act=(choice=verdict)=>respondHearing(w,p,c.id,opened,choice);
 assert.match(act(cover?'seal':'free'),/недоступен/);
 assert.match(respondHearing(w,p,c.id+1,opened,verdict),/недоступно/);
 assert.match(respondHearing(w,p,c.id,opened-1,verdict),/недоступно/);
 assert(switchHero(w,q.id));assert.equal(hearingPanel(w,p),'');assert.match(act(),/недоступно/);
 assert(switchHero(w,p.id));
 w.pending={};assert.match(act(),/недоступно/);w.pending=null;
 p.jailedUntil=2025;assert.match(act(),/недоступно/);p.jailedUntil=null;
 if(verdict!=='free'){
   p.gauges.blood=11;p.stats.influence=11;
   const before=serializeWorld(w);assert.match(act(),/недоступен/);assert.equal(serializeWorld(w),before);
   p.gauges.blood=60;p.stats.influence=25;
 }
 // Другое имя организации и новый глава не сбрасывают возможность ответа.
 c.name='Новая печать';join(w,q,c);c.leaderId=q.id;
 w.year++;tickHearings(w,[]);
 const before=serializeWorld(w);
 assert.match(hearingPanel(w,p),/сменил главу/);assert.match(hearingPanel(w,p),/Новая печать/);
 assert.equal(serializeWorld(w),before);
 act();assert.equal(s.hearing.end.verdict,verdict);assert.equal(s.hearing.end.chair,q.id);
 assert.equal(s.hearing.chair,f.id);assert.equal(w.nextId,id);
 assert.equal(p.gauges.blood,verdict==='seal'?40:verdict==='oath'?48:60);
 assert.equal(p.stats.influence,verdict==='oath'?33:verdict==='defend'?13:25);
 assert.equal(p.stats.suspicion,cover?18:verdict==='seal'?30:40);
 assert.equal(c.power,power+(verdict==='seal'?6:0));
 assert.equal(c.rep,rep+(verdict==='oath'?5:verdict==='defend'?-6:0));
 assert.equal(p.stats.humanity,verdict==='defend'?54:44);
 assert.equal(p.stats.selfControl,verdict==='free'?41:35);
 assert.deepEqual(w.history.at(-2),first);
 const saved=reload(reload(w));const hero=saved.people.get(p.id);
 const old=serializeWorld(saved);
 assert.match(respondHearing(saved,hero,c.id,opened,verdict),/недоступно/);
 tickHearings(saved,[]);tickWitnesses(saved);assert.equal(serializeWorld(saved),old);
 assert.equal(hearingPanel(saved,hero),'');assert.equal(saved.history.filter(e=>e.hearing).length,2);
}
for(const cover of [true,false]){
 const {w,p,council:c}=councilScene(cover);
 w.year+=2;tickHearings(w,[]);tickHearings(w,[]);
 assert.equal(last(p).hearing.end.verdict,cover?'lapsed':'ignored');
 assert.equal(p.stats.suspicion,cover?18:56);assert.equal(reload(w).factions.get(c.id).history.length,2);
}
{
 const {w,p,q,r}=councilScene();
 for(const [key,value] of [['faction',9999],['chair',8888],['end',{year:w.year+3,verdict:'oath',chair:null}]]){
   const copy=reload(w);last(copy.people.get(p.id)).hearing[key]=value;
   assert.throws(()=>reload(copy),/Совета древних/);
 }
 const old=reload(w);delete last(old.people.get(p.id)).hearing;
 const imported=reload(old);tickWitnesses(imported);tickHearings(imported,[]);
 assert(!last(imported.people.get(p.id)).hearing);
 killPerson(w,r,p,'Старость');assert(switchHero(w,q.id));
 assert.equal(last(reload(w).people.get(p.id)).hearing.end.verdict,'closed');
}
console.log('Совет древних · 4 выбора, ресурсы, ID, смена власти и героя, архив и срок OK');

import {isSeal,protect,sealHistory,collectSeal,sealPanel} from '../src/nightWatch.mjs';
import {archive} from '../src/familyView.mjs';
const seals=w=>[...w.artifacts.values()].filter(isSeal);
function sworn(){
 const a=councilScene();const {w,p,council:c}=a;
 const next=w.nextId;
 respondHearing(w,p,c.id,w.year,'oath');
 const [seal]=seals(w);assert(seal);assert.deepEqual(p.artifacts,[seal.id]);assert.equal(next,w.nextId);
 assert.equal(seal.watch.faction,c.id);assert.equal(seal.watch.founder,p.id);
 return {...a,seal};
}
{
 const {w,p,q,f,seal,r}=sworn();
 const id=seal.id,old=structuredClone(seal.history[0]),record=structuredClone(last(p));
 q.stats.suspicion=9;
 const a=getRel(q,p.id),confided=a.confided,trust=a.trust;
 for(const [obj,key,value] of [[p.needs,'energy',7],[q,'location','oldtown'],[a,'met',false],[p,'jailedUntil',2030],[q,'jailedUntil',2030],[w,'pending',{}]]){
   const initial=obj[key];obj[key]=value;
   const before=serializeWorld(w);protect(w,p,id,q.id);assert.equal(serializeWorld(w),before);obj[key]=initial;
 }
 assert.match(protect(w,p,id,f.id),/Некого/);
 const energy=p.needs.energy;
 assert.match(protect(w,p,id,q.id),/−9/);
 assert.equal(p.needs.energy,energy-8);assert.equal(q.stats.suspicion,0);
 assert.equal(a.confided,confided);assert.equal(a.trust,trust+4);
 const event=structuredClone(w.history.at(-1));assert.deepEqual(event.people,[p.id,q.id]);assert.equal(event.sealId,id);
 assert.match(protect(w,p,id,p.id),/уже/);
 assert.equal(seals(w).length,1);assert.deepEqual(last(p),record);
 const grand=spawnChild(w,r,q,null,{born:2008,forceRace:'human',region:q.location});
 w.wills[p.id]=q.id;w.wills[q.id]=grand.id;
 killPerson(w,r,p,'Проверка');assert(switchHero(w,q.id));q.stats.suspicion=60;q.needs.energy=80;
 const middle=reload(w);const heir=middle.people.get(q.id);
 assert.equal(middle.year,2021);
 assert.match(protect(middle,heir,id,q.id),/уже/);
 assert.equal(heir.needs.energy,80);assert.equal(heir.stats.suspicion,60);
 assert.deepEqual(middle.artifacts.get(id).history[0],old);
 const before=serializeWorld(middle);
 assert.match(archive(middle,heir),/data-watch-history/);
 assert(!sealHistory(middle.artifacts.get(id)).includes('Староеимя'));
 assert(!sealPanel(middle,heir).includes('Староеимя'));assert.equal(serializeWorld(middle),before);
 assert.deepEqual(middle.people.get(p.id).artifacts,[]);
 killPerson(middle,worldRng(middle),heir,'Проверка');assert(switchHero(middle,grand.id));
 const next=reload(reload(middle));const g=next.people.get(grand.id);
 const relic=next.artifacts.get(id);
 assert.deepEqual(relic.history.map(x=>x.holderId),[p.id,q.id,g.id]);assert.equal(relic.ownerId,g.id);
 assert.equal(seals(next).length,1);assert.deepEqual(g.artifacts,[id]);
 assert.equal(next.people.get(p.id).children[0],q.id);assert.deepEqual(g.parents,[q.id]);
 assert.match(protect(next,g,id,g.id),/16 лет/);
 next.year=2022;tickEchoes(next);assert.equal(relic.watch.echoes[0].reply.choice,"lost");
 next.year=2024;g.stats.suspicion=30;g.needs.energy=50;
 assert.match(protect(next,g,id,g.id),/−12/);
 assert.equal(g.stats.suspicion,18);assert.equal(g.needs.energy,42);assert.equal(relic.watch.last.keeper,g.id);
 assert.deepEqual(next.history.find(e=>e.sealId===id),event);
 const j=serializeWorld(next);
 for(const tamper of [
   (d,a)=>a.ownerId=p.id,(d,a)=>a.history[1].holderId=f.id,(d,a)=>a.history[2].year++,
   (d,a)=>a.watch.last.year++,(d,a)=>a.watch.last.target=987654321,(d,a)=>a.watch.faction=9999,
   (d,a)=>d.people.find(x=>x.id===p.id).artifacts.push(id),(d,a)=>d.artifacts.push(a),
   (d,a)=>a.watch.founder=g.id,(d,a)=>a.power=500
 ]){
   const d=JSON.parse(j);tamper(d,d.artifacts.find(x=>x.id===id));
   assert.throws(()=>deserializeWorld(JSON.stringify(d)),/печать|артефакта/);
 }
}
for(const byDeath of [true,false]){
 const {w,p,q,seal,r,council:c}=sworn();
 w.artifacts.delete(seal.id);p.artifacts=[];
 const initial=structuredClone(last(p)),blood=p.gauges.blood,stats=p.stats.influence,rep=c.rep;
 const s=reload(w),owner=s.people.get(p.id);
 assert.equal(seals(s).length,0);assert.match(sealPanel(s,owner),/Забрать/);
 if(byDeath){
    killPerson(s,worldRng(s),owner,'Проверка');assert.equal(seals(s)[0].ownerId,q.id);
 }else{
    collectSeal(s,owner);collectSeal(s,owner);
    assert.equal(owner.gauges.blood,blood);assert.equal(owner.stats.influence,stats);
    assert.equal(s.factions.get(c.id).rep,rep);assert.deepEqual(last(owner),initial);
    assert.equal(s.history.length,w.history.length);
    s.year=2032;owner.needs.energy=90;owner.gauges.blood=60;
    const witness=s.people.get(q.id);
    assert.match(changeIdentity(s,owner,'Люций',witness.id),/Ответ/);
    s.year++;tickWitnesses(s);respondHearing(s,owner,c.id,s.year,'oath');
    assert.equal(last(owner).hearing.end.verdict,'oath');
 }
 assert.equal(seals(reload(s)).length,1);
}
console.log('Печать · старая клятва, 3 владельца, один оттиск, чистый просмотр, порча ID OK');

function imprint(trust=80,traits=['loyal']){
 const s=sworn(),{w,p,q,seal}=s;
 q.stats.suspicion=60;q.traits=traits;getRel(q,p.id).trust=trust;
 protect(w,p,seal.id,q.id);
 return {...s,echo:seal.watch.echoes[0]};
}
for(const [trust,traits,choice] of [[50,['loyal'],'guard'],[50,['ambitious'],'file'],[50,['coward'],'keep']]){
 const {w,p,q,seal,echo,council}=imprint(trust,traits);
 const energy=p.needs.energy,rep=council.rep;
 assert.equal(echo.trust,54);
 getRel(q,p.id).trust=0;
 w.year++;tickEchoes(w);tickEchoes(w);
 assert.equal(echo.reply.choice,choice);
 assert.equal(council.rep,rep+(choice==='guard'?-3:choice==='file'?5:0));
 assert.equal(p.needs.energy,energy);
 assert.equal(reload(w).history.filter(x=>x.echo).length,1);
 q.stats.suspicion=20;protect(w,p,seal.id,q.id);
 assert.equal(seal.watch.echoes.length,1);
 w.year++;tickEchoes(w);assert.equal(reload(w).history.filter(x=>x.echo).length,1);
}
{
 const {w,p,q,r,seal,echo}=imprint();
 const g=spawnChild(w,r,q,null,{born:2006,forceRace:'human',region:q.location});
 w.wills[p.id]=g.id;
 killPerson(w,r,p,'Проверка');
 assert(switchHero(w,q.id));assert.equal(seal.ownerId,g.id);
 g.stats.suspicion=55;g.rep.politics=40;
 const x=reload(reload(w));x.year++;tickEchoes(x);tickEchoes(x);
 const a=x.artifacts.get(seal.id),guest=x.people.get(q.id);
 const stored=serializeWorld(x);
 assert.match(echoPanel(x,guest),/уже перешла/);
 assert(!echoPanel(x,guest).includes('Староеимя'));
 assert(!echoPanel(x,guest).includes('Элиан'));
 assert.match(answerEcho(x,guest,a.id,echo.year,p.id,'file'),/недоступно/);
 assert.match(answerEcho(x,guest,a.id,echo.year+1,g.id,'file'),/недоступен/);
 assert.equal(serializeWorld(x),stored);
 const missed=reload(x);missed.year++;tickEchoes(missed);
 assert.equal(reload(missed).artifacts.get(a.id).watch.echoes[0].reply.choice,'missed');
 assert.match(answerEcho(x,guest,a.id,echo.year,g.id,'file'),/заверил/);
 assert.equal(x.people.get(g.id).stats.suspicion,60);assert.equal(x.people.get(g.id).rep.politics,48);
 assert.equal(a.watch.echoes[0].reply.receiver,g.id);
 assert.deepEqual(x.history.find(e=>e.echo).people,[p.id,q.id,g.id]);
 assert.equal(echoPanel(x,guest),'');
 const again=reload(x),before=serializeWorld(again);
 answerEcho(again,again.people.get(q.id),a.id,echo.year,g.id,'guard');tickEchoes(again);
 assert.equal(serializeWorld(again),before);
 for(const tamper of [s=>s.push(s[0]),s=>s[0].trust=200,s=>s[0].reply.receiver=999999,
   s=>s[0].keeper=g.id+1,s=>s[0].reply.year++,s=>s[0].reply.choice='spoof']){
   const data=JSON.parse(before);tamper(data.artifacts.find(x=>x.id===a.id).watch.echoes);
   assert.throws(()=>deserializeWorld(JSON.stringify(data)),/втором оттиске/);
 }
}
{
 const {w,p,q,seal}=imprint();
 delete seal.watch.echoes;
 const old=reload(w);old.year++;tickEchoes(old);
 assert(!old.history.some(x=>x.echo));assert(!old.artifacts.get(seal.id).watch.echoes);
 w.year++;const kid=spawnChild(w,worldRng(w),p,null,{born:2014,forceRace:"human",region:p.location});kid.stats.suspicion=60;
 protect(w,p,seal.id,kid.id);assert(!seal.watch.echoes);
}
console.log('Второй оттиск · память NPC, переход к внуку, отказ, срок и отсутствие задних начислений OK');

import {setDial,dialPanel,readDial,dialLeft,nextPortrait} from '../src/sundial.mjs';
import {tickRace} from '../src/sim.mjs';
{
  const fresh=x=>deserializeWorld(serializeWorld(x));
  const w=makeWorld(29);w.year=1996;
  const r=worldRng(w),parent=makePerson(w,r,{race:'vampire',born:1880,region:'oldtown'});
  const p=spawnChild(w,r,parent,null,{born:1940,forceRace:'vampire'});
  const kid=spawnChild(w,r,p,null,{born:1961,forceRace:'human'});
  w.playerId=p.id;p.isPlayer=true;
  const choose=(mode)=>setDial(w,p,w.year,mode);
  p.gauges.blood=14;p.needs.energy=80;
  choose('portrait');assert(!p.nature.dial);assert.equal(p.needs.energy,80);
  p.gauges.blood=40;p.needs.energy=7;choose('thirst');assert(!p.nature.dial);
  p.needs.energy=80;p.stats.suspicion=3;
  const hidden=serializeWorld(w);
  assert.match(dialPanel(w,p),/родителей · 0 из 2/);
  assert.equal(serializeWorld(w),hidden);
  assert.equal(nextPortrait(w,p),2000);
  getRel(p,parent.id).confided=true;
  assert.match(dialPanel(w,p),/родителей · 1 из 2/);
  p.origin='приёмная семья';
  assert.match(dialPanel(w,p),/родителей · 0 из 2/);
  p.origin='семья';p.nature.forms.push('path1');
  setDial(w,p,1995,'thirst');assert(!p.nature.dial);
  choose('thirst');choose('portrait');
  assert.equal(p.gauges.blood,25);assert.equal(p.needs.energy,72);assert.equal(dialLeft(p),3);
  assert.deepEqual(p.nature.dial.parents,[parent.id]);
  for(const g of [60,61,25]){
    w.year++;p.gauges.thirst=g;yearlyNature(w,p);readDial(w,p);
    assert.deepEqual(fresh(w).people.get(p.id).nature.dial,p.nature.dial);
  }
  assert.equal(dialLeft(p),5);
  const documents=fresh(w);
  const person=documents.people.get(p.id);
  changeIdentity(documents,person);
  setDial(documents,person,documents.year,'portrait');
  documents.year++;yearlyNature(documents,person);
  assert.equal(dialLeft(person),5);assert.equal(nextPortrait(documents,person),2015);
  const plain=fresh(w),v=plain.people.get(p.id);plain.year++;yearlyNature(plain,v);
  assert.equal(v.stats.suspicion,21);
  choose('portrait');choose('thirst');assert.equal(p.needs.energy,68);
  assert(switchHero(w,kid.id));assert.equal(dialPanel(w,p),'');
  w.year++;yearlyNature(w,p);readDial(w,p);
  assert.equal(p.stats.suspicion,3);assert.equal(dialLeft(p),4);
  assert(switchHero(w,p.id));choose('thirst');p.gauges.thirst=96;
  const prev=p.stats.selfControl;
  w.year++;tickRace(w,r,p);readDial(w,p);
  assert.equal(p.gauges.thirst,64);assert.equal(p.stats.selfControl,prev);
  assert.equal(dialLeft(p),3);
  for(let i=0;i<3;i++){w.year++;p.gauges.thirst=76;readDial(w,p);readDial(w,p);assert.equal(p.gauges.thirst,40);}
  w.year++;p.gauges.thirst=76;readDial(w,p);assert.equal(p.gauges.thirst,76);
  assert.equal(dialLeft(p),0);
  const final=fresh(fresh(w));
  assert.deepEqual(final.people.get(p.id).nature.dial,p.nature.dial);
  for(const edit of [d=>d.parents.push(kid.id),d=>d.readings[0].year++,d=>d.uses.push(d.uses[0]),
    d=>d.uses[0].mode='thirst',d=>d.align[1].year=d.start,d=>d.start--]){
    const z=fresh(w);edit(z.people.get(p.id).nature.dial);assert.throws(()=>fresh(z),/солнечные часы/);
  }
  const dead=fresh(w);
  killPerson(dead,worldRng(dead),dead.people.get(p.id),'Проверка');
  assert(switchHero(dead,kid.id));
  const inherited=fresh(fresh(dead));
  assert.deepEqual(inherited.people.get(p.id).nature.dial,p.nature.dial);
  assert.equal(dialPanel(inherited,inherited.people.get(p.id)),'');
  console.log('Часы · возраст, раскрытие и усыновление, затмение, обе защиты, документы, смена героя и последний заряд OK');
}
import {entries} from '../src/chronicle.mjs';
import {historyText,historyTitle,publicLines,sharedLines,diary} from '../src/journal.mjs';
{
  const w=makeWorld(29);w.year=1996;
  const r=worldRng(w),parent=makePerson(w,r,{race:'vampire',born:1880,region:'oldtown',isPlayer:true});
  w.playerId=parent.id;parent.name='Былое-Имя';parent.surname='Заря';parent.needs.energy=80;
  const p=spawnChild(w,r,parent,null,{born:1950,forceRace:'human'});
  const other=spawnChild(w,r,parent,null,{born:1950,forceRace:'human'});
  p.name=other.name='Мира';
  const event={year:1990,people:[parent.id,p.id],type:'Семейная встреча',title:'Вечер дома',
    text:'Вечер дома · Былое-Имя Заря и Мира '+p.surname+'.'};
  const hidden={year:1991,people:[parent.id],type:'Секрет',title:'Секретная форма: Вампир затмения',text:'Былое-Имя Заря · история'};
  const match={year:1992,people:[other.id],type:'Семья',title:'Запись тёзки',text:'Былое-Имя'};
  assert.equal(historyText(event,w),event.text);
  w.history.push(event,hidden,match);
  const old=structuredClone(w.history);
  assert.match(changeIdentity(w,parent,'Ясен'),/личина/);
  assert.match(identityPanel(w,parent,String),/Былое-Имя/);
  assert.match(historyTitle(hidden,w),/Вампир затмения/);
  assert(switchHero(w,p.id));
  const kin=new Set([parent.id,p.id,other.id]);
  assert.deepEqual(entries(w,kin,{person:p.id,since:1990,until:1992,page:0}),[event]);
  assert.deepEqual(entries(w,kin,{person:other.id,since:1990,until:1992,page:0}),[match]);
  assert.deepEqual(entries(w,new Set([p.id]),{person:other.id,page:0}),[]);
  assert.equal(historyText(match,w),'Былое-Имя');
  assert.equal(historyText(event,w),'Вечер дома.');
  p.bio.push({year:1992,text:'Разговор · Былое-Имя Заря'});
  const before=serializeWorld(w);
  assert.doesNotMatch(historyTitle(hidden,w)+historyText(hidden,w)+diary(w,p)+sharedLines(w)(hidden.title),/Былое-Имя|Вампир затмения/);
  assert.equal(publicLines(w)('Былое-Имя Заря и Былое-Имя, НовоеБылое-Имя.'),'[имя скрыто] и [имя скрыто], НовоеБылое-Имя.');
  assert.equal(serializeWorld(w),before);
  getRel(p,parent.id).confided=true;
  assert.match(historyTitle(hidden,w),/Вампир затмения/);
  assert.doesNotMatch(historyText(hidden,w),/Былое-Имя/);
  assert.deepEqual(w.history.slice(0,old.length),old);
  console.log('Хроника · тёзки, фильтр по ID и годам, старое имя, личная форма и неизменные источники OK');
}

// Раздел 4.1. Один и тот же родитель, двое детей и единственное исходное сохранение.
import {standBy} from '../src/vampireIdentity.mjs';
import {known} from '../src/portrait.mjs';
import {latestRecord} from '../src/identityRecords.mjs';
import {appointments} from '../src/agenda.mjs';
{
  const {w,p,q,f,r}=scene();
  p.born=1946;p.gauges.blood=60;q.stats.suspicion=27;
  const outsider=spawnChild(w,r,p,null,{born:1994,forceRace:'human',region:p.location});
  outsider.name=q.name;
  const start=serializeWorld(w);
  for(const stay of [false,true]){
    const x=deserializeWorld(start),a=x.people.get(p.id),b=x.people.get(q.id),c=x.people.get(outsider.id);
    const rel=getRel(b,a.id),other=getRel(x.people.get(f.id),a.id);
    if(stay){
      assert.match(standBy(x,a,b.id,x.year),/Имя сохранено/);
      assert.equal(a.name,p.name);assert.equal(a.nature.formerNames,undefined);assert.equal(a.nature.identity,undefined);
      assert.equal(nextPortrait(x,a),2021);
      assert.equal(a.stats.suspicion,78);assert.equal(b.stats.suspicion,15);assert.equal(rel.trust,61);
      assert.equal(other.trust,51);
    }else{
      changeIdentity(x,a,'Лиора',b.id);
      assert.equal(a.name,'Лиора');assert.equal(a.nature.formerNames[0].name,p.name);assert.equal(a.nature.keptNames,undefined);
      assert.equal(nextPortrait(x,a),2036);
      assert.equal(a.stats.suspicion,30);assert.equal(b.stats.suspicion,27);assert.equal(rel.trust,51);
      assert.equal(other.trust,43);
    }
    assert.equal(a.needs.energy,70);assert.equal(x.year,w.year);assert.equal(x.nextId,w.nextId);
    assert.deepEqual(b.parents,q.parents);assert.deepEqual(a.children,p.children);
    assert(known(b,a)&&!known(c,a)&&!known(x.people.get(f.id),a));
    const once=serializeWorld(x);
    standBy(x,a,b.id,x.year);changeIdentity(x,a,'Иное');changeIdentity(x,a);
    assert.equal(serializeWorld(x),once);
    assert(switchHero(x,c.id));
    const old=structuredClone(x.history);
    const visible=x.history.find(e=>e.testimony);
    assert.equal(historyTitle(visible,x),'Личная запись');
    assert.doesNotMatch(historyText(visible,x),/архив|тайн|заступник|Староеимя/);
    const y=reload(reload(x)),owner=y.people.get(a.id);
    owner.name='Иначе';y.year++;yearlyNature(y,owner);tickWitnesses(y);tickWitnesses(y);
    assert.equal(owner.stats.suspicion,stay?84:18);
    assert.deepEqual(y.history.slice(0,old.length),old);
    assert.equal(y.history.filter(e=>e.testimony).length,2);
    const answer=latestRecord(owner).witness;
    assert.equal(answer.result,'cover');assert.equal(answer.resolved,2021);
    assert.equal(answer.id,q.id);
    assert(switchHero(y,owner.id));assert.match(hearingPanel(y,owner),/Клятва/);
    assert.match(respondHearing(y,owner,answer.hearing.faction,2021,'oath'),/принята/);
    const z=reload(reload(y));tickWitnesses(z);
    assert.equal(z.history.filter(e=>e.testimony).length,2);
    assert.equal([...z.artifacts.values()].filter(item=>item.watch?.founder===a.id).length,1);
    z.year=2032;assert.equal(identityGate(z,z.people.get(a.id),true),'');
    changeIdentity(z,z.people.get(a.id),'Север');
    const later=reload(z).people.get(a.id);
    assert.deepEqual((stay?later.nature.keptNames:later.nature.formerNames)[0].witness,answer);
  }
}
for(const outcome of ['report','quiet','loss','owner','offered','silent']){
 const {w,p,q,f,r}=scene();
 q.traits=[];getRel(q,p.id).trust=outcome==='report'?15:40;
 q.stats.suspicion=4;p.stats.suspicion=92;
 getRel(p,f.id).type='acquaintance';
 const snap=serializeWorld(w);
 for(const args of [[f.id,2020],[q.id,2019],[p.id,2020]])standBy(w,p,...args);
 assert.equal(serializeWorld(w),snap);
 for(const [object,key,value] of [[q,'location','evermore'],[q,'born',2005],[p,'born',1961],[p.needs,'energy',9],[getRel(p,q.id),'trust',49],[w,'pending',{}]]){
    const old=object[key];object[key]=value;standBy(w,p,q.id,2020);
    assert(!p.nature?.keptNames);assert.equal(w.history.length,JSON.parse(snap).history.length);
    object[key]=old;
 }
 standBy(w,p,q.id,2020);
 const e=latestRecord(p);
 assert.equal(e.risk,8);assert.equal(e.relief,4);assert.equal(q.stats.suspicion,0);
 for(const bad of [a=>a.push(a[0]),a=>a[0].witness.id=900000,a=>a[0].year--,a=>a[0].trust=100,a=>a[0].name='Подмена']){
   const d=JSON.parse(serializeWorld(w));bad(d.people.find(x=>x.id===p.id).nature.keptNames);
   assert.throws(()=>deserializeWorld(JSON.stringify(d)),/подписи|свидетел/);
 }
 if(outcome==='loss')killPerson(w,r,q,'Проверка');
 if(outcome==='owner')killPerson(w,r,p,'Проверка');
 if(['offered','silent','owner'].includes(outcome))assert(switchHero(w,q.id));
 const saved=reload(reload(w));saved.year++;tickWitnesses(saved);
 const hero=saved.people.get(p.id),target=saved.people.get(q.id);
 const record=latestRecord(hero);
 if(outcome==='offered'||outcome==='silent'){
   assert.equal(record.witness.result,'offered');
   const before=serializeWorld(saved);
   assert(appointments(saved,target).some(e=>e.title==='Под своим именем'));
   assert.match(witnessInbox(saved,target),/подтвердить/);
   assert.equal(serializeWorld(saved),before);
   if(outcome==='offered'){
     replyToArchive(saved,target,p.id,2020,'report');
     assert.match(replyToArchive(saved,target,p.id,2020,'cover'),/недоступен/);
   }else{saved.year++;tickWitnesses(saved);}
 }
 assert.equal(record.witness.result,({owner:'loss',offered:'report',silent:'quiet'})[outcome]??outcome);
 const back=reload(saved);tickWitnesses(back);
 assert.equal(back.history.filter(x=>x.testimony).length,2);
}
console.log('4.1 · смена имени и заступничество, портрет, тайна, письмо, две загрузки и одна клятва OK');
