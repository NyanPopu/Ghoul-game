import assert from 'node:assert/strict';
import { makePerson, makeWorld, worldRng } from '../src/model.mjs';
import { cachePanel, useCache } from '../src/winterCache.mjs';
import { deserializeWorld, serializeWorld } from '../src/save.mjs';
import { tickRace } from '../src/sim.mjs';

const w=makeWorld(29); w.year=1820;
const rng=worldRng(w);
const hero=makePerson(w,rng,{born:1780,race:'wendigo',region:'northwood',isPlayer:true});
w.playerId=hero.id;
hero.gauges.hunger=65;
hero.needs.energy=80;
hero.money=500;
assert.equal(deserializeWorld(serializeWorld(w)).people.get(hero.id).nature.winterCaches,undefined);
assert.match(useCache(w,hero,'store'),/пополнен/);
assert.equal(hero.money,400);
assert.equal(hero.needs.energy,75);
hero.location='blackforest';
assert.match(useCache(w,hero,'store'),/уже пополнены/);
assert.match(useCache(w,hero,'take'),/нет свежих/);
hero.location='northwood';
assert.match(cachePanel(w,hero,x=>x),/1823 г/);
w.year++;
assert.match(useCache(w,hero,'store'),/пополнен/);
w.year++;
assert.match(useCache(w,hero,'store'),/пополнен/);
assert.deepEqual(hero.nature.winterCaches[0].stored,[1820,1821,1822]);
const copy=deserializeWorld(serializeWorld(w));
const player=copy.people.get(hero.id);
player.illnesses.push({id:'cold',sev:15});
assert.match(useCache(copy,player,'take'),/−22/);
assert.equal(player.gauges.hunger,43);
assert.equal(player.illnesses.length,1);
assert.deepEqual(player.nature.winterCaches[0].stored,[1821,1822]);
assert.match(useCache(copy,player,'take'),/уже использованы/);
w.year++;
tickRace(w,rng,hero);
assert.deepEqual(hero.nature.winterCaches[0].stored,[1821,1822]);
w.year+=2;
tickRace(w,rng,hero);
assert.equal(hero.nature.winterCaches.length,0);
assert.match(useCache(w,hero,'take'),/нет свежих/);
const bad=JSON.parse(serializeWorld(copy));
bad.people.find(person=>person.id===hero.id).nature.winterCaches[0].stored=[1821,1821];
assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/зимних тайниках/);
console.log('Зимний тайник: оплата, хронология, переезд, порча, болезнь, расход и старый импорт OK');

