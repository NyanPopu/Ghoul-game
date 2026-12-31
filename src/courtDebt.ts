import { clamp, fmtMoney } from './core';
import { noteLife } from './life';
import type { Person, World } from './types';

const courtName = 'Двор Бездны';
type Action = 'pay'|'defer';

function court(world:World) {
  return [...world.factions.values()].find(group=>group.key==='infernal');
}

function quote(world:World, person:Person, index:number, action:Action):{blocked:string;amount:number}{
  const debt=person.nature?.duties?.[index];
  const denied=(blocked:string)=>({blocked,amount:0});
  if(!debt || debt.party!==courtName || !court(world))return denied('Договор сейчас недоступен');
  if(person.died!=null || world.pending || (person.jailedUntil??0)>world.year)return denied('Сейчас недоступно');
  if(debt.due<=world.year)return denied('Срок подошёл. Договор обработает годовой цикл');
  if(action==='defer'){
    if(debt.deferred)return denied('Отсрочка уже использована');
    if(person.location!=='underground')return denied('Для отсрочки нужно явиться в Подземное королевство');
  }
  const amount=action==='pay'?debt.price:Math.max(200,Math.ceil(debt.price/10));
  return person.money<amount?denied('Нужно '+fmtMoney(amount)):{blocked:'',amount};
}

export function settleCourtDebt(world:World, person:Person, index:number, action:Action):string{
  if(!Number.isInteger(index)||index<0 || (action!=='pay'&&action!=='defer'))return 'Неизвестный договор';
  const terms=quote(world,person,index,action);
  if(terms.blocked)return terms.blocked;
  const debt=person.nature!.duties![index];
  const receiver=court(world)!;
  person.money-=terms.amount;
  receiver.treasury=(receiver.treasury??2000)+terms.amount;
  let result:string;
  if(action==='pay'){
    person.nature!.duties!.splice(index,1);
    if(person.race==='demon')person.gauges.authority=clamp(person.gauges.authority+4);
    else person.stats.reputation=clamp(person.stats.reputation+2);
    result='Договор Двора Бездны погашен досрочно · '+fmtMoney(terms.amount)+'.';
  } else {
    debt.due+=2;
    debt.deferred=true;
    result='Двор Бездны перенёс выплату на '+debt.due+' г. · сбор '+fmtMoney(terms.amount)+'.';
  }
  return noteLife(world,person,result);
}

export function courtDebtPanel(world:World, person:Person, esc:(value:string)=>string):string{
  const rows=(person.nature?.duties??[]).map((debt,index)=>{
    if(debt.party!==courtName)return '';
    const button=(action:Action,label:string)=>{
      const terms=quote(world,person,index,action);
      return '<button data-court-debt="'+action+'" data-debt-index="'+index+'"'+(terms.blocked?' disabled':'')+'>'+
        esc(label)+'</button>'+(terms.blocked?'<div>'+esc(terms.blocked)+'</div>':'');
    };
    return '<div class="mini"><b>До '+debt.due+' г. · '+fmtMoney(debt.price)+'</b>'+
      button('pay','Выплатить досрочно')+
      button('defer','Перенести на два года · '+fmtMoney(Math.max(200,Math.ceil(debt.price/10))))+'</div>';
  }).join('');
  return rows?'<details id="court-debt" class="box"><summary>Обязательства перед Двором Бездны</summary>'+rows+'</details>':'';
}
