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
import {hireEmployee,dispatcher,trainingFee} from '../src/enterprise.mjs';
const {w,p,v,t,a,b,act,heir,rng}=setup();
const worker=()=>makePerson(w,rng,{race:'witch',born:1970,region:v.region});
import {getRel} from '../src/model.mjs';
import {transferOffer,staffWage} from '../src/enterprise.mjs';
const q=worker();hireEmployee(w,p,v,q.id,'manager');q.logistics={level:1,year:w.year};
import {tickFamilyEvents,SETTLING} from '../src/familyEvents.mjs';
import {switchHero} from '../src/family.mjs';
getRel(q,p.id).trust=95;
const kid=spawnChild(w,rng,q,null,{born:2011,region:v.region});
const baby=spawnChild(w,rng,q,null,{born:2018,region:v.region});
kid.school='town_school';
act('transfer',q.id,transferOffer(w,p,v,t,q.id).key);
assert.equal(kid.childMove.parent,q.id);
const snap=serializeWorld(w);
const bad=JSON.parse(snap);bad.people.find(x=>x.id===kid.id).childMove.parent=heir.id;
assert.throws(()=>deserializeWorld(JSON.stringify(bad)));
const events=x=>x.history.filter(h=>h.type===SETTLING);
for(const mode of ['normal','grant','house','death','away','again']){
 const x=deserializeWorld(snap),child=x.people.get(kid.id),parent=x.people.get(q.id);
 x.people.get(p.id).isPlayer=false;x.playerId=q.id;parent.isPlayer=true;
 assert(switchHero(x,kid.id));
 const trust=getRel(child,parent.id).trust,back=getRel(parent,child.id).trust;
 child.needs.mood=50;
 if(mode==='death')killPerson(x,worldRng(x),parent,'Проверка');
 if(mode==='away')parent.location=v.region;
 if(mode==='again')child.location=v.region;
 if(mode==='grant')parent.grantYear=x.year;
 if(mode==='house')parent.housedYear=x.year;
 const count=parent.bio.length;
 x.year++;tickFamilyEvents(x,[]);tickFamilyEvents(x,[]);
 assert.equal(events(x).length,2);assert(!child.childMove);
 assert.equal(child.needs.mood,({normal:56,grant:59,house:59,death:46,away:48,again:42})[mode]);
 if(mode==='normal'){assert.equal(getRel(child,parent.id).trust,trust+3);assert.equal(getRel(parent,child.id).trust,back+3);}
 if(mode==='death')assert.equal(parent.bio.length,count);
 assert(!events(x).some(h=>/ведьм/i.test(h.text)));
}
const next=deserializeWorld(snap);yearTick(next);assert.equal(events(next).length,2);
yearTick(next);assert.equal(events(next).length,2);deserializeWorld(serializeWorld(next));
console.log('Два ребёнка, школа, разлука, утрата, помощь, смена героя и импорт OK');
