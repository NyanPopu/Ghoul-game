import assert from 'node:assert/strict';
import { makeWorld, makePerson, spawnChild, worldRng } from '../src/model.mjs';
import { startLairProject } from '../src/dragonLair.mjs';
import { purchaseAsset, grantAsset, ownedAssets, sellAsset, tickAssets } from '../src/assets.mjs';
import { deserializeWorld, serializeWorld } from '../src/save.mjs';
import { killPerson } from '../src/sim.mjs';

const w = makeWorld(29);
w.year = 1820;
const rng = worldRng(w);
const dragon = makePerson(w,rng,{born:1780,race:'dragon',region:'oldtown',isPlayer:true});
const heir = spawnChild(w,rng,dragon,null,{born:1802,forceRace:'dragon'});
w.playerId = dragon.id;
dragon.nature.hoard = 7000;
dragon.nature.element = 'Свет';
dragon.gauges.dragonEnergy = 80;
const lair = grantAsset(w,dragon,'hoard');
assert(lair);
assert(!deserializeWorld(serializeWorld(w)).people.get(dragon.id).assetRecords[0].lairProject);
assert.match(startLairProject(w,dragon,lair.id),/Начата/);
assert.equal(dragon.nature.hoard,1000);
assert.match(startLairProject(w,dragon,lair.id),/уже начат/);
lair.stored = true;
w.year++;
tickAssets(w,dragon);
assert.deepEqual(lair.lairProject.work,[]);
lair.stored = false;
dragon.location = 'northwood';
w.year++;
tickAssets(w,dragon);
assert.deepEqual(lair.lairProject.work,[]);
dragon.location = 'oldtown';
w.year++;
tickAssets(w,dragon);
assert.deepEqual(lair.lairProject.work,[1823]);
assert.equal(dragon.gauges.dragonEnergy,68);
tickAssets(w,dragon);
assert.equal(dragon.gauges.dragonEnergy,68);
w.wills[dragon.id] = heir.id;
killPerson(w,worldRng(w),dragon,'Проверка наследования');
const copy = deserializeWorld(serializeWorld(w));
const successor = copy.people.get(heir.id);
const project = ownedAssets(copy,successor)[0];
assert.equal(project.id,lair.id);
successor.gauges.dragonEnergy = 70;
successor.stats.magic = 50;
copy.year++;
tickAssets(copy,successor);
assert.deepEqual(project.lairProject.work,[1823,1824]);
assert.equal(successor.gauges.dragonEnergy,58);
copy.year++;
tickAssets(copy,successor);
assert.equal(successor.stats.magic,52);
assert.match(sellAsset(copy,successor,String(project.id)),/Продано/);
copy.year++;
tickAssets(copy,successor);
assert.equal(successor.stats.magic,52);
assert.doesNotThrow(()=>deserializeWorld(serializeWorld(copy)));
const bad = JSON.parse(serializeWorld(copy));
bad.people.find(p=>p.id===heir.id).assetRecords[0].lairProject.work=[1823,1823];
assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/зале логова/);
console.log('Логово: вклад, остановка, энергия, наследование, завершение, награда, продажа и загрузка OK');

