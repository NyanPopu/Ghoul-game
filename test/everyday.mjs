import assert from 'node:assert/strict'
import {makeWorld,makePerson,spawnChild,worldRng,addRel,getRel} from '../src/model.mjs'
import {everyday,activity,activityGate,styleOptions,socialAction,socialGate,giftAsset,giftGate,renameAsset} from '../src/everyday.mjs'
import {purchaseAsset,ownedAssets} from '../src/assets.mjs'
import {listAsset} from '../src/assetMarket.mjs'
import {buyCompanion,petAction} from '../src/companions.mjs'
import {serializeWorld,deserializeWorld} from '../src/save.mjs'
import {killPerson} from '../src/sim.mjs'
function setup(year=1550,race='vampire',age=35){
 const w=makeWorld(617);w.year=year;w.flags.worldStart=year;const rng=worldRng(w);
 const p=makePerson(w,rng,{race,born:year-age,region:'northwood',isPlayer:true,gender:'f'});w.playerId=p.id;p.money=1000000;p.needs.energy=100;p.needs.mood=40;p.stats.health=50;p.stats.stability=40;p.stats.suspicion=60;p.stats.intelligence=40;
 return {w,p,rng}
}
{
 const {w,p}=setup();assert.match(activityGate(w,p,'cinema'),/эпоху/);assert.match(activityGate(w,p,'games'),/эпоху/);assert.match(activityGate(w,p,'gym'),/эпоху/);
 const money=p.money,energy=p.needs.energy,iq=p.stats.intelligence;
 activity(w,p,'read');assert.equal(p.stats.intelligence,iq+3);assert.equal(p.needs.energy,energy-5);assert.equal(p.money,money);assert.match(activity(w,p,'read'),/Уже/);
 activity(w,p,'healthyMeal');assert(p.stats.health>50);assert.equal(p.money,money-40);
 const before=p.stats.suspicion;activity(w,p,'conceal');assert.equal(p.stats.suspicion,before-8);
 w.year++;assert.equal(activityGate(w,p,'read'),'');activity(w,p,'read');assert.equal(p.everyday.year,w.year);assert.deepEqual(p.everyday.used,['read']);
 const q=deserializeWorld(serializeWorld(w)).people.get(p.id);assert.deepEqual(q.everyday,p.everyday);
 console.log('Повседневные занятия: эффекты, энергия, деньги, календарь и повтор на следующий год OK')
}
{
 const {w,p}=setup(1979,'human',12);assert.match(activityGate(w,p,'games'),/эпоху/);assert.match(activityGate(w,p,'tattoo'),/18/);assert.match(activityGate(w,p,'conceal'),/существа/);assert.equal(activityGate(w,p,'cinema'),'');
 w.year=1980;assert.equal(activityGate(w,p,'games'),'');assert.match(activityGate(w,p,'gym'),/14/);
 const n=p.money;assert.match(activity(w,p,'outfit','Умная ткань'),/вариант/);assert.equal(p.money,n);
 const choice=styleOptions(w,'clothes')[0];activity(w,p,'outfit',choice);assert.equal(p.everyday.clothes,choice);assert.equal(p.money,n-100);
 w.year=2100;assert(styleOptions(w,'clothes').includes('Умная ткань'));assert.equal(activityGate(w,p,'tattoo'),'');
 const hair=styleOptions(w,'hair')[1];activity(w,p,'haircut',hair);assert.equal(p.everyday.hair,hair);assert.equal(p.everyday.clothes,choice);
 console.log('Мода, внешность и доступность по возрасту/расе/годам OK')
}
{
 const {w,p,rng}=setup();const q=spawnChild(w,rng,p,null,{born:w.year-9});q.needs.mood=40;addRel(p,q,w.year,{trust:40,affection:20});addRel(q,p,w.year,{trust:40,affection:20});
 const before=getRel(p,q.id).affection,reverse=getRel(q,p.id).affection,money=p.money;
 assert.equal(socialGate(w,p,q,'birthday'),'');socialAction(w,p,q,'birthday');assert.equal(p.money,money-80);assert.equal(getRel(p,q.id).affection,before+9);assert.equal(getRel(q,p.id).affection,reverse+9);assert(q.memories.some(x=>x.includes('день рождения')));
 assert.match(socialAction(w,p,q,'birthday'),/Лимит/);
 const trust=getRel(q,p.id).trust;socialAction(w,p,q,'argue');assert.equal(getRel(q,p.id).trust,trust-5);assert(getRel(q,p.id).grudge>0);socialAction(w,p,q,'apologize');assert(getRel(q,p.id).grudge<=2);
 q.location='oldtown';assert.match(socialAction(w,p,q,'dinner'),/встреча/);q.location=p.location;socialAction(w,p,q,'dinner');assert(q.needs.mood>40);
 const stranger=makePerson(w,rng,{race:'human',born:w.year-30,region:p.location});assert.match(socialAction(w,p,stranger,'hug'),/познакомься/);addRel(p,stranger,w.year,{trust:0});addRel(stranger,p,w.year,{trust:-100});assert.match(socialAction(w,p,stranger,'hug'),/доверие/);assert.match(socialAction(w,p,stranger,'dinner'),/родственники/);
 console.log('Семья, комплименты, ссоры, извинения, согласие, регион, двусторонняя память OK')
}
{
 const {w,p,rng}=setup(1750);const q=spawnChild(w,rng,p,null,{born:w.year-10});addRel(p,q,w.year,{trust:20});addRel(q,p,w.year,{trust:20});
 purchaseAsset(w,p,'v_broom');const a=ownedAssets(w,p).find(a=>a.catalogId==='v_broom'),id=a.id;
 renameAsset(w,p,id,'Семейная метла');assert.equal(a.nickname,'Семейная метла');assert.match(renameAsset(w,p,id,'другая'),/недоступно/);
 listAsset(w,p,id+':fixed');assert.match(giftGate(w,p,q,id),/недоступна/);delete a.listing;
 const money=p.money;giftAsset(w,p,q,id);assert.equal(p.money,money);assert(!ownedAssets(w,p).some(a=>a.id===id));assert.equal(ownedAssets(w,q).find(a=>a.id===id),a);assert.equal(a.madeYear,1750);assert.equal(a.nickname,'Семейная метла');assert.equal(a.trades.at(-1).mode,'gift');
 const copy=deserializeWorld(serializeWorld(w));assert.equal(copy.people.get(q.id).assetRecords.find(x=>x.id===id).nickname,'Семейная метла');
 assert.equal([...copy.people.values()].flatMap(x=>x.assetRecords??[]).filter(a=>a.id===id).length,1);
 w.wills[String(q.id)]=p.id;killPerson(w,rng,q,'Проверка наследования');assert(ownedAssets(w,p).some(a=>a.id===id));
 console.log('Подарок: тот же уникальный экземпляр, цена ноль, имя и история после загрузки и наследования OK')
}
{
 const {w,p}=setup();buyCompanion(w,p,'dog');const c=p.companions[0];c.hunger=50;c.bond=40;c.health=60;
 const cash=p.money;petAction(w,p,c.id,'feed');assert.equal(c.hunger,25);assert.equal(p.money,cash-60);
 petAction(w,p,c.id,'walk');assert.equal(c.walkYear,w.year);const bond=c.bond;petAction(w,p,c.id,'play');assert(c.bond>bond);assert.match(petAction(w,p,c.id,'play'),/раз в год/);
 const copy=deserializeWorld(serializeWorld(w));assert.equal(copy.people.get(p.id).companions[0].feedYear,w.year);
 console.log('Питомцы: отдельное кормление, прогулка, игра и кулдауны OK')
}
{
 const {w,p}=setup();const raw=JSON.parse(serializeWorld(w));raw.version=10;delete raw.people.find(x=>x.id===p.id).everyday;const old=deserializeWorld(JSON.stringify(raw));assert.equal(old.version,11);assert.equal(activityGate(old,old.people.get(p.id),'read'),'');
 activity(w,p,'read');const bad=JSON.parse(serializeWorld(w));bad.people.find(x=>x.id===p.id).everyday.used=['read','read'];assert.throws(()=>deserializeWorld(JSON.stringify(bad)),/повседневной/);
 console.log('Миграция 1.9.0, защита от повреждённых повседневных данных OK')
}
