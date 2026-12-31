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
for(const mode of ['ok','away','dead','already','old','moved','different','alone']){
 const x=deserializeWorld(snap),c=x.people.get(kid.id),parent=x.people.get(q.id);
 const sibling=spawnChild(x,worldRng(x),parent,null,{born:c.born,region:c.location});
 sibling.school=c.school;
 const peer=makePerson(x,worldRng(x),{race:'vampire',born:c.born+1,region:c.location});
 peer.school=c.school;
 if(mode==='dead')peer.died=x.year;
 if(mode==='away')peer.location=v.region;
 if(mode==='already')addRel(peer,c,x.year,{trust:3});
 if(mode==='old')peer.born-=5;
 if(mode==='moved')peer.location=c.location=v.region;
 if(mode==='different')peer.school=undefined;
 if(mode==='alone')parent.location=v.region;
 x.people.get(p.id).isPlayer=false;x.playerId=q.id;parent.isPlayer=true;
 assert(switchHero(x,c.id));
 const next=x.nextId;
 x.year++;tickFamilyEvents(x,[]);tickFamilyEvents(x,[]);
 const stories=x.history.filter(h=>h.type===SETTLING&&h.people.includes(c.id));
 assert.equal(stories.length,1);
 const success=['ok','alone'].includes(mode);
 assert.equal(stories[0].text.includes('Новое знакомство'),success,mode);
 assert(!/вампир|vampire/i.test(stories[0].text));
 if(success){
  const y=deserializeWorld(serializeWorld(x));
  assert.equal(y.nextId,next);
  assert(getRel(y.people.get(peer.id),c.id).met&&getRel(y.people.get(c.id),peer.id).met);
 }
}
import {addRel} from '../src/model.mjs';
console.log('schoolmate OK');
