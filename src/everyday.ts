import {haircuts} from './portrait';
import type {World,Person,StatName} from './types';
import {clamp,fmtMoney} from './core';
import {addRel,getRel} from './model';
import {related} from './family';
import {noteLife} from './life';
import {ownedAssets,marketable,transferAsset} from './assets';
import {PROPERTY_BY_ID} from './data';

export interface EverydayState {year:number;used:string[];hair?:string;clothes?:string;tattoo?:string}
type Effects=Partial<Record<StatName|'mood'|'energy'|'hunger',number>>;
type Activity={name:string;icon:string;group:string;age:number;from?:number;to?:number;supernatural?:boolean;cost:number;energy:number;effects:Effects;style?:'hair'|'clothes'|'tattoo'};
export const everyday:Record<string,Activity>={
 read:{name:'Почитать книгу',icon:'📖',group:'Досуг',age:6,cost:0,energy:5,effects:{intelligence:3,mood:3}},
 theatre:{name:'Посетить представление',icon:'🎭',group:'Досуг',age:6,cost:80,energy:5,effects:{mood:9,stability:2}},
 cinema:{name:'Сходить в кино',icon:'🍿',group:'Досуг',age:6,from:1900,cost:60,energy:4,effects:{mood:10}},
 games:{name:'Поиграть в видеоигры',icon:'🎮',group:'Досуг',age:7,from:1980,cost:30,energy:4,effects:{mood:8,agility:2}},
 natureWalk:{name:'Спокойная прогулка',icon:'🌳',group:'Досуг',age:6,cost:0,energy:4,effects:{mood:5,stability:3}},
 healthyMeal:{name:'Сбалансированное питание',icon:'🥗',group:'Самочувствие',age:6,cost:40,energy:0,effects:{hunger:-20,health:3,mood:3}},
 gentleExercise:{name:'Лёгкая разминка',icon:'🤸',group:'Самочувствие',age:6,cost:0,energy:7,effects:{health:2,endurance:3,mood:2}},
 gym:{name:'Спортзал',icon:'🏋️',group:'Самочувствие',age:14,from:1900,cost:120,energy:12,effects:{strength:4,endurance:3}},
 calm:{name:'Дыхательная пауза',icon:'🌿',group:'Самочувствие',age:6,cost:0,energy:0,effects:{stability:4,selfControl:3,mood:3}},
 nap:{name:'Вздремнуть',icon:'🛏️',group:'Самочувствие',age:1,cost:0,energy:0,effects:{energy:15,mood:2}},
 haircut:{name:'Сменить причёску',icon:'✂️',group:'Внешность',age:6,cost:50,energy:2,effects:{beauty:3,mood:4},style:'hair'},
 outfit:{name:'Обновить одежду',icon:'👕',group:'Внешность',age:6,cost:100,energy:2,effects:{beauty:2,mood:4},style:'clothes'},
 tattoo:{name:'Сделать татуировку',icon:'🖋️',group:'Внешность',age:18,cost:200,energy:3,effects:{mood:5,beauty:1},style:'tattoo'},
 dream:{name:'Исследовать сон',icon:'🌙',group:'Тайная жизнь',age:6,cost:0,energy:3,effects:{stability:3,mood:3}},
 astralCalm:{name:'Медитация сущности',icon:'🔮',group:'Тайная жизнь',age:12,supernatural:true,cost:0,energy:10,effects:{magic:3,selfControl:4}},
 conceal:{name:'Потренировать маскировку',icon:'🪞',group:'Тайная жизнь',age:12,supernatural:true,cost:0,energy:8,effects:{suspicion:-8,selfControl:3}},
};
export function styleOptions(w:World,style:Activity['style'],person=w.people.get(w.playerId??-1)){
 if(style==='hair')return haircuts(person?.gender??'f');
 if(style==='clothes')return w.year<1700?['Льняная одежда','Дорожный плащ','Праздничное одеяние']:w.year<1900?['Повседневный костюм','Наряд для бала','Пальто']:w.year<2100?['Повседневный стиль','Элегантный стиль','Спортивный стиль']:['Умная ткань','Классический костюм','Светящийся наряд'];
 return ['Растительный узор','Лунный символ','Семейный знак','Геометрический орнамент'];
}
const own=(o:object,id:string)=>Object.prototype.hasOwnProperty.call(o,id);
const blocked=(w:World,p:Person)=>p.died!=null||!!w.pending||(p.jailedUntil??0)>w.year;
const used=(w:World,p:Person,k:string)=>p.everyday?.year===w.year&&p.everyday.used.includes(k);
const full=(w:World,p:Person)=>p.everyday?.year===w.year&&p.everyday.used.length>=48;
function mark(w:World,p:Person,k:string){const s=p.everyday??={year:w.year,used:[]};if(s.year!==w.year){s.year=w.year;s.used=[];}s.used.push(k);return s;}
function memory(p:Person,text:string){p.memories.push(text);if(p.memories.length>36)p.memories.splice(0,p.memories.length-36);}
function effects(p:Person,changes:Effects){for(const [k,v] of Object.entries(changes)){if(k==='mood'||k==='energy'||k==='hunger')p.needs[k]=clamp(p.needs[k]+v);else p.stats[k as StatName]=clamp(p.stats[k as StatName]+v);}}
export function activityGate(w:World,p:Person,id:string){
 const d=own(everyday,id)?everyday[id]:undefined;if(!d)return 'Нет занятия';
 if(blocked(w,p))return 'Сейчас недоступно';
 if(w.year-p.born<d.age)return 'С '+d.age+' лет';
 if((d.from??-Infinity)>w.year||(d.to??Infinity)<w.year)return 'Нет в эту эпоху';
 if(d.supernatural&&p.race==='human')return 'Только сверхъестественные существа';
 if(used(w,p,id)||full(w,p))return 'Уже выполнено или лимит года';
 if(p.money<d.cost)return 'Нужно '+fmtMoney(d.cost);
 if(p.needs.energy<d.energy)return 'Нужно '+d.energy+' энергии';
 return '';
}
export function activity(w:World,p:Person,id:string,choice?:string){
 const gate=activityGate(w,p,id);if(gate)return gate;
 const d=everyday[id];if(d.style&&!styleOptions(w,d.style,p).includes(choice??''))return 'Выбери доступный вариант';
 const state=mark(w,p,id);p.money-=d.cost;p.needs.energy-=d.energy;effects(p,d.effects);
 if(d.style)state[d.style]=choice;
 const text=d.name+(choice?' · '+choice:'')+'.';if(d.style||id==='dream'||id==='astralCalm')memory(p,w.year+' · '+text);
 return noteLife(w,p,text);
}

