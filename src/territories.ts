import {recordPolicy} from './packPledge';
import {armistice,peaceByOtherMeans} from './inkCourt';
import type {World,Person,Faction,Region} from './types';
import {clamp,makeRng} from './core';
import {market} from './markets';
import {REGIONS,local} from './data';
export function nextFaction(w:World){
 let n=1;for(const id of w.factions.keys())n=Math.max(n,id+1);return n;
}
export function leave(w:World,p:Person){
 const f=w.factions.get(p.factionId??-1);
 if(f){
  f.members=f.members.filter(id=>id!==p.id);
  if(f.leaderId===p.id){
    f.leaderId=f.members.find(id=>{const member=w.people.get(id);return member?.died===null&&w.year-member.born>=18;})??null;
    f.history.push(w.year+' · Смена руководства после ухода '+p.name);
  }
 }
 p.factionId=null;p.factionRank=0;p.packId=null;
}
export function join(w:World,p:Person,f:Faction){
 if(p.died!=null)return;
 if(p.factionId===f.id){if(!f.members.includes(p.id))f.members.push(p.id);return;}
 leave(w,p);
 if(!f.members.includes(p.id))f.members.push(p.id);
 p.factionId=f.id;if(f.key==='pack')p.packId=f.id;
 if(f.leaderId==null&&w.year-p.born>=18)f.leaderId=p.id;
}
function news(w:World,f:Faction,other:Faction,title:string,r?:Region){
 const text=f.name+' · '+other.name;
 w.history.push({year:w.year,type:'Территории',title,text,people:[f.leaderId,other.leaderId].filter((x):x is number=>x!=null)});
 for(const x of [f,other,r])if(x)x.history.push(w.year+' · '+title+' · '+text);
}
function removeTreaty(f:Faction,g:Faction){
 f.allies=f.allies?.filter(i=>i!==g.id);g.allies=g.allies?.filter(i=>i!==f.id);
}
export function council(w:World,p:Person,r:Region,act:string){
 const f=w.factions.get(p.factionId??-1),g=market(w,r.id).owner;
 if(!f||!g||p.died!=null||w.pending||f.leaderId!==p.id||w.year-p.born<18||(p.jailedUntil??0)>w.year)return 'Решение доступно совершеннолетнему лидеру на свободе';
 if(f.decision===w.year)return 'Совет уже заседал в этом году';
 const ally=f.allies?.includes(g.id),war=f.atWarWith.includes(g.id);
 let result='';
 if(f===g){
  if(act==='fortify'){
   if((f.treasury??0)<1200)return 'Казне нужно $1 200';
   f.treasury!-=1200;r.guard=clamp((r.guard??0)+25);r.danger=clamp(r.danger-10);
   result='Укреплена оборона · '+r.name;
  }else if(act==='invest'){
   if(p.money<2500)return 'Нужно $2 500';
   p.money-=2500;r.wealth=clamp(r.wealth+12);f.rep=clamp(f.rep+6);
   result='Построен рынок · '+r.name;
  }else return 'Регион уже принадлежит твоей организации';
  r.history.push(w.year+' · '+result);f.history.push(w.year+' · '+result);
 }else{
  if(act==='ally'&&!war&&!ally){
   if(p.money<1500)return 'На переговоры нужно $1 500';
   p.money-=1500;(f.allies??=[]).push(g.id);(g.allies??=[]).push(f.id);
   p.rep.politics=clamp(p.rep.politics+10);result='Заключён союз';
  }else if(act==='break'&&ally){
   removeTreaty(f,g);f.rep=clamp(f.rep-10);result='Союз расторгнут';
  }else if(act==='truce'&&war){
   endWar(w,f,g);r.danger=clamp(r.danger-10);p.rep.politics=clamp(p.rep.politics+7);result='Подписан мир';
  }else if(act==='claim'&&!ally){
   if(armistice(w,f.id,g.id))return 'Поход запрещён чернильным перемирием';
   if(r.claim)return 'Регион уже оспаривают';
   if((f.treasury??0)<1000)return 'Казне нужно $1 000';
   f.treasury!-=1000;
   if(!war){f.atWarWith.push(g.id);g.atWarWith.push(f.id);}
   r.claim={by:f.id,year:w.year};result='Поход начат · '+r.name;
  }else return 'Решение недоступно';
  news(w,f,g,result,r);
 }
 f.decision=w.year;p.bio.push({year:w.year,text:result});
 recordPolicy(w,f,g,r,p,act);
 return result;
}
export function endWar(w:World,f:Faction,g:Faction){
 f.atWarWith=f.atWarWith.filter(i=>i!==g.id);
 g.atWarWith=g.atWarWith.filter(i=>i!==f.id);
 cancelClaims(w,f,g);
 peaceByOtherMeans(w,f,g);
}
export function cancelClaims(w:World,f:Faction,g:Faction){
 for(const r of w.regions)if((r.factionKey===g.key&&r.claim?.by===f.id)||(r.factionKey===f.key&&r.claim?.by===g.id))delete r.claim;
}
export function score(w:World,f:Faction){
 return Math.round(f.power+f.rep*.25+Math.min(15,f.members.length*2)+(f.allies??[]).reduce((sum,id)=>sum+(w.factions.get(id)?.power??0)*.15,0));
}
export function territories(w:World,lines:string[]){
 const rng=makeRng(w.seed+w.year*713);
 const groups=[...w.factions.values()];
 for(const x of w.people.values()){
  if(x.died!=null||x.isPlayer||x.factionId!=null||w.year-x.born<18||!rng.chance(.08))continue;
  const f=market(w,x.location).owner;
  if(f)join(w,x,rng.chance(.68)?f:rng.pick(groups));
 }
 for(const f of groups){
  if(f.leaderId==null)f.leaderId=f.members.find(id=>w.people.get(id)?.died===null&&w.year-w.people.get(id)!.born>=18)??null;
  const land=w.regions.filter(r=>r.factionKey===f.key);
  const taxes=land.reduce((sum,r)=>sum+Math.round(r.wealth*8),0);
  f.treasury=Math.min(100000,(f.treasury??2000)+250+taxes+(f.allies?.length??0)*200);
  if(f.history.length>120)f.history=f.history.slice(-100);
  if(f.leaderId!==w.playerId&&f.atWarWith.length&&f.treasury>=1000&&rng.chance(.35)){
   const targets=w.regions.filter(r=>!r.claim&&f.atWarWith.includes(market(w,r.id).owner?.id??-1));
   if(targets.length){const target=rng.pick(targets);target.claim={by:f.id,year:w.year};f.treasury-=1000;lines.push('Поход на '+target.name+' · '+f.name);}
  }
 }
 for(const r of w.regions){
  const {owner,war}=market(w,r.id);
  if(!owner)continue;
  const base=REGIONS.find(x=>x.id===r.id)!;
  r.danger=clamp(r.danger+(war?4:Math.sign(base.danger-r.danger)));
  r.wealth=clamp(r.wealth+(war?-3:Math.sign(base.wealth-r.wealth)+(owner.allies?.length?1:0)),5,100);
  if(r.history.length>80)r.history=r.history.slice(-60);
  if(!r.claim||r.claim.year>=w.year)continue;
  const rival=w.factions.get(r.claim.by);delete r.claim;
  if(!rival||!owner.atWarWith.includes(rival.id))continue;
  const attack=score(w,rival)+rng.range(0,25),defense=score(w,owner)+(r.guard??0)+rng.range(0,25);
  const won=attack>defense;
  if(won){r.factionKey=rival.key;rival.rep=clamp(rival.rep+8);owner.rep=clamp(owner.rep-5);}
  else rival.power=clamp(rival.power-6);
  r.guard=Math.max(0,(r.guard??0)-20);
  const result=r.name+' · '+(won?'смена власти, теперь правит '+rival.name:'оборона выдержала')+' ('+attack+' против '+defense+')';
  news(w,rival,owner,result,r);lines.push(result);
 }
}
export function restoreDistricts(w:World,groupCount:number){
 const groups=[...w.factions.values()];
 if(w.factions.size!==groupCount||new Set(groups.map(f=>f.key)).size!==groups.length)throw Error('Повтор фракции');
 for(const f of groups){
  f.treasury??=2000;f.allies??=[];
  if(!Number.isSafeInteger(f.id)||f.id<=0||!Number.isFinite(f.treasury)||f.treasury<0||!Array.isArray(f.allies)||!Array.isArray(f.atWarWith))throw Error('Ошибка фракции');
  for(const ids of [f.allies,f.atWarWith])if(ids.includes(f.id)||new Set(ids).size!==ids.length||ids.some(id=>!w.factions.has(id)))throw Error('Ошибка договора');
  if(f.allies.some(id=>!w.factions.get(id)?.allies?.includes(f.id)||f.atWarWith.includes(id)))throw Error('Конфликт союзов');
  if(f.atWarWith.some(id=>!w.factions.get(id)?.atWarWith.includes(f.id)))throw Error('Ошибка войны');
 }
 // Older saves could keep a person in two membership lists after a transfer.
 for(const f of groups)f.members=[];
 for(const p of w.people.values()){
  if(p.died!=null)continue;
  const f=w.factions.get(p.factionId??-1);
  if(!f){p.factionId=null;p.factionRank=0;p.packId=null;continue;}
  f.members.push(p.id);
  p.packId=f.key==='pack'?f.id:null;
  p.factionRank=clamp(p.factionRank??0,0,f.ranks.length-1);
 }
 for(const f of groups)if(f.leaderId!=null&&!f.members.includes(f.leaderId))
  f.leaderId=f.members.find(id=>w.year-w.people.get(id)!.born>=18)??null;
 if(new Set(w.regions.map(r=>r.id)).size!==w.regions.length)throw Error('Повтор региона');
 for(const r of w.regions){
  if(!Object.prototype.hasOwnProperty.call(local,r.id)||r.claim&&(!w.factions.has(r.claim.by)||!Number.isInteger(r.claim.year)))throw Error('Ошибка региона');
  r.history??=[];
  if(r.guard!=null&&(!Number.isInteger(r.guard)||r.guard<0||r.guard>100))throw Error('Ошибка обороны');
 }
 for(const p of w.people.values()){
  if(p.ventures&&(!Array.isArray(p.ventures)||p.ventures.some(v=>!v||!w.regions.some(r=>r.id===v.region)||!Number.isInteger(v.level)||v.level<1||v.level>4||!Number.isFinite(v.profit)||!Number.isInteger(v.since))))throw Error('Ошибка предприятия');
  if(p.certificates&&(!Array.isArray(p.certificates)||p.certificates.some(x=>typeof x!=='string')))throw Error('Ошибка дипломов');
 }
}
