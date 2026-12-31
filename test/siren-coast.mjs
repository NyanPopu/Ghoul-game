import assert from 'node:assert/strict';
import { makePerson, makeWorld, spawnChild, worldRng } from '../src/model.mjs';
import { coastalTide, exploreCoast, sirenCoastPanel } from '../src/sirenCoast.mjs';
import { ownedAssets, purchaseAsset, sellAsset, tickAssets } from '../src/assets.mjs';
import { deserializeWorld, serializeWorld } from '../src/save.mjs';
import { killPerson } from '../src/sim.mjs';

const world = makeWorld(29);
world.year = 1820;
const rng = worldRng(world);
const hero = makePerson(world,rng,{born:1800,race:'siren',region:'silvercoast',isPlayer:true});
world.playerId = hero.id;
hero.money = 300000;
hero.needs.energy = 80;
hero.gauges.waterPower = 75;
hero.gauges.depth = 50;
assert(!deserializeWorld(serializeWorld(world)).people.get(hero.id).nature.diveYear);
while (coastalTide(world) !== 0) world.year++;
assert.match(sirenCoastPanel(world,hero,x=>x),/Отлив/);
assert.match(exploreCoast(world,hero,'drift'), /Подходящая фаза/);
assert.match(exploreCoast(world,hero,'arch'), /Открыта тайна/);
assert.equal(hero.gauges.depth, 62);
assert.equal(hero.gauges.waterPower, 57);
assert.equal(hero.needs.energy, 68);
assert.match(exploreCoast(world,hero,'shore'),/уже проведена/);
assert.equal(world.regions.find(place=>place.id==='silvercoast').knownSecrets.length,1);
assert.match(purchaseAsset(world,hero,'s_dome'),/Куплено/);
const dome = ownedAssets(world,hero)[0];
assert(dome);
const saved = serializeWorld(world);
const copy = deserializeWorld(saved);
const player = copy.people.get(hero.id);
assert.equal(player.nature.diveYear, world.year);
assert.match(exploreCoast(copy,player,'shore'),/уже проведена/);
const bad = JSON.parse(saved);
bad.people.find(person=>person.id===hero.id).nature.diveYear++;
assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/разведке приливов/);

world.year++;
const cash = hero.money;
tickAssets(world,hero);
assert.equal(hero.gauges.waterPower, 71);
assert(hero.money > cash);
const afterFee = hero.money;
tickAssets(world,hero);
assert.equal(hero.money,afterFee);
assert.equal(hero.gauges.waterPower,71);
hero.location = 'northwood';
world.year++;
tickAssets(world,hero);
assert.equal(hero.gauges.waterPower,71);
assert.match(exploreCoast(world,hero,'shore'),/нужно находиться/i);
hero.location = 'silvercoast';
assert.match(sellAsset(world,hero,String(dome.id)),/Продано/);
world.year++;
tickAssets(world,hero);
assert.equal(hero.gauges.waterPower,71);

const heir = spawnChild(copy,worldRng(copy),player,null,{born:1817,forceRace:'siren'});
copy.wills[player.id] = heir.id;
killPerson(copy,worldRng(copy),player,'Проверка наследства');
assert.equal(ownedAssets(copy,heir)[0].id,dome.id);
heir.gauges.waterPower = 40;
copy.year++;
tickAssets(copy,heir);
assert.equal(heir.gauges.waterPower,54);
console.log('Сирены: приливы, тайны, ограничения, купол, переезд, продажа, наследство и сохранение OK');