import {switchHero} from '../src/family.mjs';
import {elements} from '../src/lineage.mjs';
import {cast} from '../src/powers.mjs';
import {carve,mountainPanel,tickMountains} from '../src/mountain.mjs';
import {yearTick} from '../src/sim.mjs';
const restore=w=>deserializeWorld(serializeWorld(w));
function mountain(e){
 const w=makeWorld(51);w.year=2020;
 const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1900,race:'dragon',region:'oldtown'});
 w.playerId=p.id;p.nature.element=e;p.gauges.dragonEnergy=100;p.rank=2;p.stats.suspicion=30;
 const place=w.regions.find(x=>x.id===p.location);
 Object.assign(place,{guard:25,danger:45,wealth:40,population:300});
 return {w,p,r,place};
}
const effects=[[8,0,0,0],[0,-6,0,0],[0,0,6,0],[5,-2,0,0],[0,-3,3,0],[0,0,0,8],[3,-4,0,0],[0,0,3,4]];
for(const [i,e] of elements.entries()){
 const {w,p,r,place}=mountain(e);
 const act=()=>carve(w,p,p.location,2020,i,'haven');
 let clean=serializeWorld(w);act();mountainPanel(w,p);assert(serializeWorld(w)===clean);
 p.gauges.dragonEnergy=24;assert(!cast(w,p,'breath',r).ok);assert(!p.nature.ember);
 p.gauges.dragonEnergy=100;assert(cast(w,p,'breath',r).ok);
 assert.equal(p.gauges.dragonEnergy,75);
 p.location='northwood';act();assert(!place.mountain);p.location=place.id;
 clean=serializeWorld(w);
 carve(w,p,p.location,2019,i,'road');carve(w,p,p.location,2020,80,'road');carve(w,p,p.location,2020,(i+1)%8,'road');
 carve(w,p,p.location,2020,i,'fake');assert(serializeWorld(w)===clean);
 act();
 const [guard,danger,wealth,pop]=effects[i];
 assert.deepEqual([place.guard,place.danger,place.wealth,place.population],[29+guard,45+danger,40+wealth,300+pop]);
 assert.equal(p.stats.suspicion,e==='Тьма'?15:35);
 assert.equal(p.gauges.dragonEnergy,75);
 assert(!p.nature.ember);
 const paid=serializeWorld(w);act();assert(!cast(w,p,'breath',r).ok);
 assert(serializeWorld(w)===paid);
 assert.equal(restore(w).regions.find(x=>x.id===place.id).mountain.steps[0].element,e);
}
for(const majority of ['road','haven']){
 const {w,p,r,place}=mountain('Земля + Свет');p.name='ИмяОснователя';
 w.year=2018;
 const child=spawnChild(w,r,p,null,{born:1970,forceRace:'dragon'});
 child.rank=2;child.nature.element='Лёд + Вода';child.gauges.dragonEnergy=100;
 const a=grantAsset(w,p,'hoard');p.nature.hoard=6000;startLairProject(w,p,a.id);
 w.year++;tickAssets(w,p);w.year++;tickAssets(w,p);
 assert.equal(a.lairProject.work.length,2);
 assert(cast(w,p,'breath',r).ok);assert(restore(w).people.get(p.id).nature.ember);
 assert.equal((mountainPanel(w,p).match(/data-carve/g)??[]).length,4);
 carve(w,p,place.id,w.year,3,'road');
 assert.equal(p.stats.suspicion,30);assert.equal(place.mountain.steps[0].hall,a.id);
 const first=structuredClone(place.mountain.steps[0]);
 w.wills[p.id]=child.id;killPerson(w,r,p,'Проверка');assert(switchHero(w,child.id));
 const saved=restore(restore(w));const heir=saved.people.get(child.id),here=saved.regions.find(x=>x.id===place.id);
 assert.equal(ownedAssets(saved,heir)[0].id,a.id);
 assert.doesNotMatch(mountainPanel(saved,heir),/ИмяОснователя/);
 assert.equal(saved.year,2020);
 saved.year++;assert.match(carve(saved,heir,here.id,2021,5,'haven'),/2022/);
 for(const [year,index,route] of [[2022,5,'haven'],[2025,1,majority]]){
   saved.year=year;
   assert(cast(saved,heir,'breath',worldRng(saved)).ok);carve(saved,heir,here.id,year,index,route);
 }
 assert.equal(heir.gauges.dragonEnergy,50);
 assert.equal(here.mountain.steps.length,3);assert.deepEqual(here.mountain.steps[0],first);
 const history=structuredClone(saved.history);
 const stats=()=>[here.guard,here.danger,here.wealth,here.population],before=stats();
 for(let i=1;i<=4;i++){
   saved.year++;tickMountains(saved,[]);
   const old=serializeWorld(saved);tickMountains(saved,[]);mountainPanel(saved,heir);
   assert(serializeWorld(saved)===old);
   assert.deepEqual(restore(saved).regions.find(x=>x.id===place.id).mountain.seasons,[2026,2027,2028].slice(0,i));
 }
 assert.deepEqual(stats(),before.map((v,k)=>v+(majority==='road'?[0,0,12,18]:[24,-12,0,0])[k]));
 assert.deepEqual(saved.history,history);
 assert.doesNotMatch(mountainPanel(saved,heir),/data-carve/);
 for(const corrupt of [m=>m.steps[1].actor=p.id,m=>m.steps[0].hall=600,m=>m.steps[1].element='Ветер',
    m=>m.steps[2].year=2024,m=>m.seasons.pop(),m=>m.seasons[2]=2027]){
   const bad=JSON.parse(serializeWorld(saved));corrupt(bad.regions.find(x=>x.id===place.id).mountain);
   assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/под горой/);
 }
}
{
 const {w,p,r,place}=mountain('Вода');
 cast(w,p,'breath',r);yearTick(w);
 assert(!cast(w,p,'breath',r).ok);
 carve(w,p,place.id,w.year,5,'road');assert(!place.mountain);
 assert.doesNotThrow(()=>restore(w));
}
console.log('Под горой · 8 стихий, оба исхода, смешанная кровь, зал, наследник, 3 зимы, архив OK');

