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
import {inheritEnterprises} from '../src/enterprise.mjs';
import {baselineView} from '../src/deliveryAudit.mjs';
const order=d.order,key=procurement(w,p,v).find(r=>r.current).key;
const lock=()=>manageEnterprise(w,p,v,'baseline',order.id,key);
d.stock--;lock();assert(!order.baseline);d.stock++;lock();
const snapshot=serializeWorld(w);lock();assert.equal(serializeWorld(w),snapshot);
assert.deepEqual(order.baseline[0].team,[q.id]);
const copy=deserializeWorld(snapshot),owner=copy.people.get(p.id),shop=owner.ventures[0];
for(let i=0;i<2;i++){copy.year++;settleEnterprise(copy,owner,shop);}
const past=shop.detail.completed;
assert.deepEqual(past.baseline,past.receipts.map(r=>r.actual));
assert.match(baselineView(past),/план → факт/);
const heir=person();inheritEnterprises(w,p,heir);q.location='oldtown';
w.year++;settleEnterprise(w,heir,v);
assert.deepEqual(order.receipts[0].actual.team,[]);
assert.deepEqual(order.baseline[0].team,[q.id]);
deserializeWorld(serializeWorld(w));
w.year++;settleEnterprise(w,heir,v);
const data=serializeWorld(w);deserializeWorld(data);
for(const corrupt of [o=>o.baseline[0].team.push(q.id),o=>o.baseline[0].year++,o=>o.receipts[0].actual.capacity++,o=>o.baseline[1].team=[999999]]){
 const bad=JSON.parse(data);corrupt(bad.people.find(x=>x.id===heir.id).ventures[0].detail.completed);
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/прогноз/);
}
console.log('Две поставки, прогноз, переезд, наследование, импорт OK');
