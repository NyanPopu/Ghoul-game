import type {World,Person,GameEvent} from './types';
import {clamp} from './core';
import {market} from './markets';

export function pursuit(w:World,p:Person,resume?:string):GameEvent|null{
 if(p.race==='human'||w.year-p.born<14||p.died!=null||resume&&resume!=='hunter_notice')return null;
 const {r,owner}=market(w,p.location);
 const key='hunt_end_'+p.id;
 if(!r||(!resume&&(Number(w.flags[key]??0)>w.year||w.flags.hunters_after!==w.year&&p.stats.suspicion<(owner?.key==='hunters'?60:85))))return null;
 const host=owner&&p.factionId!=null&&(p.factionId===owner.id||owner.allies?.includes(p.factionId));
 const haven=p.nature?.haven?.includes(r.id)||p.nature?.ward&&p.nature.ward>=w.year;
 const chance=clamp(35+p.stats.agility*.5+p.stats.selfControl*.25-r.danger*.35,10,95);
 const settle=(years:number,amount:number,text:string)=>{
  w.flags[key]=w.year+years;p.stats.suspicion=clamp(p.stats.suspicion-amount);
  w.history.push({year:w.year,type:'Охота',title:r.name+' · дело Ордена',text,people:[p.id]});
  return [text];
 };
 return {id:'hunter_notice',title:'Печать на двери',text:()=>r.name+'. Утром на двери появилась серебряная печать. Орден ищет свидетелей твоих ночных встреч. У тебя есть время до заката.',
 options:[
  {label:'Уйти через старые тоннели',hint:'Шанс '+Math.round(chance)+'% · зависят от ловкости, контроля и опасности региона',apply:(_,rng)=>{
   if(rng.chance(chance/100))return settle(4,38,'Погоня потеряла след. Подозрения −38.');
   p.stats.health=clamp(p.stats.health-12,1,100);return settle(2,8,'Выход охраняли. Здоровье −12, подозрения −8.');
  }},
  {label:'Потребовать открытого слушания',hint:'Нужны репутация среди людей 55 или влияние 45',apply:()=>{
   if(p.rep.people>=55||p.stats.influence>=45){p.rep.politics=clamp(p.rep.politics+10);return settle(6,50,'Жители выступили в твою защиту. Подозрения −50, политический вес +10.');}
   p.stats.reputation=clamp(p.stats.reputation-8);return settle(2,5,'Совет отклонил просьбу. Репутация −8, подозрения −5.');
  }},
  {label:'Попросить убежище у союзников',when:()=>!!host,hint:'Подозрения −45 · влияние −5',apply:()=>{
   p.stats.influence=clamp(p.stats.influence-5);return settle(5,45,'Местная фракция дала тебе убежище. Влияние −5, подозрения −45.');
  }},
  {label:'Скрыться под защитой магии',when:()=>!!haven,hint:'Подозрения −55',apply:()=>settle(5,55,'Защитные чары скрыли след. Подозрения −55.')},
  {label:'Нанять защитника',when:()=>p.money>=2500,hint:'−$2 500 · подозрения −30',apply:()=>{p.money-=2500;return settle(3,30,'Защитник добился отсрочки. Подозрения −30.');}}
 ]};
}
