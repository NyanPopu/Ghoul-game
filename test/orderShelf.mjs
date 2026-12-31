import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs';
import {business,runVentures} from '../src/markets.mjs';
import {manageEnterprise,forecast,saleAmount,outstanding} from '../src/enterprise.mjs';
import {killPerson,yearTick} from '../src/sim.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
const p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
w.playerId=p.id;p.money=100000;
const heir=spawnChild(w,rng,p,null,{born:1990,region:p.location});w.wills[p.id]=heir.id;
business(w,p,'open');const v=p.ventures[0],d=v.detail;
const act=(a,b)=>manageEnterprise(w,p,v,a,undefined,b);
import {procurement,settleEnterprise} from '../src/enterprise.mjs';
const ids=[];
for(let i=0;i<7;i++){
 act('contract');ids.unshift(d.order.id);
 if(i%2===0)manageEnterprise(w,p,v,'baseline',d.order.id,procurement(w,p,v).find(x=>x.current).key);
 for(let j=0;j<2;j++){w.year++;settleEnterprise(w,p,v);}
 const list=[d.completed,...(d.previous??[])];
 assert.deepEqual(list.map(o=>o.id),ids.slice(0,5));
 assert.equal(list.every(o=>o.receipts.length===2),true);
 assert.deepEqual(deserializeWorld(serializeWorld(w)).people.get(p.id).ventures[0].detail.previous,d.previous);
}
const snap=serializeWorld(w);
for(const corrupt of [a=>a.reverse(),a=>a.push(a[0]),a=>a[0].id=a[1].id,a=>a[0].receipts[1].contracted++ ]){
 const bad=JSON.parse(snap);corrupt(bad.people.find(x=>x.id===p.id).ventures[0].detail.previous);
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)));
}
killPerson(w,worldRng(w),p,'Проверка');
const inherited=deserializeWorld(serializeWorld(w)).people.get(heir.id).ventures[0].detail;
assert.deepEqual(inherited.previous,d.previous);
assert(inherited.previous[1].baseline);assert(!inherited.previous[0].baseline);
console.log('Архив пяти договоров, квитанции, ID, замена старейшего, наследство OK');
