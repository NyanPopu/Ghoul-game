import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng,addRel,getRel} from '../src/model.mjs';
import {purchaseAsset,transferAsset,manageAsset,usable} from '../src/assets.mjs';
import {familyQuotes,payFamilyRepair} from '../src/familyRepair.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
import {switchHero} from '../src/family.mjs';
const w=makeWorld(74);w.year=2025;
const rng=worldRng(w),p=makePerson(w,rng,{race:'human',born:1970,region:'northwood',isPlayer:true});
w.playerId=p.id;
const q=spawnChild(w,rng,p,null,{born:1995,region:p.location});
const z=makePerson(w,rng,{born:1960,region:p.location,race:'human'});
q.money=200000;purchaseAsset(w,q,'n_house');const a=q.assetRecords[0];a.condition=0;
for(const r of [p,z]){addRel(r,q,w.year,{});addRel(q,r,w.year,{});}
import {proposeHome,respondHome,offerPanel} from '../src/familyRepair.mjs';
import {yearTick} from '../src/sim.mjs';
switchHero(w,q.id);p.money=4000;q.money=0;
assert(!proposeHome(w,q));
getRel(p,q.id).trust=90;getRel(q,p.id).trust=90;
p.money=3999;assert(!proposeHome(w,q));p.money=4000;
assert(proposeHome(w,q));assert(!proposeHome(w,q));
const snap=serializeWorld(w),key=q.homeOffer.key;
assert.equal(p.money,4000);
const bad=JSON.parse(snap);bad.people.find(x=>x.id===q.id).homeOffer.donor=999999;
assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/предложение/);
for(const mode of ['accept','decline','lost','death','moved','switch','expiry']){
 const v=deserializeWorld(snap),owner=v.people.get(q.id),donor=v.people.get(p.id);
 if(mode==='lost')donor.money--;
 if(mode==='death')donor.died=v.year;
 if(mode==='moved')owner.location='oldtown';
 if(mode==='switch')switchHero(v,donor.id);
 if(mode==='expiry'){yearTick(v);assert.notEqual(owner.homeOffer?.key,key);}
 const before=donor.money;
 respondHome(v,owner,key,mode!=='decline');respondHome(v,owner,key,true);
 assert.equal(donor.money,mode==='accept'?before-3000:before);
 if(mode==='accept'||mode==='decline'){
  assert.equal(owner.assetRecords[0].condition,mode==='accept'?25:0);
  assert(!offerPanel(v,owner));assert(!proposeHome(v,owner));deserializeWorld(serializeWorld(v));
 }
}
console.log('Инициатива родных, отказ, согласие, доступность средств, смена героя и истечение срока OK');
const annual=deserializeWorld(snap),player=annual.people.get(q.id),relative=annual.people.get(p.id);
relative.money=100000;player.money=0;player.job=null;player.life={quitYear:annual.year};
const result=yearTick(annual);
assert.equal(player.homeOffer.year,annual.year);
assert(result.lines.some(x=>x.includes('предлагает оплатить ремонт')));
assert.notEqual(player.homeOffer.key,key);
console.log('Реальный годовой переход и новое предложение OK');
