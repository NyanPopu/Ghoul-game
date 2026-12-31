import assert from 'node:assert/strict';
import {JOBS,jobInYear} from '../src/data.mjs';
import {makeWorld,makePerson,worldRng} from '../src/model.mjs';
import {yearTick} from '../src/sim.mjs';
import {workInfo,workAction} from '../src/life.mjs';
import {applyCareer,careerAction,careerYear,manualOnly} from '../src/careers.mjs';
import {listings} from '../src/careerView.mjs';
import {jobGate,pay} from '../src/markets.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
const catalog=JOBS.filter(j=>j.profile);
assert.equal(catalog.length,376);
assert.equal(new Set(JOBS.map(j=>j.id)).size,JOBS.length);
assert.equal(new Set(JOBS.map(j=>j.name)).size,JOBS.length);
assert.equal(new Set(catalog.map(j=>j.desc)).size,catalog.length);
const job=name=>JOBS.find(j=>j.name===name);
function setup(age=40,year=2026){
 const w=makeWorld(74);w.year=year;
 const p=makePerson(w,worldRng(w),{race:'human',born:year-age,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=10000;p.needs.energy=100;
 for(const key of ['intelligence','strength','endurance','agility','selfControl','influence','beauty','magic','reputation'])p.stats[key]=100;
 return {w,p};
}
for(const j of catalog){
 const {w,p}=setup(50,j.firstYear);
 assert(!jobInYear(j,w.year-1));assert(jobInYear(j,w.year));
 assert(pay(w,p,j)>0&&j.profile.hours>0&&j.profile.age>=18);
 p.certificates=['university','evermore','permit:'+j.id];p.rep.criminal=p.rep.politics=100;
 p.publicity={social:{channels:['yt','ig','tt','of'].map(id=>({id,followers:1200}))}};
 if(j.name==='Демонический дипломат')p.race='demon';
 if(j.name==='Советник вампирского клана')p.race='vampire';
 assert.equal(jobGate(w,p,j),'',j.name);
 p.born=w.year-j.profile.age+1;assert(jobGate(w,p,j),j.name);
 if(j.profile.key==='adult'||j.profile.key==='crime')assert(manualOnly(j));
}
{
 const {w,p}=setup(16);
 assert(!listings(w,p,'adult').includes('Эскорт'));
 assert(!listings(w,p,'secret').includes('Некромант'));
 careerAction(w,p,'side:0');careerAction(w,p,'side:2');assert.equal(p.money,10850);
 assert(jobGate(w,p,job('Автор OnlyFans')));
}
{
 const {w,p}=setup(),j=job('Хирург');
 assert.match(jobGate(w,p,j),/диплом/);p.certificates=['university'];
 assert.match(jobGate(w,p,j),/лицензия/);
 careerAction(w,p,'permit:'+j.id);careerAction(w,p,'permit:'+j.id);
 assert.equal(p.money,9250);assert.equal(jobGate(w,p,j),'');
 assert.match(jobGate(w,p,job('Ютубер')),/100/);
 assert(!jobInYear(job('Инженер андроидов'),2049));
 assert(!jobInYear(job('Рыцарь'),1801));
 applyCareer(w,p,job('Эскорт').id);assert(!p.job);
 careerAction(w,p,'resume');applyCareer(w,p,job('Кассир').id);
 assert.equal(p.job,job('Кассир').id);
 const base=pay(w,p,job('Кассир'));
 careerAction(w,p,'night');assert(pay(w,p,job('Кассир'))>base);
 const x=workInfo(p);x.incident=w.year;
 careerAction(w,p,'task');assert.equal(x.premium,w.year);
 assert.match(careerAction(w,p,'task'),/уже/);
 const copy=deserializeWorld(serializeWorld(w));assert.deepEqual(copy.people.get(p.id).life,p.life);
 const forecast=pay(w,p,job('Кассир'));yearTick(w);
 assert.equal(w.flags['income_'+p.id],forecast);
 assert(!x.premium);w.pending=null;p.needs.energy=80;
 x.stress=90;careerAction(w,p,'leave');assert(x.stress<90);
 assert(!x.night);
 workAction(w,p,'quit');assert.equal(p.job,null);
}
{
 const {w,p}=setup(),j=job('Вор');p.job=j.id;
 const x=workInfo(p);x.stress=100;
 for(let i=0;i<60&&!p.justice;i++){w.year++;careerYear(w,p,j,x);}
 assert(p.justice?.some(c=>c.charge==='organized'));assert(p.stats.health<100);
 deserializeWorld(serializeWorld(w));
 p.life={work:{...x,stress:101}};assert.throws(()=>deserializeWorld(serializeWorld(w)),/график/);
}
console.log('Карьера · 376 профилей, ограничения, лицензии, смены, суд, зарплата и импорт OK');
import {payslip} from '../src/markets.mjs';
import {pensionOf} from '../src/sim.mjs';
{
 const {w,p}=setup(),j=job('Официант');p.job=j.id;
 const slip=payslip(w,p,j);
 assert(slip.tax>0&&slip.tips>0&&slip.saving>0);
 assert.equal(slip.gross+slip.tips-slip.tax-slip.saving,slip.net);
 yearTick(w);assert.equal(p.life.pensionFund,slip.saving);
 assert.equal(pensionOf(p),1200+900*p.careerLevel+Math.floor(slip.saving/20));
 w.pending=null;p.stats.health=45;
 careerAction(w,p,'sick');assert.equal(p.stats.health,51);
 assert.equal(workInfo(p).leaveType,'sick');
 const c=deserializeWorld(serializeWorld(w));assert.equal(c.people.get(p.id).life.pensionFund,slip.saving);
}
{
 const {w,p}=setup();p.job=job('Эскорт').id;
 const base=pay(w,p,job('Эскорт'));careerAction(w,p,'alias');
 assert(pay(w,p,job('Эскорт'))<base);
 const child=makePerson(w,worldRng(w),{race:'human',born:w.year,region:p.location});
 p.children.push(child.id);careerAction(w,p,'parent');
 assert.equal(workInfo(p).leaveType,'parent');
}
console.log('Чаевые, налоги, пенсионные накопления, приватность и отпуска OK');
