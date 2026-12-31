import assert from 'node:assert/strict'
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs'
import {join,leave,council,nextFaction,territories} from '../src/territories.mjs'
import {local,JOBS} from '../src/data.mjs'
import {commission,schoolGate,graduate,tuition,enroll,jobGate,pay,rent,market,business,profit,runVentures} from '../src/markets.mjs'
import {factionMakePeace,factionTax,killPerson,yearTick,pickPlayerEvent,resolveEvent} from '../src/sim.mjs'
import {serializeWorld,deserializeWorld} from '../src/save.mjs'

const cycle=w=>deserializeWorld(serializeWorld(w))
function setup(){
 const w=makeWorld(221),rng=worldRng(w),p=makePerson(w,rng,{gender:'f',race:'witch',born:w.year-40,region:'northwood',isPlayer:true})
 w.playerId=p.id;p.money=1000000;p.stats.level=8;p.needs.energy=100
 return {w,p,rng}
}
{
 const {w,p}=setup()
 for(const r of w.regions){
  p.location=r.id;p.needs.energy=100
  const data=local[r.id],j=JOBS.find(x=>x.id==='local_'+r.id)
  assert.equal(j.name,data[0]);assert(jobGate(w,p,j))
  p.stats[j.stat]=55
  tuition(w,p,j.stat)
  assert.equal(jobGate(w,p,j),'')
  const wage=pay(w,p,j)
  const before=p.money
  commission(w,p,r);assert(p.money>before)
  const after=p.money;commission(w,p,r);assert.equal(p.money,after)
  business(w,p,'open')
  const company=p.ventures.at(-1),v=profit(w,company),g=market(w,r.id).owner
  const realty=r.properties.find(x=>x.income>0)
  const normal=realty&&rent(w,realty.id)
  g.atWarWith=[999]
  if(normal)assert(rent(w,realty.id)<normal)
  assert(profit(w,company)<v);assert(pay(w,p,j)<wage)
  g.atWarWith=[]
  w.year++;p.certificates=[]
 }
 assert.equal(cycle(w).people.get(p.id).ventures.length,8)
}
{
 const {w,p,rng}=setup()
 p.education='Нортвудская школа';p.stats.magic=30
 assert.match(schoolGate(w,p,'evermore'),/Переехать/)
 p.location='evermore';const before=p.money
 enroll(w,p,'evermore');assert.equal(p.money,before-25000)
 assert.equal(p.school,'evermore');assert(!graduate(w,p,'evermore'))
 tuition(w,p,'study');const value=p.stats.magic;tuition(w,p,'study');assert.equal(p.stats.magic,value)
 for(let i=0;i<8;i++){
  p.stats.health=100;p.needs.energy=100;tuition(w,p,'study')
  const ev=yearTick(w).playerEvent
  if(ev){const k=ev.options.findIndex(x=>!x.needs&&(!x.when||x.when(w,p)));if(k>=0)resolveEvent(w,rng,p,ev,k)}
 }
 assert.equal(p.school,null);assert(p.certificates.includes('evermore'))
 p.stats.intelligence=70;enroll(w,p,'university');assert.equal(p.school,'university')
}
{
 const {w,p,rng}=setup()
 const f=w.factions.get(1),r=w.regions.find(x=>x.id==='evermore'),g=market(w,r.id).owner
 join(w,p,f);assert.equal(f.leaderId,p.id)
 assert.equal(nextFaction(w),11)
 council(w,p,r,'ally');assert(g.allies.includes(f.id))
 assert(cycle(w).factions.get(f.id).allies.includes(g.id))
 council(w,p,r,'claim');assert(!r.claim)
 w.year++;council(w,p,r,'break')
 w.year++;council(w,p,r,'claim')
 assert.equal(r.claim.by,f.id);assert(g.atWarWith.includes(f.id))
 factionMakePeace(w,f,p.id);assert(!r.claim)
 w.year++;council(w,p,r,'claim')
 f.power=100;f.rep=100;g.power=1;g.rep=0
 const copy=cycle(w);copy.year++;territories(copy,[])
 assert.equal(copy.regions.find(x=>x.id===r.id).factionKey,f.key)
 const other=makePerson(w,rng,{race:'human',gender:'m',born:1160})
 join(w,other,f)
 assert.equal(factionTax(w,f,p.id),500);assert.equal(factionTax(w,f,p.id),0)
 leave(w,p);assert.equal(f.leaderId,other.id);assert(!f.members.includes(p.id))
}
{
 const {w,p,rng}=setup()
 const kid=spawnChild(w,rng,p,null,{born:w.year-18})
 const group=w.factions.get(1)
 join(w,p,group);join(w,kid,group)
 business(w,p,'open');business(w,p,'grow_0')
 const balance=p.money;runVentures(w,p);assert.equal(p.money-balance,p.ventures[0].profit)
 killPerson(w,rng,p,'Итоги')
 const restored=cycle(w)
 assert.equal(restored.factions.get(1).leaderId,kid.id)
 const heir=restored.people.get(kid.id)
 assert.equal(heir.ventures[0].level,2)
 const cash=heir.money;business(restored,heir,'sell_0');assert.equal(heir.money-cash,9000)
 assert.equal(p.ventures.length,0)
}
{
 const {w,p,rng}=setup();p.stats.suspicion=92
 const event=pickPlayerEvent(w,rng,p)
 assert.equal(event.id,'hunter_notice')
 w.pending={id:event.id,title:event.title,text:event.text(w,p),options:[]}
 const loaded=cycle(w),q=loaded.people.get(p.id),ev=pickPlayerEvent(loaded,rng,q,loaded.pending.id)
 loaded.pending=null;q.stats.influence=80;resolveEvent(loaded,rng,q,ev,1)
 assert.equal(q.stats.suspicion,42)
}
{
 const {w,p}=setup()
 const d=JSON.parse(serializeWorld(w));d.version=4
 for(const f of d.factions){delete f.allies;delete f.treasury}
 const old=deserializeWorld(JSON.stringify(d));assert.equal(old.version,11)
 assert.equal(old.factions.get(1).treasury,2000)
 d.factions[0].allies=[2];assert.throws(()=>deserializeWorld(JSON.stringify(d)))
 d.factions[0].allies=[];d.factions.push(d.factions[0]);assert.throws(()=>deserializeWorld(JSON.stringify(d)))
}
console.log('8 markets, training, war, peace, succession, warrants and v4 migration OK')
{
 const {w,p,rng}=setup();
 const a=w.factions.get(1),b=w.factions.get(2);
 const other=makePerson(w,rng,{race:'human',gender:'m',born:1160});
 join(w,p,a);join(w,other,b);
 a.members.push(other.id); // an old transfer left a stale reference
 const restored=cycle(w);
 assert.deepEqual(restored.factions.get(1).members,[p.id]);
 assert.deepEqual(restored.factions.get(2).members,[other.id]);
 join(restored,restored.people.get(other.id),restored.factions.get(1));
 const q=restored.people.get(other.id),hero=restored.people.get(p.id);
 q.money=225;const before=q.money+hero.money;
 assert.equal(factionTax(restored,restored.factions.get(1),hero.id),225);
 assert.equal(hero.money+q.money,before);
 assert.equal(q.money,0);
}
console.log('Membership repair and real tribute OK')

