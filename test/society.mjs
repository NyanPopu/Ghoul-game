import assert from 'node:assert/strict'
import {makeWorld,makePerson,spawnChild,worldRng,fameOf} from '../src/model.mjs'
import {buyCompanion,petAction,tickCompanions} from '../src/companions.mjs'
import {openCase,court,currentCase,tickJustice,hasRecentConviction} from '../src/justice.mjs'
import {publicityAction,tickPublicity,getPublicity} from '../src/publicity.mjs'
import {JOBS} from '../src/data.mjs'
import {jobGate} from '../src/markets.mjs'
import {killPerson,yearTick,resolveEvent,arrestNpc} from '../src/sim.mjs'
import {serializeWorld,deserializeWorld} from '../src/save.mjs'

const cycle=w=>deserializeWorld(serializeWorld(w))
function setup(){
 const w=makeWorld(651),rng=worldRng(w),p=makePerson(w,rng,{gender:'f',race:'witch',born:w.year-35,region:'northwood',isPlayer:true})
 w.playerId=p.id;p.money=100000;p.stats.reputation=80;p.stats.health=100;p.stats.intelligence=70;p.stats.magic=66;p.needs.energy=100
 return {w,p,rng}
}
{
 const {w,p,rng}=setup();
 buyCompanion(w,p,'dog');buyCompanion(w,p,'cat');
 assert.deepEqual(p.pets,['dog','cat']);const c=p.companions[0],id=c.id;
 assert(!w.people.has(id));assert.notEqual(id,p.companions[1].id)
 petAction(w,p,id,'rename','Тень');assert.equal(c.name,'Тень');
 const money=p.money;petAction(w,p,id,'care');const after=p.money;assert(after<money);petAction(w,p,id,'care');assert.equal(p.money,after)
 for(let i=0;i<4;i++){p.needs.energy=100;petAction(w,p,id,'train');w.year++}
 assert.equal(c.training,60);assert(c.bond>=65)
 const prior=p.stats.selfControl;p.stats.selfControl=50;p.money=100000;c.health=90;c.hunger=20;
 tickCompanions(w,p);assert.equal(p.stats.selfControl,52);assert(p.money<100000);assert.equal(c.hunger,5)
 const restored=cycle(w);assert.equal(restored.people.get(p.id).companions[0].name,'Тень')
 const heir=spawnChild(w,rng,p,null);killPerson(w,rng,p,'Проверка наследования')
 assert.equal(heir.companions[0].id,id);assert(!p.companions.some(x=>x.id===id));assert.deepEqual(heir.companions[0].owners,[p.id,heir.id])
 const copy=cycle(w);assert.equal(copy.people.get(heir.id).companions[0].id,id)
 w.year=heir.companions[0].born+heir.companions[0].lifeSpan;tickCompanions(w,heir);assert.equal(heir.companions[0].status,'departed')
 console.log('Питомцы · ID, уход, обучение, эффект, сохранение, наследование, aging OK')
}
{
 const {w,p}=setup();p.pets=['raven','cat'];const old=JSON.parse(serializeWorld(w));old.version=6;
 const copy=deserializeWorld(JSON.stringify(old)),hero=copy.people.get(p.id);assert.equal(copy.version,11);assert.equal(hero.companions.length,2)
 const corrupt=JSON.parse(serializeWorld(copy));corrupt.people.find(x=>x.id===p.id).companions[0].id=p.id;
 assert.throws(()=>deserializeWorld(JSON.stringify(corrupt)),/питомцах/)
 console.log('Миграция питомцев v6 и проверка дублирования ID OK')
}
{
 const {w,p,rng}=setup();p.job='guard';p.stats.level=3;
 assert(openCase(w,p,'theft',90));assert(!openCase(w,p,'theft',20))
 const id=currentCase(p).id;assert.equal(cycle(w).people.get(p.id).justice[0].id,id)
 court(w,p,rng,'accept');assert.equal(p.justice[0].outcome,'custody');assert.equal(p.jailedUntil,w.year+1);assert.equal(p.job,null)
 assert(hasRecentConviction(w,p));assert(jobGate(w,p,JOBS.find(x=>x.id==='guard')).includes('судимости'))
 w.year++;p.jailedUntil=null;tickJustice(w,p,rng);assert.equal(p.justice[0].release,w.year)
 w.year+=5;assert(!hasRecentConviction(w,p))
 openCase(w,p,'theft',35);court(w,p,{chance:()=>false},'contest');assert.equal(p.justice.at(-1).outcome,'cleared')
 openCase(w,p,'theft',60);const cash=p.money;court(w,p,{chance:()=>true},'counsel');assert.equal(p.money,cash-1500-1800);assert.equal(p.justice.at(-1).outcome,'fine')
 openCase(w,p,'theft',10);w.year++;tickJustice(w,p,{chance:()=>false});assert.equal(p.justice.at(-1).outcome,'cleared')
 assert.equal(cycle(w).people.get(p.id).justice.length,4)
 console.log('Суд · одно открытое дело, защита, оправдание, штраф, срок, карьера и сохранение OK')
}
{
 const {w,p,rng}=setup();arrestNpc(w,rng,p);assert.equal(p.justice[0].outcome,'custody');const count=p.justice.length;arrestNpc(w,rng,p);assert.equal(p.justice.length,count)
 const old=JSON.parse(serializeWorld(w));delete old.people[0].justice;old.version=6;
 assert.equal(deserializeWorld(JSON.stringify(old)).people.get(p.id).justice[0].charge,'legacy')
 console.log('Старое заключение и автономный арест NPC OK')
}
{
 const {w,p}=setup();p.stats.intelligence=80;p.stats.influence=75;p.stats.beauty=70;const before=fameOf(p);
 publicityAction(w,p,'publish');assert.equal(p.publicity.works,1);const cash=p.money;publicityAction(w,p,'publish');assert.equal(p.money,cash)
 for(let i=0;i<5;i++){w.year++;p.needs.energy=100;tickPublicity(w,p);publicityAction(w,p,'show')}
 assert(p.publicity.fame>=40);assert(fameOf(p)>before)
 const incomeBefore=p.money;w.year++;tickPublicity(w,p);assert(p.publicity.revenue>0);assert(p.money>incomeBefore)
 const audience=p.publicity.audience;w.year=2024;tickPublicity(w,p);assert(p.publicity.audience>audience)
 const restored=cycle(w).people.get(p.id);assert.equal(restored.publicity.fame,p.publicity.fame)
 publicityAction(w,p,'privacy');const fame=p.publicity.fame,sus=p.stats.suspicion;w.year++;tickPublicity(w,p);assert(p.publicity.fame<fame);assert(p.stats.suspicion<=sus);assert.equal(p.publicity.revenue,0)
 console.log('Известность · действия, доход, эпохи, приватность, сохранение OK')
}
{
 const {w,p,rng}=setup();buyCompanion(w,p,'raven');publicityAction(w,p,'show');
 const before=p.companions[0].hunger;openCase(w,p,'theft',20);
 const ev=yearTick(w).playerEvent;if(ev){const k=ev.options.findIndex(x=>!x.needs&&(!x.when||x.when(w,p)));if(k>=0)resolveEvent(w,rng,p,ev,k)}
 assert(p.companions[0].hunger<before);assert(!currentCase(p));assert(cycle(w).people.get(p.id).publicity)
 console.log('Полная симуляция года интегрирует все системы OK')
}
