import type {World, Person} from './types';
import {PETS} from './data';
import {clamp,fmtMoney} from './core';
import {noteLife} from './life';
export type Companion={
 id:number;kind:string;name:string;born:number;joined:number;health:number;hunger:number;bond:number;training:number;
 status:'home'|'shelter'|'departed';ended?:number;lifeSpan:number;careYear?:number;trainYear?:number;vetYear?:number;walkYear?:number;playYear?:number;feedYear?:number;
 arrival?:{year:number;region:string;settled?:true};
 foodGift?:{donor:number;year:number};
 owners:number[];ownerYears?:(number|null)[];history:{year:number;text:string;guest?:number}[];
}
export const careCatalog:Record<string,{food:number;life:number;stat:'stability'|'selfControl'|'intelligence'|'agility'|'magic';gain:number}>={
 cat:{food:80,life:18,stat:'stability',gain:2},dog:{food:120,life:15,stat:'selfControl',gain:2},
 raven:{food:150,life:30,stat:'intelligence',gain:2},serpent:{food:250,life:45,stat:'agility',gain:2},phoenix:{food:800,life:180,stat:'magic',gain:3}
};
const disabled=(w:World,p:Person)=>p.died!=null||!!w.pending||(p.jailedUntil??0)>w.year;
const active=(p:Person)=>p.companions?.filter(x=>x.status==='home')??[];
export function petNote(w:World,c:Companion,text:string){c.history.push({year:w.year,text});if(c.history.length>20)c.history.splice(0,c.history.length-20);}
export function stockPetFood(w:World,c:Companion,donor:Person){
 c.foodGift={donor:donor.id,year:w.year};
 petNote(w,c,'Запас корма на '+(w.year+1)+' г. от '+donor.name+' '+donor.surname);
}
function sync(p:Person){p.pets=active(p).map(c=>c.kind);}
function newPet(w:World,p:Person,kind:string):Companion{
 const c=careCatalog[kind],def=PETS.find(x=>x.id===kind)!;
 const id=w.nextId++;
 return {id,kind,name:def.name+' '+id,born:w.year,joined:w.year,health:90,hunger:20,bond:45,training:0,status:'home',lifeSpan:c.life,owners:[p.id],history:[{year:w.year,text:'Обрёл дом у '+p.name+' '+p.surname}]};
}
/** Сохраняет ранее купленных питомцев, даже если в старом мире были только строки. */
export function migrateCompanions(w:World,p:Person){
 if(p.companions===undefined&&p.died==null&&p.pets.length){
  p.companions=p.pets.filter(id=>!!careCatalog[id]).map(id=>newPet(w,p,id));
 }
 if(p.companions!==undefined)sync(p);
}
export function buyCompanion(w:World,p:Person,kind:string){
 if(disabled(w,p)||w.year-p.born<6)return 'Питомцы доступны с 6 лет на свободе';
 const d=PETS.find(x=>x.id===kind);if(!d)return 'Питомец не найден';
 migrateCompanions(w,p);
 if(active(p).length>=8)return 'В доме уже восемь питомцев';
 if(kind==='phoenix'&&(p.stats.magic<55||p.location!=='evermore'))return 'Феникс доступен в Эверморе при магии 55+';
 if(p.money<d.price)return 'Нужно '+fmtMoney(d.price);
 p.money-=d.price;
 const c=newPet(w,p,kind);(p.companions??=[]).push(c);sync(p);
 p.needs.mood=clamp(p.needs.mood+10);
 return noteLife(w,p,'Новый питомец · '+c.name+'.');
}
export const vetPrice=(c:Companion)=>careCatalog[c.kind].food*3;
export function fundVet(w:World,payer:Person,c:Companion){
 const price=vetPrice(c);
 if(disabled(w,payer)||c.status!=='home'||c.vetYear===w.year||payer.money<price)return false;
 payer.money-=price;
 c.health=clamp(c.health+30);
 c.vetYear=w.year;
 return true;
}
export const settlingEnergy=6;
export function settlePetBlock(w:World,p:Person,c:Companion){
 const a=c.arrival;
 if(!a||a.year!==w.year||c.status!=='home')return 'Доступно в год наследования';
 if(a.settled)return 'Питомцу уже помогли освоиться';
 if(disabled(w,p)||w.year-p.born<6)return 'Пока недоступно';
 if(a.region!==p.location)return 'Питомец привыкает к дому в другом регионе';
 if(p.needs.energy<settlingEnergy)return 'Не хватает энергии';
 return '';
}
export function reclaimBlock(w:World,p:Person,c:Companion){
 if(disabled(w,p)||w.year-p.born<6||p.id!==w.playerId||w.people.get(p.id)!==p||c.status!=='shelter'||c.ended===undefined||!p.companions?.includes(c)||c.owners[c.owners.length-1]!==p.id)return 'Возврат недоступен';
 if(c.health<=0||w.year-c.born>=c.lifeSpan)return 'Срок жизни питомца завершился';
 if(w.year<c.ended||w.year>c.ended+2)return 'Срок возврата истёк';
 if(active(p).length>=8)return 'В доме уже восемь питомцев';
 return '';
}
export function petAction(w:World,p:Person,id:number,act:string,name?:string){
 if(act==='reclaim'){
  const pet=p.companions?.find(x=>x.id===id);
  if(!pet)return 'Питомец не найден';
  const reason=reclaimBlock(w,p,pet);if(reason)return reason;
  pet.status='home';delete pet.ended;delete pet.foodGift;
  sync(p);petNote(w,pet,'Возвращение из приюта');return noteLife(w,p,pet.name+' снова дома.');
 }
 if(disabled(w,p))return 'Уход сейчас недоступен';
 const c=p.companions?.find(x=>x.id===id&&x.status==='home');if(!c)return 'Питомец не найден';
 if(act==='settle'){
  const reason=settlePetBlock(w,p,c);
  if(reason)return reason;
  p.needs.energy-=settlingEnergy;
  c.arrival!.settled=true;
  const gain=Math.min(6,100-c.bond);
  c.bond=clamp(c.bond+gain);
  petNote(w,c,'Хозяин помог освоиться. Привязанность +'+gain+'.');
  return noteLife(w,p,'Помощь после переезда · '+c.name+' · привязанность +'+gain+'.');
 }
 if(act==='food-first'){
  if(w.year-p.born<6)return 'Порядок кормления доступен с 6 лет';
  const companions=p.companions!;
  const queue=active(p);
  if(queue[0]===c)return 'Этот питомец уже первый в очереди';
  const ordered=[c,...queue.filter(pet=>pet!==c)];
  let index=0;
  p.companions=companions.map(pet=>pet.status==='home'?ordered[index++]:pet);
  sync(p);
  return c.name+' теперь первым получает корм';
 }
 const d=careCatalog[c.kind];
 if(act==='stock-food'){
  if(w.year-p.born<18)return 'Запас корма доступен с 18 лет';
  if(c.foodGift)return 'Запас уже есть';
  if(p.money<d.food)return 'Недостаточно денег на корм';
  p.money-=d.food;
  stockPetFood(w,c,p);
  return noteLife(w,p,'Оплачен корм на '+(w.year+1)+' г. · '+c.name+' · −'+fmtMoney(d.food)+'.');
 }
 if(act==='rename'){
  const n=name?.trim().slice(0,40);if(!n)return 'Введи кличку';
  c.name=n;petNote(w,c,'Новая кличка: '+n);return 'Кличка изменена';
 }
 if(act==='shelter'){
  delete c.foodGift;c.status='shelter';c.ended=w.year;sync(p);petNote(w,c,'Передан в приют');return noteLife(w,p,c.name+' передан(а) в приют.');
 }
 if(['walk','play','feed'].includes(act)){
  if(w.year-p.born<6)return 'Самостоятельный уход с 6 лет';
  if(act==='feed'){
   const price=Math.ceil(d.food/2);if(c.feedYear===w.year||p.money<price)return 'Кормление раз в год · нужно '+fmtMoney(price);
   p.money-=price;c.hunger=clamp(c.hunger-25);c.health=clamp(c.health+2);c.feedYear=w.year;
   petNote(w,c,'Получил корм');return noteLife(w,p,'Покормил(а) '+c.name+'.');
  }
  const walk=act==='walk',energy=walk?6:4,field=walk?'walkYear':'playYear';
  if(c[field]===w.year||p.needs.energy<energy||c.health<30||c.hunger>75)return 'Нужны силы, здоровье питомца и сытость; раз в год';
  p.needs.energy-=energy;p.needs.mood=clamp(p.needs.mood+(walk?5:4));c.bond=clamp(c.bond+(walk?7:9));c.hunger=clamp(c.hunger+3);c[field]=w.year;
  if(walk)c.health=clamp(c.health+2);
  petNote(w,c,walk?'Совместная прогулка':'Совместная игра');return noteLife(w,p,(walk?'Прогулка с ':'Игра с ')+c.name+'.');
 }
 if(act==='care'){
  if(c.careYear===w.year)return 'Забота уже была в этом году';
  if(p.money<d.food||p.needs.energy<5)return 'Нужно '+fmtMoney(d.food)+' и 5 энергии';
  p.money-=d.food;p.needs.energy-=5;c.hunger=clamp(c.hunger-35);c.bond=clamp(c.bond+12);c.health=clamp(c.health+4);c.careYear=w.year;
  return noteLife(w,p,'Уход за '+c.name+' · привязанность +12.');
 }
 if(act==='train'){
  if(c.trainYear===w.year||c.health<40||c.hunger>65||p.needs.energy<12)return 'Для тренировки нужны здоровье 40+, сытость и 12 энергии; раз в год';
  p.needs.energy-=12;c.training=clamp(c.training+15);c.bond=clamp(c.bond+5);c.trainYear=w.year;
  return noteLife(w,p,'Тренировка · '+c.name+' · навык +15.');
 }
 if(act==='vet'){
  if(!fundVet(w,p,c))return 'Приём раз в год; требуется '+fmtMoney(vetPrice(c));
  return noteLife(w,p,'Осмотр питомца '+c.name+' · здоровье +30.');
 }
 return 'Неизвестное действие';
}
function annualFood(c:Companion,year:number,cash:number){
 const cost=careCatalog[c.kind].food;
 const source=c.foodGift&&c.foodGift.year<year?'gift':cash>=cost?'cash':'shortage';
 return {cost,source,paid:source==='cash'?cost:0};
}
export function foodForecast(w:World,p:Person){
 const year=w.year+1;
 let cash=p.money,paid=0,gifts=0,uncovered=0,total=0;
 const rows=active(p).map(pet=>{
  const food=annualFood(pet,year,cash);
  cash-=food.paid;paid+=food.paid;
  if(food.source==='gift')gifts+=food.cost;
  else total+=food.cost;
  if(food.source==='shortage')uncovered+=food.cost;
  return {pet,...food};
 });
 return {year,rows,paid,gifts,uncovered,extra:Math.max(0,total-p.money)};
}
export function tickCompanions(w:World,p:Person){
 migrateCompanions(w,p);
 const live=active(p);
 if(!live.length)return;
 let boost=0;
 for(const c of live){
  const d=careCatalog[c.kind],age=w.year-c.born;
  const food=annualFood(c,w.year,p.money);
  const prepaid=food.source==='gift';
  if(prepaid){delete c.foodGift;petNote(w,c,'Использован запас корма');}
  if(food.source!=='shortage'){p.money-=food.paid;c.hunger=clamp(c.hunger-15);c.health=clamp(c.health+1);}
  else{c.hunger=clamp(c.hunger+30);c.bond=clamp(c.bond-5);if(c.hunger>=70)c.health=clamp(c.health-12);}
  if(age>=Math.floor(c.lifeSpan*.8))c.health=clamp(c.health-5);
  if(age>=c.lifeSpan||c.health<=0){
   delete c.foodGift;c.status='departed';c.ended=w.year;petNote(w,c,'Жизнь питомца завершилась');p.needs.mood=clamp(p.needs.mood-8);
   noteLife(w,p,'Ушёл из жизни питомец '+c.name+'.');continue;
  }
  if(c.bond>=65&&c.training>=45&&c.hunger<=65&&c.health>=40){
   if(!(d.stat==='magic'&&p.race==='human'))p.stats[d.stat]=clamp(p.stats[d.stat]+d.gain);boost++;
  }
 }
 if(boost)p.needs.mood=clamp(p.needs.mood+Math.min(3,boost));
 sync(p);
}
export function petOwnershipYears(c:Companion){
 return c.ownerYears??c.owners.map((_,index)=>index===0?c.joined:
  index===c.owners.length-1?c.arrival?.year??null:null);
}
export function petPlacement(p:Person,h?:Person){
 const pets=active(p);
 const occupied=h?(h.companions===undefined?h.pets.filter(id=>!!careCatalog[id]).length:active(h).length):0;
 const spaces=h?Math.max(0,8-occupied):0;
 return {spaces,moving:pets.slice(0,spaces),shelter:pets.slice(spaces)};
}
export function inheritCompanions(w:World,p:Person,h?:Person){
 migrateCompanions(w,p);if(!p.companions?.length)return '';
 if(h)migrateCompanions(w,h);
 const moved:string[]=[],sheltered:string[]=[];
 const {moving,shelter}=petPlacement(p,h);
 for(const c of [...moving,...shelter]){
  if(h&&moving.includes(c)){
   p.companions=p.companions.filter(x=>x.id!==c.id);
   (h.companions??=[]).push(c);
   c.ownerYears=[...petOwnershipYears(c),w.year];
   c.owners.push(h.id);
   c.arrival={year:w.year,region:h.location};
   petNote(w,c,'Переехал к наследнику '+h.name+' '+h.surname);moved.push(c.name);
  }else{delete c.foodGift;c.status='shelter';c.ended=w.year;petNote(w,c,'Передан в приют после ухода хозяина');sheltered.push(c.name);}
 }
 sync(p);if(h)sync(h);
 if(moved.length&&h)noteLife(w,h,'Унаследованы питомцы: '+moved.join(', ')+'.');
 return (moved.length?' Питомцы переданы наследнику: '+moved.join(', ')+'.':'')+(sheltered.length?' Питомцы переданы в приют: '+sheltered.join(', ')+'.':'');
}
export function validateCompanions(w:World,p:Person,ids:Set<number>){
 if(p.companions===undefined){migrateCompanions(w,p);return;}
 const date=(n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&n<=w.year;
 const meter=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
 if(!Array.isArray(p.companions))throw Error('Повреждены сведения о питомцах');
 for(const c of p.companions){
  if(!c||!Number.isSafeInteger(c.id)||c.id<1||ids.has(c.id)||!Object.prototype.hasOwnProperty.call(careCatalog,c.kind)||typeof c.name!=='string'||!c.name.trim()||c.name.length>40||
   !date(c.born)||!date(c.joined)||c.born>c.joined||!meter(c.health)||!meter(c.hunger)||!meter(c.bond)||!meter(c.training)||c.lifeSpan!==careCatalog[c.kind].life||
   !['home','shelter','departed'].includes(c.status)||c.status!=='home'&&(!date(c.ended)||c.ended!<c.joined)||c.status==='home'&&c.ended!==undefined||
   ![c.careYear,c.trainYear,c.vetYear,c.walkYear,c.playYear,c.feedYear].every(x=>x===undefined||date(x))||!Array.isArray(c.owners)||!c.owners.length||c.owners[c.owners.length-1]!==p.id||c.owners.some(id=>!w.people.has(id))||
   !Array.isArray(c.history)||c.history.some(h=>!h||!date(h.year)||typeof h.text!=='string'||
    h.guest!==undefined&&(!w.people.has(h.guest)||h.year<c.joined||h.year<w.people.get(h.guest)!.born+6||h.year>(w.people.get(h.guest)!.died??w.year))))throw Error('Повреждены сведения о питомцах');
  if(c.arrival!==undefined){
   const a=c.arrival;
   if(!a||!date(a.year)||a.settled!==undefined&&a.settled!==true||a.year<c.joined||c.owners.length<2||a.year<p.born||
      a.year>(p.died??w.year)||!w.regions.some(r=>r.id===a.region))
    throw Error('Повреждены сведения о переезде питомца');
  }
  if(c.ownerYears!==undefined){
   const years=c.ownerYears;
   let previous=c.joined;
   if(!Array.isArray(years)||years.length!==c.owners.length||years[0]!==c.joined||
      c.arrival&&years[years.length-1]!==c.arrival.year)throw Error('Повреждена хронология хозяев питомца');
   for(let i=0;i<years.length;i++){
    const year=years[i],owner=w.people.get(c.owners[i])!;
    if(year===null)continue;
    if(!date(year)||year<previous||year<owner.born||year>(owner.died??w.year)||year>(c.ended??w.year))
     throw Error('Повреждена хронология хозяев питомца');
    previous=year;
   }
  }
  if(c.foodGift!==undefined){
   const g=c.foodGift,donor=g&&w.people.get(g.donor);
   if(!donor||c.status!=='home'||g.year!==w.year||g.year<c.joined||donor.born+18>g.year||(donor.died??w.year)<g.year)throw Error('Повреждены сведения о запасе корма');
  }
  ids.add(c.id);w.nextId=Math.max(w.nextId,c.id+1);
 }
 sync(p);
}
