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
const quote=()=>familyQuotes(w,p,q);
assert(!familyQuotes(w,z,q).length);
const {key,cost}=quote()[0],act=()=>payFamilyRepair(w,p,q,key);
for(const [obj,k,val] of [[p,'born',2010],[q,'died',2025],[p,'died',2025],[q,'location','oldtown'],[getRel(q,p.id),'met',false],[a,'condition',25],[a,'stored',true],[a,'listing',{}]]){
 const old=obj[k];obj[k]=val;assert(!quote().length);obj[k]=old;
}
p.money=cost-1;act();assert.equal(a.condition,0);
p.money=cost;switchHero(w,q.id);act();assert.equal(a.condition,0);switchHero(w,p.id);
const snap=serializeWorld(w),trust=getRel(q,p.id).trust,balance=q.money;
act();act();assert.equal(p.money,0);assert.equal(q.money,balance);
assert.equal(getRel(q,p.id).trust,trust+6);assert(usable(w,a));assert.equal(a.condition,25);
manageAsset(w,q,a.id+':repair');assert.equal(q.money,balance);
assert.equal(deserializeWorld(serializeWorld(w)).people.get(q.id).assetRecords[0].id,a.id);
const v=deserializeWorld(snap),owner=v.people.get(q.id),payer=v.people.get(p.id),house=owner.assetRecords[0];
transferAsset(v,owner,payer,house,0);transferAsset(v,payer,owner,house,0);
payFamilyRepair(v,payer,owner,key);assert.equal(house.condition,0);
console.log('Семейный ремонт, родство, знакомство, переход героя, деньги, смена владельца и импорт OK');
