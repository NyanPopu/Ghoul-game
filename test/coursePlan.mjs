import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs';
import {business,runVentures} from '../src/markets.mjs';
import {hireEmployee,manageEnterprise,forecast,trainingFee,staffWage,payroll} from '../src/enterprise.mjs';
import {yearTick,killPerson} from '../src/sim.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
const w=makeWorld(651);w.year=2020;
const rng=worldRng(w);
const person=(isPlayer=false)=>makePerson(w,rng,{race:'witch',born:1980,region:'northwood',isPlayer});
const p=person(true),q=person();w.playerId=p.id;p.money=100000;q.money=2000;q.needs.energy=80;
business(w,p,'open');const v=p.ventures[0];hireEmployee(w,p,v,q.id);
import {procurement,settleEnterprise,inputCost} from '../src/enterprise.mjs';
manageEnterprise(w,p,v,'contract');const d=v.detail;
d.stock=14;d.supply='manual';d.order.reserve=true;d.staff[0].loyalty=21;q.needs.energy=22;
w.year=2098;d.order.year=w.year;d.order.due=w.year+1;
import {retention} from '../src/enterprise.mjs';
d.staff[0].loyalty=14;
const course=()=>retention(w,p,v,q.id).find(x=>x.course);
for(const year of [2020,2098,2100])for(const energy of [8,23,28,80]){
 w.year=year;d.order.year=year;d.order.due=year+1;q.needs.energy=energy;
 const snap=serializeWorld(w),opt=course();assert(opt);
 assert.equal(serializeWorld(w),snap);assert.equal(opt.fee,trainingFee(w));
 const x=deserializeWorld(snap),owner=x.people.get(p.id),shop=owner.ventures[0],npc=x.people.get(q.id);
 const apply=()=>manageEnterprise(x,owner,shop,'retain',q.id,opt.key);
 apply();apply();assert.equal(npc.needs.energy,energy-8);assert.equal(npc.tradeSkill.level,1);
 assert.equal(owner.money,p.money-opt.fee);assert.equal(npc.money,q.money);
 x.year++;settleEnterprise(x,owner,shop);assert.equal(shop.detail.last.capacity,opt.first.capacity);
 assert.equal(!!npc.employment,opt.stays);
 x.year++;settleEnterprise(x,owner,shop);
 assert.equal(shop.detail.last.contracted,opt.second.contracted);assert.equal(owner.money-p.money,opt.delta);
}
const key=course().key;q.needs.energy--;manageEnterprise(w,p,v,'retain',q.id,key);assert(!q.tradeSkill);
q.needs.energy=7;assert(!course());q.needs.energy=80;
q.tradeSkill={year:w.year-1,level:3};assert(!course());
q.tradeSkill={year:w.year,level:1};assert(!course());
delete q.tradeSkill;p.money=trainingFee(w)-1;assert(!course());
console.log('Курсы · цена эпохи, усталость, защита от повтора, фактическое исполнение OK');
{
 const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
 const p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=100000;p.needs.energy=80;
 const q=spawnChild(w,rng,p,null,{born:1990,region:p.location});
 q.job=null;q.school=null;q.needs.energy=80;
 business(w,p,'open');const v=p.ventures[0];hireEmployee(w,p,v,q.id);
 manageEnterprise(w,p,v,'contract');const d=v.detail;
 d.stock=28;d.supply='manual';d.order.reserve=true;
 for(const loyalty of [8,14]){
  d.staff[0].loyalty=loyalty;
  const before=serializeWorld(w),options=retention(w,p,v,q.id);
  const family=options.find(r=>r.action==='familyLesson'),paid=options.find(r=>r.action==='train');
  assert(family&&paid);assert.equal(family.fee,0);
  assert.equal(family.stays,loyalty===14);assert.deepEqual(family.first,paid.first);
  assert.equal(serializeWorld(w),before);
  const x=deserializeWorld(before),owner=x.people.get(p.id),shop=owner.ventures[0],npc=x.people.get(q.id);
  const use=()=>manageEnterprise(x,owner,shop,'retain',q.id,family.key);
  owner.needs.energy--;use();assert(!npc.tradeSkill);owner.needs.energy++;
  use();use();assert.equal(owner.needs.energy,65);assert.equal(npc.needs.energy,72);
  assert.equal(owner.money,p.money);assert.equal(npc.tradeSkill.level,1);
  x.year++;settleEnterprise(x,owner,shop);
  assert.equal(!!npc.employment,family.stays);
  x.year++;settleEnterprise(x,owner,shop);
  assert.equal(owner.money-p.money,family.delta);assert.equal(shop.detail.stock,family.second.stock);
  assert.equal(shop.detail.completed.deliveries.length,2);
 }
 console.log('Семейный урок · сохранение или уход, повтор, устаревшие условия, две поставки OK');
}
