import type {World,Person,Faction,Region} from './types';
import {getRel,addRel} from './model';
import {esc} from './journal';
import {market} from './markets';

const title='Слово дозорного';
const wishes={
  fortify:'«В ту ночь следы привели к дому, где живут дети. Укрепи границу, пока не вернулся снег».',
  invest:'«Пустые прилавки не накормят стаю. Давай вернём торговцев на площадь».',
  truce:'«Здесь по обе стороны реки живут наши близкие. Попроси мира, пока мы ещё можем встретиться».',
  ally:'«В чужом лесу нам дали ночлег. Предложи им союз, пока они помнят наши голоса».'
};
const names={fortify:'Укрепить оборону',invest:'Построить рынок',truce:'Заключить мир',ally:'Заключить союз',break:'Разорвать союз',claim:'Начать поход'};
const verdicts={
  kept:'«Тогда я доверил тебе стаю. Сегодня доверю идти первым». Доверие +10, обида −8.',
  other:'«Ты выбрал другой путь. Скажи об этом на следующем привале». Доверие −4, обида +6.',
  wait:'Два года дозорный ждал вестей. Доверие −3.',
  change:'Сменился вожак. Дозорный забрал письмо.',
  lost:'Вести об утрате пришли раньше ответа.',
  border:'Границы или договоры изменились. Просьба больше не в силе.'
};
type Wish=keyof typeof wishes;
type Policy=keyof typeof names;
type End=keyof typeof verdicts;
export type Pledge={pack:number;start:number;year:number;leader:number;peer:number;
  wish:Wish;region:string;target:number;
  policy?:{year:number;act:Policy;region:string;target:number};
  end?:{year:number;kind:End}};
