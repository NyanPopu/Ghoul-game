import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs';
import {business} from '../src/markets.mjs';
import {freight,manageEnterprise,forecast,warehouse} from '../src/enterprise.mjs';
import {assetIncome,purchaseAsset,ownedAssets,transferAsset,sellAsset} from '../src/assets.mjs';
import {listAsset} from '../src/assetMarket.mjs';
import {killPerson,yearTick} from '../src/sim.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
function setup(){
 const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
 const p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=200000;
 const heir=spawnChild(w,rng,p,null,{born:1990,region:p.location});w.wills[p.id]=heir.id;
 business(w,p,'open');p.location='oldtown';business(w,p,'open');
 const [v,t]=p.ventures,a=v.detail,b=t.detail;
 const act=(op,id,key)=>manageEnterprise(w,p,v,op,id,key);
 act('supply',undefined,'manual');act('stock',undefined,'25');
 return {w,p,heir,rng,v,t,a,b,act,quote:(n=5)=>freight(w,p,v,t,n)};
}
import {hiringCandidates,dispatcher} from '../src/enterprise.mjs';
const {w,p,v,t,a,act,rng}=setup();
const workers=Array.from({length:8},()=>makePerson(w,rng,{race:'witch',born:1970,region:v.region}));
const q=workers[7];q.logistics={level:2,year:2019};
assert.equal(hiringCandidates(w,p,v)[0].id,q.id);
const hire=()=>act('hire',q.id,'manager');
const money=p.money;
q.location=t.region;hire();q.location=v.region;
act('hire',q.id,'unknown');assert.equal(p.money,money);
hire();hire();assert.equal(p.money,money-200);assert.equal(dispatcher(w,v).discount,10);
act('fire',q.id);hire();assert.equal(p.money,money-400);assert.equal(a.staff.length,1);
const saved=deserializeWorld(serializeWorld(w));assert.equal(dispatcher(saved,saved.people.get(p.id).ventures[0]).person.id,q.id);
console.log('Кандидаты, сортировка, должности, регион и повторный договор OK');
import {hiringPreview,hireEmployee} from '../src/enterprise.mjs';
{
 const {w,p,v,rng,act}=setup();
 const q=makePerson(w,rng,{race:'witch',born:1970,region:v.region});
 q.logistics={level:2,year:2019};q.needs.energy=15;
 act('contract');
 const snapshot=serializeWorld(w),plan=hiringPreview(w,p,v,q.id);
 assert.equal(serializeWorld(w),snapshot);assert.equal(plan.options.length,3);
 for(const {role,after,discount} of plan.options){
  const copy=deserializeWorld(snapshot),owner=copy.people.get(p.id),shop=owner.ventures[0];
  hireEmployee(copy,owner,shop,q.id,role);
  assert.equal(owner.money,p.money-200);
  assert.deepEqual(forecast(copy,shop),after);
  assert.equal(dispatcher(copy,shop)?.discount??0,discount);
  assert.equal(discount,role==='manager'?10:0);
  assert(!hiringPreview(copy,owner,shop,q.id));
 }
 console.log('Прогноз найма · усталость, заказ, зарплаты, доставка и три роли OK');
}
import {settleEnterprise,procurement,hiringFee} from '../src/enterprise.mjs';
{
 const {w,p,v,rng,act,a}=setup();
 const q=makePerson(w,rng,{race:'witch',born:1970,region:v.region});
 w.year=2098;act('contract');a.supply='manual';a.stock=14;a.order.reserve=true;
 act('baseline',a.order.id,procurement(w,p,v).find(r=>r.current).key);
 assert.equal(a.order.baseline.length,2);
 for(const money of [199,200,50000]){
  p.money=money;
  const snapshot=serializeWorld(w),plan=hiringPreview(w,p,v,q.id);
  assert.equal(serializeWorld(w),snapshot);
  for(const {role,contract,after} of plan.options){
   if(money<hiringFee){assert(!contract);continue}
   const x=deserializeWorld(snapshot),owner=x.people.get(p.id),shop=owner.ventures[0];
   hireEmployee(x,owner,shop,q.id,role);
   assert.equal(owner.money,money-hiringFee);
   for(const expected of contract.baseline){
    x.year++;settleEnterprise(x,owner,shop);
    const report=shop.detail.last;
    assert.equal(expected.year,x.year);
    assert.equal(expected.profit,report.profit);
    assert.equal(expected.contracted,report.contracted);
    if(x.year===2099){
     assert.equal(after.profit,report.profit);
     assert(!hiringPreview(x,owner,shop,x.people.get(owner.children[0]).id)?.baseline);
    }
   }
   assert.equal(x.year,2100);
   assert.equal(shop.detail.stock,contract.stock);assert.equal(shop.detail.debt,contract.debt);
   assert.equal(owner.money,money-hiringFee+contract.delta);
   assert.deepEqual(shop.detail.completed.baseline,a.order.baseline);
  }
 }
 console.log('Две поставки при найме · порог оплаты, 2099–2100, план, склад и долг OK')
}
import {compareWorkers,workerPanel} from '../src/enterpriseView.mjs';
{
 const {w,p,v,rng,act}=setup();
 const make=()=>makePerson(w,rng,{race:'witch',born:1970,region:v.region});
 const a=make(),b=make();a.name=b.name='<Иван>';a.surname=b.surname='Лесной';
 a.logistics={level:2,year:2019};b.needs.energy=10;
 act('contract');
 const before=serializeWorld(w);
 assert.equal(workerPanel([a]),'');assert(!workerPanel([a,b]).includes('<Иван>'));
 const view=()=>compareWorkers(w,p,v,a.id,b.id,'manager');
 assert(view().includes('№'+a.id)&&view().includes('№'+b.id));assert.match(view(),/Две поставки/);
 assert.equal(compareWorkers(w,p,v,a.id,a.id,'manager'),'');
 assert.equal(serializeWorld(w),before);b.location='oldtown';assert.equal(view(),'');
 console.log('Сравнение двух кандидатов · ID, тёзки, доступность, чистый просмотр OK');
}
import {roleContracts} from '../src/enterpriseView.mjs';
import {reassignment} from '../src/enterprise.mjs';
for(const original of ['manager','production','sales']){
 const {w,p,v,a,act,rng}=setup();
 const create=()=>makePerson(w,rng,{race:'witch',born:1970,region:v.region});
 const q=create(),r=create();q.logistics={level:3,year:2019};
 hireEmployee(w,p,v,q.id,original);hireEmployee(w,p,v,r.id,'production');
 act('shift',q.id,'short');a.staff[1].loyalty=16;
 w.year=2099;act('contract');
 act('baseline',a.order.id,procurement(w,p,v).find(row=>row.current).key);
 const saved=serializeWorld(w),plan=reassignment(w,p,v,q.id,true);
 assert(!reassignment(w,p,v,q.id).baseline);
 assert.equal(roleContracts(w,p,-1,q.id),'');
 assert.match(roleContracts(w,p,a.id,q.id),/2101 г/);
 assert.equal(plan.baseline.departures[0].id,r.id);
 assert.equal(plan.options.length,2);assert.equal(plan.initial,original==='manager'?15:0);
 assert.equal(serializeWorld(w),saved);assert.equal(reassignment(w,q,v,q.id),undefined);
 for(const option of plan.options){
  const copy=deserializeWorld(saved),owner=copy.people.get(p.id),shop=owner.ventures[0],d=shop.detail;
  const money=owner.money;
  const apply=()=>manageEnterprise(copy,owner,shop,'role',q.id,option.role);
  apply();const once=serializeWorld(copy);apply();assert.equal(serializeWorld(copy),once);
  assert.equal(owner.money,money);assert.equal(d.staff[0].shift,'short');
  assert.equal(option.discount,dispatcher(copy,shop)?.discount??0);
  copy.year++;settleEnterprise(copy,owner,shop);
  assert.deepEqual(d.last,option.after);assert.deepEqual(d.order.baseline,a.order.baseline);
  assert.equal(roleContracts(copy,owner,d.id,q.id),'');
  assert.equal(d.staff.length,1);
  const x=deserializeWorld(serializeWorld(copy)),boss=x.people.get(p.id),firm=boss.ventures[0];
  x.year++;settleEnterprise(x,boss,firm);
  assert.equal(boss.money,money+option.contract.delta);
  assert.equal(firm.detail.stock,option.contract.stock);assert.equal(firm.detail.debt,option.contract.debt);
  assert.equal(firm.detail.last.profit,option.contract.profit);
  assert.deepEqual(firm.detail.completed.baseline,a.order.baseline);
  const after=serializeWorld(x);settleEnterprise(x,boss,firm);assert.equal(serializeWorld(x),after);
 }
}
console.log('Переназначение · 6 переходов, 2099 → 2100, оклады, логистика, заказ и план OK');
import {switchHero} from '../src/family.mjs';
{
 const {w,p,heir,v,a,rng,act}=setup();
 const q=makePerson(w,rng,{race:'witch',born:1970,region:v.region});
 hireEmployee(w,p,v,q.id,'production');
 act('contract');a.supply='manual';a.stock=0;a.debt=400;
 act('baseline',a.order.id,procurement(w,p,v).find(row=>row.current).key);
 const original=structuredClone(a.order.baseline);
 killPerson(w,rng,p,'Проверка');assert(switchHero(w,heir.id));heir.money=0;
 const prior=serializeWorld(w);
 assert.equal(roleContracts(w,p,a.id,q.id),'');
 assert.match(roleContracts(w,heir,a.id,q.id),/Обе партии/);
 const option=reassignment(w,heir,v,q.id,true).options.find(r=>r.role==='manager');
 assert.equal(serializeWorld(w),prior);
 const copy=deserializeWorld(prior),owner=copy.people.get(heir.id),shop=owner.ventures.find(r=>r.detail.id===a.id);
 manageEnterprise(copy,owner,shop,'role',q.id,'manager');
 for(let i=0;i<2;i++){copy.year++;settleEnterprise(copy,owner,shop)}
 assert.equal(shop.detail.debt,option.contract.debt);assert(shop.detail.debt>400);
 assert.equal(shop.detail.completed.receipts.length,2);
 assert.deepEqual(shop.detail.completed.baseline,original);
 assert.equal(copy.year,w.year+2);
 console.log('Прогноз наследника · дефицит средств, частичный штат, две поставки, неизменный план OK');
}
