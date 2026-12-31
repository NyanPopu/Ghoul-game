import assert from 'node:assert/strict';
import {makeWorld,makePerson,worldRng,fameOf} from '../src/model.mjs';
import {serializeWorld,deserializeWorld} from '../src/save.mjs';
import {networks,total} from '../src/networks.mjs';
import {publicityAction,tickPublicity} from '../src/publicity.mjs';
import {famePanel} from '../src/societyView.mjs';
import {PROPERTY_BY_ID} from '../src/data.mjs';
import {purchaseAsset,canBuyNew,canMaintain,assetValue} from '../src/assets.mjs';
function setup(year,age=25){
 const w=makeWorld(74);w.year=year;
 const p=makePerson(w,worldRng(w),{race:'human',born:year-age,region:'northwood',isPlayer:true});
 w.playerId=p.id;p.money=3000000;p.needs.energy=100;
 return {w,p,post:id=>publicityAction(w,p,'post-'+id)};
}
for(const [id,start,age] of [['fb',2004,16],['yt',2005,13],['ig',2010,13],['tt',2016,13],['of',2016,18]]){
 for(const [year,a,ok] of [[start-1,30,false],[start,age-1,false],[start,age,true],[2170,30,true]]){
  const {w,p,post}=setup(year,a);
  assert.equal(famePanel(w,p).includes('post-'+id+'"'),ok);
  post(id);assert.equal(!!p.publicity,ok);
  const energy=p.needs.energy;post(id);assert.equal(p.needs.energy,energy);
 }
}
const {w,p,post}=setup(2026),prior=fameOf(p);
for(const d of networks)post(d.id);
const s=p.publicity.social;
assert.equal(s.channels.length,5);assert(fameOf(p)>prior);
const saved=deserializeWorld(serializeWorld(w)).people.get(p.id);
assert.deepEqual(saved.publicity,p.publicity);
const cash=p.money;w.year++;tickPublicity(w,p);
assert.equal(p.money-cash,s.channels[4].followers*2);
const peak=s.peak;
publicityAction(w,p,'privacy');post('yt');assert.equal(total(s),peak);
w.year++;tickPublicity(w,p);assert(total(s)<peak);assert.equal(p.publicity.revenue,0);
publicityAction(w,p,'privacy');
for(let i=0;i<24;i++){p.needs.energy=100;post('yt');w.year++;tickPublicity(w,p);}
assert(total(s)>1000000);assert.equal(p.publicity.fame,100);
s.channels.push({...s.channels[0]});assert.throws(()=>deserializeWorld(serializeWorld(w)),/соцсетей/);
const cars=[...PROPERTY_BY_ID.values()].filter(d=>d.id.startsWith('v_auto_'));
assert.equal(cars.length,26);
for(const d of cars){
 const {w,p}=setup(d.availableFrom);
 assert(!canBuyNew(d.availableFrom-1,d)&&!canBuyNew(d.availableTo+1,d));
 purchaseAsset(w,p,d.id);assert.equal(p.money,3000000-d.price);
 const a=p.assetRecords[0];assert(canMaintain(a));
 const copy=deserializeWorld(serializeWorld(w));assert.equal(copy.people.get(p.id).assetRecords[0].catalogId,d.id);
 if(d.rarity==='legendary'){const v=assetValue(w,a);w.year+=80;assert(assetValue(w,a)>v);}
}
console.log('Соцсети, известность и 26 моделей проверены');

for(const age of [13,14,15]){
 const {w,p,post}=setup(2026,age);
 for(const id of ['yt','ig','tt']) post(id);
 const before=serializeWorld(w);
 for(const id of ['fb','of'])post(id);
 for(const action of ['show','publish','privacy','interview','benefit'])publicityAction(w,p,action);
 assert.equal(serializeWorld(w),before);
 const copy=deserializeWorld(before).people.get(p.id);
 assert.deepEqual(copy.publicity.social.channels.map(c=>c.id),['yt','ig','tt']);
 assert(copy.publicity.fame>0);
}
console.log('Соцсети 13–15 лет и ограничения проверены');
