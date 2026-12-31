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
import {aidBook} from '../src/familyRepair.mjs';
p.money=10000;
const key=familyQuotes(w,p,q)[0].key;
assert.equal(aidBook(w,p),'');
payFamilyRepair(w,p,q,key);payFamilyRepair(w,p,q,key);
assert.equal(w.history.filter(e=>e.repairAid).length,1);
assert.equal(w.history.at(-1).repairAid.cost,3000);
assert.match(aidBook(w,p),/Вы оплатили/);
assert.equal(aidBook(w,z),'');
const copy=deserializeWorld(serializeWorld(w));
switchHero(copy,q.id);
assert.match(aidBook(copy,copy.people.get(q.id)),/Вам помогли/);
copy.history.at(-1).text='<img>';
assert(!aidBook(copy,q).includes('<img>'));
for(const patch of [{cost:-1},{before:100},{after:0},{asset:-1}]){
 const bad=JSON.parse(serializeWorld(w));
 Object.assign(bad.history.at(-1).repairAid,patch);
 assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/семейного ремонта/);
}
console.log('Журнал помощи, обе стороны, защита от дублей и испорченных сумм OK');
