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
import {purchaseRank} from '../src/enterprise.mjs';
const snap=serializeWorld(w),rows=procurement(w,p,v);
assert(rows[0].second);
const sample=structuredClone(rows.slice(0,2));
sample.forEach((r,i)=>{
 r.report.profit=i?100:200;r.report.missed=0;
 r.second.profit=i?300:0;r.second.missed=i?1:0;
});
assert.equal(purchaseRank(sample,'profit')[0].index,1);
assert.equal(purchaseRank(sample,'delivery')[0].index,0);
for(const priority of ['delivery','profit']){
 const [best]=purchaseRank(rows,priority);
 assert.equal(best.profit,best.row.report.profit+best.row.second.profit);
 assert.equal(best.missed,best.row.report.missed+best.row.second.missed);
 assert.equal(best.debt,best.row.second.debt);
}
assert.equal(serializeWorld(w),snap);
const choice=purchaseRank(rows,'profit')[0].row;
d.stock--;manageEnterprise(w,p,v,'temporary',undefined,choice.key);
assert(o.reserve);assert(!d.restoreSupply);
delete o.deliveries;delete o.reserve;o.due=w.year+1;
const first=purchaseRank(procurement(w,p,v),'delivery')[0];
assert.equal(first.profit,first.row.report.profit);assert(!first.row.second);
console.log('Два приоритета, срок, долг, резерв и устаревшая цена OK');
