import {related} from './family';
import {SCHOOLS,eraOfYear} from './data';
import {careCatalog,stockPetFood,fundVet,vetPrice,petNote} from './companions';
import { clamp, hashStr, makeRng, type Rng } from './core';
import { noteLife } from './life';
import { addRel, getRel } from './model';
import type { Person, World } from './types';

export const FAMILY_EVENT = 'Семейная встреча';

function closeFamily(world: World, person: Person): Set<number> {
  const siblings = person.parents.flatMap(id => world.people.get(id)?.children ?? []);
  return new Set([...person.parents, ...person.children, ...person.spouseIds, ...siblings]);
}

function available(world: World, person: Person): boolean {
  return person.died == null && (person.jailedUntil ?? 0) <= world.year && person.born <= world.year;
}

interface Meeting {
  title: string;
  trust: number;
  affection: number;
  mood: number;
  cost: number;
}

function chooseMeeting(world: World, host: Person, guest: Person): Meeting {
  if (guest.mind?.crisis && world.year-host.born>=18) {
    const title=host.location===guest.location?'Близкий остался рядом':
      world.year<1900?'Письмо поддержки':world.year<2000?'Звонок поддержки':'Разговор по видеосвязи';
    return {title,trust:5,affection:4,mood:7,cost:0};
  }
  if (host.location !== guest.location) {
    const title = world.year < 1900 ? 'Письмо издалека' : world.year < 2000 ? 'Звонок издалека' : 'Семейный видеозвонок';
    return { title, trust: 1, affection: 2, mood: 2, cost: 0 };
  }
  if (guest.needs.mood < 35) return { title: 'Поддержка близкого', trust: 4, affection: 3, mood: 6, cost: 0 };
  const age = world.year - guest.born;
  if (age >= 10 && age % 10 === 0 && host.money >= 60) {
    return { title: 'Семейный юбилей', trust: 2, affection: 5, mood: 6, cost: 60 };
  }
  if (host.money >= 30) return { title: 'Домашний ужин', trust: 2, affection: 4, mood: 4, cost: 30 };
  return { title: 'Семейная прогулка', trust: 1, affection: 3, mood: 3, cost: 0 };
}

