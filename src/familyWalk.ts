import type {World,Person} from './types';
import {relatives} from './family';
import {fundVet,vetPrice,petNote,petAction,stockPetFood,careCatalog} from './companions';
import {getRel} from './model';
import {clamp} from './core';
import {noteLife} from './life';
import {esc} from './journal';

export function walkPartners(w:World,p:Person){
 if(p.died!=null||w.year-p.born<6||p.race==='ghost'||(p.jailedUntil??0)>w.year||w.pending)return [];
 return [...relatives(w,p).values()].map(k=>k.person).filter(q=>{
  if(q===p||q.died!=null||q.race==='ghost'||q.location!==p.location||w.year-q.born<6||
    Math.max(w.year-p.born,w.year-q.born)<18||(q.jailedUntil??0)>w.year||q.needs.energy<4)return false;
  const a=getRel(p,q.id),b=getRel(q,p.id);
  return a?.met&&b?.met&&a.trust>=25&&b.trust>=25;
 });
}
export function familyWalk(w:World,p:Person,key:string){
 const [id,guest]=key.split(':').map(Number);
 const c=p.companions?.find(pet=>pet.id===id&&pet.status==='home');
 if(!c||c.walkYear===w.year)return 'Прогулка недоступна';
 const q=walkPartners(w,p).find(r=>r.id===guest);
 if(!q)return 'Родственник сейчас не может присоединиться';
 const result=petAction(w,p,id,'walk');
 if(c.walkYear!==w.year)return result;
 q.needs.energy-=4;q.needs.mood=clamp(q.needs.mood+4);c.bond=clamp(c.bond+3);
 for(const rel of [getRel(p,q.id)!,getRel(q,p.id)!])rel.trust=clamp(rel.trust+4);
 const entry=c.history[c.history.length-1];
 entry.guest=q.id;entry.text='Семейная прогулка · '+p.name+' и '+q.name+' '+q.surname;
 noteLife(w,q,'Прогулка с питомцем '+c.name+' и '+p.name+'.');
 return noteLife(w,p,'На прогулке с нами был близкий человек · '+q.name+'. Доверие +4.');
}
export function guestOptions(people:Person[]){
 return people.map(q=>'<option value="'+q.id+'">'+esc(q.name+' '+q.surname)+' · №'+q.id+'</option>').join('');
}

export function foodRecipients(w:World,p:Person){
 if(w.pending||p.died!=null||w.year-p.born<18||p.race==='ghost'||(p.jailedUntil??0)>w.year)return [];
 return [...relatives(w,p).values()].flatMap(({person:q})=>{
  if(q===p||q.died!=null||q.race==='ghost'||q.location!==p.location||!getRel(p,q.id)?.met||!getRel(q,p.id)?.met)return [];
  return (q.companions??[]).filter(c=>c.status==='home').map(c=>({q,c,price:careCatalog[c.kind].food}));
 });
}
export function giveFood(w:World,p:Person,key:string){
 const found=foodRecipients(w,p).find(({q,c})=>key===q.id+':'+c.id);
 if(!found)return 'Сейчас передать корм нельзя';
 const {q,c,price}=found;
 if(c.foodGift)return 'Запас уже есть';
 if(p.money<price)return 'Недостаточно денег на корм';
 p.money-=price;
 stockPetFood(w,c,p);
 w.history.push({year:w.year,type:'Семья',title:'Корм для питомца',text:c.name,people:[p.id,q.id],
  petAid:{pet:c.id,kind:c.kind,service:'food',cost:price,automatic:false}});
 const relation=getRel(q,p.id)!;relation.trust=clamp(relation.trust+3);
 noteLife(w,q,p.name+' передаёт годовой запас корма для питомца '+c.name+'.');
 return noteLife(w,p,'Корм для питомца '+c.name+' передан. Доверие +3.');
}

export function vetRecipients(w:World,p:Person){
 const age=w.year-p.born;
 if(age<18)return [];
 return foodRecipients(w,p).filter(({q})=>(q.jailedUntil??0)<=w.year&&
  getRel(q,p.id)!.trust>=35&&getRel(p,q.id)!.trust>=35).map(({q,c})=>({
   q,c,price:vetPrice(c),key:[w.year,q.id,c.id].join('_')
  }));
}
export function giveVet(w:World,p:Person,key:string){
 const offer=vetRecipients(w,p).find(row=>row.key===key);
 if(!offer)return 'Помощь сейчас недоступна';
 const {q,c}=offer;
 if(c.health>=100)return 'Лечение пока не требуется';
 if(!fundVet(w,p,c))return 'Приём уже оплачен или не хватает денег';
 const message=p.name+' оплатил(а) ветеринара для питомца '+c.name+'.';
 w.history.push({year:w.year,type:'Семья',title:'Ветеринар для питомца',text:message,people:[p.id,q.id],
  petAid:{pet:c.id,kind:c.kind,service:'vet',cost:offer.price,automatic:false}});
 petNote(w,c,message);
 noteLife(w,q,message);
 getRel(q,p.id)!.trust=clamp(getRel(q,p.id)!.trust+3);
 return noteLife(w,p,'Оплачен приём для питомца '+c.name+'. Доверие +3.');
}