import {chartPanel,coastNotice,signChart,tickChart} from '../src/tideChart.mjs';
import {switchHero} from '../src/family.mjs';
import {yearTick} from '../src/sim.mjs';
const reload=w=>deserializeWorld(serializeWorld(w));
const tide=w=>[...w.factions.values()].find(x=>x.key==='tide');
const coast=w=>w.regions.find(x=>x.id==='silvercoast');
function survey(childBorn=2000){
 const w=makeWorld(29);w.year=2020;
 const r=worldRng(w),parent=makePerson(w,r,{isPlayer:true,race:'siren',born:1970,region:'silvercoast'});
 const child=spawnChild(w,r,parent,null,{born:childBorn,region:parent.location,forceRace:'siren'});
 w.playerId=parent.id;w.wills[parent.id]=child.id;
 parent.name='Тайноепрошлое';child.name='Староеимя';
 for(const x of [parent,child]){
  x.gauges.depth=55;x.gauges.waterPower=95;x.gauges.song=65;x.needs.energy=95;x.stats.suspicion=14;
 }
 const f=tide(w);assert.equal(coastalTide(w),0);
 const old=serializeWorld(w);
 assert.equal(tide(reload(w)).chart,undefined);
 assert.equal(coastNotice(w),'');
 assert.match(chartPanel(w,parent),/0\/3/);
 assert.equal(serializeWorld(w),old);
 assert.match(exploreCoast(w,parent,'drift'),/фаза/);
 assert.equal(f.chart,undefined);
 assert.match(exploreCoast(w,parent,'arch'),/1 из 3/);
 assert.match(exploreCoast(w,parent,'shore'),/уже проведена/);
 assert.equal(f.chart.marks.length,1);
 assert.match(signChart(w,parent,f.id,'open'),/нельзя/);
 const first=structuredClone(f.chart.marks[0]);
 w.year++;exploreCoast(w,parent,'drift');
 killPerson(w,r,parent,'Проверка');
 assert(switchHero(w,child.id));
 const next=reload(reload(w)),heir=next.people.get(child.id),group=tide(next);
 assert.equal(next.year,2021);assert.equal(next.nextId,w.nextId);
 assert.deepEqual(group.chart.marks[0],first);
 assert.equal(first.scout,parent.id);
 assert.equal(group.chart.marks.length,2);
 assert.match(exploreCoast(next,heir,'shore'),/3 из 3/);
 assert.equal(group.chart.marks[2].scout,heir.id);
 assert.doesNotMatch(chartPanel(next,heir),/Тайноепрошлое|Староеимя/);
 return {w:next,p:heir,f:group};
}
for(const choice of ['open','veil']){
 const {w,p,f}=survey();
 f.name='Новое название';p.gauges.song=19;
 assert.match(signChart(w,p,f.id,choice),/Нужно/);p.gauges.song=65;
 p.location='northwood';assert.match(signChart(w,p,f.id,choice),/Вернись/);p.location='silvercoast';
 const before=serializeWorld(w),energy=p.needs.energy;
 signChart(w,p,999,choice);signChart(w,p,f.id,'bogus');
 assert.equal(serializeWorld(w),before);
 assert.match(signChart(w,p,f.id,choice),/2022/);
 assert.equal(p.gauges.song,45);assert.equal(p.needs.energy,energy-6);
 assert.equal(p.stats.suspicion,choice==='open'?21:8);
 const signed=serializeWorld(w);
 signChart(w,p,f.id,choice);tickChart(w);coastNotice(w);chartPanel(w,p);
 assert.equal(serializeWorld(w),signed);
 const past=structuredClone(w.history);
 const copy=reload(reload(w)),c=tide(copy),r=coast(copy);
 const opponent=[...copy.factions.values()].find(x=>x!==c);
 const open=choice==='open';
 const power=c.power,wealth=r.wealth,danger=r.danger;
 c.atWarWith=[opponent.id];opponent.atWarWith=[c.id];
 copy.year++;tickChart(copy);tickChart(copy);
 assert.equal(r.danger,danger-(open?4:2));assert.equal(c.power,power+(open?0:3));assert.equal(r.wealth,wealth+(open?2:0));
 assert.deepEqual(c.chart.pact.passages,[{year:2022,safer:open?4:2,war:true,gain:open?2:3}]);
 const x=reload(copy);const fx=tide(x);fx.atWarWith=[];x.factions.get(opponent.id).atWarWith=[];
 const z=x.people.get(p.id);
 tickChart(x);assert.equal(fx.chart.pact.passages.length,1);
 exploreCoast(x,z,'shore');assert.equal(fx.chart.marks.length,3);
 const successor=spawnChild(x,worldRng(x),z,null,{forceRace:'human'});
 killPerson(x,worldRng(x),z,'Проверка');assert(switchHero(x,successor.id));
 for(let k=0;k<10;k++){x.year++;tickChart(x);tickChart(x);}
 const y=reload(x),fy=tide(y);
 assert.deepEqual(fy.chart.pact.passages.map(s=>s.year),[2022,2025,2028]);
 assert.equal(fy.chart.pact.speaker,p.id);
 assert.equal(coast(y).danger,danger-(open?20:10));assert.equal(fy.power,power+(open?0:15));
 assert.equal(coast(y).wealth,wealth+(open?10:0));
 assert.deepEqual(y.history.slice(0,past.length),past);
 assert.equal(y.history.filter(h=>h.tide).length,7);
 assert.doesNotMatch(JSON.stringify(y.history.filter(h=>h.tide))+coastNotice(y),/Тайноепрошлое|Староеимя|сирен/i);
 assert.equal(chartPanel(y,y.people.get(successor.id)),'');
 const saved=serializeWorld(y);tickChart(y);assert.equal(serializeWorld(y),saved);
 for(const edit of [a=>a.court=100000,a=>a.marks[0].year++,a=>a.marks[1].route='arch',
   a=>a.marks[0].scout=successor.id,a=>a.pact.speaker=999999,a=>a.pact.course='bad',
   a=>a.pact.passages.pop(),a=>a.pact.passages[0].year++,a=>a.pact.passages[0].gain=19]){
   const d=JSON.parse(saved);edit(d.factions.find(g=>g.id===f.id).chart);
   assert.throws(()=>deserializeWorld(JSON.stringify(d)),/лоция/);
 }
}
{
 const {w,p,f}=survey();signChart(w,p,f.id,'open');
 for(let i=0;i<8;i++)yearTick(w);
 assert.equal(w.year,2029);assert.deepEqual(tide(reload(w)).chart.pact.passages.map(x=>x.year),[2022,2025,2028]);
}
{
 const {w,p,f}=survey();w.year++;
 signChart(w,p,f.id,'veil');
 tickChart(w);assert.equal(f.chart.pact.passages.length,0);
 assert.match(coastNotice(w),/2025/);
}
console.log('Лоция · разведка двух поколений, обе политики, война, смерть и три прохода без повторов OK');