import {askGuide,answerGuide,chooseTrail,guideInbox,tickFrost,winterReflex,frostPanel} from '../src/frostTrail.mjs';
import {getRel,spawnChild} from '../src/model.mjs';
import {switchHero} from '../src/family.mjs';
import {killPerson,yearTick} from '../src/sim.mjs';
const load=w=>deserializeWorld(serializeWorld(w));
function winter(){
 const w=makeWorld(58);w.year=2020;
 const r=worldRng(w),q=makePerson(w,r,{race:'human',born:1972,region:'northwood'});
 const p=spawnChild(w,r,q,null,{born:2000,region:q.location,forceRace:'wendigo'});
 p.isPlayer=true;w.playerId=p.id;
 p.money=500;p.needs.energy=80;p.gauges.hunger=65;p.gauges.essence=50;
 q.traits=['loyal'];q.name='Имяпроводника';q.needs.hunger=30;
 getRel(q,p.id).trust=55;
 assert.match(askGuide(w,p,q.id),/тайник/);
 useCache(w,p,'store');
 const initial=serializeWorld(w);
 assert.match(frostPanel(w,p),/Имяпроводника/);assert.match(askGuide(w,p,p.id),/недоступен/);
 assert.equal(serializeWorld(w),initial);
 assert.match(askGuide(w,p,q.id),/2021/);askGuide(w,p,q.id);
 assert.equal(p.money,400);assert.equal(p.needs.energy,70);assert.equal(p.nature.frost.guide,q.id);
 return {w,p,q,r};
}
for(const path of ['meal','breath']){
 const {w,p,q}=winter();
 assert.match(chooseTrail(w,p,q.id,2020,path),/недоступно/);
 w.year++;tickFrost(w);tickFrost(w);
 assert.equal(p.nature.frost.answer,'yes');
 assert.equal(w.history.filter(x=>x.frost?.step==='yes').length,1);
 q.name='Новоеимя';
 assert.doesNotMatch(frostPanel(w,p),/Имяпроводника/);
 assert.equal(chooseTrail(w,p,q.id,2019,path),'Испытание недоступно.');
 if(path==='breath'){
  p.gauges.essence=15;
  assert.match(chooseTrail(w,p,q.id,2020,path),/Нужно 16/);
  p.gauges.essence=50;
 }else useCache(w,p,'store');
 assert.match(chooseTrail(w,p,q.id,2020,path),path==='meal'?/Пополам/:/Шаг и вдох/);
 const first=serializeWorld(w);
 assert.match(chooseTrail(w,p,q.id,2020,path),/недоступно/);
 assert.equal(first,serializeWorld(w));
 if(path==='meal'){
   assert.deepEqual(p.nature.winterCaches[0].stored,[2021]);
   assert.equal(p.nature.frost.stored,2020);assert.equal(q.needs.hunger,19);
   assert.equal(p.gauges.hunger,54);assert.equal(getRel(q,p.id).trust,65);
   assert.match(useCache(w,p,'take'),/уже использованы/);
 }else{
   assert.equal(p.gauges.essence,34);assert.equal(p.gauges.hunger,65);
   assert.equal(p.nature.cacheUseYear,undefined);
   assert.deepEqual(p.nature.winterCaches[0].stored,[2020]);
 }
 assert(switchHero(w,q.id));const saved=load(load(w));
 const past=structuredClone(saved.history),kid=saved.people.get(p.id);
 saved.year++;tickFrost(saved);tickFrost(saved);
 assert.equal(kid.nature.frost.end.kind,'learned');
 assert.equal(saved.history.filter(x=>x.frost?.step==='learned').length,1);
 assert.deepEqual(saved.history.slice(0,past.length),past);
 assert.doesNotMatch(JSON.stringify(saved.history.filter(x=>x.frost)),/Имяпроводника|Новоеимя|вендиго/i);
 assert.equal(saved.nextId,w.nextId);
 kid.gauges.hunger=88;kid.gauges.humanityG=50;kid.stats.selfControl=40;
 assert(!winterReflex(saved,kid));
 saved.year++;
 kid.gauges.hunger=80;assert(!winterReflex(saved,kid));kid.gauges.hunger=88;
 assert(winterReflex(saved,kid));assert(!winterReflex(saved,kid));
 assert.equal(kid.gauges.hunger,path==='meal'?71:88);
 assert.equal(kid.gauges.humanityG,path==='meal'?50:56);
 assert.equal(kid.stats.selfControl,path==='meal'?40:48);
 const back=load(saved),next=back.people.get(p.id);next.gauges.hunger=95;
 back.year+=2;assert(!winterReflex(back,next));
 back.year++;assert(winterReflex(back,next));assert(!winterReflex(back,next));
 assert.equal(back.history.filter(x=>x.frost?.step==='reflex').length,2);
 for(const patch of [{guide:p.id},{start:2022},{region:'missing'},{last:9999},{path:'fake'},{end:{kind:'learned',year:2021}},{stored:2018}]){
  const bad=JSON.parse(serializeWorld(back));Object.assign(bad.people.find(x=>x.id===p.id).nature.frost,patch);
  assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/зимней тропе/);
 }
}
for(const outcome of ['apart','loss','missed','refusal','cold','expired','manual','no','ordinary']){
 const {w,p,q,r}=winter();
 if(outcome==='loss')killPerson(w,r,q,'Проверка');
 if(outcome==='apart')q.location='blackforest';
 if(outcome==='manual'||outcome==='no')assert(switchHero(w,q.id));
 if(outcome==='refusal')q.traits=['paranoid'];
 w.year++;tickFrost(w);
 const t=p.nature.frost;
 if(outcome==='manual'||outcome==='no'){
   const raw=serializeWorld(w);assert.match(guideInbox(w,q),/Зажечь фонарь/);assert.equal(serializeWorld(w),raw);
   assert.match(answerGuide(w,q,p.id,2019,'yes'),/недоступна/);
   answerGuide(w,q,p.id,2020,outcome==='no'?'no':'yes');
   assert.match(answerGuide(w,q,p.id,2020,'yes'),/недоступна/);
   if(outcome==='manual'){
     assert.equal(t.answer,'yes');assert(switchHero(w,p.id));
     chooseTrail(w,p,q.id,2020,'meal');
   }
 }
 if(outcome==='cold'){chooseTrail(w,p,q.id,2020,'breath');getRel(q,p.id).trust=39;}
 if(outcome==='ordinary'){
   useCache(w,p,'take');assert.match(chooseTrail(w,p,q.id,2020,'meal'),/уже использованы/);
   assert(!t.path);assert.equal(p.gauges.hunger,43);
 }
 if(outcome==='expired'){
   q.location='forgotten';
   assert.match(chooseTrail(w,p,q.id,2020,'meal'),/недоступно/);
   assert.equal(p.nature.cacheUseYear,undefined);
 }
 w.year++;tickFrost(w);
 assert.equal(load(w).people.get(p.id).nature.frost.end.kind,
    ({manual:'learned',no:'refusal',ordinary:'missed',expired:'apart'})[outcome]??outcome);
}
{
 const {w,p,q}=winter();
 yearTick(w);assert.equal(p.nature.frost.answer,'yes');
 chooseTrail(w,p,q.id,2020,'meal');
 yearTick(w);assert.equal(p.nature.frost.end.kind,'learned');
 const x=load(w),kid=x.people.get(p.id);
 kid.gauges.hunger=75;kid.stats.selfControl=60;
 yearTick(x);
 assert.equal(x.year,2023);assert.equal(kid.nature.frost.last,2023);
 assert(kid.gauges.hunger<80);assert.equal(load(x).history.filter(x=>x.frost?.step==='reflex').length,1);
}
console.log('Три зарубки · проводник, три зимы, прохождение NPC, два пути, общий расход, таймер и сохранение OK');

