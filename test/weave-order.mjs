import assert from 'node:assert/strict';
import { addRel, makePerson, makeWorld, worldRng } from '../src/model.mjs';
import { nature } from '../src/lineage.mjs';
import { openWeaveOrder, closeWeaveOrder, pruneWeaveOrder } from '../src/weaveOrder.mjs';
import { relocateWithWarning } from '../src/bansheeWarning.mjs';
import { deserializeWorld, serializeWorld } from '../src/save.mjs';

const w=makeWorld(29); w.year=1820;
const rng=worldRng(w);
const hero=makePerson(w,rng,{born:1780,race:'arachne',region:'oldtown',isPlayer:true});
const client=makePerson(w,rng,{born:1790,race:'human',region:'oldtown'});
w.playerId=hero.id;
hero.money=500; client.money=1000; hero.needs.energy=80; hero.gauges.web=60;
addRel(hero,client,w.year,{trust:40}); addRel(client,hero,w.year,{trust:40});
assert.match(openWeaveOrder(w,hero,client.id,'cloth'),/убежище/);
nature(hero).haven=['oldtown'];
assert(!deserializeWorld(serializeWorld(w)).people.get(hero.id).nature.weaveOrder);
assert.match(openWeaveOrder(w,hero,client.id,'cloth'),/Принят/);
assert.equal(client.money,1000);
assert.match(closeWeaveOrder(w,hero),/следующего года/);
const saved=serializeWorld(w);
const copy=deserializeWorld(saved);
const h=copy.people.get(hero.id), c=copy.people.get(client.id);
copy.year++;
c.money=20;
assert.match(closeWeaveOrder(copy,h),/оплаты/);
c.money=1000;
assert.match(closeWeaveOrder(copy,h),/получено/);
assert.equal(h.money,920);
assert.equal(c.money,580);
assert.equal(h.gauges.web,42);
assert.equal(h.needs.energy,70);
assert.equal(copy.year,1821);
assert.match(closeWeaveOrder(copy,h),/Нет/);

relocateWithWarning(client,'northwood');
relocateWithWarning(client,'oldtown');
assert.match(closeWeaveOrder(w,hero),/переехал/);
assert.match(openWeaveOrder(w,hero,client.id,'cloth'),/уже принят/);
const expired=deserializeWorld(saved);
expired.year+=3;
const old=expired.people.get(hero.id);
pruneWeaveOrder(expired,old);
assert(!old.nature.weaveOrder);
const dead=deserializeWorld(saved);
dead.people.get(client.id).died=dead.year;
assert.match(closeWeaveOrder(dead,dead.people.get(hero.id)),/умер/);
const bad=JSON.parse(saved);
bad.people.find(person=>person.id===hero.id).nature.weaveOrder.clientId=9999;
assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/ткацком заказе/);
console.log('Ткацкие заказы: убежище, срок, паутина, расчёт с NPC, переезд, смерть и сохранение OK');

import {spawnChild} from '../src/model.mjs';
import {threadOf,passSilk,silkPanel} from '../src/silk.mjs';
import {cast} from '../src/powers.mjs';
import {switchHero} from '../src/family.mjs';
const types=new Set();
for(let i=0;i<30;i++){
 const w=makeWorld(72);w.year=2020;
 const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1900+i,race:'arachne',region:'oldtown'});
 w.playerId=p.id;
 const kind=threadOf(p);types.add(kind);
 const q=spawnChild(w,r,p,null,{born:1970,forceRace:'human'});
 const a=spawnChild(w,r,q,null,{born:1990,forceRace:'arachne'});
 assert.equal(threadOf(a),kind);assert.equal(threadOf(q),kind);
 assert.equal(silkPanel(w,q),'');assert.equal(q.nature.silk.from,p.id);assert.equal(a.nature.silk.from,q.id);
 const other=makePerson(w,r,{born:1940,race:'arachne',region:'oldtown'});
 const twin=spawnChild(w,r,p,other,{born:1999,forceRace:'arachne'});
 assert([p.id,other.id].includes(twin.nature.silk.from));assert.equal(threadOf(twin),threadOf(w.people.get(twin.nature.silk.from)));
 const adopted=makePerson(w,r,{born:1980,race:'human',region:'oldtown',origin:'приёмная семья',parents:[p.id]});
 p.children.push(adopted.id);passSilk(w,adopted);assert(!adopted.nature?.silk);
 assert(switchHero(w,a.id));
 a.gauges.web=60;a.stats.suspicion=60;a.needs.energy=45;q.needs.mood=30;q.stats.stability=50;
 const old=serializeWorld(w);silkPanel(w,a);assert(serializeWorld(w)===old);
 assert(cast(w,a,'buildWeb',r).ok);assert.equal(a.gauges.web,40);
 assert.equal(a.nature.ward,kind==='shell'?2024:2022);
 assert.equal(a.stats.suspicion,kind==='veil'?48:60);
 assert.equal(q.needs.mood,kind==='echo'?42:30);assert.equal(a.needs.energy,kind==='echo'?53:45);
 const c=deserializeWorld(serializeWorld(w)),pl=c.people.get(a.id);
 assert.equal(threadOf(pl),kind);assert(!cast(c,pl,'buildWeb',worldRng(c)).ok);assert.equal(pl.gauges.web,40);
 c.year++;pl.nature.ward=2034;assert(cast(c,pl,'buildWeb',worldRng(c)).ok);assert.equal(pl.nature.ward,2034);
 const data=JSON.parse(old);data.people.find(x=>x.id===a.id).nature.silk.from=p.id;
 assert.throws(()=>deserializeWorld(JSON.stringify(data)),/узор/);
}
assert.equal(types.size,3);
console.log('Нити · три узора, две линии, скрытая передача через человека, усыновление и срок защиты OK');

