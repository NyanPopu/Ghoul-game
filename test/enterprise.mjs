import assert from 'node:assert/strict'
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs'
import {business,runVentures,profit,jobGate,schoolGate} from '../src/markets.mjs'
import {forecast,hiringCandidates,hireEmployee,manageEnterprise,employmentOf,leaveEnterprise,payroll,saleAmount,contractOffer} from '../src/enterprise.mjs'
import {JOBS} from '../src/data.mjs'
import {killPerson,yearTick,resolveEvent} from '../src/sim.mjs'
import {serializeWorld,deserializeWorld} from '../src/save.mjs'

const cycle=w=>deserializeWorld(serializeWorld(w))
function setup(){
 const w=makeWorld(651),rng=worldRng(w),p=makePerson(w,rng,{gender:'f',race:'witch',born:w.year-40,region:'northwood',isPlayer:true})
 w.playerId=p.id;p.money=100000;p.stats.reputation=80;p.stats.health=100;p.stats.level=3;p.needs.energy=100
 const q=makePerson(w,rng,{race:'human',gender:'m',born:w.year-28,region:p.location});q.money=10000;
 business(w,p,'open')
 return {w,p,q,rng,v:p.ventures[0],d:p.ventures[0].detail}
}
{
 const {w,p,q,v,d}=setup();
 assert(d.id>0);assert(hiringCandidates(w,p,v).some(x=>x.id===q.id))
 const base=forecast(w,v).capacity;
 hireEmployee(w,p,v,q.id,'production');assert.equal(q.employment.enterpriseId,d.id);assert.equal(d.staff.length,1);assert.equal(forecast(w,v).capacity,base+12)
 assert(!hiringCandidates(w,p,v).some(x=>x.id===q.id))
 assert(jobGate(w,q,JOBS.find(x=>x.id==='scribe')).includes('договор'));assert(schoolGate(w,q,'university').includes('договор'))
 const cash=p.money,qCash=q.money,expected=forecast(w,v,w.year)
 runVentures(w,p);assert.equal(p.money-cash,expected.profit);assert.equal(q.money-qCash,payroll(w,'production'));assert.equal(d.last.wages,payroll(w,'production'))
 const once=q.money;runVentures(w,p);assert.equal(q.money,once)
 const originalDemand=forecast(w,v).demand
 manageEnterprise(w,p,v,'role',q.id,'sales');assert(forecast(w,v).demand>originalDemand)
 manageEnterprise(w,p,v,'bonus',q.id);assert.equal(q.money,once+500)
 const saved=cycle(w),q2=saved.people.get(q.id);assert.equal(employmentOf(saved,q2).v.detail.id,d.id)
 assert.equal(q2.employment.ownerId,p.id)
 leaveEnterprise(saved,q2);assert.equal(q2.employment,undefined);assert.equal(saved.people.get(p.id).ventures[0].detail.staff.length,0)
 console.log('Реальный найм, роли, зарплата, премия, договор, сохранение OK')
}
{
 const {w,p,v,d}=setup();
 const normal=forecast(w,v).demand
 manageEnterprise(w,p,v,'price',undefined,'budget');assert(forecast(w,v).demand>normal)
 manageEnterprise(w,p,v,'price',undefined,'premium');assert(forecast(w,v).demand<normal)
 manageEnterprise(w,p,v,'quality');assert.equal(d.quality,60);manageEnterprise(w,p,v,'quality');assert.equal(d.quality,60)
 const demand=forecast(w,v).demand;manageEnterprise(w,p,v,'promotion');assert(forecast(w,v).demand>demand)
 manageEnterprise(w,p,v,'supply',undefined,'manual')
 manageEnterprise(w,p,v,'order');const contract=d.order;assert(contract.id!==d.id)
 const count=contract.units
 assert.equal(forecast(w,v).contracted,0)
 manageEnterprise(w,p,v,'stock',undefined,'25');assert.equal(d.stock,25)
 const prediction=forecast(w,v);assert.equal(prediction.contracted,count)
 w.year++;runVentures(w,p);assert.equal(d.last.contracted,count);assert.equal(d.last.missed,0);assert(!d.order);assert.equal(d.stock,25-d.last.contracted-d.last.sold)
 assert.equal(d.last.revenue-d.last.supplies-d.last.wages-d.last.overhead-d.last.penalties,d.last.profit)
 console.log('Цены, спрос, качество, реклама, ручной склад и выполненный заказ OK')
}
{
 const {w,p,q,v,d}=setup();
 manageEnterprise(w,p,v,'supply',undefined,'manual')
 manageEnterprise(w,p,v,'order');const c=d.order
 hireEmployee(w,p,v,q.id,'manager');p.money=0
 w.year++;runVentures(w,p);assert.equal(d.last.missed,c.units);assert.equal(d.last.penalties,c.units*c.penalty);assert(d.debt>0);assert.equal(p.money,0)
 assert.equal(d.last.ownerDelta,0)
 const debt=d.debt;p.money=debt;manageEnterprise(w,p,v,'repay');assert.equal(d.debt,0);assert.equal(p.money,0)
 d.debt=10000;p.money=0;assert(saleAmount(w,v)<0);business(w,p,'sell_0');assert(p.ventures.includes(v))
 p.money=10000;business(w,p,'sell_0');assert.equal(p.ventures.length,0);assert(!q.employment)
 console.log('Недопоставка, неустойка, задолженность, погашение, закрытие и освобождение работников OK')
}
{
 const {w,p,q,rng,v,d}=setup();hireEmployee(w,p,v,q.id)
 const id=d.id,heir=spawnChild(w,rng,p,null,{born:w.year-18});w.wills[String(p.id)]=heir.id
 killPerson(w,rng,p,'Проверка наследования')
 assert.equal(p.ventures.length,0);assert.equal(heir.ventures[0].detail.id,id);assert.deepEqual(heir.ventures[0].detail.owners,[p.id,heir.id]);assert.equal(q.employment.ownerId,heir.id)
 const copy=cycle(w);assert.equal(employmentOf(copy,copy.people.get(q.id)).owner.id,heir.id)
 console.log('Наследование предприятия без смены ID; трудовые договоры сохранены OK')
}
{
 const {w,p,rng,v}=setup();const heir=spawnChild(w,rng,p,null,{born:w.year-18,region:p.location});hireEmployee(w,p,v,heir.id)
 assert(heir.employment);w.wills[String(p.id)]=heir.id;killPerson(w,rng,p,'Проверка владельца')
 assert(!heir.employment);assert(!heir.ventures[0].detail.staff.some(e=>e.personId===heir.id));cycle(w)
 console.log('Сотрудник-наследник становится владельцем, сам себе зарплату не платит OK')
}
{
 const {w,p,q,v,d}=setup();hireEmployee(w,p,v,q.id)
 const raw=JSON.parse(serializeWorld(w));raw.people.find(x=>x.id===q.id).employment.ownerId=999999;assert.throws(()=>deserializeWorld(JSON.stringify(raw)),/связь сотрудника/)
 const dup=JSON.parse(serializeWorld(w));dup.people.find(x=>x.id===p.id).ventures[0].detail.id=p.id;assert.throws(()=>deserializeWorld(JSON.stringify(dup)),/Повтор ID/)
 const old=JSON.parse(serializeWorld(w));old.version=7;delete old.people.find(x=>x.id===q.id).employment;delete old.people.find(x=>x.id===p.id).ventures[0].detail;
 const restored=deserializeWorld(JSON.stringify(old)),company=restored.people.get(p.id).ventures[0];assert.equal(restored.version,11);assert(company.detail.id>0);assert.equal(company.level,v.level)
 console.log('Миграция v7, уникальные ID, повреждённые ссылки OK')
}
{
 const {w,p,q,rng,v,d}=setup();hireEmployee(w,p,v,q.id)
 const year=w.year;const ev=yearTick(w).playerEvent;if(ev){const k=ev.options.findIndex(x=>!x.needs&&(!x.when||x.when(w,p)));if(k>=0)resolveEvent(w,rng,p,ev,k)}
 assert.equal(w.year,year+1);assert.equal(d.last.year,w.year);assert.equal(w.flags['income_'+q.id],payroll(w,'production'));assert.equal(q.job,null)
 assert.equal(cycle(w).people.get(p.id).ventures[0].detail.last.year,w.year)
 console.log('Общий годовой цикл: единая зарплата и отчёт OK')
}
