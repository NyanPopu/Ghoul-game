import type {World,Person} from './types';
import {clamp,fmtMoney,type Rng} from './core';
import {noteLife} from './life';
export type Case={id:number;year:number;region:string;charge:'organized'|'theft'|'suspicion'|'legacy';evidence:number;outcome:'open'|'cleared'|'fine'|'custody';resolved?:number;fine?:number;until?:number;release?:number;defense?:'accept'|'contest'|'counsel'|'automatic'};
export const charges={organized:'Расследование преступной деятельности',theft:'Обвинение в краже',suspicion:'Подозрение в нарушении Завесы',legacy:'Приговор по прежнему делу'};
export function currentCase(p:Person){return p.justice?.find(c=>c.outcome==='open');}
export function hasRecentConviction(w:World,p:Person){return p.justice?.some(c=>c.resolved!==undefined&&w.year-c.resolved<5&&(c.outcome==='fine'||c.outcome==='custody'))??false;}
function newCase(w:World,p:Person,charge:Case['charge'],evidence:number):Case{
 const c:Case={id:w.nextId++,year:w.year,region:p.location,charge,evidence:clamp(evidence),outcome:'open'};
 (p.justice??=[]).push(c);return c;
}
function history(w:World,p:Person,text:string){w.history.push({year:w.year,type:'Правосудие',title:p.name+' '+p.surname,text,people:[p.id]});}
export function openCase(w:World,p:Person,charge:Case['charge'],evidence:number){
 if(p.died!=null||currentCase(p)||(p.jailedUntil??0)>w.year)return false;
 const c=newCase(w,p,charge,evidence);
 noteLife(w,p,charges[charge]+' · дело №'+c.id+'. Суд ждёт твоего решения.');
 history(w,p,'Открыто дело №'+c.id+' · '+charges[charge]);return true;
}
export function registerSentence(w:World,p:Person,years:number,charge:Case['charge']='suspicion'){
 const c=newCase(w,p,charge,100);c.outcome='custody';c.resolved=w.year;c.until=w.year+years;c.defense='automatic';return c;
}
export function court(w:World,p:Person,rng:Rng,defense:Case['defense']){
 const c=currentCase(p);if(!c||p.died!=null||(p.jailedUntil??0)>w.year)return 'Нет открытого дела';
 if(defense!=='automatic'&&w.pending)return 'Сначала закончи текущее событие';
 if(defense==='counsel'&&p.money<1500)return 'Защитник стоит $1 500';
 if(defense==='counsel')p.money-=1500;
 const chance=clamp(c.evidence-(defense==='counsel'?28:defense==='contest'?p.stats.intelligence*.25:0)+(defense==='accept'?20:0),5,95)/100;
 const guilty=defense==='accept'||rng.chance(chance);
 c.resolved=w.year;c.defense=defense;
 let msg:string;
 if(!guilty){c.outcome='cleared';p.stats.suspicion=clamp(p.stats.suspicion-12);p.needs.mood=clamp(p.needs.mood+7);msg='Дело №'+c.id+' · оправдание.';}
 else{
  const price=defense==='accept'?900:1800;
  if(c.evidence<78&&p.money>=price){p.money-=price;c.outcome='fine';c.fine=price;msg='Дело №'+c.id+' · штраф '+fmtMoney(price)+'.';}
  else{
   const term=c.evidence>=85&&defense!=='accept'?2:1;
   c.outcome='custody';c.until=w.year+term;p.jailedUntil=c.until;p.job=null;p.careerLevel=0;if(p.life)delete p.life.work;
   p.needs.mood=clamp(p.needs.mood-20);w.flags.ever_jailed=true;msg='Дело №'+c.id+' · заключение на '+term+' г.';
  }
  p.stats.reputation=clamp(p.stats.reputation-8);p.stats.suspicion=clamp(p.stats.suspicion-15);p.rep.criminal=clamp(p.rep.criminal+5);
 }
 history(w,p,msg);return noteLife(w,p,msg);
}
export function tickJustice(w:World,p:Person,rng:Rng){
 if(p.justice?.length){
  for(const c of p.justice)if(c.outcome==='custody'&&c.release===undefined&&(p.jailedUntil==null||p.jailedUntil<=w.year))c.release=w.year;
 }
 const c=currentCase(p);
 if(c&&c.year<w.year&&(p.jailedUntil==null||p.jailedUntil<=w.year))court(w,p,rng,'automatic');
}
export function migrateJustice(w:World,p:Person){
 if(!p.justice?.length&&p.died==null&&(p.jailedUntil??0)>w.year){
  registerSentence(w,p,p.jailedUntil!-w.year,'legacy');
 }
}
export function validateJustice(w:World,p:Person,ids:Set<number>){
 if(p.justice===undefined){migrateJustice(w,p);return;}
 if(!Array.isArray(p.justice)||p.justice.filter(c=>c?.outcome==='open').length>1)throw Error('Повреждены судебные дела');
 const date=(n:unknown)=>typeof n==='number'&&Number.isInteger(n)&&n>=p.born&&n<=w.year;
 for(const c of p.justice){
  if(!c||!Number.isSafeInteger(c.id)||c.id<1||ids.has(c.id)||!date(c.year)||!w.regions.some(r=>r.id===c.region)||!Object.prototype.hasOwnProperty.call(charges,c.charge)||
  !Number.isFinite(c.evidence)||c.evidence<0||c.evidence>100||!['open','cleared','fine','custody'].includes(c.outcome)||
  (c.outcome==='open'?c.resolved!==undefined:!date(c.resolved)||c.resolved!<c.year)||c.outcome==='fine'&&(!Number.isInteger(c.fine)||c.fine!<=0)||
  c.outcome==='custody'&&(!Number.isInteger(c.until)||c.until!<=c.year)||c.release!==undefined&&(!date(c.release)||c.release<c.year)||
  c.defense!==undefined&&!['accept','contest','counsel','automatic'].includes(c.defense))throw Error('Повреждены судебные дела');
  ids.add(c.id);w.nextId=Math.max(w.nextId,c.id+1);
 }
}
