import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs';
import {business} from '../src/markets.mjs';
import {hireEmployee,payroll} from '../src/enterprise.mjs';
import {assetIncome,purchaseAsset} from '../src/assets.mjs';
import {yearTick,pensionOf} from '../src/sim.mjs';
import {switchHero} from '../src/family.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
import {annualFinancePanel,validateAnnualFinance} from '../src/annualFinance.mjs';

const w=makeWorld(651);w.year=2020;
const rng=worldRng(w);
const hero=makePerson(w,rng,{race:'witch',born:1980,region:'northwood',isPlayer:true});
w.playerId=hero.id;
const worker=spawnChild(w,rng,hero,null,{born:2000,region:hero.location});
const ancestor=makePerson(w,rng,{race:'human',born:1700,region:hero.location});
const heir=spawnChild(w,rng,ancestor,null,{born:1950,region:hero.location});
const pauper=makePerson(w,rng,{race:'human',born:2000,region:hero.location});
for(const p of w.people.values()){p.stats.health=100;p.money=100000;p.bank=1000;}
pauper.money=50;pauper.bank=0;
w.flags['retired_'+heir.id]=true;
w.wills[String(ancestor.id)]=heir.id;
ancestor.money=9000;ancestor.bank=1000;
hero.life={loan:{opened:2019,remaining:1000,installment:200,missed:0}};
business(w,hero,'open');
const v=hero.ventures[0];hireEmployee(w,hero,v,worker.id);
assert(worker.employment);
purchaseAsset(w,hero,'n_flat');
const asset=hero.assetRecords.find(a=>a.catalogId==='n_flat');
assert(asset);
const opening=hero.money,openingBank=hero.bank;
const old=deserializeWorld(serializeWorld(w));
assert(!old.people.get(hero.id).annualFinance);
assert.match(annualFinancePanel(hero),/следующего годового перехода/);
yearTick(w);
assert.equal(w.year,2021);
for(const p of w.people.values()){
  if(p.annualFinance){
    const r=p.annualFinance;
    assert.equal(r.year,2021);assert.equal(r.closingCash,p.money);assert.equal(r.closingBank,p.bank);
    validateAnnualFinance(p,w.year);
  }
}
const r=hero.annualFinance;
assert.equal(r.openingCash,opening);
assert.equal(r.openingBank,openingBank);
assert.equal(r.business,v.detail.last.ownerDelta);
assert(r.assets>0);
assert.equal(r.loan,-200);
assert(r.living<0);
assert.equal(worker.annualFinance.payroll,payroll(w,'production'));
assert.equal(worker.annualFinance.wages,0);
assert.equal(heir.annualFinance.pension,pensionOf(heir));
assert.equal(ancestor.died,2021);
assert.equal(heir.annualFinance.estate,10000);
assert.equal(ancestor.annualFinance.estate,-9000);
assert.equal(ancestor.annualFinance.otherBank,-1000);
assert.equal(pauper.annualFinance.living,-50);
const snapshot=structuredClone(r);
hero.money+=600;hero.bank-=100;
assert.deepEqual(hero.annualFinance,snapshot);
assert(switchHero(w,worker.id));assert.equal(w.year,2021);
const saved=serializeWorld(w);
const copy=deserializeWorld(saved);
assert.equal(copy.playerId,worker.id);
assert.deepEqual(copy.people.get(hero.id).annualFinance,snapshot);
assert.deepEqual(copy.people.get(worker.id).annualFinance,worker.annualFinance);
const malformed=JSON.parse(saved);
malformed.people.find(p=>p.id===hero.id).annualFinance.otherCash+=500;
assert.throws(()=>deserializeWorld(JSON.stringify(malformed)),/финансовый отчёт/);
yearTick(copy);
assert.equal(copy.people.get(hero.id).annualFinance.year,2022);
assert.equal(copy.people.get(ancestor.id).annualFinance,undefined);
assert.doesNotThrow(()=>deserializeWorld(serializeWorld(copy)));
console.log('Годовые финансы: зарплата, бизнес, пенсия, наследство, кредит, дефицит, сверка, смена героя и импорт OK');
{
  const w=makeWorld(29);w.year=2020;
  const p=makePerson(w,worldRng(w),{race:'siren',born:1990,region:'silvercoast',isPlayer:true});
  p.money=300000;p.stats.health=100;
  w.playerId=p.id;
  assert.match(purchaseAsset(w,p,'s_dome'),/Куплено/);
  yearTick(w);
  assert.equal(p.annualFinance.upkeep,-300);
  assert(p.annualFinance.assets>0);
  validateAnnualFinance(p,w.year);
}
