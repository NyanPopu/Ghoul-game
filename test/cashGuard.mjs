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
import {procurement,inputCost,settleEnterprise} from '../src/enterprise.mjs';
manageEnterprise(w,p,v,'contract');const d=v.detail,o=d.order;
d.supply='manual';d.stock=o.units*2;o.reserve=true;
for(const balance of [0,300,80000])for(const debt of [0,900,14990])for(const stock of [0,28]){
 p.money=balance;d.debt=debt;d.stock=stock;o.reserve=stock>=o.units;
 const snap=serializeWorld(w);
 for(const row of procurement(w,p,v)){
  const copy=deserializeWorld(snap),owner=copy.people.get(p.id),venture=owner.ventures[0];
  if(!row.current)manageEnterprise(copy,owner,venture,'procure',undefined,row.key);
  let added=0,low=Infinity;
  for(let i=0;i<2;i++){
   const was=venture.detail.debt;
   copy.year++;settleEnterprise(copy,owner,venture);
   added+=Math.max(0,venture.detail.debt-was);
   low=Math.min(low,owner.money);
   assert.equal(owner.money,i?row.cash.last:row.cash.first);
  }
  assert.equal(added,row.cash.newDebt);
  assert.equal(low,row.cash.low);
 }
 assert.equal(serializeWorld(w),snap);
}
delete o.deliveries;delete o.reserve;o.due=w.year+1;
for(const r of procurement(w,p,v))assert.equal(r.cash.first,r.cash.last);
console.log('Наличные и прирост долга сверены с расчётами предприятия OK');
p.money=100000;
const stale=procurement(w,p,v)[2].key;
p.money--;
const snapshot=serializeWorld(w);
manageEnterprise(w,p,v,'procure',undefined,stale);
assert.equal(serializeWorld(w),snapshot);