import {fireChoice,firePanel,tickFire,fireDue} from '../src/returnFire.mjs';
function afterTrail(path='meal',stock=true){
 const ctx=winter(),{w,p,q}=ctx;
 w.year++;tickFrost(w);useCache(w,p,'store');
 chooseTrail(w,p,q.id,2020,path);
 w.year++;tickFrost(w);
 if(stock)useCache(w,p,'store');
 const link=getRel(p,q.id);link.trust=40;link.grudge=0;
 q.needs.hunger=35;
 assert.equal(fireDue(w,p).date,2023);
 assert.equal(p.nature.frost.end.kind,'learned');
 return ctx;
}
for(const [mode,kind] of [['meal','shared'],['breath','hurt'],['far','apart'],['dead','lost'],['grudge','hurt'],['last','reserve'],['enough','enough'],['used','reserve']]){
 const {w,p,q,r}=afterTrail(mode==='breath'?'breath':'meal',mode!=='last');
 if(mode==='far')p.location='blackforest';
 if(mode==='grudge')getRel(p,q.id).grudge=50;
 if(mode==='enough')q.needs.hunger=3;
 assert(switchHero(w,q.id));if(mode==='dead')killPerson(w,r,p,'Проверка');
 const base=load(load(w)),a=base.people.get(p.id),b=base.people.get(q.id);
 base.year++;if(mode==='used')useCache(base,a,'take');
 const history=structuredClone(base.history),past=structuredClone(a.nature.frost);
 const old=a.gauges.hunger,trust=getRel(b,a.id).trust;
 const stock=structuredClone(a.nature.winterCaches);
 tickFire(base);tickFire(base);
 const end=a.nature.returnFire.end;
 assert.equal(end.kind,kind,mode);
 assert.equal(end.auto,true);
 if(kind==='shared'){
  assert.equal(end.stored,2021);
  assert.deepEqual(a.nature.winterCaches[0].stored,[2022]);
  assert.equal(a.gauges.hunger,old-11);assert.equal(b.needs.hunger,24);
  assert.equal(getRel(b,a.id).trust,trust+10);
  assert.match(useCache(base,a,'take'),/уже использованы/);
 }else assert.deepEqual(a.nature.winterCaches,stock);
 const back=load(load(base));back.year++;tickFire(back);
 assert.deepEqual(back.history.slice(0,history.length),history);
 assert.equal(back.history.filter(x=>x.title==='Обратная тропа').length,1);
 assert.deepEqual(back.people.get(a.id).nature.frost,past);
 assert.deepEqual(back.people.get(a.id).nature.returnFire.end,end);
 assert.equal(base.nextId,back.nextId);
}
for(const action of ['give','keep','skip']){
 const {w,p,q}=afterTrail();
 w.year++;tickFire(w);
 const first=serializeWorld(w);
 assert.match(firePanel(w,p),/data-fire-choice="give"/);
 assert.doesNotMatch(firePanel(w,p),/Имяпроводника|вендиго/);
 for(const args of [[2019,q.id,'give'],[2020,p.id,'give'],[2020,q.id,'unknown']])fireChoice(w,p,...args);
 assert.equal(serializeWorld(w),first);
 if(action!=='skip'){
  fireChoice(w,p,2020,q.id,action);
  const once=serializeWorld(w);fireChoice(w,p,2020,q.id,'give');
  assert.equal(serializeWorld(w),once);
 }
 assert(switchHero(w,q.id));tickFire(w);
 const back=load(load(w));back.year++;tickFire(back);
 assert.equal(back.people.get(p.id).nature.returnFire.end.kind,({give:'shared',keep:'kept',skip:'missed'})[action]);
 if(action==='give')for(const bad of [{stored:2022},{year:2024},{guideRelief:15},{stored:2020},{auto:'yes'}]){
  const d=JSON.parse(serializeWorld(w));
  Object.assign(d.people.find(x=>x.id===p.id).nature.returnFire.end,bad);
  assert.throws(()=>deserializeWorld(JSON.stringify(d)),/обратной тропе/);
 }
}
console.log('Обратная тропа · две порции, общая выдача, бывший ученик, разлука, утрата и два входа OK');
