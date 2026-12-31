import assert from 'node:assert/strict'
import {makeWorld,makePerson,spawnChild,worldRng} from '../src/model.mjs'
import {PROPERTY_BY_ID, PROPERTY_CATALOG} from '../src/data.mjs'
import {canBuyNew,purchaseAsset,grantAsset,ownedAssets,assetAge,assetValue,assetSale,tickAssets,manageAsset,repairCost,bestTransport,wearTravel,assetIncome,migrateAssets,sellAsset} from '../src/assets.mjs'
import {serializeWorld,deserializeWorld} from '../src/save.mjs'
import {yearTick,killPerson} from '../src/sim.mjs'
import {fare} from '../src/atlas.mjs'
function setup(year=1200){
 const w=makeWorld(1820);w.year=year;w.flags.worldStart=year;
 const rng=worldRng(w),p=makePerson(w,rng,{race:'vampire',born:year-25,region:'northwood',isPlayer:true,gender:'f'})
 w.playerId=p.id;p.money=1000000;p.stats.health=100;p.needs.energy=100
 return {w,p,rng}
}
const stock=(year,id)=>canBuyNew(year,PROPERTY_BY_ID.get(id))
function next(w,p,n){for(let i=0;i<n;i++){w.year++;tickAssets(w,p)}}
const buy=(w,p,id)=>{assert.match(purchaseAsset(w,p,id),/Куплено/);return ownedAssets(w,p).find(a=>a.catalogId===id)}
{
 for(const [id,from,to] of [['v_carriage',1200,1899],['v_broom',1200,1799],['v_steam',1820,1920],['v_bicycle',1860,1999],['v_car',1900,1999],['v_bike',1900,1999],['v_modern_car',2000,2149],['v_modern_bike',2000,2149],['v_electric',2010,Infinity],['v_drone',2040,Infinity],['v_aether',2100,Infinity],['v_portal',2150,Infinity],['c_radio',1920,1999],['c_smart',2007,2099],['c_storm',2120,Infinity]]){
  assert(!stock(from-1,id));assert(stock(from,id));if(Number.isFinite(to)){assert(stock(to,id));assert(!stock(to+1,id))}
 }
 for(const year of [1200,1750,1830,1899,1900,1999,2000,2040,2100,2150])assert(PROPERTY_CATALOG.__global__.some(d=>d.kind==='vehicle'&&canBuyNew(year,d)))
 const {w,p}=setup(1799),cash=p.money;
 assert.match(purchaseAsset(w,p,'v_car'),/не производится/);assert.equal(p.money,cash)
 const broom=buy(w,p,'v_broom');w.year=1800;assert(!stock(w.year,'v_broom'));assert(ownedAssets(w,p).includes(broom));assert(bestTransport(w,p)===broom)
 console.log('Календарь: точные годы появления и снятия с производства, старые экземпляры сохраняются OK')
}
{
 const {w,p}=setup(1700),a=buy(w,p,'c_cabinet'),b=buy(w,p,'v_carriage'),cost=a.cost,id=a.id;
 assert.equal(assetValue(w,a),cost);assert.equal(assetSale(w,a),Math.floor(cost*.7))
 assert(assetIncome(w,a)>0);manageAsset(w,p,id+':store');assert.equal(assetIncome(w,a),0)
 next(w,p,100);assert.equal(assetAge(w,a),100);assert(a.condition>b.condition);assert(assetValue(w,a)>cost*2);assert(assetSale(w,a)>cost)
 const previous=a.condition,cash=p.money,repair=repairCost(a);manageAsset(w,p,id+':repair');assert(a.condition>previous);assert.equal(p.money,cash-repair)
 const again=p.money;manageAsset(w,p,id+':repair');assert.equal(p.money,again);
 const value=assetSale(w,a),money=p.money;
 sellAsset(w,p,String(id));assert.equal(p.money,money+value);assert.equal(a.status,'sold');assert(!p.properties.includes(a.catalogId))
 sellAsset(w,p,String(id));assert.equal(p.money,money+value);
 const copy=deserializeWorld(serializeWorld(w));assert.equal(copy.people.get(p.id).assetRecords.find(x=>x.id===id).status,'sold')
 console.log('Антиквариат: консервация, старение, премия, ремонт, продажа, архив OK')
}
{
 const {w,p}=setup(2020),a=buy(w,p,'v_modern_car'),full=assetValue(w,a),off=fare(w,p,'oldtown');
 assert(bestTransport(w,p));wearTravel(w,p);assert(a.journeys===1&&a.condition<100)
 manageAsset(w,p,a.id+':store');assert(!bestTransport(w,p));assert(fare(w,p,'oldtown')>off)
 manageAsset(w,p,a.id+':store');next(w,p,15);assert(assetValue(w,a)<full);assert(a.condition<65)
 assert.equal(a.madeYear,2020);assert.equal(assetAge(w,a),15);
 console.log('Обычный автомобиль дешевеет, поездка изнашивает, хранение убирает транспортную скидку OK')
}
{
 const {w,p}=setup(1450),a=buy(w,p,'v_horse');next(w,p,25);assert.equal(a.status,'retired');assert(!p.properties.includes('v_horse'));assert.equal(assetValue(w,a),0)
 console.log('Живой скакун не превращается в антиквариат OK')
}
{
 const {w,p,rng}=setup(1550),a=buy(w,p,'c_spellbook');manageAsset(w,p,a.id+':store');
 next(w,p,60);const child=spawnChild(w,rng,p,null,{born:w.year-25})
 child.money=1000000;const heirCopy=buy(w,child,'c_spellbook');w.wills[String(p.id)]=child.id
 const value=assetValue(w,a),condition=a.condition;killPerson(w,rng,p,'Проверка наследования');
 assert(!p.properties.length);const received=ownedAssets(w,child).find(x=>x.id===a.id)
 assert(received&&received!==heirCopy);assert.equal(received.madeYear,1550);assert.equal(received.condition,condition);assert.equal(assetValue(w,received),value)
 assert.deepEqual(received.owners.map(o=>o.id),[p.id,child.id]);
 const copy=deserializeWorld(serializeWorld(w)),ch=copy.people.get(child.id)
 assert.equal(ch.assetRecords.length,2)
 const money=ch.money;sellAsset(copy,ch,String(received.id));assert.equal(ch.money,money+assetSale(copy,received));assert(ch.properties.includes('c_spellbook'));
 console.log('Два экземпляра одинакового типа: наследование конкретного ID, исходный год, продажа без удаления другого OK')
}
{
 const {w,p}=setup(1700),a=buy(w,p,'v_broom');const copy=JSON.parse(serializeWorld(w));
 const raw=copy.people.find(x=>x.id===p.id);raw.assetRecords[0].id=p.id;assert.throws(()=>deserializeWorld(JSON.stringify(copy)),/Повтор ID/)
 raw.assetRecords[0].id=a.id;raw.assetRecords[0].condition=110;assert.throws(()=>deserializeWorld(JSON.stringify(copy)),/состояние имущества/)
 raw.assetRecords[0].condition=100;raw.properties=[];assert.throws(()=>deserializeWorld(JSON.stringify(copy)),/связь экземпляров/)
 raw.properties=['v_broom','v_car'];delete raw.assetRecords;copy.version=8;
 const old=deserializeWorld(JSON.stringify(copy)),person=old.people.get(p.id);assert.equal(old.version,11);assert.equal(person.assetRecords.length,2)
 const car=person.assetRecords.find(a=>a.catalogId==='v_car');assert(car.legacy);assert.equal(car.madeYear,1900);assert.equal(assetValue(old,car),0);assert(!bestTransport(old,person)||bestTransport(old,person).catalogId!=='v_car');
 console.log('Миграция 8→9: легаси из будущего заблокировано, неверные ID, состояние и ссылки отклоняются OK')
}
{
 const {w,p,rng}=setup(1899),a=buy(w,p,'v_carriage');const n=makePerson(w,rng,{race:'vampire',born:1860,region:p.location});n.money=1e7;
 yearTick(w);assert.equal(w.year,1900);assert(a.condition<100);assert.equal(a.lastYear,w.year)
 assert(!stock(w.year,'v_carriage'));assert(stock(w.year,'v_car'))
 for(let i=0;i<30;i++){w.pending=null;yearTick(w)}
 assert((n.assetRecords??[]).every(x=>stock(x.madeYear,x.catalogId)))
 console.log('Реальный годовой переход и покупки NPC не нарушают календарь OK')
}
{
 const {w,p}=setup(1300),a=buy(w,p,'v_broom');
 assert.match(purchaseAsset(w,p,'hoard'),/недоступна/);
 const quest=grantAsset(w,p,'hoard');assert(quest&&quest.cost===0);assert(!grantAsset(w,p,'hoard'));
 assert.equal(ownedAssets(w,p).length,2);assert(p.properties.includes('hoard'));
 assert.equal(deserializeWorld(serializeWorld(w)).people.get(p.id).assetRecords.find(x=>x.catalogId==='hoard').id,quest.id)
 console.log('Сюжетные логово и святилище имеют собственные экземпляры, не продаются в обычном магазине OK')
}
{
 const {w,p}=setup(2024);
 p.properties=['v_car','v_bike'];
 migrateAssets(w,p);assert.deepEqual(p.properties,['v_modern_car','v_modern_bike']);
 assert(p.assetRecords.every(a=>a.madeYear===2024&&a.legacy&&assetAge(w,a)===0));
 console.log('Старое сохранение современного автомобиля не создаёт искусственный антиквариат OK')
}