import {inkPanel,requestPeace,armistice,tickInk,peaceNotice} from '../src/inkCourt.mjs';
import {endWar} from '../src/territories.mjs';
import {tickFactionWars,factionDeclareWar} from '../src/sim.mjs';
import {switchHero} from '../src/family.mjs';
import {addRel,getRel} from '../src/model.mjs';
import {province} from '../src/atlas.mjs';
function treaty(){
 const w=makeWorld(127);w.year=2020;
 const r=worldRng(w),by=key=>[...w.factions.values()].find(f=>f.key===key);
 const f=by('infernal'),a=by('academy'),b=by('tide');
 const coast=w.regions.find(x=>x.id==='silvercoast');
 const p=makePerson(w,r,{isPlayer:true,race:'demon',born:1970,region:'underground'});
 w.playerId=p.id;
 const child=spawnChild(w,r,p,null,{born:2000,region:p.location,forceRace:'human'});
 w.wills[p.id]=child.id;
 p.name='ПосредникБезИмени';p.gauges.authority=40;p.gauges.demonPower=50;p.stats.influence=60;
 p.stats.suspicion=30;p.money=17111;
 const lord=makePerson(w,r,{born:1980,race:'human',region:'evermore'});
 const lady=makePerson(w,r,{born:1980,race:'human',region:'silvercoast'});
 lord.traits=['honest'];lady.traits=['kind'];lord.name='Тайноепрошлое';
 join(w,lord,a);join(w,lady,b);
 a.power=b.power=54;a.treasury=5000;
 council(w,lord,coast,'claim');
 assert.equal(coast.claim.by,a.id);
 return {w,p,r,f,a,b,coast,child,lord,lady};
}
const submit=(x,proposal='pledge')=>requestPeace(x.w,x.p,x.f.id,x.a.id,x.b.id,x.w.year,proposal);
{
 const t=treaty(),{w,p,a,b,f,coast,lord}=t;
 const cash=p.money,treasury=f.treasury;
 const start=serializeWorld(w);
 assert.match(inkPanel(w,p),/поручительство/);
 assert.equal(serializeWorld(w),start);
 p.location='oldtown';assert.match(submit(t),/Подземном/);p.location='underground';
 p.gauges.authority=9;assert.match(submit(t),/10 авторитета/);p.gauges.authority=40;
 p.gauges.demonPower=14;assert.match(submit(t),/15 демонической/);p.gauges.demonPower=50;
 assert.match(requestPeace(w,p,f.id,a.id,b.id,2019,'open'),/устарело/);
 assert.match(requestPeace(w,p,a.id,a.id,b.id,2020,'open'),/недоступно/);
 assert.equal(serializeWorld(w),start);
 assert.match(submit(t),/2021/);assert.match(submit(t,'open'),/занят/);
 assert.equal(p.gauges.demonPower,35);assert.equal(p.gauges.authority,30);
 assert.equal(p.money,cash);assert.equal(f.treasury,treasury);
 f.name='Новая канцелярия';a.name='Город';b.name='Город';
 const past=structuredClone(w.history);
 const x=cycle(cycle(w)),q=x.people.get(p.id),group=x.factions.get(f.id);
 const first=x.factions.get(a.id),second=x.factions.get(b.id),shore=x.regions.find(j=>j.id===coast.id);
 x.year++;tickInk(x,[],endWar);tickInk(x,[],endWar);
 assert.equal(group.ink.result.kind,'approved');
 assert(!first.atWarWith.includes(b.id));assert(!second.atWarWith.includes(a.id));assert(!shore.claim);
 assert(armistice(x,b.id,a.id));assert.equal(q.gauges.authority,44);
 assert.equal(x.history.filter(e=>e.ink?.step==='approved').length,1);
 assert.deepEqual(x.history.slice(0,past.length),past);
 assert.doesNotMatch(JSON.stringify(x.history.filter(e=>e.ink))+peaceNotice(x),/ПосредникБезИмени|Тайноепрошлое|Новая канцелярия/);
 const coins=first.treasury;
 const king=x.people.get(lord.id);
 assert.match(council(x,king,shore,'claim'),/запрещён/);assert.equal(first.treasury,coins);
 assert.doesNotMatch(province(x,king,shore,String),/data-policy="claim"/);
 const stranger=[...x.factions.values()].find(z=>z.id!==a.id&&z.id!==b.id);
 assert(!armistice(x,a.id,stranger.id));
 const saved=serializeWorld(x);
 const y=cycle(x),fy=y.factions.get(a.id),sy=y.factions.get(b.id);
 for(const side of [fy,sy])join(y,makePerson(y,worldRng(y),{born:1980,race:'human'}),side);
 tickFactionWars(y,{...worldRng(y),chance:n=>n===0.03},[]);
 assert(!fy.atWarWith.includes(b.id));
 const available={...worldRng(y),pick:items=>{assert(!items.some(item=>item.id===b.id));return items[0]}};
 assert(factionDeclareWar(y,available,fy,king.id));assert(fy.atWarWith.length===1);
 x.year+=2;assert(armistice(x,a.id,b.id));
 x.year++;assert(!armistice(x,a.id,b.id));
 assert.match(council(x,king,shore,'claim'),/Поход начат/);
 assert.equal(cycle(x).factions.get(f.id).ink.result.year,2021);
 for(const patch of [c=>c.broker=12345678,c=>c.sides.fill(a.id),c=>c.court=b.id,c=>c.year++,
    c=>c.seats[0].leader=1999999,c=>c.result.votes[0].score=1,c=>c.result.year++,c=>c.result=undefined]){
  const d=JSON.parse(saved);patch(d.factions.find(g=>g.id===f.id).ink);
  assert.throws(()=>deserializeWorld(JSON.stringify(d)),/о перемирии/);
 }
}
for(const type of ['changed','memory','absent','replaced','quiet']){
 const t=treaty(),{w,p,r,a,b,f,lord,child,lady,coast}=t;
 p.gauges.authority=20;p.stats.influence=32;
 lord.traits=[];lady.traits=['honest'];addRel(lord,p,w.year,{trust:80});addRel(p,lord,w.year,{trust:60});
 assert.match(submit(t,'open'),/2021/);assert.equal(p.stats.suspicion,39);
 const known=f.ink.seats[0].voice;assert(known>0);
 if(type==='memory')getRel(lord,p.id).trust=0;
 if(type==='changed')a.power=100;
 if(type==='absent'){killPerson(w,r,p,'Проверка');assert(switchHero(w,child.id));}
 if(type==='quiet'){
   factionMakePeace(w,a,lord.id);assert.equal(f.ink.result.kind,'withdrawn');
   a.atWarWith.push(b.id);b.atWarWith.push(a.id);
 }
 if(type==='replaced'){
  leave(w,lord);const other=makePerson(w,r,{born:1985,race:'human'});
  other.traits=['ambitious'];join(w,other,a);
 }
 const restored=cycle(w);restored.year++;tickInk(restored,[],endWar);
 const group=restored.factions.get(f.id),after=restored.people.get(p.id),verdict=group.ink.result;
 assert.equal(verdict.kind,type==='quiet'?'withdrawn':['replaced','changed'].includes(type)?'refused':'approved',type);
 if(type==='replaced'){
  assert.notEqual(verdict.votes[0].leader,lord.id);assert.equal(after.gauges.authority,16);
  assert(restored.regions.find(x=>x.id===coast.id).claim);
 }
 if(type==='memory')assert.equal(verdict.votes[0].voice,known);
 if(type==='absent'){assert.deepEqual(after.gauges,{});assert.equal(restored.playerId,child.id);}
 if(type==='quiet')assert(restored.factions.get(a.id).atWarWith.includes(b.id));
 assert.deepEqual(cycle(restored).factions.get(f.id).ink.result,verdict);
}
{
 const t=treaty();submit(t);
 const x=cycle(t.w);yearTick(x);
 assert.equal(x.year,2021);assert.equal(tideCase(x).result.kind,'approved');
 assert.equal(x.regions.find(r=>r.id==='silvercoast').factionKey,'tide');
 const previous=structuredClone(tideCase(x));yearTick(x);
 assert.deepEqual(tideCase(cycle(x)),previous);
 function tideCase(w){return w.factions.get(t.f.id).ink}
}
console.log('Чернильное перемирие · память глав, смена власти, преждевременный мир, повторная война, смерть и три года защиты OK')