import {breathing,takeBreath} from '../src/breath.mjs';
import {cast} from '../src/powers.mjs';
import {yearlyNature} from '../src/lineage.mjs';
function air(){
 const w=makeWorld(29);w.year=2020;
 const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,race:'siren',born:1970,region:'northwood'});
 const c=spawnChild(w,r,p,null,{born:2000,forceRace:'siren'});
 w.playerId=p.id;p.rank=3;p.money=300000;p.needs.energy=80;p.gauges.depth=70;p.gauges.waterPower=10;
 assert.match(takeBreath(w,p,'land'),/Морская форма/);
 assert(cast(w,p,'seaForm',r).ok);
 assert.equal(p.location,'silvercoast');assert.equal(p.nature.tide,2023);
 return {w,p,c};
}
{
 const {w,p,c}=air();
 p.gauges.waterPower=12;
 assert.match(exploreCoast(w,p,'arch'),/Не хватает/);
 const old=serializeWorld(w);assert.match(sirenCoastPanel(w,p,x=>x),/Два дыхания/);
 assert.equal(serializeWorld(w),old);
 const a=reload(w),q=a.people.get(p.id);
 q.needs.energy=3;assert.match(takeBreath(a,q,'water'),/Нужно 4/);
 q.needs.energy=80;
 assert.match(takeBreath(a,q,'water'),/Водный облик/);
 assert.equal(q.money,p.money);assert.equal(q.needs.energy,76);
 assert.equal(q.gauges.depth,45);assert.equal(q.nature.tide,2023);
 assert.match(sirenCoastPanel(a,q,x=>x),/−12 водной/);
 const chosen=serializeWorld(a);
 assert.match(takeBreath(a,q,'land'),/уже выбран/);
 assert.match(exploreCoast(a,q,'drift'),/фаза/);
 assert.equal(serializeWorld(a),chosen);
 assert.match(exploreCoast(a,q,'arch'),/1 из 3/);
 assert.equal(q.gauges.waterPower,0);assert.equal(q.money,p.money+350);
 assert.match(exploreCoast(a,q,'shore'),/уже проведена/);
 assert.equal(q.needs.energy,64);
 const edited=JSON.parse(chosen);
 for(const wrong of [{mode:'bad'},{year:2021},{tide:2026},{year:2019}]){
  edited.people.find(x=>x.id===p.id).nature.breath={...q.nature.breath,...wrong};
  assert.throws(()=>deserializeWorld(JSON.stringify(edited)),/облике сирены/);
 }
 assert(switchHero(a,c.id));const y=reload(reload(a)),m=y.people.get(q.id);
 assert.equal(breathing(y,m),'water');assert.equal(breathing(y,y.people.get(c.id)),undefined);
 assert.equal(y.year,2020);assert.equal(y.nextId,a.nextId);
 assert.equal(m.gauges.waterPower,0);assert.equal(m.money,q.money);
 assert.match(takeBreath(y,m,'land'),/нельзя/);
 assert(switchHero(y,p.id));y.year++;
 m.location='northwood';m.stats.health=80;m.gauges.waterPower=15;
 const base=reload(y);yearlyNature(base,base.people.get(m.id));
 assert.equal(base.people.get(m.id).stats.health,76);
 assert.match(takeBreath(y,m,'land'),/Земной облик/);
 yearlyNature(y,m);
 assert.equal(m.gauges.waterPower,15);assert.equal(m.stats.health,80);
 assert.equal(m.money,q.money+600);
 m.location='silvercoast';
 assert.match(exploreCoast(y,m,'drift'),/земном/);
 y.year++;m.location='northwood';
 assert.match(takeBreath(y,m,'water'),/побережье/);
 m.location='silvercoast';
 assert.match(takeBreath(y,m,'water'),/Водный/);
 assert.match(exploreCoast(y,m,'shore'),/Глубина/);assert.equal(m.gauges.waterPower,13);
 y.year++;assert.match(takeBreath(y,m,'land'),/продержится/);
 y.year++;assert.equal(breathing(y,m),undefined);
 assert.match(takeBreath(y,m,'water'),/Морская форма/);
 exploreCoast(y,m,'shore');assert.equal(m.gauges.waterPower,5);
 y.year++;assert(cast(y,m,'seaForm',worldRng(y)).ok);
 assert.equal(breathing(y,m),undefined);assert.equal(reload(y).people.get(p.id).nature.tide,2028);
}
{
 const {w,p}=air();purchaseAsset(w,p,'s_dome');const money=p.money;
 exploreCoast(w,p,'shore');takeBreath(w,p,'water');
 assert.match(exploreCoast(w,p,'arch'),/уже проведена/);assert.equal(p.money,money);
 const before=reload(w);delete before.people.get(p.id).nature.breath;
 for(let i=1;i<=4;i++){
   for(const a of [w,before]){
    const q=a.people.get(p.id);a.year++;const balance=q.money;
    yearlyNature(a,q);assert.equal(q.money-balance,i<=3?600:0);
    tickAssets(a,q);const sum=q.money;tickAssets(a,q);assert.equal(q.money,sum);
   }
   assert.equal(p.money,before.people.get(p.id).money);
   assert.equal(p.gauges.waterPower,before.people.get(p.id).gauges.waterPower);
 }
}
console.log('Два дыхания · старый срок, обе формы, фазы, засуха, доход, купол и передача управления OK');
import {findChest,readChest,tickShoal,shoalInbox,shoalPanel,shoalDate} from '../src/shoal.mjs';
import {getRel} from '../src/model.mjs';
function shoalStory(course='open'){
 const {w,p,f}=survey(1989);
 signChart(w,p,f.id,course);
 for(;w.year<2028;){w.year++;tickChart(w);}
 assert.equal(f.chart.pact.passages.length,3);
 const q=spawnChild(w,worldRng(w),p,null,{born:2011,forceRace:'human',region:'silvercoast'});
 p.gauges.waterPower=50;p.needs.energy=60;
 q.name='Новоеимя';q.stats.suspicion=15;
 getRel(q,p.id).trust=90;getRel(q,p.id).grudge=0;
 const prior=structuredClone(f.chart);
 assert.match(findChest(w,p,f.id,w.year,q.id),/Отлив/);
 w.year++;assert.equal(coastalTide(w),0);
 const old=serializeWorld(w);
 assert.match(shoalPanel(w,p),/Поднять сундук/);
 assert.equal(serializeWorld(w),old);
 assert.equal(tide(reload(w)).shoal,undefined);
 findChest(w,p,f.id,2028,q.id);findChest(w,p,f.id,w.year,p.id);
 assert.equal(old,serializeWorld(w));
 assert.match(findChest(w,p,f.id,w.year,q.id),/печати/i);
 assert.equal(p.gauges.waterPower,38);assert.equal(p.needs.energy,54);
 assert.equal(shoalDate(w,p).date,2030);
 const once=serializeWorld(w);
 findChest(w,p,f.id,w.year,q.id);tickShoal(w);shoalInbox(w,p);
 assert.equal(once,serializeWorld(w));
 return {w,p,q,f,prior};
}
for(const mode of ['square','door','closed','lost','silent','manual']){
 const {w,p,q,f,prior}=shoalStory(mode==='door'?'veil':'open');
 const control=mode==='manual'||mode==='silent';
 const link=getRel(q,p.id);
 if(control)assert(switchHero(w,q.id));
 if(mode==='door')q.stats.suspicion=88;
 if(mode==='closed')link.grudge=75;
 if(mode==='lost')killPerson(w,worldRng(w),q,'Проверка');
 f.name='Другое название';q.name='Тайноепрошлое';p.name='Староеимя';
 w.year++;tickShoal(w);tickShoal(w);
 if(control){
   assert.equal(f.shoal.reply,undefined);
   assert.match(shoalInbox(w,q),/data-shoal-read/);
   readChest(w,q,f.id,2028,'door');readChest(w,q,f.id,2029,'bad');
   assert.equal(f.shoal.reply,undefined);
   if(mode==='manual'){
     readChest(w,q,f.id,2029,'door');readChest(w,q,f.id,2029,'square');
     assert.deepEqual(f.shoal.reply,{year:2030,manual:true,kind:'door'});
     killPerson(w,worldRng(w),p,'Проверка');
   }
 }
 const z=reload(reload(w)),h=tide(z),data=h.shoal,a=z.people.get(q.id);
 const full=mode==='square'||mode==='door'||mode==='manual';
 if(mode==='manual'||mode==='door')h.atWarWith=[[...z.factions.keys()].find(id=>id!==h.id)];
 z.year++;tickShoal(z);tickShoal(z);
 assert.equal(data.reply.kind,mode==='manual'?'door':mode);
 if(!full){
   assert.equal(data.voyage,undefined);assert.equal(shoalDate(z,a)?.date,data.reply.year===z.year?z.year:undefined);
 }else{
   assert.equal(data.voyage.bundles,mode==='manual'?1:mode==='door'?2:4);
   assert.equal(shoalDate(z,a).date,2034);
 }
 const past=structuredClone(z.history);
 h.atWarWith=[];coast(z).danger=55;coast(z).wealth=55;
 for(let i=0;i<3;i++){z.year++;tickChart(z);tickShoal(z);tickShoal(z);}
 assert.equal(coast(z).wealth,mode==='square'?63:55);
 assert.equal(coast(z).danger,mode==='manual'?52:mode==='door'?49:55);
 if(mode!=='lost'&&mode!=='manual'){
   assert.equal(getRel(a,p.id).trust,mode==='square'?98:mode==='door'?94:90);
   assert.equal(getRel(a,p.id).confided,link.confided);
 }else assert.equal(data.end?.trust??0,0);
 assert(a.parents.includes(p.id));
 assert.deepEqual(z.history.slice(0,past.length),past);
 assert.deepEqual(h.chart,prior);
 assert.equal(z.history.filter(e=>e.shoal).length,full?4:2);
 const y=reload(z),unchanged=serializeWorld(y);
 const personal=shoalInbox(y,y.people.get(q.id));
 assert.doesNotMatch(personal+JSON.stringify(y.history.filter(e=>e.shoal)),/Тайноепрошлое|Староеимя|Новоеимя|Другое название|сирен/i);
 tickShoal(y);tickChart(y);shoalPanel(y,y.people.get(p.id));
 assert.equal(serializeWorld(y),unchanged);
 for(const patch of [{year:2028},{reader:p.id},{court:-1},{reply:undefined},{reply:{year:2031,manual:true,kind:'square'}},{end:{year:2034,gain:60,trust:90}}]){
   const bad=JSON.parse(unchanged);
   Object.assign(bad.factions.find(i=>i.id===h.id).shoal,patch);
   assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/история почты/);
 }
}
console.log('Письма с мели · две политики, три решения, гибель, пропуск, война и две волны без повторов OK');

{
 const {w,p,f}=survey(1989);
 signChart(w,p,f.id,'veil');
 const q=spawnChild(w,worldRng(w),p,null,{born:2008,forceRace:'siren',region:'silvercoast'});
 while(w.year<2029){w.year++;tickChart(w);}
 assert(switchHero(w,q.id));q.needs.energy=80;q.gauges.waterPower=50;
 assert(!f.chart.marks.some(m=>m.scout===q.id));assert.notEqual(f.chart.pact.speaker,q.id);
 assert.match(findChest(w,q,f.id,2029,p.id),/сундук/);
 assert.equal(tide(reload(w)).shoal.finder,q.id);
}