import {getRel,addRel} from '../src/model.mjs';
import {bellInbox,inviteKeeper,replyBell,tickBells,ring} from '../src/bell.mjs';
function bells(traits=['loyal'],trust=60){
 const base=mountain('Огонь'),{w,p,r,place}=base;
 const q=spawnChild(w,r,p,null,{born:1980,forceRace:'human'});
 q.traits=traits;p.name='ИмяИзЗаписи';q.name='Гость';
 addRel(p,q,w.year,{});addRel(q,p,w.year,{});
 getRel(p,q.id).trust=55;getRel(q,p.id).trust=trust;
 p.needs.energy=80;
 cast(w,p,'breath',r);carve(w,p,p.location,w.year,0,'road');
 return {...base,q};
}
for(const [traits,trust,choice] of [[['loyal'],55,'watch'],[['ambitious'],90,'gather'],[['coward'],55,'decline']]){
 const {w,p,r,q,place}=bells(traits,trust);
 const ask=()=>inviteKeeper(w,p,p.location,2020,q.id);
 p.needs.energy=5;ask();assert(!place.mountain.bell);
 p.needs.energy=80;q.location='northwood';ask();assert(!place.mountain.bell);q.location=p.location;
 getRel(p,q.id).trust=49;ask();assert(!place.mountain.bell);getRel(p,q.id).trust=55;
 q.born=2003;ask();assert(!place.mountain.bell);q.born=1980;
 const chapter=structuredClone(place.mountain.steps[0]);
 ask();assert.equal(p.needs.energy,74);
 const paid=serializeWorld(w);ask();tickBells(w,[]);mountainPanel(w,p);assert(serializeWorld(w)===paid);
 getRel(q,p.id).trust=100-trust;p.name='ДругоеИмя';w.year++;
 tickBells(w,[]);const after=serializeWorld(w);tickBells(w,[]);assert(serializeWorld(w)===after);
 const b=place.mountain.bell;assert.equal(b.reply.answer,choice);
 assert.equal(getRel(p,q.id).trust,choice==='decline'?55:60);
 assert(!getRel(q,p.id).confided);
 assert.equal(q.memories.filter(t=>t.includes(place.name)).length,1);
 assert.doesNotMatch(JSON.stringify(q.memories),/ИмяИзЗаписи|ДругоеИмя|дракон/i);
 const copy=restore(restore(w));
 assert.deepEqual(copy.regions.find(x=>x.id===place.id).mountain.steps[0],chapter);
 for(const end of ['rang','lost','moved','locked']){
   const x=restore(copy),a=x.people.get(p.id),k=x.people.get(q.id),region=x.regions.find(t=>t.id===place.id);
   x.year=2022;assert(cast(x,a,'breath',worldRng(x)).ok);carve(x,a,region.id,x.year,0,'road');
   if(end==='lost')killPerson(x,worldRng(x),k,'Для теста');
   if(end==='moved')k.location='northwood';
   if(end==='locked')k.jailedUntil=2027;
   x.year=2025;
   const rep=k.rep.people,guard=region.guard,pop=region.population;
   assert(cast(x,a,'breath',worldRng(x)).ok);carve(x,a,region.id,x.year,0,'road');
   const done=region.mountain.bell;
   assert.equal(done.end?.outcome,choice==='decline'?undefined:end);
   assert.equal(k.rep.people,rep+(end==='rang'&&choice!=='decline'?8:0));
   assert.equal(region.guard,guard+8+(end==='rang'&&choice==='watch'?14:0));
   assert.equal(region.population,pop+(end==='rang'&&choice==='gather'?12:0));
   const snapshot=serializeWorld(x);ring(x,region);tickBells(x,[]);assert(serializeWorld(x)===snapshot);
   const reloaded=restore(restore(x));
   assert.deepEqual(reloaded.regions.find(t=>t.id===region.id).mountain.bell,done);
 }
}
for(const mode of ['watch','gather','decline','missed','gone']){
 const {w,p,r,q,place}=bells();
 inviteKeeper(w,p,p.location,2020,q.id);
 killPerson(w,r,p,'Проверка');
 assert(switchHero(w,q.id));yearTick(w);
 assert.equal(place.mountain.bell.asked,2021);
 const x=restore(restore(w)),player=x.people.get(q.id),m=x.regions.find(t=>t.id===place.id).mountain;
 assert.match(bellInbox(x,player),/data-bell-answer/);
 assert.doesNotMatch(bellInbox(x,player),/ИмяИзЗаписи|дракон/i);
 const before=serializeWorld(x);
 replyBell(x,player,place.id,2020,'gather');replyBell(x,player,place.id,2021,'bad');
 assert(serializeWorld(x)===before);
 if(mode==='missed'||mode==='gone'){
   if(mode==='gone')player.location='northwood';
   yearTick(x);
 }else replyBell(x,player,place.id,2021,mode);
 assert.equal(m.bell.reply.answer,mode);
 const saved=serializeWorld(x);replyBell(x,player,place.id,2021,'watch');assert(serializeWorld(x)===saved);
 assert.doesNotThrow(()=>restore(x));
 for(const patch of [{keeper:p.id},{keeper:177777},{asked:2019},{trust:101},{reply:{answer:'watch',year:2013}},
   {end:{year:x.year,outcome:'rang'}},{reply:{answer:'constructor',year:2021}}]){
   const bad=JSON.parse(saved);Object.assign(bad.regions.find(t=>t.id===place.id).mountain.bell,patch);
   assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/колоколе/);
 }
}
console.log('Колокол · доверие, ручной ответ, память, сроки, гибель, отъезд и единственный сигнал OK');