import {marginDue,signMargin,marginPanel,tickMargins} from '../src/inkMargin.mjs';
for(const mode of ['public','private','absent','both','lost','new']){
 const t=treaty(),{w,p,r,f,child,a,b,lord,lady}=t;
 submit(t);w.year++;tickInk(w,[],endWar);
 const peace=structuredClone(f.ink),treasury=f.treasury;
 assert(!marginDue(w,p));w.year++;
 if(mode==='absent'){killPerson(w,r,p,'Проверка');assert(switchHero(w,child.id));}
 const writer=mode==='absent'?child:p;
 assert.equal(marginDue(w,writer).date,2022);
 writer.needs.energy=5;assert.match(signMargin(w,writer,f.id,2020,'public'),/6 энергии/);
 writer.needs.energy=60;
 const before=serializeWorld(w);
 assert.doesNotMatch(marginPanel(w,writer),/Тайноепрошлое|ПосредникБезИмени/);
 for(const args of [[f.id,2019,'public'],[a.id,2020,'private'],[f.id,2020,'x']])signMargin(w,writer,...args);
 assert.equal(serializeWorld(w),before);
 assert.match(signMargin(w,writer,f.id,2020,mode==='public'?'public':'private'),/2023/);
 const written=serializeWorld(w);
 signMargin(w,writer,f.id,2020,'private');
 assert.equal(serializeWorld(w),written);assert.equal(writer.needs.energy,54);
 if(mode==='new'||mode==='both'){
  leave(w,lord);
  const next=makePerson(w,r,{born:1986,race:'human'});next.traits=['cruel'];join(w,next,a);
  if(mode==='both')leave(w,lady);
 }
 if(mode==='lost')killPerson(w,r,p,'Проверка');
 if(mode!=='absent')assert(switchHero(w,child.id));
 const x=cycle(cycle(w)),court=x.factions.get(f.id),start=court.rep;
 const original=structuredClone(x.history);
 x.year++;tickMargins(x);tickMargins(x);
 const record=court.margins[0];assert.equal(record.author,writer.id);
 assert.deepEqual(court.ink,peace);assert.equal(court.treasury,treasury);
 assert.deepEqual(x.history.slice(0,original.length),original);
 assert.equal(x.history.filter(e=>e.margin).length,2);
 const total=record.end.marks.filter(m=>m.score>=55).length;
 assert.equal(total,mode==='both'?0:mode==='new'?1:2);
 assert.equal(court.rep,Math.min(100,start+(total===2?6:0)));
 if(mode==='new')assert.notEqual(record.end.marks[0].leader,lord.id);
 assert.equal(armistice(x,a.id,b.id),true);
 assert.equal(x.nextId,w.nextId);
 const back=cycle(x);back.year++;tickMargins(back);
 assert(!armistice(back,a.id,b.id));
 assert.deepEqual(back.factions.get(f.id).margins,[record]);
 assert.equal(back.history.filter(e=>e.margin).length,2);
 if(mode==='private')for(const variant of ['patrol','shelter','war','away','lost','empty','changed','no']){
  const v=cycle(back),d=v.people.get(child.id),h=v.factions.get(f.id),site=v.regions.find(x=>x.id==='silvercoast');
  d.location=site.id;d.needs.energy=80;site.guard=97;site.danger=25;site.factionKey='tide';
  const q=makePerson(v,worldRng(v),{race:'human',gender:'f',born:1990,region:site.id});
  q.rep.people=100;q.stats.stability=q.needs.mood=95;
  const before=serializeWorld(v);
  assert.match(marginPanel(v,d),/data-gate-way/);
  assert.doesNotMatch(marginPanel(v,d),/Тайноепрошлое|ПосредникБезИмени/);
  openGates(v,d,f.id,2020,2023,'patrol');assert.equal(serializeWorld(v),before);
  for(let i=0;i<2;i++)openGates(v,d,f.id,2020,2024,variant==='shelter'?'shelter':'patrol');
  assert.equal(d.needs.energy,74);assert.equal(h.gateDays[0].resident,q.id);
  if(variant==='war'){v.factions.get(a.id).atWarWith.push(b.id);v.factions.get(b.id).atWarWith.push(a.id);}
  if(variant==='away')q.location='evermore';
  if(variant==='lost')killPerson(v,worldRng(v),q,'Проверка');
  if(variant==='empty')leave(v,v.people.get(lord.id));
  if(variant==='changed')site.factionKey='infernal';
  if(variant==='no')q.stats.stability=q.needs.mood=0;
  assert(switchHero(v,p.id));const y=cycle(cycle(v));y.year++;tickGateDays(y);
  const old=serializeWorld(y);tickGateDays(y);assert.equal(serializeWorld(y),old);
  const z=cycle(y),g=z.factions.get(f.id),vote=g.gateDays[0].vote;
  assert.deepEqual(g.margins,[record]);assert.equal(z.history.filter(e=>e.gateDay).length,2);
  assert.equal(vote.verdict,['patrol','shelter'].includes(variant)?'yes':variant,variant);
  assert.equal(vote.gain,variant==='shelter'?3:variant==='patrol'?10:0);
  if(variant==='patrol')for(const path of ['visit','note','auto','quiet','apart','refused','lost']){
   const u=cycle(z),host=u.people.get(d.id),local=u.people.get(q.id);
   const rel=ensureRel(local,host,u.year).a;
   host.needs.energy=60;host.traits=['kind'];
   if(path!=='auto')assert(switchHero(u,host.id));
   if(path==='refused')rel.grudge=70;
   if(path==='note')host.location='evermore';
   const raw=serializeWorld(u);
   marginPanel(u,host);sendKey(u,host,f.id,2020,2024,'note');
   assert.equal(serializeWorld(u),raw);
   if(!['auto','quiet'].includes(path)){
    for(let i=0;i<2;i++)sendKey(u,host,f.id,2020,2025,path==='note'?'note':'visit');
    assert.equal(host.needs.energy,54);assert(switchHero(u,p.id));
   }
   if(path==='apart')local.location='evermore';
   if(path==='lost')killPerson(u,worldRng(u),local,'Проверка');
   const j=cycle(cycle(u));j.year++;tickGateDays(j);tickGateDays(j);
   const done=cycle(j),result=done.factions.get(f.id),answer=result.gateLetters[0].answer;
   assert.equal(answer.result,({visit:'welcome',note:'thanks',auto:'welcome'})[path]??path,path);
   assert.equal(answer.gain,path==='note'?5:['visit','auto'].includes(path)?10:0);
   assert.deepEqual(result.gateDays,g.gateDays);
   assert.equal(done.history.filter(e=>e.gateKey).length,1);
   const bad=JSON.parse(serializeWorld(done)),rows=bad.factions.find(x=>x.id===f.id).gateLetters;
   rows.push(rows[0]);assert.throws(()=>deserializeWorld(JSON.stringify(bad)));
  }
 }
 for(const corrupt of [m=>m.author=lady.id,m=>m.end.year++,m=>m.sides.reverse(),m=>m.end.marks[0].leader=988884]){
   const d=JSON.parse(serializeWorld(x));corrupt(d.factions.find(g=>g.id===f.id).margins[0]);
   assert.throws(()=>deserializeWorld(JSON.stringify(d)),/письма при перемирии/);
 }
}
console.log('На полях договора · наследник, смена власти, от нуля до двух голосов, прежний срок и чистая история OK');

import {ensureRel} from '../src/model.mjs';
import {openGates,tickGateDays,sendKey} from '../src/inkMargin.mjs';
