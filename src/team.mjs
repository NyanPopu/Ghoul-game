                                          
import {JOBS,jobInYear} from './data.mjs';
import {sameField,workInfo,noteLife} from './life.mjs';
import {addRel,makePerson,getRel} from './model.mjs';
import {makeRng} from './core.mjs';
import {esc} from './journal.mjs';
                                                                                                                  
const eligible=(w      ,p       ,q        )=>!!q&&q.id!==p.id&&q.died==null&&q.location===p.location&&w.year-q.born>=18&&(q.jailedUntil??0)<=w.year&&sameField(p,q);
export function syncContract(w      ,p       ){
 if(!p.life?.contracts&&(!p.job||!p.isPlayer))return;
 const rows=((p.life??={}).contracts??=[]);
 const last=rows[rows.length-1];
 const job=JOBS.find(j=>j.id===p.job);
 const valid=p.died==null&&job&&jobInYear(job,w.year);
 const keep=(id        )=>id===undefined||eligible(w,p,w.people.get(id));
 if(last&&last.end===undefined){
  if(valid&&last.job===p.job&&last.region===p.location&&keep(last.leader)&&keep(last.peer)){
   last.level=p.careerLevel;return last;
  }
  last.end=w.year;
 }
 if(!valid||!job)return;
 const row         ={job:job.id,region:p.location,start:w.year,level:p.careerLevel};
 if(last?.job===job.id&&last.region===p.location&&last.end===w.year){
  if(keep(last.peer))row.peer=last.peer;
  if(keep(last.leader))row.leader=last.leader;
 }
 const x=workInfo(p);
 if(x&&last?.leader&&!row.leader&&x.job===last.job){x.boss=50;p.life .work=x;}
 rows.push(row);if(rows.length>60)rows.shift();
 return row;
}
export function meetTeam(w      ,p       ){
 if(p.id!==w.playerId||p.died!=null||w.pending||(p.jailedUntil??0)>w.year||!p.job)return 'Встреча недоступна';
 const row=syncContract(w,p),job=JOBS.find(j=>j.id===p.job);
 if(!row||!job)return 'Нет действующего договора';
 const roster=[...w.people.values()].filter(q=>eligible(w,p,q)&&q.id!==row.leader&&q.id!==row.peer).sort((a,b)=>b.careerLevel-a.careerLevel||a.id-b.id);
 let count=0;
 for(const role of ['leader','peer']         ){
  if(row[role])continue;
  let q=roster.shift();
  if(!q){
   if(['adult','crime'].includes(job.profile?.key??'')||['smuggler','Пират'].includes(job.id)||job.name==='Пират')continue;
   const rng=makeRng(w.seed+w.nextId*31+w.year);
   q=makePerson(w,rng,{race:job.profile?.key==='secret'||job.races?p.race:'human',gender:rng.chance(.5)?'m':'f',born:w.year-Math.max(job.profile?.age??18,rng.range(26,52)),region:p.location});
   q.job=p.job;q.careerLevel=role==='leader'?5:1;
   if(job.profile?.degree)q.certificates=['university'];
   if(job.profile?.license)(q.certificates??=[]).push('permit:'+job.id);
   const skill=job.stat                        ;
   q.stats[skill]=Math.max(q.stats[skill],job.profile?.skill??35);
  }
  row[role]=q.id;count++;
  addRel(p,q,w.year,{});addRel(q,p,w.year,{});
  if(role==='leader'){
   const x=workInfo(p) ;x.boss=Math.round((x.boss??50)*.8+getRel(q,p.id) .trust*.2);p.life .work=x;
  }
  noteLife(w,p,(role==='leader'?'Руководитель':'Коллега')+' · '+q.name+' '+q.surname+' · '+job.name);
 }
 return count?'Знакомство с командой состоялось':'Новых коллег пока нет';
}
export function teamPanel(w      ,p       ){
 const rows=p.life?.contracts;if(!rows?.length)return '';
 const current=rows[rows.length-1];
 const link=(id       )=>{const q=w.people.get(id) ;return '<button class="mbtn small" data-person="'+id+'">'+esc(q.name+' '+q.surname)+(q.died!=null?' †':'')+'</button>';};
 const team=(r         )=>(r.leader?'Руководитель '+link(r.leader):'')+(r.peer?' Коллега '+link(r.peer):'');
 const closed=rows.filter(r=>r.end!==undefined).reverse();
 return '<div class="box life-panel" data-team>'+(current.end===undefined?'<div class="boxtitle">Команда</div><div class="row-actions">'+team(current)+(!current.leader||!current.peer?'<button class="mbtn small" data-meet-team>Познакомиться с командой</button>':'')+'</div>':'')+
 (closed.length?'<details><summary>Трудовая история · '+closed.length+'</summary>'+closed.map(r=>'<div class="mini">'+r.start+'–'+r.end+' · '+JOBS.find(j=>j.id===r.job) .name+' · '+w.regions.find(a=>a.id===r.region) .name+' · ур. '+r.level+'<div class="row-actions">'+team(r)+'</div></div>').join('')+'</details>':'')+'</div>';
}
export function validateTeam(w      ,p       ){
 const rows=p.life?.contracts;if(rows===undefined)return;
 const bad=()=>{throw Error('Повреждена трудовая история');};
 if(!Array.isArray(rows)||rows.length>60)bad();
 let prev=p.born;
 for(const r of rows){
  const end=r?.end??w.year;
  if(!r||!Number.isInteger(r.start)||!Number.isInteger(end)||r.start<prev||end<r.start||end>w.year||!JOBS.some(j=>j.id===r.job)||!w.regions.some(a=>a.id===r.region)||!Number.isInteger(r.level)||r.level<0||r.level>5||r.leader!==undefined&&r.leader===r.peer)bad();
  for(const id of [r.leader,r.peer])if(id!==undefined){
   const q=w.people.get(id);if(!q||q===p||q.born> end||(q.died??w.year)<r.start)bad();
  }
  prev=r.end===undefined?Infinity:end;
 }
}