const own=(o:object,v:string)=>typeof v==='string'&&Object.prototype.hasOwnProperty.call(o,v);
const last=(f:Faction)=>f.pledges?.[f.pledges.length-1];
function propose(w:World,f:Faction,q:Person){
  // The pack may have no territory of its own. Only suggest actions currently available on the map.
  const places=w.regions.map(r=>({r,g:market(w,r.id).owner})).sort((a,b)=>
    Number(b.r.id===q.location)-Number(a.r.id===q.location)||b.r.danger-a.r.danger);
  const foe=places.find(x=>x.g&&f.atWarWith.includes(x.g.id));
  const home=places.find(x=>x.g===f);
  const neutral=places.find(x=>x.g&&x.g!==f&&!f.allies?.includes(x.g.id)&&!f.atWarWith.includes(x.g.id));
  const x=foe??home??neutral;
  if(!x?.g)return;
  const wish:Wish=foe?'truce':home?home.r.danger>=50?'fortify':'invest':'ally';
  return {wish,region:x.r.id,target:x.g.id};
}
function live(w:World,f:Faction,a:Pledge){
  const r=w.regions.find(x=>x.id===a.region);
  if(!r||market(w,r.id).owner?.id!==a.target)return false;
  const war=f.atWarWith.includes(a.target);
  return a.wish==='truce'?war:a.wish==='ally'?!war&&!f.allies?.includes(a.target):a.target===f.id;
}
function log(w:World,a:Pledge,text:string,lines:string[]){
  const people=[a.leader,a.peer];
  w.history.push({type:'Совет стаи',title,year:w.year,text,people,pledge:{pack:a.pack,start:a.start}});
  for(const id of people){
    const p=w.people.get(id)!;
    if(p.died!=null)continue;
    p.memories.push(w.year+' · '+text);
    if(p.memories.length>36)p.memories.splice(0,p.memories.length-36);
    if(id===w.playerId)lines.push(title+' · '+text);
  }
}
// Observe a committed decision only. Payment, territory updates and annual limits belong to council().
export function recordPolicy(w:World,f:Faction,g:Faction,r:Region,p:Person,act:string){
  const a=last(f);
  if(!a||a.end||a.policy||a.leader!==p.id||a.year>w.year||a.year+2<=w.year||!own(names,act))return;
  a.policy={year:w.year,act:act as Policy,region:r.id,target:g.id};
}
function matches(a:Pledge,d:NonNullable<Pledge['policy']>){
  return d.act===a.wish&&d.target===a.target&&
    (a.wish==='ally'||a.wish==='truce'||a.region===d.region);
}
function outcome(w:World,f:Faction,a:Pledge):End|undefined{
  const d=a.policy;
  if(w.people.get(a.leader)!.died!=null||w.people.get(a.peer)!.died!=null)return 'lost';
  if(f.leaderId!==a.leader)return 'change';
  if(d)return matches(a,d)?'kept':'other';
  if(!live(w,f,a))return 'border';
  if(w.year>=a.year+2)return 'wait';
}
export function tickPledges(w:World,lines:string[]){
  for(const f of w.factions.values()){
    const a=last(f);
    if(a&&!a.end&&w.year>a.year&&(!a.policy||w.year>a.policy.year)){
      const kind=outcome(w,f,a);
      if(kind){
        a.end={year:w.year,kind};
        const q=w.people.get(a.peer)!,p=w.people.get(a.leader)!;
        if(kind==='kept')addRel(q,p,w.year,{trust:10,grudge:-8});
        if(kind==='other')addRel(q,p,w.year,{trust:-4,grudge:6});
        if(kind==='wait')addRel(q,p,w.year,{trust:-3});
        log(w,a,verdicts[kind],lines);
      }
    }
    const c=f.circles?.[f.circles.length-1];
    if(!c||c.result?.kind!=='alpha'||!c.result.support||c.year+2!==w.year||
      f.leaderId!==c.candidate||c.peer===w.playerId||a&&(!a.end||a.start>=c.year))continue;
    const q=w.people.get(c.peer)!,rel=getRel(q,c.candidate);
    if(q.died!=null||!rel?.met||rel.grudge>=60||rel.trust<25)continue;
    const request=propose(w,f,q);
    if(!request)continue;
    const entry:Pledge={pack:f.id,start:c.year,year:w.year,leader:c.candidate,peer:c.peer,...request};
    (f.pledges??=[]).push(entry);
    log(w,entry,'Дозорный просит вынести на совет решение «'+names[request.wish]+'».',lines);
  }
}
export function currentPledge(w:World,p:Person){
  const f=[...w.factions.values()].find(x=>x.key==='pack');
  const a=f&&last(f);
  return a&&(a.peer===p.id||a.leader===p.id)?a:undefined;
}
export function pledgePlace(w:World,p:Person){
  const a=currentPledge(w,p);
  if(!a||a.end||a.policy||a.leader!==p.id||w.playerId!==p.id||w.pending||p.died!=null)return;
  const f=w.factions.get(a.pack)!;
  if(f.leaderId===p.id&&live(w,f,a))return a.region;
}
export function pledgePanel(w:World,p:Person){
  const a=currentPledge(w,p);
  if(!a)return '';
  const label=(id:string)=>esc(w.regions.find(r=>r.id===id)?.name??id);
  const d=a.policy;
  const body=a.end?'<p>'+a.end.year+' г. · '+verdicts[a.end.kind]+'</p>':d?
    '<small>Ответ дозорного в '+(d.year+1)+' г.</small>':
    '<p>Засчитывается первое решение совета за два года. Срок до начала '+(a.year+2)+' г. Учитывается мир или союз с той же организацией в любом её регионе.</p>'+
    (pledgePlace(w,p)?'<button data-pledge-place>Открыть регион · '+label(a.region)+'</button><small>Переход бесплатный. Расходы указаны у решений совета.</small>':'');
  return '<details class="box moon-circle" id="pack-pledge"><summary>'+title+' · '+a.year+' г.</summary>'+
    '<p>'+wishes[a.wish]+'</p><b>'+label(a.region)+' · '+names[a.wish]+'</b>'+
    (d?'<p>Совет · '+d.year+' г. · '+label(d.region)+' · '+names[d.act]+'</p>':'')+body+'</details>';
}
export function validatePledges(w:World){
  const fail=()=>{throw Error('Повреждена просьба дозорного');};
  const valid=(id:number,place:string)=>w.factions.has(id)&&w.regions.some(r=>r.id===place);
  for(const f of w.factions.values()){
    if(f.pledges===undefined)continue;
    if(f.key!=='pack'||!Array.isArray(f.pledges))return fail();
    let prev=-Infinity;
    for(const a of f.pledges){
      if(!a||a.start<=prev||a.pack!==f.id||a.year!==a.start+2||a.year>w.year||!valid(a.target,a.region)||
        !own(wishes,a.wish)||(['fortify','invest'].includes(a.wish)!==(a.target===f.id)))return fail();
      prev=a.start;
      const c=f.circles?.find(x=>x.year===a.start);
      if(!c||c.result?.kind!=='alpha'||!c.result.support||c.candidate!==a.leader||c.peer!==a.peer||
        (w.people.get(c.peer)!.died??Infinity)<a.year||(w.people.get(c.candidate)!.died??Infinity)<a.year)return fail();
      const d=a.policy,e=a.end;
      if(d!==undefined&&(!d||!valid(d.target,d.region)||!own(names,d.act)||
        (['fortify','invest'].includes(d.act)!==(d.target===f.id))||
        ![a.year,a.year+1].includes(d.year)||d.year>w.year))return fail();
      const limit=d?d.year+1:a.year+2;
      if(e===undefined){
        if(w.year>=limit||w.history.some(h=>h.pledge?.pack===a.pack&&h.pledge.start===a.start&&h.year>a.year))return fail();
        continue;
      }
      if(!e||!own(verdicts,e.kind)||!Number.isSafeInteger(e.year)||e.year<=a.year||e.year>Math.min(limit,w.year)||
        d&&e.year!==limit||e.kind==='wait'&&(d||e.year!==limit)||e.kind==='border'&&d)return fail();
      if(e.kind==='kept'||e.kind==='other'){
        if(!d||((e.kind==='kept')!==matches(a,d)))return fail();
      }
    }
  }
}
