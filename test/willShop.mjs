import {replacements,replacementTable} from '../src/replacement.mjs';
import {settleEnterprise,procurement} from '../src/enterprise.mjs';
import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs';
import {business,runVentures} from '../src/markets.mjs';
import {manageEnterprise,forecast,saleAmount,outstanding} from '../src/enterprise.mjs';
import {killPerson,yearTick} from '../src/sim.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
import {inheritancePlan,distribute} from "../src/family.mjs";
import {lessonHistory,willShop} from "../src/enterpriseView.mjs";
for(const mode of ["named","clear","dead","none"]){
const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
const p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
w.playerId=p.id;p.money=100000;
const heir=spawnChild(w,rng,p,null,{born:1990,region:p.location});
business(w,p,'open');const v=p.ventures[0],d=v.detail;
const second=spawnChild(w,rng,p,null,{born:1988,region:p.location});
w.wills[p.id]=second.id;
if(mode==='clear')delete w.wills[p.id];
if(mode==='dead'||mode==='none')second.died=w.year;
if(mode==='none')heir.died=w.year;
manageEnterprise(w,p,v,'contract');d.stock=9;d.debt=400;
const snap=serializeWorld(w),plan=inheritancePlan(w,p);
assert.equal(plan.primary?.id,mode==='named'?second.id:mode==='none'?undefined:heir.id);
const view=willShop(p,plan.primary);
assert.match(view,/19 ед/);assert.match(view,/400/);assert.equal(snap,serializeWorld(w));
distribute(w,p,false);
if(!plan.primary){assert.match(view,/закроются/);assert.equal(p.ventures.length,0);}
else {
 const h=plan.primary.ventures[0].detail.handovers[0];
 assert.deepEqual([h.to,h.units,h.stock,h.debt],[plan.primary.id,28,9,400]);
}
}
console.log('Завещание · назначение, отмена, смерть, закрытие и передача OK');
import {replacementView,hiringComparison} from '../src/enterpriseView.mjs';
import {inheritedPosition,hiringFee,hireEmployee,staffSuccession} from '../src/enterprise.mjs';
for(const role of ['manager','production','sales']){
 const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
 const p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=100000;
 const h=spawnChild(w,rng,p,null,{born:1990,region:p.location});
 h.job=null;h.school=null;h.needs.energy=80;w.wills[p.id]=h.id;
 business(w,p,'open');const v=p.ventures[0],d=v.detail;
 hireEmployee(w,p,v,h.id,role);assert.equal(d.staff.length,1);
 manageEnterprise(w,p,v,'contract');d.stock=28;d.supply='manual';d.order.reserve=true;
 const before=serializeWorld(w),order=structuredClone(d.order);
 const shift=staffSuccession(w,v,h);
 assert(shift.before.wages>shift.after.wages);
 assert.match(willShop(p,h,w),/data-staff-projection/);
 assert.equal(serializeWorld(w),before);
 const copy=deserializeWorld(before),owner=copy.people.get(h.id);
 distribute(copy,copy.people.get(p.id),false);
 const shop=owner.ventures[0];
 assert(!owner.employment);assert.equal(shop.detail.staff.length,0);assert.deepEqual(shop.detail.handovers[0].team,[]);
 assert.equal(copy.nextId,w.nextId);assert.equal(copy.year,w.year);
 assert.deepEqual(shop.detail.order,order);assert.equal(shop.detail.stock,28);
 assert.deepEqual(forecast(copy,shop),shift.after);
 assert(!staffSuccession(copy,shop,owner));
 const record=structuredClone(shop.detail.handovers);
 assert.equal(record[0].formerRole,role);
 assert.equal(inheritedPosition(shop).missing,1);
 const candidate=()=>makePerson(copy,worldRng(copy),{born:1980,race:'witch',region:shop.region});
 const a=candidate(),b=candidate(),cash=owner.money,stable=serializeWorld(copy);
 assert.match(hiringComparison(copy,owner,0,a.id),/data-cover-role/);
 assert.equal(serializeWorld(copy),stable);
 {
  const branch=deserializeWorld(stable),boss=branch.people.get(owner.id),firm=boss.ventures[0],d=firm.detail;
  assert(switchHero(branch,boss.id));
  const alt=role==='sales'?'production':'sales';
  const emp=branch.people.get(b.id),job=branch.people.get(a.id);
  emp.name=job.name='Тёзка';emp.surname=job.surname='Тест';
  hireEmployee(branch,boss,firm,b.id,alt);
  manageEnterprise(branch,boss,firm,'baseline',d.order.id,procurement(branch,boss,firm).find(r=>r.current).key);
  const original=serializeWorld(branch);
  const compare=()=>replacements(branch,boss,firm,a.id,b.id);
  const offer=compare();
  assert(offer.hire.contract&&offer.move.contract&&d.order.baseline);
  assert.match(replacementTable(branch,boss,firm,a.id,b.id),/Итог за две поставки/);
  assert.equal(serializeWorld(branch),original);
  const unchanged=deserializeWorld(original),same=unchanged.people.get(owner.id);
  for(const key of ['first','last']){
   unchanged.year++;settleEnterprise(unchanged,same,same.ventures[0]);
   assert.equal(same.money,offer.unchanged[key]);
  }
  assert(!replacements(branch,job,firm,a.id,b.id));
  boss.money=hiringFee-1;assert(!compare().hire&&compare().move);
  boss.money=hiringFee;assert.equal(compare().externalCash.now,0);assert.equal(compare().externalCash.low,0);
  assert.equal(compare().internalCash.now,hiringFee);
  for(const mode of ['hire','role']){
   const x=deserializeWorld(original),o=x.people.get(owner.id),v=o.ventures[0],start=o.money;
   const hiring=mode==='hire',fee=hiring?hiringFee:0,expected=(hiring?offer.hire:offer.move).contract;
   manageEnterprise(x,o,v,mode,hiring?a.id:b.id,role);
   assert.equal(o.money,start-fee);assert(!replacements(x,o,v,a.id,b.id));
   const budget=hiring?offer.externalCash:offer.internalCash;
   let low=o.money,added=0;
   assert.equal(o.money,budget.now);
   for(let j=0;j<2;j++){
    const debt=v.detail.debt;
    x.year++;settleEnterprise(x,o,v);
    low=Math.min(low,o.money);added+=Math.max(0,v.detail.debt-debt);
    assert.equal(o.money,j?budget.last:budget.first);
    if(!j){
     const remaining=replacements(x,o,v,a.id,b.id);
     assert(!remaining);
    }
   }
   assert.equal(low,budget.low);assert.equal(added,budget.newDebt);
   assert.equal(o.money,start-fee+expected.delta);assert.equal(v.detail.stock,expected.stock);
   assert.deepEqual(v.detail.completed.baseline,d.order.baseline);assert.equal(v.detail.completed.receipts.length,2);
  }
  const short=deserializeWorld(original),chief=short.people.get(boss.id),place=chief.ventures[0];
  chief.money=hiringFee;place.detail.stock=0;place.detail.order.reserve=false;
  delete place.detail.order.deliveries;delete place.detail.order.baseline;
  const risk=replacements(short,chief,place,a.id,b.id).externalCash;
  assert.equal(risk.first,risk.last);assert(risk.newDebt>0);
  const old=place.detail.debt;
  hireEmployee(short,chief,place,a.id,role);short.year++;settleEnterprise(short,chief,place);
  assert.equal(place.detail.debt-old,risk.newDebt);assert.equal(chief.money,risk.first);
  hireEmployee(branch,boss,firm,a.id,alt);
  assert(compare().full&&!compare().hire&&compare().move);
 }
 hireEmployee(copy,owner,shop,a.id,role);hireEmployee(copy,owner,shop,a.id,role);
 assert.equal(owner.money,cash-hiringFee);assert.equal(inheritedPosition(shop).missing,0);
 const other=role==='sales'?'manager':'sales';
 manageEnterprise(copy,owner,shop,'role',a.id,other);hireEmployee(copy,owner,shop,b.id,other);
 assert.match(replacementView(shop),/Все места заняты/);
 manageEnterprise(copy,owner,shop,'role',b.id,role);
 assert.match(replacementView(shop),/Численность восстановлена/);
 assert.deepEqual(shop.detail.handovers,record);
 const current=deserializeWorld(serializeWorld(copy));
 assert.equal(inheritedPosition(current.people.get(owner.id).ventures[0]).missing,0);
 shop.detail.handovers[0].formerRole='bogus';
 assert.throws(()=>deserializeWorld(serializeWorld(copy)),/должность наследника/);
 delete shop.detail.handovers[0].formerRole;assert.equal(replacementView(shop),'');
 const next=spawnChild(current,worldRng(current),current.people.get(owner.id),null,{born:2010,region:shop.region});
 current.wills[owner.id]=next.id;distribute(current,current.people.get(owner.id),false);
 assert.equal(next.ventures[0].detail.handovers.length,2);assert.equal(replacementView(next.ventures[0]),"");
}
console.log('Наследник в штате · три должности, заказ, склад и прогноз после передачи OK')
import {familyLesson} from '../src/enterprise.mjs';
import {switchHero} from '../src/family.mjs';
{
 const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
 const p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=100000;p.needs.energy=80;
 const h=spawnChild(w,rng,p,null,{born:1990,region:p.location});
 const other=spawnChild(w,rng,p,null,{born:1992,region:p.location});
 w.wills[p.id]=h.id;business(w,p,'open');const v=p.ventures[0];
 for(const q of [h,other]){q.job=null;q.school=null;q.needs.energy=80;hireEmployee(w,p,v,q.id);}
 const lesson=()=>familyLesson(w,p,v,h.id),key=lesson().key;
 const teach=()=>manageEnterprise(w,p,v,'familyLesson',h.id,key);
 const price=p.money;
 p.location='oldtown';teach();p.location=v.region;
 p.needs.energy=14;teach();p.needs.energy=80;
 switchHero(w,h.id);teach();switchHero(w,p.id);
 assert(!h.tradeSkill);assert.equal(p.money,price);
 const before=forecast(w,v);
 teach();assert.equal(h.tradeSkill.level,1);assert.equal(h.needs.energy,72);assert.equal(p.needs.energy,65);
 assert(forecast(w,v).capacity>before.capacity);
 assert(familyLesson(w,p,v,other.id).reason);
 const snap=serializeWorld(w);teach();manageEnterprise(w,p,v,'train',h.id);
 assert.equal(serializeWorld(w),snap);
 const x=deserializeWorld(snap),owner=x.people.get(p.id),kid=x.people.get(h.id);
 assert.equal(owner.businessLessonYear,w.year);
 distribute(x,owner,false);assert.equal(kid.tradeSkill.level,1);assert(!kid.employment);
 assert.equal(kid.ventures[0].detail.history.filter(r=>r.text.includes('Семейный урок')).length,1);
 assert.equal(x.year,w.year);assert.equal(x.nextId,w.nextId);
 const bad=JSON.parse(snap);bad.people.find(q=>q.id===p.id).businessLessonYear++;
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)));
 console.log('Семейное наставничество · энергия, регион, переключение, повтор, наследование и импорт OK');
}
import {tickFamilyEvents} from '../src/familyEvents.mjs';
import {getRel} from '../src/model.mjs';
for(const mode of ['owner','left','team','lost','old']){
 const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
 const p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=100000;p.needs.energy=80;
 const h=spawnChild(w,rng,p,null,{born:1990,region:p.location});
 h.job=null;h.school=null;h.needs.energy=80;w.wills[p.id]=h.id;
 business(w,p,'open');const v=p.ventures[0];hireEmployee(w,p,v,h.id);
 manageEnterprise(w,p,v,'familyLesson',h.id,familyLesson(w,p,v,h.id).key);
 assert.equal(w.history.filter(e=>e.title==='Семейное наставничество').length,1);
 const bad=JSON.parse(serializeWorld(w));bad.people.find(q=>q.id===p.id).businessPupil.id=p.id;
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)));
 if(mode==='owner')killPerson(w,rng,p,'Проверка');
 if(mode==='left')manageEnterprise(w,p,v,'fire',h.id);
 if(mode==='lost')killPerson(w,rng,h,'Проверка');
 else assert(switchHero(w,h.id));
 if(mode==='old')delete p.businessPupil;
 const savedBeforeYear=serializeWorld(w);
 const reload=deserializeWorld(savedBeforeYear);
 const x=deserializeWorld(serializeWorld(reload)),teacher=x.people.get(p.id),student=x.people.get(h.id);
 const bio=structuredClone(teacher.bio),rel=structuredClone(getRel(teacher,h.id));
 const next=x.nextId;
 x.year++;
 tickFamilyEvents(x,[]);
 assert.equal(x.nextId,next);assert(!teacher.businessPupil);
 const events=x.history.filter(e=>e.title==='Год после семейного урока');
 if(mode==='lost'||mode==='old'){assert.equal(events.length,0);continue}
 assert.equal(events.length,1);assert.deepEqual(events[0].people,[p.id,h.id]);
 if(mode==='owner'){
  assert.match(lessonHistory(x,student.ventures[0]),/Передача предприятия/);
  assert.match(events[0].text,/в руках ученика/);assert.deepEqual(teacher.bio,bio);
  assert.deepEqual(getRel(teacher,h.id),rel);
 }
 if(mode==='left')assert.match(events[0].text,/закончилась/);
 if(mode==='team')assert.equal(getRel(teacher,h.id).respect,Math.min(100,rel.respect+4));
 const y=deserializeWorld(serializeWorld(x)),saved=serializeWorld(y);tickFamilyEvents(y,[]);
 assert.equal(serializeWorld(y),saved);y.year++;tickFamilyEvents(y,[]);
 assert.equal(y.history.filter(e=>e.title==='Год после семейного урока').length,1);
}
console.log('Год после урока · смена владельца, память, уход, смерть, старое сохранение, один итог OK')
import {familyLessons} from '../src/lessonArchive.mjs';
import {relatives} from '../src/family.mjs';
import {closeEnterprise} from '../src/enterprise.mjs';
{
 const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
 const p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=100000;p.needs.energy=100;
 const students=[];
 for(const region of ['northwood','oldtown']){
  p.location=region;business(w,p,'open');const v=p.ventures.at(-1);
  const h=spawnChild(w,rng,p,null,{born:1990,region});
  students.push(h);h.name='Одноимённый';h.job=null;h.school=null;h.needs.energy=80;
  hireEmployee(w,p,v,h.id);
  manageEnterprise(w,p,v,'familyLesson',h.id,familyLesson(w,p,v,h.id).key);
  w.year++;tickFamilyEvents(w,[]);
 }
 const [a,b]=p.ventures;
 const [q,r]=students;
 q.name='<Лист>';const before=serializeWorld(w);
 const first=lessonHistory(w,a),second=lessonHistory(w,b);
 assert(first.includes('&lt;Лист&gt;')&&!first.includes('Одноимённый'));
 assert(second.includes('Одноимённый')&&!second.includes('Лист'));
 assert.equal(serializeWorld(w),before);
 const copy=JSON.parse(before);copy.history.push(copy.history.find(e=>e.lesson));
 assert.throws(()=>deserializeWorld(JSON.stringify(copy)));
 closeEnterprise(w,p,a);p.ventures.shift();
 const x=deserializeWorld(serializeWorld(w));
 assert.equal(lessonHistory(x,x.people.get(p.id).ventures[0]),second);
 assert(x.history.some(e=>e.lesson?.shop===a.detail.id));
 const saved=serializeWorld(x);
 const view=familyLessons(x,relatives(x,x.people.get(p.id)));
 assert(view.includes('закрыто или продано'));assert.equal(view.match(/data-lesson-row/g).length,2);
 assert.equal(familyLessons(x,new Set([p.id])), '');
 const subset=familyLessons(x,new Set([p.id,r.id]));
 assert(!subset.includes('Лист')&&subset.includes('Одноимённый'));
 assert.equal(serializeWorld(x),saved);
 assert(switchHero(x,q.id));assert(familyLessons(x,relatives(x,x.people.get(q.id))).includes('закрыто или продано'));
 console.log('Две фирмы · тёзки, просмотр, закрытие, повтор и импорт OK');
}
import {craftOrigin} from '../src/enterprise.mjs';
import {checkAchievements} from '../src/unlock.mjs';
{
 const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
 const p=makePerson(w,rng,{race:'witch',born:1940,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=100000;
 const h=spawnChild(w,rng,p,null,{born:1965,region:p.location});
 const child=spawnChild(w,rng,h,null,{born:1990,region:p.location});
 for(const q of [p,h,child]){q.job=null;q.school=null;q.needs.energy=80;q.name='Ива';}
 w.wills[p.id]=h.id;business(w,p,'open');const v=p.ventures[0];
 hireEmployee(w,p,v,h.id);manageEnterprise(w,p,v,'familyLesson',h.id,familyLesson(w,p,v,h.id).key);
 const original=structuredClone(w.history.find(e=>e.lesson));
 killPerson(w,rng,p,'Проверка');assert(switchHero(w,h.id));
 w.year++;tickFamilyEvents(w,[]);
 const x=deserializeWorld(serializeWorld(w)),owner=x.people.get(h.id),shop=owner.ventures[0];
 assert(!craftOrigin(x,{...shop.detail,id:999999},owner.id,child.id));
 assert(!craftOrigin(x,{...shop.detail,handovers:[]},owner.id,child.id));
 assert(!checkAchievements(x,owner).includes('Эстафета мастерства'));
 hireEmployee(x,owner,shop,child.id);
 manageEnterprise(x,owner,shop,'familyLesson',child.id,familyLesson(x,owner,shop,child.id).key);
 assert(checkAchievements(x,owner).includes('Эстафета мастерства'));
 assert(!craftOrigin(x,shop.detail,owner.id,child.id));
 assert.deepEqual(x.history.find(e=>e.lesson),original);
 assert.match(lessonHistory(x,shop),/Эстафета мастерства/);
 const saved=serializeWorld(x),y=deserializeWorld(saved);
 assert(!checkAchievements(y,y.people.get(owner.id)).includes('Эстафета мастерства'));
 y.year++;tickFamilyEvents(y,[]);
 assert.equal(y.achievements.craft_relay,1);
 assert.equal(lessonHistory(y,y.people.get(owner.id).ventures[0]).match(/data-craft-relay/g).length,1);
 const bad=JSON.parse(saved);bad.history.find(e=>e.lesson?.origin).lesson.origin.id=child.id;
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)));
 console.log('Эстафета · три поколения, одна фирма, неизменный урок, одна награда OK');
}