export type MoveHelp='walk'|'school';
export function helpOffer(w:World,p:Person,c:Person,kind:MoveHelp){
 const m=c.childMove;
 if(!m||m.year!==w.year||m.parent!==p.id||!p.children.includes(c.id)||c.died!=null||m.help||
    (kind!=='walk'&&kind!=='school'))return;
 const school=kind==='school',cost=school?Math.round(70*eraOfYear(w.year).tech):0,energy=school?4:8;
 const reason=w.pending||!available(w,p)||!available(w,c)||p.id!==w.playerId?'Сейчас недоступно':
   c.location!==p.location||c.location!==m.region?'Нужно находиться вместе в новом регионе':
   school&&w.year-c.born<5?'Подготовка с 5 лет':p.money<cost?'Не хватает денег':
   p.needs.energy<energy?'Не хватает энергии':'';
 return {cost,energy,reason,key:[p.id,c.id,w.year,kind].join('_')};
}
export function helpMove(w:World,p:Person,key:string){
 const [,id,,kind]=key.split('_');
 const child=w.people.get(Number(id));
 const offer=child&&helpOffer(w,p,child,kind as MoveHelp);
 if(!child||!offer||key!==offer.key||offer.reason)return offer?.reason||'Предложение устарело';
 p.money-=offer.cost;p.needs.energy-=offer.energy;
 child.childMove!.help=kind as MoveHelp;
 const text=(kind==='walk'?'Прогулка по новому району':'Подготовка к школе')+' · '+p.name+' и '+child.name;
 noteLife(w,child,text);noteLife(w,p,text);
 return text;
}
export const SETTLING='Первый год после переезда';
export function validateMove(w:World,c:Person){
 const m=c.childMove;
 if(m===undefined)return;
 const p=m&&w.people.get(m.parent);
 if(!m||m.year!==w.year||m.year<c.born||m.year-c.born>=18||!p||p===c||
  !c.parents.includes(p.id)||!p.children.includes(c.id)||p.transferYear!==m.year||
  (m.help!==undefined&&m.help!=='walk'&&m.help!=='school')||
  (m.help==='school'&&m.year-c.born<5)||!w.regions.some(r=>r.id===m.region))throw Error('Неверные данные семейного переезда');
}
function schoolMeeting(w:World,c:Person){
 const age=w.year-c.born;
 if(!c.school||age<6||age>=18||!available(w,c))return '';
 let peer:Person|undefined;
 for(const n of w.people.values()){
  if(n.location!==c.location||n.school!==c.school||!available(w,n)||
    w.year-n.born<6||w.year-n.born>=18||Math.abs(c.born-n.born)>2||
    getRel(c,n.id)?.met||getRel(n,c.id)?.met||related(w,c,n))continue;
  if(!peer||Math.abs(c.born-n.born)<Math.abs(c.born-peer.born)||
     (Math.abs(c.born-n.born)===Math.abs(c.born-peer.born)&&n.id<peer.id))peer=n;
 }
 if(!peer)return '';
 for(const [a,b] of [[c,peer],[peer,c]]){
  addRel(a,b,w.year,{trust:4,affection:3});
 }
 noteLife(w,peer,'Знакомство на перемене · '+c.name+' '+c.surname);
 return 'Новое знакомство на перемене · '+peer.name+' '+peer.surname+'.';
}
function settleChildren(w:World){
 for(const child of w.people.values()){
  const m=child.childMove;
  if(!m||m.year>=w.year)continue;
  delete child.childMove;
  if(child.died!=null||w.year!==m.year+1)continue;
  const parent=w.people.get(m.parent);
  if(!parent)continue;
  const together=parent.died==null&&parent.location===child.location;
  const moved=child.location!==m.region;
  const aid=parent.housedYear===m.year?'Служебное жильё помогло обустроиться.':
   parent.grantYear===m.year?'Пособия хватило на первые покупки.':'';
  const adjustment=moved?-3:child.school?3:1;
  const help=m.help==='walk'?'После общей прогулки район кажется роднее.':
    m.help==='school'?'Совместные занятия помогли разобраться в новых темах.':'';
  if(m.help==='school')child.stats.intelligence=clamp(child.stats.intelligence+3);
  const mood=(m.help==='walk'?5:m.help==='school'?2:0)+adjustment+(together?3:parent.died!=null?-7:-5)+(aid?3:0);
  child.needs.mood=clamp(child.needs.mood+mood);
  if(together){
   const trust=(aid?5:3)+(m.help==='walk'?2:0);
   for(const [a,b] of [[child,parent],[parent,child]]){
    const rel=getRel(a,b.id);
    if(rel?.met)rel.trust=clamp(rel.trust+trust);
   }
  }
  const meeting=moved?'':schoolMeeting(w,child);
  const place=meeting||(moved?'Снова пришлось привыкать к другому месту.':
    child.school?'В школе появились знакомые лица.':'Знакомые тропинки теперь ведут домой.');
  const bond=parent.died!=null?'После утраты особенно не хватает родного голоса.':
    together?'Вместе с родителем освоиться легче.':'Разлука с родителем даётся тяжело.';
  const text=[child.name+' '+child.surname+' · '+SETTLING+'.',place,bond,aid,help].filter(Boolean).join(' ');
  noteLife(w,child,text);
  if(parent.died==null)noteLife(w,parent,text);
  w.history.push({year:w.year,type:SETTLING,title:SETTLING+' · '+child.name,text,people:[child.id,parent.id]});
 }
}
export function validatePair(w:World,p:Person){
 const m=p.life?.pair;
 if(m===undefined)return;
 const q=m&&w.people.get(m.peer),back=q?.life?.pair;
 if(!m||!q||q===p||!back||back.peer!==p.id||m.year!==w.year||back.year!==w.year||
    back.school!==m.school||!SCHOOLS.some(s=>s.id===m.school)||
    w.year-Math.max(p.born,q.born)<6||Math.abs(p.born-q.born)>3)
  throw Error('Повреждены сведения о совместной учёбе');
}
function followStudy(w:World){
 for(const p of w.people.values()){
  const m=p.life?.pair;
  if(!m||m.year>=w.year)continue;
  const q=w.people.get(m.peer);
  delete p.life!.pair;
  if(!q||q.life?.pair?.peer!==p.id)continue;
  delete q.life.pair;
  if(m.year+1!==w.year||!available(w,p)||!available(w,q))continue;
  const a=getRel(p,q.id),b=getRel(q,p.id);
  if(!a?.met||!b?.met||[a,b].some(r=>r.type==='enemy'||r.grudge>70))continue;
  const apart=p.location!==q.location;
  const split=p.school!==m.school||q.school!==m.school;
  const story=apart?'Письмо из другого города напомнило о наших занятиях.':
    split?'Пути разошлись, но мы всё ещё встречаемся и делимся новостями.':
    'Мы показали классу, как решили трудную задачу вместе.';
  for(const [person,peer] of [[p,q],[q,p]]){
   addRel(person,peer,w.year,{trust:apart?2:split?3:5,affection:apart?4:split?5:6});
   person.needs.mood=clamp(person.needs.mood+(apart?2:4));
  }
  const friends=[a,b].every(r=>['acquaintance','stranger','friend'].includes(r.type)&&r.trust>=40&&r.affection>=65)&&
   (a.type!=='friend'||b.type!=='friend')&&!related(w,p,q);
  if(friends)a.type=b.type='friend';
  const text='Год спустя · '+p.name+' и '+q.name+'. '+story+(friends?' Теперь мы друзья!':'');
  noteLife(w,p,text);noteLife(w,q,text);
  w.history.push({year:w.year,type:'Учёба',title:'Год после совместного занятия',text,people:[p.id,q.id]});
 }
}
// A lesson is resolved once, even if its teacher has since died or the shop closed.
function followBusinessLessons(w:World){
 for(const teacher of w.people.values()){
  const lesson=teacher.businessPupil;
  if(!lesson||teacher.businessLessonYear===w.year)continue;
  delete teacher.businessPupil;
  const pupil=w.people.get(lesson.id);
  if(!pupil||pupil.died!=null||teacher.businessLessonYear!==w.year-1)continue;
  const inherited=pupil.ventures?.some(v=>v.detail?.id===lesson.shop&&v.detail.owners.includes(teacher.id));
  const together=teacher.died==null&&pupil.employment?.ownerId===teacher.id&&pupil.employment.enterpriseId===lesson.shop;
  const story=inherited?'Теперь семейное дело в руках ученика. В старой книге заказов остались пометки наставника.':
   teacher.died!=null?'Записи с семейного урока сохранили память о наставнике.':
   together?'Спустя год ученик самостоятельно сверяет заказы в семейном деле.':
   'Работа в семейном деле закончилась, но полученная квалификация осталась.';
  const text='Ученик №'+pupil.id+' · наставник №'+teacher.id+' · предприятие №'+lesson.shop+'. '+story;
  pupil.needs.mood=clamp(pupil.needs.mood+(inherited?5:together?4:2));
  if(together){
   const a=getRel(teacher,pupil.id),b=getRel(pupil,teacher.id);
   if(a?.met&&b?.met){
    a.respect=clamp(a.respect+4);b.respect=clamp(b.respect+4);
   }
  }
  noteLife(w,pupil,text);
  if(teacher.died==null)noteLife(w,teacher,text);
  w.history.push({year:w.year,type:'Семья',title:'Год после семейного урока',
   lesson:{shop:lesson.shop,year:w.year-1,phase:inherited?'inherited':teacher.died!=null?'memory':together?'team':'left'},text,people:[teacher.id,pupil.id]});
 }
}