import {getRel} from '../src/model.mjs';
import {inviteColony,replyColony,tickColonies,colonyPanel,colonyDates} from '../src/colony.mjs';
function nestPair(i=0){
 const w=makeWorld(29);w.year=2020;
 const rng=worldRng(w),r=w.regions.find(x=>x.id==='oldtown');
 const p=makePerson(w,rng,{isPlayer:true,born:1940+i,race:'arachne',region:r.id});
 w.playerId=p.id;p.rank=3;p.gauges.web=95;p.needs.energy=90;p.name='СтароеИмя';
 const q=spawnChild(w,rng,p,null,{born:1990,forceRace:'human',region:r.id});
 const other=makePerson(w,rng,{born:1980,race:'human',region:r.id});
 q.name=other.name='Мира';
 assert.match(inviteColony(w,p,r.id,w.year,q.id),/Тайник/);
 assert(cast(w,p,'hideNest',rng).ok);
 assert.match(inviteColony(w,p,r.id,w.year,q.id),/Построить/);
 assert(cast(w,p,'buildWeb',rng).ok);
 const energy=p.needs.energy,web=p.gauges.web;
 assert.match(inviteColony(w,p,r.id,w.year,other.id),/родственник/);
 p.needs.energy=5;assert.match(inviteColony(w,p,r.id,w.year,q.id),/энергии/);
 p.needs.energy=energy;
 assert.match(inviteColony(w,p,r.id,w.year,q.id),/стул/);
 inviteColony(w,p,r.id,w.year,q.id);
 assert.equal(p.needs.energy,energy-6);assert.equal(p.gauges.web,web);
 assert.equal(colonyPanel(w,other),'');
 const raw=serializeWorld(w);
 colonyPanel(w,p);colonyDates(w,p);assert.equal(serializeWorld(w),raw);
 assert(!JSON.stringify(w.history.filter(e=>e.colony)).includes(p.name));
 return {w,p,q,r};
}
const patterns=new Set();
for(let i=0;i<30&&patterns.size<3;i++){
 const {w,p,q,r}=nestPair(i);
 const kind=threadOf(p);patterns.add(kind);
 const rel=getRel(q,p.id);rel.trust=90;rel.grudge=0;
 w.year++;tickColonies(w);assert.equal(r.colony.reply.choice,'house');
 p.stats.suspicion=0;q.stats.suspicion=5;
 p.stats.health=p.needs.mood=100;q.stats.health=q.needs.mood=96;
 w.year++;tickColonies(w);
 const first=r.colony.seasons[0];
 assert.equal(first.target,q.id);assert.equal(first.gain,kind==='veil'?5:4);
 const before=serializeWorld(w);tickColonies(w);assert.equal(serializeWorld(w),before);
 const copy=deserializeWorld(before);
 copy.year+=2;tickColonies(copy);tickColonies(copy);
 const c=copy.regions.find(x=>x.id===r.id).colony;
 assert.deepEqual(c.seasons,[first,{year:2024,target:p.id,gain:0,guard:0}]);
 assert.equal(copy.history.filter(e=>e.colony).length,4);
}
assert.equal(patterns.size,3);
for(const choice of ['watch','refuse','moved','silent','lost','manual']){
 const {w,p,q,r}=nestPair();
 const rel=getRel(q,p.id);rel.trust=80;rel.grudge=choice==='refuse'?60:30;
 if(choice==='lost')p.died=2020;
 if(choice==='moved')q.location='silvercoast';
 if(['manual','silent'].includes(choice))assert(switchHero(w,q.id));
 w.year++;tickColonies(w);
 if(choice==='manual'){
   assert.match(replyColony(w,q,r.id,2020,'watch'),/заставой/);
   assert.match(replyColony(w,q,r.id,2020,'house'),/недоступен/);
 }
 r.guard=0;r.danger=25;
 w.year++;tickColonies(w);
 assert.equal(r.colony.reply.choice,choice==='manual'?'watch':choice);
 assert.equal(r.colony.reply.manual,choice==='manual');
 assert.equal(25-r.danger+r.guard,['manual','watch'].includes(choice)?8:0);
 if(choice==='lost')continue;
 const bad=JSON.parse(serializeWorld(w)),c=bad.regions.find(x=>x.id===r.id).colony;
 c.keeper=c.owner;assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/колонии/);
}
console.log('Колония · три узора, две службы, четыре отказа, годовой ответ, передача хода и лимиты OK');

