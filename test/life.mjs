import assert from 'node:assert/strict'
import {makeWorld,makePerson,worldRng,spawnChild} from '../src/model.mjs'
import {workAction,workInfo,tickWork,studyAction,tickStudy,schoolInfo,loanAction,tickLoan,adopt,sellProperty,saleValue,healthAction} from '../src/life.mjs'
import {pay,enroll,graduate} from '../src/markets.mjs'
import {JOBS,PROPERTY_BY_ID} from '../src/data.mjs'
import {yearTick,killPerson,resolveEvent} from '../src/sim.mjs'
import {relatives,switchHero} from '../src/family.mjs'
import {serializeWorld,deserializeWorld} from '../src/save.mjs'

const cycle=w=>deserializeWorld(serializeWorld(w))
function setup(age=35){
 const w=makeWorld(651),rng=worldRng(w),p=makePerson(w,rng,{gender:'f',race:'witch',born:w.year-age,region:'northwood',isPlayer:true})
 w.playerId=p.id;p.money=100000;p.stats.reputation=80;p.stats.health=100;p.stats.intelligence=70;p.needs.energy=100
 return {w,p,rng}
}
{
 const {w,p,rng}=setup();p.job='scribe'
 const j=JOBS.find(j=>j.id===p.job),normal=pay(w,p,j)
 workAction(w,p,'intense');assert.equal(pay(w,p,j),Math.round(normal*1.2))
 workAction(w,p,'effort');const first=workInfo(p).performance;workAction(w,p,'effort');assert.equal(workInfo(p).performance,first)
 workInfo(p).performance=90;workAction(w,p,'raise');assert.equal(workInfo(p).raises,1)
 const wage=pay(w,p,j),energy=p.needs.energy
 const restored=cycle(w).people.get(p.id);assert.equal(restored.life.work.raises,1);assert.equal(pay(w,restored,j),wage)
 w.year++;tickWork(w,p,70);assert.equal(p.needs.energy,energy-16)
 const colleague=makePerson(w,rng,{race:'human',gender:'f',region:p.location,born:w.year-25});colleague.job='scribe'
 workAction(w,p,'colleague');assert(p.rels.find(r=>r.with===colleague.id)?.met);assert(colleague.rels.find(r=>r.with===p.id)?.trust>10)
 workAction(w,p,'quit');assert.equal(p.job,null)
 assert.equal(p.careerLevel,0)
 console.log('Карьера, графики, оклад, коллеги, сохранение OK')
}
{
 const {w,p,rng}=setup(19)
 p.stats.intelligence=80;p.money=30000
 enroll(w,p,'university');assert.equal(p.school,'university')
 studyAction(w,p,'research');assert.equal(schoolInfo(p).club,'research')
 studyAction(w,p,'sport');assert.equal(schoolInfo(p).club,'research')
 studyAction(w,p,'prepare');const grade=schoolInfo(p).grade;studyAction(w,p,'prepare');assert.equal(schoolInfo(p).grade,grade)
 const i=p.stats.intelligence;w.year++;tickStudy(w,p);assert.equal(p.stats.intelligence,i+4)
 const classmate=makePerson(w,rng,{race:'human',gender:'f',born:p.born+1,region:p.location});classmate.school=p.school
 studyAction(w,p,'classmate');assert(p.rels.find(r=>r.with===classmate.id)?.met)
 p.life.study.grade=90;const m=p.money
 assert(graduate(w,p,'university'));assert.equal(p.money,m+2500);assert.equal(p.life.study,undefined)
 assert(cycle(w).people.get(p.id).certificates.includes('university'))
 console.log('Учёба, кружки, однокурсники, премия и диплом OK')
}
{
 const {w,p}=setup();p.job='scribe';p.money=0
 loanAction(w,p,'3000');assert.equal(p.money,3000);assert.equal(p.life.loan.remaining,3300)
 loanAction(w,p,'3000');assert.equal(p.money,3000)
 tickLoan(w,p);assert.equal(p.life.loan.remaining,3300)
 w.year++;p.money=0;tickLoan(w,p);assert.equal(p.life.loan.missed,1);assert.equal(p.life.latePayments,1)
 w.year++;p.money=2000;tickLoan(w,p);assert.equal(p.life.loan.remaining,1980);assert.equal(p.life.loan.missed,0)
 p.money=1980;loanAction(w,p,'repay');assert.equal(p.life.loan,undefined);assert.equal(p.money,0)
 const id=[...PROPERTY_BY_ID.keys()][0];p.properties=[id];sellProperty(w,p,id);assert.equal(p.money,saleValue(id));assert.equal(p.properties.length,0);sellProperty(w,p,id);assert.equal(p.money,saleValue(id))
 console.log('Кредиты, просрочки, досрочное погашение, продажа имущества OK')
}
{
 const {w,p,rng}=setup();p.job='scribe';p.money=30000
 const prevCount=w.people.size;adopt(w,p,6)
 assert.equal(w.people.size,prevCount+1);const c=w.people.get(p.children.at(-1))
 assert.equal(c.origin,'приёмная семья');assert.equal(c.life.adoptedYear,w.year);assert.equal(c.born,w.year-6);assert.deepEqual(c.parents,[p.id]);assert.equal(c.school,'town_school')
 assert.equal(relatives(w,p).get(c.id).down,1)
 adopt(w,p,0);assert.equal(w.people.size,prevCount+1)
 const copy=cycle(w);assert(switchHero(copy,c.id));assert.equal(copy.year,w.year);assert.equal(copy.people.size,w.people.size)
 p.money=0;loanAction(w,p,'3000');p.money=100;p.bank=500
 const heirCash=c.money;killPerson(w,rng,p,'Тест симуляции')
 assert.equal(c.money,heirCash);assert(!c.life.loan);assert.match(p.estate.summary,/списано/);assert(!p.life.loan)
 assert.equal(cycle(w).people.get(c.id).parents[0],p.id)
 console.log('Усыновление, семейные ID, смена героя и наследование без долга OK')
}
{
 const {w,p}=setup();p.money=10000;p.job='scribe';p.stats.health=60
 healthAction(w,p,'checkup');assert.equal(p.stats.health,65);assert.equal(p.money,9500)
 healthAction(w,p,'checkup');assert.equal(p.money,9500)
 p.illnesses=[{id:'curse_fever',sev:26},{id:'flu',sev:8}];p.location='evermore'
 healthAction(w,p,'curse_fever');assert.equal(p.money,6000);assert(p.illnesses.some(x=>x.id==='flu'));assert(!p.illnesses.some(x=>x.id==='curse_fever'&&x.sev===26))
 healthAction(w,p,'flu');assert.equal(p.money,6000)
 const dto=JSON.parse(serializeWorld(w));dto.people.find(x=>x.id===p.id).life.loan={remaining:-20,installment:3,missed:0,opened:w.year};
 assert.throws(()=>deserializeWorld(JSON.stringify(dto)),/кредите/)
 console.log('Профилактика, выбор лечения, проверка повреждённого сохранения OK')
}
{
 const {w,p,rng}=setup();p.job='scribe';p.stats.health=100;p.money=10000
 loanAction(w,p,'3000');workAction(w,p,'intense')
 const year=w.year,old=p.life.loan.remaining
 const ev=yearTick(w).playerEvent;if(ev){const k=ev.options.findIndex(x=>!x.needs&&(!x.when||x.when(w,p)));if(k>=0)resolveEvent(w,rng,p,ev,k)}
 assert.equal(w.year,year+1);assert.equal(p.life.loan.remaining,old-660)
 const restored=cycle(w);assert.equal(restored.people.get(p.id).life.loan.remaining,2640)
 assert.equal(restored.people.get(p.id).life.work.schedule,'intense')
 console.log('Полный год, годовой платёж, сохранение новых систем OK')
}