export function tickFamilyEvents(
  world: World,
  living: readonly Person[],
  rng: Rng = makeRng(hashStr(world.seed + ':family:' + world.year)),
  onExpense?:(payerId:number,amount:number,kind?:'vet'|'food')=>void,
): string[] {
  if (world.flags.familyEventYear === world.year) return [];
  world.flags.familyEventYear = world.year;
  settleChildren(world);
  followStudy(world);
  followBusinessLessons(world);
  const occupied = new Set<number>();
  const playerNews: string[] = [];
  const player = world.playerId == null ? undefined : world.people.get(world.playerId);
  const closeToPlayer = player ? closeFamily(world, player) : new Set<number>();
  const hosts = living.filter(person => person.id !== world.playerId &&
    world.year - person.born >= 12 && available(world, person) && person.needs.energy >= 4);
  // Let the active character's family make the first offers, in a different order each year.
  const ordered = hosts.map(person => ({
    person,
    priority: rng.next() + (closeToPlayer.has(person.id) ? 0 : 1),
  })).sort((a, b) => a.priority - b.priority);
  for (const { person: host } of ordered) {
    if (occupied.size >= 16) break;
    if (occupied.has(host.id) || !rng.chance(closeToPlayer.has(host.id) ? 0.28 : 0.09)) continue;
    const guests: Person[] = [];
    for (const id of closeFamily(world, host)) {
      if (id === host.id || occupied.has(id)) continue;
      const guest = world.people.get(id);
      if (!guest || !available(world, guest) || world.year - guest.born < 3) continue;
      const outgoing = getRel(host, id);
      const incoming = getRel(guest, host.id);
      if (!outgoing?.met || !incoming?.met || outgoing.grudge > 55 || incoming.grudge > 55) continue;
      if (outgoing.trust < 15 || incoming.trust < 15) continue;
      guests.push(guest);
    }
    if (!guests.length) continue;
    const urgent=world.year-host.born>=18?guests.find(person=>person.mind?.crisis):undefined;
    const guest = urgent ?? guests.find(person => person.id === world.playerId) ?? rng.pick(guests);
    const canHelp = !urgent && host.location===guest.location && world.year-host.born>=18 &&
      host.race!=='ghost' && guest.race!=='ghost' && getRel(host,guest.id)!.trust>=35 && getRel(guest,host.id)!.trust>=35;
    const patient=canHelp?(guest.companions??[]).filter(c=>
      c.status==='home'&&c.health<=35&&c.vetYear!==world.year&&
      guest.money<vetPrice(c)&&host.money>=vetPrice(c)+500
    ).sort((a,b)=>a.health-b.health||a.id-b.id)[0]:undefined;
    const treated=patient&&fundVet(world,host,patient)?patient:undefined;
    if(treated)petNote(world,treated,host.name+' оплатил(а) ветеринара.');
    const pet = canHelp&&!treated ? guest.companions?.filter(c=>{
      const price=careCatalog[c.kind].food;
      return c.status==='home' && !c.foodGift && guest.money<price && host.money>=price+500;
    }).sort((a,b)=>b.hunger-a.hunger||a.id-b.id)[0] : undefined;
    const settling=canHelp&&!treated&&!pet?(guest.companions??[]).filter(c=>
      c.status==='home'&&c.arrival?.year===world.year-1&&c.arrival.region===guest.location
    ):[];
    for(const c of settling){
      c.bond=clamp(c.bond+8);
      petNote(world,c,'Помощь после переезда · '+host.name+' '+host.surname+'. Привязанность +8.');
    }
    const meeting:Meeting = treated ? {
      title:'Родственник оплатил ветеринара для питомца '+treated.name,
      cost:vetPrice(treated),trust:3,affection:3,mood:4
    } : pet ? {
      title:'Семья запасла корм для питомца '+pet.name+' на '+(world.year+1)+' г.',
      cost:careCatalog[pet.kind].food,trust:3,affection:3,mood:4
    } : settling.length ? {
      title:'Родственник помог питомцам освоиться · '+settling.map(c=>c.name).join(', '),
      cost:0,trust:3,affection:3,mood:4
    } : chooseMeeting(world, host, guest);
    if(pet)stockPetFood(world,pet,host);
    if(!treated)host.money -= meeting.cost;
    if(meeting.cost)onExpense?.(host.id,meeting.cost,treated?'vet':pet?'food':undefined);
    host.needs.energy -= 4;
    for (const [person, relative] of [[host, guest], [guest, host]]) {
      addRel(person, relative, world.year, { trust: meeting.trust, affection: meeting.affection });
      person.needs.mood = clamp(person.needs.mood + meeting.mood);
    }
    if(urgent)guest.stats.stability=clamp(guest.stats.stability+4);
    const message = meeting.title + ' · ' + host.name + ' ' + host.surname + ' и ' + guest.name + ' ' + guest.surname + '.';
    for (const person of [host, guest]) {
      noteLife(world, person, message);
      person.memories.push(world.year + ' · ' + message);
      if (person.memories.length > 36) person.memories.splice(0, person.memories.length - 36);
      occupied.add(person.id);
    }
    world.history.push({ year: world.year, type: FAMILY_EVENT, title: meeting.title, text: message, people: [host.id, guest.id],
      petAid:treated||pet?{pet:(treated||pet)!.id,kind:(treated||pet)!.kind,service:treated?'vet':'food',cost:meeting.cost,automatic:true}:undefined });
    if (guest.id === world.playerId) playerNews.push(message);
  }
  if (world.history.length > 4000) world.history.splice(0, 1500);
  return playerNews;
}
