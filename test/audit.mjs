import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs';
import {business,runVentures} from '../src/markets.mjs';
import {manageEnterprise,forecast,inputCost} from '../src/enterprise.mjs';
import {killPerson,yearTick} from '../src/sim.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
const p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
w.playerId=p.id;p.money=100000;
const heir=spawnChild(w,rng,p,null,{born:1990,region:p.location});w.wills[p.id]=heir.id;
business(w,p,'open');const v=p.ventures[0],d=v.detail;
const act=(a,b)=>manageEnterprise(w,p,v,a,undefined,b);
import {auditDelivery,validateAudit} from '../src/deliveryAudit.mjs';
act('contract');act('stock','10');act('budget','0');
for(const mode of ['manual','automatic'])for(const debt of [0,15000])for(const units of [14,32]){
 const r=forecast(w,{...v,detail:{...d,debt,supply:mode,order:{...d.order,units}}});
 validateAudit(r);
 assert.equal(r.audit.debt,debt?units:0);
 assert.equal(r.audit.capacity,debt?0:Math.max(0,units-24));
 assert.equal(r.audit[mode==='manual'?'manual':'budget'],debt?0:Math.min(24,units)-10);
}
yearTick(w);assert.equal(d.last.audit.budget,4);
const snap=serializeWorld(w);
for(const patch of [{budget:3},{stock:9},{cost:0},{limit:-1},{mode:'other'},{stopped:true}]){
 const bad=JSON.parse(snap);Object.assign(bad.people.find(x=>x.id===p.id).ventures[0].detail.last.audit,patch);
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/разбор/);
}
const x=deserializeWorld(snap),child=x.people.get(heir.id);
killPerson(x,worldRng(x),x.people.get(p.id),'Проверка');
const c=child.ventures[0];assert.equal(c.detail.last.audit.stock,10);
manageEnterprise(x,child,c,'supply',undefined,'manual');
yearTick(x);assert.equal(c.detail.last.audit.manual,14);
deserializeWorld(serializeWorld(x));
console.log('Долг, мощности, лимит, склад, подмена отчёта и наследование OK');
{
 const world=makeWorld(651);world.year=1999;
 const owner=makePerson(world,worldRng(world),{born:1960,region:'northwood',race:'witch',isPlayer:true});
 world.playerId=owner.id;owner.money=90000;
 business(world,owner,'open');const company=owner.ventures[0];
 manageEnterprise(world,owner,company,'order');
 const limit=inputCost(world,company)*14;
 manageEnterprise(world,owner,company,'budget',undefined,String(limit));
 assert.equal(forecast(world,company).contracted,14);
 yearTick(world);
 const report=company.detail.last;
 assert.equal(report.contracted,10);assert.equal(report.missed,4);assert(report.supplies<=limit);
 assert.equal(report.supplies,10*224);
 assert.equal(report.audit.cost,224);assert.equal(report.audit.budget,4);validateAudit(report);
 console.log('1999 → 2000: после смены эпохи цена выросла, лимит соблюдён OK');
}