import {crossPass,passPanel,passChoices} from '../src/skyPass.mjs';
function departure(element='Ветер + Лёд',sky=false){
 const {w,p,r,place}=mountain(element);
 const q=spawnChild(w,r,p,null,{born:1970,region:p.location,forceRace:'dragon'});
 const dest=w.regions.find(x=>x.id==='northwood');dest.danger=50;dest.guard=24;
 p.money=200000;assert.match(purchaseAsset(w,p,'v_modern_car'),/Куплено/);
 assert.equal(p.assetRecords[0].catalogId,'v_modern_car');
 p.gauges.scale=60;p.needs.energy=80;p.stats.suspicion=15;
 p.name='УстаревшееИмя';p.stats.strength=60;
 if(sky)p.nature.forms.push('path1');
 assert.match(crossPass(w,p,w.year,p.location,dest.id,'high'),/Драконьей формы/);
 assert(cast(w,p,'dragonForm',r).ok);assert.equal(p.stats.strength,66);
 return {w,p,q,dest,place};
}
for(const [e,sky,mode,cost,seen,guard] of [
 ['Ветер + Лёд',false,'high',15,3,0],['Земля',false,'watch',11,12,8],
 ['Вода + Ветер',true,'watch',7,12,8],['Вода',true,'high',19,0,0]
]){
 const {w,p,q,dest,place}=departure(e,sky);
 const row=()=>crossPass(w,p,w.year,place.id,dest.id,mode);
 const old=serializeWorld(w);
 assert.match(passPanel(w,p),/data-pass-mode/);
 assert.match(passChoices(w,p,dest.id),new RegExp('Чешуя −'+cost));
 for(const args of [[2019,place.id,dest.id,mode],[2020,'northwood',dest.id,mode],
 [2020,place.id,place.id,mode],[2020,place.id,'underground',mode],
 [2020,place.id,dest.id,'no'],[2020,place.id,'forgotten',mode]])crossPass(w,p,...args);
 assert.equal(serializeWorld(w),old);
 dest.claim={year:w.year,by:11};assert.match(row(),/осады/);delete dest.claim;
 place.claim={year:w.year,by:11};assert.match(row(),/осады/);delete place.claim;
 p.gauges.scale=cost-1;assert.match(row(),/чешуи/);p.gauges.scale=60;
 p.needs.energy=7;assert.match(row(),/8 энергии/);p.needs.energy=80;
 p.jailedUntil=2021;assert.match(row(),/нельзя/);p.jailedUntil=null;
 assert.equal(serializeWorld(w),old);
 const car=structuredClone(p.assetRecords),balance=p.money;
 row();
 assert.deepEqual(p.nature.crossings,[{year:2020,mode,from:place.id,to:dest.id,scale:cost,seen,guard}]);
 assert.equal(p.gauges.dragonEnergy,60);assert.equal(p.gauges.scale,60-cost);
 assert.equal(p.needs.energy,72);assert.equal(p.stats.strength,66);
 assert.equal(p.location,dest.id);assert.equal(dest.guard,24+guard);assert.equal(p.stats.suspicion,15+seen);
 assert.deepEqual(p.assetRecords,car);assert.equal(p.money,balance);
 assert.equal(p.visited.filter(id=>id===dest.id).length,1);
 const first=serializeWorld(w);
 assert.match(crossPass(w,p,w.year,dest.id,place.id,mode),/уже/);
 assert.equal(serializeWorld(w),first);
 assert(switchHero(w,q.id));const y=restore(restore(w));
 assert.equal(y.people.get(q.id).nature.crossings,undefined);
 assert.equal(y.year,2020);assert.equal(y.nextId,w.nextId);
 const parent=y.people.get(p.id),past=structuredClone(parent.nature.crossings[0]);
 assert.deepEqual(parent.nature.crossings,p.nature.crossings);
 assert.doesNotMatch(JSON.stringify(y.history.filter(h=>h.crossing))+passPanel(y,parent),/УстаревшееИмя/);
 assert(switchHero(y,p.id));y.year+=3;
 assert.match(crossPass(y,parent,y.year,dest.id,place.id,'watch'),/Драконьей формы/);
 assert(cast(y,parent,'dragonForm',worldRng(y)).ok);
 crossPass(y,parent,y.year,dest.id,place.id,'watch');assert.equal(parent.location,place.id);
 assert.deepEqual(restore(y).people.get(p.id).nature.crossings[0],past);
 assert.equal(parent.nature.crossings.length,2);
 for(const patch of [{year:2024},{to:place.id},{to:'forgotten'},{guard:18},{scale:-5},{seen:13},{mode:'fake'}]){
    const bad=JSON.parse(first);
    Object.assign(bad.people.find(a=>a.id===p.id).nature.crossings[0],patch);
    assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/перелёте дракона/);
 }
}
console.log('Тень над перевалом · высота, дозор, стихия, секрет, осада, транспорт и два поколения OK');