type Social={name:string;age:number;cost:number;energy:number;family?:boolean;trust?:number;patch:Partial<Record<'trust'|'affection'|'respect'|'grudge'|'loyalty',number>>;mood:number};
export const social:Record<string,Social>={
 birthday:{name:'Отметить день рождения',age:3,cost:80,energy:5,family:true,patch:{trust:5,affection:9,loyalty:3},mood:6},
 dinner:{name:'Семейный ужин',age:3,cost:60,energy:5,family:true,patch:{trust:6,affection:6},mood:5},
 hug:{name:'Обнять',age:1,cost:0,energy:1,trust:30,patch:{affection:5,trust:3},mood:4},
 compliment:{name:'Сделать комплимент',age:3,cost:0,energy:1,patch:{affection:4,respect:3},mood:2},
 smallGift:{name:'Подарить небольшой подарок',age:6,cost:100,energy:1,patch:{affection:6,trust:3},mood:3},
 argue:{name:'Поспорить',age:6,cost:0,energy:4,patch:{affection:-5,trust:-5,grudge:8},mood:-3},
 apologize:{name:'Извиниться',age:4,cost:0,energy:2,patch:{grudge:-10,trust:5},mood:3},
};
export function socialGate(w:World,p:Person,q:Person,id:string){
 const d=own(social,id)?social[id]:undefined;if(!d)return 'Нет действия';
 if(blocked(w,p)||q.died!=null||p.id===q.id||p.location!==q.location||(q.jailedUntil??0)>w.year)return 'Нужна личная встреча в одном регионе';
 if(w.year-p.born<d.age)return 'С '+d.age+' лет';
 const a=getRel(p,q.id),b=getRel(q,p.id);if(!a?.met||!b?.met)return 'Сначала познакомься';
 if(d.family&&!related(w,p,q))return 'Только родственники';
 if(d.trust!==undefined&&(b.trust<d.trust||b.grudge>60))return 'Нужно доверие и согласие близкого';
 if(id==='apologize'&&a.grudge<=0&&b.grudge<=0)return 'Нет обиды';
 if(used(w,p,id+':'+q.id)||full(w,p))return 'Лимит года';
 if(p.money<d.cost||p.needs.energy<d.energy)return 'Не хватает денег или энергии';
 return '';
}
export function socialAction(w:World,p:Person,q:Person,id:string){
 const gate=socialGate(w,p,q,id);if(gate)return gate;
 const d=social[id];mark(w,p,id+':'+q.id);p.money-=d.cost;p.needs.energy-=d.energy;
 addRel(p,q,w.year,d.patch);addRel(q,p,w.year,d.patch);p.needs.mood=clamp(p.needs.mood+d.mood);q.needs.mood=clamp(q.needs.mood+d.mood);
 const text=d.name+' · '+q.name+' '+q.surname+'.';
 memory(p,w.year+' · '+text);memory(q,w.year+' · '+d.name+' · '+p.name+' '+p.surname+'.');
 noteLife(w,q,d.name+' · '+p.name+' '+p.surname+'.');return noteLife(w,p,text);
}
export function giftGate(w:World,p:Person,q:Person,id:number){
 if(blocked(w,p)||p.id===q.id||q.died!=null||q.location!==p.location||(q.jailedUntil??0)>w.year||w.year-p.born<12)return 'Подарок доступен с 12 лет при личной встрече';
 if(!getRel(p,q.id)?.met||!getRel(q,p.id)?.met||!related(w,p,q))return 'Нужен знакомый родственник';
 if(full(w,p)||used(w,p,'assetGift:'+id))return 'Лимит года';
 const a=ownedAssets(w,p).find(a=>a.id===id);if(!a||a.listing||!marketable(a)||a.madeYear>w.year)return 'Вещь недоступна';
 const d=PROPERTY_BY_ID.get(a.catalogId)!;if(d.region!=='__global__'&&d.region!==p.location)return 'Вещь находится в другом регионе';
 return '';
}
export function giftAsset(w:World,p:Person,q:Person,id:number){
 const gate=giftGate(w,p,q,id);if(gate)return gate;
 const a=ownedAssets(w,p).find(a=>a.id===id)!;const name=PROPERTY_BY_ID.get(a.catalogId)!.name;
 (a.trades??=[]).push({year:w.year,region:p.location,mode:'gift',from:p.id,to:q.id,price:0});transferAsset(w,p,q,a,0);mark(w,p,'assetGift:'+id);
 addRel(p,q,w.year,{affection:7,trust:4});addRel(q,p,w.year,{affection:7,trust:4});
 noteLife(w,q,'Получен подарок · '+name+' №'+id+' от '+p.name+'.');
 memory(q,w.year+' · Подарок от '+p.name+' '+p.surname+': '+name);
 return noteLife(w,p,'Подарено · '+name+' №'+id+' → '+q.name+'.');
}
export function renameAsset(w:World,p:Person,id:number,name:string){
 const a=ownedAssets(w,p).find(a=>a.id===id),n=name.trim();
 if(blocked(w,p)||w.year-p.born<6||!a||a.listing||a.madeYear>w.year||!n||n.length>40||full(w,p)||used(w,p,'rename:'+id))return 'Переименование недоступно (до 40 символов, раз в год)';
 a.nickname=n;mark(w,p,'rename:'+id);return noteLife(w,p,'Новое имя вещи · '+n+'.');
}
export function validateEveryday(p:Person,year:number){
 const e=p.everyday;if(e===undefined)return;
 if(!e||!Number.isSafeInteger(e.year)||e.year>year||e.year<p.born||!Array.isArray(e.used)||e.used.length>48||new Set(e.used).size!==e.used.length||e.used.some(k=>typeof k!=='string'||k.length>80||!own(everyday,k)&&!/^((birthday|dinner|hug|compliment|smallGift|argue|apologize|assetGift|rename):[1-9][0-9]*)$/.test(k))||[e.hair,e.clothes,e.tattoo].some(s=>s!==undefined&&(typeof s!=='string'||s.length>60)))throw Error('Повреждены сведения о повседневной жизни');
}