import {takeSpindle} from '../src/colony.mjs';
for(const path of ['fire','bridge','loss']){
 const {w,p,q,r}=nestPair();
 const a=spawnChild(w,worldRng(w),q,null,{born:2006,forceRace:'arachne',region:r.id});
 assert.equal(a.nature.silk.from,q.id);assert.equal(q.nature.silk.from,p.id);
 const rel=getRel(q,p.id);rel.trust=90;rel.grudge=0;
 for(let i=1;i<=4;i++){w.year++;tickColonies(w);}
 const original=JSON.stringify(r.colony);
 assert(switchHero(w,a.id));
 const raw=serializeWorld(w);assert.match(colonyPanel(w,a),/веретено/);assert.equal(raw,serializeWorld(w));
 const right=a.nature.silk;delete a.nature.silk;
 assert(!colonyPanel(w,a).includes('веретено'));a.nature.silk=right;
 a.gauges.web=11;assert.match(takeSpindle(w,a,r.id,2020),/12 паутины/);
 a.gauges.web=40;
 assert.match(takeSpindle(w,a,r.id,2020),/закрутилось/);
 takeSpindle(w,a,r.id,2020);assert.equal(a.gauges.web,28);
 assert(switchHero(w,q.id));assert.equal(colonyDates(w,q)[0].date,2026);
 const copy=deserializeWorld(serializeWorld(w));
 const home=copy.regions.find(x=>x.id===r.id),dest=copy.regions.find(x=>x.id==='silvercoast');
 const heir=copy.people.get(a.id),founder=copy.people.get(p.id);
 w.year++;copy.year++;tickColonies(copy);assert(!home.colony.spindle.knot);
 if(path==='bridge'){home.guard=99;dest.guard=0;relocateWithWarning(heir,dest.id);}
 if(path==='loss')heir.died=copy.year;
 nature(founder).ward=2050;
 copy.year++;tickColonies(copy);
 const {spindle,...unchanged}=home.colony;
 assert.equal(JSON.stringify(unchanged),original);
 const k=spindle.knot;assert.equal(k.kind,path);
 assert.equal(founder.nature.ward,2050);
 if(path==='fire'){
   assert.deepEqual(k.wards,[q.id,a.id]);assert.equal(heir.nature.ward,2029);
 }else if(path==='bridge'){
   assert.deepEqual([k.near,k.far,home.guard,dest.guard],[1,6,100,6]);
 }else assert(!k.wards.length);
 const save=serializeWorld(copy);tickColonies(copy);assert.equal(save,serializeWorld(copy));
 if(path!=='loss'){
   const reload=deserializeWorld(save);reload.year++;tickColonies(reload);
   assert.equal(reload.history.filter(x=>x.colony).length,6);
   const broken=JSON.parse(save);broken.regions.find(x=>x.id===r.id).colony.spindle.heir=p.id;
   assert.throws(()=>deserializeWorld(JSON.stringify(broken)),/летопись/);
 }
}
console.log('Третья нить · родитель-человек, длинная защита, два региона, утрата, смена героя и импорт OK');