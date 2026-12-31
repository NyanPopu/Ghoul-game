import assert from 'node:assert/strict';
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs';
import {business,runVentures} from '../src/markets.mjs';
import {manageEnterprise,forecast,saleAmount,outstanding} from '../src/enterprise.mjs';
import {killPerson,yearTick} from '../src/sim.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
import {buyCompanion,petPlacement,petAction,inheritCompanions} from '../src/companions.mjs';
import {willPets,placementHint} from '../src/familyView.mjs';
for(const used of [0,7,8,null]){
 const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
 const p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=100000;
 const h=used===null?undefined:spawnChild(w,rng,p,null,{born:1990,region:p.location});
 if(h){h.money=100000;for(let i=0;i<used;i++)buyCompanion(w,h,'cat');}
 buyCompanion(w,p,'dog');buyCompanion(w,p,'raven');
 const [dog,bird]=p.companions;
 petAction(w,p,bird.id,'food-first');
 bird.name='<script>';
 const snap=serializeWorld(w),plan=petPlacement(p,h);
 assert(!willPets(p,h).includes('<script>'));
 if(h)assert(placementHint(p,h).includes(String(8-used)));
 assert.deepEqual(plan.moving.map(c=>c.id),[bird.id,dog.id].slice(0,h?8-used:0));
 assert.equal(serializeWorld(w),snap);
 const ids=plan.moving.map(c=>c.id);
 inheritCompanions(w,p,h);
 assert.deepEqual((h?.companions??[]).slice(used??0).map(c=>c.id),ids);
 assert(plan.shelter.every(c=>c.status==='shelter'));
 const copy=deserializeWorld(serializeWorld(w));
 assert.equal(copy.nextId,w.nextId);
 assert.deepEqual(copy.people.get(p.id).companions.map(c=>c.id),plan.shelter.map(c=>c.id));
}
console.log('Питомцы · очередь, вместимость, отсутствие наследника, ID, чистый просмотр OK');
import {estateFood} from '../src/familyView.mjs';
import {cashPlan,distribute} from '../src/family.mjs';
import {foodForecast} from '../src/companions.mjs';
{
 const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
 const p=makePerson(w,rng,{race:'witch',born:1970,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=100000;
 const h=spawnChild(w,rng,p,null,{born:1990,region:p.location});
 spawnChild(w,rng,p,null,{born:1991,region:p.location});
 w.wills[p.id]=h.id;h.money=100000;
 for(let i=0;i<7;i++)buyCompanion(w,h,'cat');
 buyCompanion(w,p,'dog');buyCompanion(w,p,'raven');
 const [dog,bird]=p.companions;petAction(w,p,dog.id,'stock-food');
 h.money=10;p.money=800;p.bank=0;
 const before=serializeWorld(w),shares=cashPlan(w,p),preview=estateFood(w,p,shares);
 assert.equal(serializeWorld(w),before);
 assert.equal(preview.normal.extra,0);assert.equal(preview.disputed.extra,150);
 assert.equal(preview.normal.gifts,120);assert.equal(preview.normal.rows.length,8);
 assert(!preview.normal.rows.some(r=>r.pet.id===bird.id));
 for(const key of ['normal','disputed']){
  const copy=deserializeWorld(before),owner=copy.people.get(h.id);
  distribute(copy,copy.people.get(p.id),key==="disputed");assert.equal(owner.money,h.money+shares[key][0]);
  const summary=f=>f.rows.map(r=>[r.pet.id,r.source,r.paid]);
  assert.deepEqual(summary(foodForecast(copy,owner)),summary(preview[key]));
 }
 console.log('Корм после раздела · два варианта, очередь, запас и приют OK');
}
import {candidatePreviews} from '../src/familyView.mjs';
import {successors} from '../src/family.mjs';
{
 const w=makeWorld(651);w.year=2020;const rng=worldRng(w);
 const parent=makePerson(w,rng,{race:'witch',born:1940,region:'northwood'});
 const p=spawnChild(w,rng,parent,null,{born:1970,region:parent.location});
 const sib=spawnChild(w,rng,parent,null,{born:1972,region:parent.location});
 const kid=spawnChild(w,rng,p,null,{born:1995,region:p.location});
 w.playerId=p.id;p.isPlayer=true;p.money=10000;
 buyCompanion(w,p,'dog');p.money=200;p.bank=0;
 w.wills[p.id]=kid.id;kid.money=sib.money=0;
 const before=serializeWorld(w);
 const previews=candidatePreviews(w,p,successors(w,p));
 const child=previews.find(r=>r.h===kid),side=previews.find(r=>r.h===sib);
 assert(child.supportsAll&&!side.supportsAll);
 assert.equal(child.shares.normal[0],200);assert(!child.food.disputed);
 assert.equal(side.shares.normal[0],140);assert.equal(side.food.normal.extra,0);
 assert.equal(side.food.disputed.extra,20);assert.match(side.hint,/при споре не хватает/);
 assert.equal(serializeWorld(w),before);
 const copy=deserializeWorld(before);copy.wills[p.id]=sib.id;
 distribute(copy,copy.people.get(p.id),true);
 assert.equal(foodForecast(copy,copy.people.get(sib.id)).extra,20);
 console.log('Кандидаты · ребёнок, боковая ветвь, спор, неизменность мира OK');
}
