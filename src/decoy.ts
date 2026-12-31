import type {World,Person} from './types';
import {getRel} from './model';
import {relatives} from './family';
import {clamp} from './core';
import {esc} from './journal';

const title='Второй силуэт';
type Way='snow'|'turn';
export type Decoy={year:number;target:number;way:Way;until:number;help:number;trust:number};
const digits=(v:number)=>Number(v.toFixed(2));
const spent=(w:World,p:Person)=>p.nature?.decoys?.some(d=>d.year===w.year);
function pool(w:World,p:Person){
  const used=new Set<number>();
  for(const a of w.people.values()){
    const last=a.nature?.decoys?.slice(-1)[0];
    if(last?.year===w.year)used.add(last.target);
  }
  return [...relatives(w,p).values()].map(x=>x.person).filter(q=>q!==p && q.died==null && !used.has(q.id) &&
    q.location===p.location && (q.jailedUntil??0)<=w.year && q.stats.suspicion>=1 &&
    getRel(p,q.id)?.met && getRel(q,p.id)?.met);
}
function available(w:World,p:Person){
  const end=p.nature?.masks;
  return p.race==='kitsune'&&p.id===w.playerId&&w.people.get(p.id)===p&&p.died==null&&
    !w.pending&&(p.jailedUntil??0)<=w.year&&end!=null&&Number.isSafeInteger(end)&&
    end>w.year&&end<=w.year+4&&!spent(w,p);
}
function cost(p:Person,q:Person,way:Way){
  const r=getRel(q,p.id)!;
  // Заметный манёвр встревожит близкого с низким доверием. Сам по себе он не выдаёт тайну.
  const grateful=r.trust-r.grudge>=55;
  const trust=way==='snow'?0:clamp(r.trust+(grateful?6:-4))-r.trust;
  return {help:Math.min(q.stats.suspicion,way==='snow'?5:12),trust};
}
function receipt(d:Decoy){
  return d.year+' г. · '+(d.way==='snow'?'Замести следы':'Увести погоню')+
    '. Подозрения близкого −'+digits(d.help)+(d.way==='turn'?', твои +7. Доверие '+(d.trust>=0?'+':'')+digits(d.trust):'')+
    '. Последний год защиты после передачи · '+d.until+'.';
}
export function divert(w:World,p:Person,year:number,end:number,id:number,way:string){
  if(w.year!==year||p.nature?.masks!==end||!available(w,p)||way!=='turn'&&way!=='snow')return 'Силуэт уже рассеялся.';
  const q=pool(w,p).find(a=>a.id===id);
  if(!q)return 'Подходящего близкого рядом нет.';
  if(way==='turn'&&p.stats.suspicion>93)return 'Тебя уже слишком легко заметить.';
  const d:Decoy={year,target:q.id,until:end-1,way,...cost(p,q,way)};
  const n=p.nature!;
  n.masks=d.until;
  (n.decoys??=[]).push(d);
  q.stats.suspicion-=d.help;
  if(way==='turn'){
    p.stats.suspicion+=7;
    getRel(q,p.id)!.trust+=d.trust;
  }
  const text=way==='snow'?'К утру все следы у дома замело.':'Свидетели ещё долго спорили, в какой переулок свернула фигура в плаще.';
  w.history.push({year,type:'Семейная память',title,text,people:[],decoy:{owner:p.id,target:q.id}});
  if(w.history.length>4000)w.history.splice(0,1500);
  return receipt(d);
}
export function validateDecoys(w:World){
  const seen=new Set<string>();
  const fail=()=>{throw Error('Повреждены сведения о втором силуэте');};
  for(const p of w.people.values()){
    const list=p.nature?.decoys;
    if(list===undefined)continue;
    if(p.race!=='kitsune'||!Array.isArray(list)||!list.length||!Number.isSafeInteger(p.nature?.masks))return fail();
    let last=-Infinity;
    for(const d of list){
      const q=d&&w.people.get(d.target);
      if(!q||q===p||!Number.isSafeInteger(d.year)||d.year<=last||d.year>w.year||
        [p,q].some(x=>d.year<x.born||d.year>(x.died??Infinity))||
        !Number.isSafeInteger(d.until)||d.until<d.year||d.until>d.year+3||
        (d.way!=='snow'&&d.way!=='turn')||!Number.isFinite(d.help)||d.help<1||d.help>(d.way==='snow'?5:12)||
        !Number.isFinite(d.trust)||d.trust< -4||d.trust>6||d.way==='snow'&&d.trust!==0)return fail();
      const key=d.year+'/'+q.id;
      if(seen.has(key))return fail();
      seen.add(key);last=d.year;
    }
  }
}
export function decoyOptions(w:World,p:Person,id:number){
  if(!available(w,p))return '';
  const q=pool(w,p).find(a=>a.id===id);
  if(!q)return '';
  const choice=(k:Way)=>{
    const {help,trust}=cost(p,q,k);
    const block=k==='turn'&&p.stats.suspicion>93;
    return '<button data-decoy="'+k+'" data-target="'+id+'" data-year="'+w.year+'" data-end="'+p.nature!.masks+'"'+(block?' disabled':'')+'>'+
      (k==='snow'?'Замести следы':'Увести погоню')+' · подозрения близкого −'+digits(help)+
      (k==='turn'?'<br>Твои +7 · доверие '+(trust>=0?'+':'')+digits(trust):'')+'</button>'+
      (block?'<p>Для погони нужно не больше 93 подозрений.</p>':'');
  };
  return choice('snow')+choice('turn');
}
export function decoyPanel(w:World,p:Person){
  if(p.race!=='kitsune')return '';
  const end=p.nature?.masks,rows=p.nature?.decoys??[];
  const eligible=available(w,p),list=eligible?pool(w,p):[];
  let info=spent(w,p)?'В этом году двойник уже помог близкому.':'Нужна успешная «Иллюзия» хотя бы с одним годом защиты в запасе.';
  if(eligible)info=list.length?'За одно применение отдаёшь последний год защиты. Двойник действует до конца '+end+' г., после помощи — до конца '+(end!-1)+' г. Можно помочь раз в год. Одного близкого нельзя прикрыть дважды за год.':
    'Нужен знакомый родственник с подозрениями от 1 в твоём регионе. Выбери того, кому ещё не помогал другой двойник в этом году.';
  return '<details class="box" id="fox-decoy"><summary>'+title+'</summary><p>'+info+'</p>'+
    (list.length?'<label>Кого прикрыть<select id="decoy-to">'+list.map(q=>'<option value="'+q.id+'">'+esc(q.name+' '+q.surname)+' №'+q.id+'</option>').join('')+
    '</select></label><div id="decoy-choice" aria-live="polite">'+decoyOptions(w,p,list[0].id)+'</div>':'')+
    rows.slice(-4).reverse().map(d=>'<p class="mini">'+receipt(d)+'</p>').join('')+'</details>';
}
