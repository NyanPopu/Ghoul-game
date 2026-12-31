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
for(const cash of [0,50000]){
 p.money=cash;
 const snap=serializeWorld(w),options=procurement(w,p,v);
 assert.equal(serializeWorld(w),snap);assert.equal(options.length,4);
 assert.equal(options[3].budget,14*inputCost({...w,year:2100},v));
 assert.equal(options[3].second.missed,0);
 assert.equal(options[1].second.missed,14);
 for(const plan of options){
  const copy=deserializeWorld(snap),owner=copy.people.get(p.id),shop=owner.ventures[0];
  if(!plan.current)manageEnterprise(copy,owner,shop,'procure',undefined,plan.key);
  copy.year++;settleEnterprise(copy,owner,shop);
  assert.deepEqual(plan.second.departures.map(x=>x.id),shop.detail.staff.length?[]:[q.id]);
  copy.year++;settleEnterprise(copy,owner,shop);assert.equal(plan.second.capacity,shop.detail.last.capacity);
  const r=shop.detail.last;
  for(const name of ['profit','missed','supplies','penalties','contracted'])assert.equal(plan.second[name],r[name],name);
  assert.equal(owner.money-cash,plan.second.delta);
  assert.equal(shop.detail.debt,plan.second.debt);
 }
}
d.debt=14999;p.money=0;d.stock=0;
assert(procurement(w,p,v)[0].second.suspended);
assert.equal(procurement(w,p,v)[0].second.capacity,0);
d.debt=0;q.location="oldtown";assert.equal(procurement(w,p,v)[0].second.departures[0].eligible,false);q.location=p.location;
const risk=procurement(w,p,v)[0].second.departures[0];assert(risk.eligible&&risk.after<20);
p.money=1000;manageEnterprise(w,p,v,"bonus",q.id);assert.equal(procurement(w,p,v)[0].second.departures.length,0);
d.debt=0;w.year++;settleEnterprise(w,p,v);
assert(procurement(w,p,v).every(row=>!row.second));
console.log('Два года · сравнение с расчётами, смена эпохи, долг, увольнение, изоляция OK');
