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
import {contractSummary} from '../src/deliveryAudit.mjs';
act('contract');act('budget','0');yearTick(w);
const first=serializeWorld(w);
for(const legacy of [false,true]){
 const data=JSON.parse(first);
 if(legacy)delete data.people.find(n=>n.id===p.id).ventures[0].detail.order.receipts;
 const x=deserializeWorld(JSON.stringify(data)),child=x.people.get(heir.id);
 killPerson(x,worldRng(x),x.people.get(p.id),'Проверка');
 const c=child.ventures[0];manageEnterprise(x,child,c,'supply',undefined,'manual');
 manageEnterprise(x,child,c,'stock',undefined,'10');yearTick(x);
 const o=c.detail.completed;
 assert.equal(o.receipts.length,legacy?1:2);
 assert.equal(o.receipts.at(-1).audit.manual,4);
 assert.match(contractSummary(o),/10\/28 ед. · 36%/);
 assert.equal(contractSummary(o).includes('14 → 0'),!legacy);
 const snap=serializeWorld(x);
 assert.deepEqual(deserializeWorld(snap).people.get(child.id).ventures[0].detail.completed,o);
 for(const key of ['year','missed','supplies']){
  const bad=JSON.parse(snap);bad.people.find(n=>n.id===child.id).ventures[0].detail.completed.receipts[0][key]++;
  assert.throws(()=>deserializeWorld(JSON.stringify(bad)));
 }
}
console.log('Архив, два режима, наследование, старый договор, подмена строк OK');