import {legacyRoute,printScale,tickVeins,veinDate,veinPanel} from '../src/skyLegacy.mjs';
function trail(mode='high',same=true){
 const {w,p,q,dest}=departure('Ветер + Лёд');
 const r=worldRng(w);
 const middle=spawnChild(w,r,p,null,{born:1950,forceRace:'human',region:'oldtown'});
 const h=spawnChild(w,r,middle,null,{born:1990,forceRace:'dragon',region:'oldtown'});
 h.nature.element=same?'Земля + Ветер':'Земля';h.rank=3;h.gauges.scale=52;h.gauges.dragonEnergy=100;h.needs.energy=80;
 w.wills[p.id]=h.id;crossPass(w,p,2020,'oldtown',dest.id,'high');
 const old=structuredClone(p.nature.crossings);
 assert.equal(legacyRoute(w,h,dest.id),'');
 killPerson(w,r,p,'Проверка');
 assert(switchHero(w,h.id));
 assert.equal(legacyRoute(w,h,dest.id),'');
 w.year++;assert(cast(w,h,'dragonForm',r).ok);
 assert.match(passChoices(w,h,dest.id),/Путь предка/);
 assert.equal(legacyRoute(w,h,'silvercoast'),'');
 crossPass(w,h,w.year,'oldtown',dest.id,mode);
 assert.equal(veinDate(w,h).date,w.year);
 assert.match(veinPanel(w,h),/Снять оттиск/);
 assert.doesNotMatch(passPanel(w,h),/УстаревшееИмя/);
 assert.equal(legacyRoute(w,q,'oldtown'),'');
 const clean=serializeWorld(w);
 printScale(w,h,w.year,p.id,2019);printScale(w,h,2020,p.id,2020);printScale(w,h,w.year,q.id,2020);
 assert.equal(serializeWorld(w),clean);
 return {w,p,q,h,dest,old,middle};
}
for(const [mode,same,lost] of [['watch',true,true],['watch',false,false],['high',true,false],['high',false,true]]){
 const {w,p,h,q,old,middle}=trail(mode,same);
 const reserve=h.needs.energy,money=h.money;
 printScale(w,h,w.year,p.id,2020);
 assert.equal(h.needs.energy,reserve-4);
 assert.equal(veinDate(w,h).date,2022);
 const kept=serializeWorld(w);
 printScale(w,h,w.year,p.id,2020);tickVeins(w);veinPanel(w,h);
 assert.equal(kept,serializeWorld(w));
 if(lost)killPerson(w,worldRng(w),h,'Проверка');
 assert(switchHero(w,middle.id));
 const y=restore(restore(w)),desc=y.people.get(h.id),site=y.regions.find(x=>x.id==='northwood');
 assert.equal(y.year,2021);assert.equal(y.nextId,w.nextId);
 assert.equal(veinDate(y,y.people.get(middle.id)),undefined);
 assert.deepEqual(desc.parents,[middle.id]);assert.deepEqual(y.people.get(middle.id).parents,[p.id]);
 const power=desc.gauges.scale;
 desc.location='oldtown';
 const danger=site.danger,events=structuredClone(y.history);
 y.year++;tickVeins(y);
 const s=desc.nature.vein;
 assert.deepEqual(s.end,{year:2022,lost:lost&&mode==='high',gain:mode==='high'?(lost?0:same?15:10):same?8:5});
 assert.equal(desc.gauges.scale,(!lost&&mode==='high')?power+s.end.gain:power);
 assert.equal(site.danger,danger-(mode==='watch'?s.end.gain:0));
 assert.equal(y.history.filter(e=>e.vein).length,2);
 assert.deepEqual(y.history.slice(0,events.length),events);
 assert.deepEqual(y.people.get(p.id).nature.crossings,old);
 const z=restore(y),clean=serializeWorld(z);
 tickVeins(z);veinPanel(z,z.people.get(h.id));
 assert.equal(serializeWorld(z),clean);
 if(!lost)assert.equal(z.people.get(h.id).money,money);
 for(const patch of [{source:q.id},{original:2019},{year:2019},{resonance:!same},{pattern:'bad'},{end:undefined},{end:{year:2022,gain:19,lost:false}}]){
    const bad=JSON.parse(clean);
    Object.assign(bad.people.find(a=>a.id===h.id).nature.vein,patch);
    assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/рисунок на чешуе/);
 }
}
{
 const {w,p,h}=trail();w.year++;
 assert.equal(veinDate(w,h),undefined);
 printScale(w,h,w.year,p.id,2020);tickVeins(w);
 assert.equal(h.nature.vein,undefined);
}
console.log('Рисунок на чешуе · три поколения, два манёвра, общая стихия, смерть и пропуск OK');