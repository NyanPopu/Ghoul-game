import {clamp} from './core';
import {getRel} from './model';
import {relatives} from './family';
import {esc} from './journal';
import {noteLife} from './life';
import type {World,Person} from './types';
import type {MemoryVolume} from './lichArchive';

export type Margin={reader:number;year:number;region:string;kind:'voice'|'place';listener?:number};
const paths={voice:'Семейное чтение',place:'Полевой дневник'};
const ending={voice:'Книга у очага',place:'Путеводитель'};
const result={voice:'Оба читателя получают +10 устойчивости и +12 настроения.',
  place:'Опасность в регионе −10, научная репутация читателя +8.'};
function listeners(w:World,p:Person){
  return [...relatives(w,p).values()].map(x=>x.person).filter(q=>q!==p&&q.died==null&&q.location===p.location&&
    w.year-q.born>=12&&(q.jailedUntil??-Infinity)<=w.year&&q.needs.energy>=4&&getRel(p,q.id)?.met&&
    getRel(q,p.id)?.met&&(getRel(q,p.id)?.trust??0)>=40);
}
function denied(w:World,p:Person,v:MemoryVolume){
  if(w.playerId!==p.id||w.people.get(p.id)!==p||p.died!=null||w.pending||(p.jailedUntil??-Infinity)>w.year||
    v.authorId===p.id||v.spentYear!==undefined||!v.family)return 'Нужен унаследованный семейный том.';
  if(v.margins?.length===2)return 'Обе пометки уже на месте.';
  if(v.margins?.some(x=>x.reader===p.id))return 'Вторую пометку оставит следующий владелец.';
  if(w.year-p.born<16)return 'Чтение доступно с 16 лет.';
  if(p.nature?.memoryVolumes?.some(t=>t.margins?.some(x=>x.reader===p.id&&x.year===w.year)))return 'За год можно оставить одну пометку.';
  return p.needs.energy<8?'Нужно 8 энергии.':'';
}
export function annotate(w:World,p:Person,id:number,year:number,kind:string,listener?:number){
  const v=p.nature?.memoryVolumes?.find(x=>x.id===id);
  if(!v||year!==w.year||(kind!=='voice'&&kind!=='place'))return 'Том недоступен.';
  const reason=denied(w,p,v);
  if(reason)return reason;
  if(v.margins?.[0]?.kind===kind)return 'Первая пометка уже об этом.';
  const r=w.regions.find(x=>x.id===v.region);
  if(!r||(kind==='place'&&p.location!==r.id))return 'Вернись в место создания тома.';
  const q=kind==='voice'?listeners(w,p).find(a=>a.id===listener):undefined;
  if(kind==='voice'&&!q)return 'Нужен знакомый родственник рядом с доверием от 40 и запасом сил.';
  const entry:Margin={year,reader:p.id,kind,region:p.location};
  p.needs.energy-=8;
  if(q){
    entry.listener=q.id;
    const a=getRel(q,p.id)!,b=getRel(p,q.id)!;
    a.trust=clamp(a.trust+6);b.trust=clamp(b.trust+6);
    q.needs.energy-=4;
    q.memories.push(year+' · Мы прочли вслух семейную книгу №'+id+'.');
  }else p.stats.intelligence=clamp(p.stats.intelligence+5);
  (v.margins??=[]).push(entry);
  let text=kind==='voice'?'В полях проступили две строки, пока вы читали вслух. Взаимное доверие +6.':
    'Изгиб строки повторяет русло реки. Интеллект +5.';
  if(v.margins.length===2){
    if(q){
      for(const reader of [p,q]){
        reader.stats.stability=clamp(reader.stats.stability+10);
        reader.needs.mood=clamp(reader.needs.mood+12);
      }
    }else{
      r.danger=clamp(r.danger-10);
      p.rep.academic=clamp(p.rep.academic+8);
      r.history.push(year+' · Путеводитель по старым тропам появился в каждой лавке.');
    }
    text+=' '+ending[kind]+'. '+result[kind];
  }else text+=' Закончить историю сможет другой владелец.';
  w.history.push({year,type:'Семейная память',title:'Два почерка · том №'+id,text,people:q?[p.id,q.id]:[p.id]});
  return noteLife(w,p,'Том №'+id+'. '+text);
}

// Дата смерти предыдущего читателя — нижняя граница следующей записи.
// Фактическим держателем остаётся единственный владелец исходного тома.
export function validateMargins(w:World,owner:Person,v:MemoryVolume,dates:Set<string>){
  const notes=v.margins;
  if(notes===undefined)return;
  const fail=()=>{throw Error('Повреждены пометки на полях');};
  if(!v.family||!Array.isArray(notes)||!notes.length||notes.length>2)return fail();
  let predecessor=w.people.get(v.authorId)!;
  for(const [i,n] of notes.entries()){
    if(!n||!Number.isSafeInteger(n.year)||(n.kind!=='voice'&&n.kind!=='place')||
      !w.regions.some(r=>r.id===n.region)||predecessor.died==null||n.year<predecessor.died||
      n.kind===notes[i-1]?.kind||n.reader===predecessor.id||n.reader===v.authorId)return fail();
    const p=w.people.get(n.reader),key=n.reader+'_'+n.year;
    if(!p||n.year<p.born+16||n.year>(p.died??w.year)||dates.has(key)||
      (p!==owner&&(p.died==null||p.died>(owner.died??w.year)))||(p===owner&&i!==notes.length-1))return fail();
    if(n.kind==='voice'){
      const q=w.people.get(n.listener??-1);
      if(!q||q===p||q.born+12>n.year||n.year>(q.died??w.year))return fail();
    }else if(n.listener!==undefined||n.region!==v.region)return fail();
    dates.add(key);predecessor=p;
  }
}
export function marginPanel(w:World,p:Person,v:MemoryVolume){
  if(!v.family||v.authorId===p.id)return '';
  const notes=v.margins??[],last=notes[1],start='<section class="book-margin"><b>Два почерка · '+notes.length+'/2</b>';
  const entries=notes.map(n=>'<p>'+n.year+' г. · '+paths[n.kind]+'</p>').join('');
  if(last)return start+entries+'<strong>'+ending[last.kind]+'</strong><p>'+result[last.kind]+'</p></section>';
  const reason=denied(w,p,v);
  if(reason)return start+entries+'<p>'+esc(reason)+'</p></section>';
  const place=w.regions.find(r=>r.id===v.region)!;
  const button=(kind:string,label:string)=>'<button data-annotate="'+kind+'" data-volume="'+v.id+'" data-year="'+w.year+'">'+label+'</button>';
  const family=listeners(w,p);
  return start+entries+'<p>'+(notes.length?'Тебе осталось закончить книгу.':'Выбери первую пометку. Следующему владельцу останется второй способ.')+'</p>'+
    (notes[0]?.kind==='place'?'':'<div><b>Полевой дневник · '+esc(place.name)+'</b><p>Интеллект +5. Если запись вторая, получится путеводитель. '+result.place+'</p>'+
     (p.location===place.id?button('place','Сверить карту · −8 энергии'):'<small>Нужно приехать в этот регион.</small>')+'</div>')+
    (notes[0]?.kind==='voice'?'':'<div><b>Семейное чтение</b><p>Взаимное доверие +6. Если запись вторая, получится книга у очага. '+result.voice+'</p>'+
      (family.length?'<select id="reader-'+v.id+'" aria-label="С кем читать том №'+v.id+'">'+family.map(q=>'<option value="'+q.id+'">'+esc(q.name+' '+q.surname)+' · №'+q.id+'</option>').join('')+
        '</select>'+button('voice','Читать · −8 энергии у тебя и −4 у родного'):
        '<small>Нужен знакомый родственник рядом от 12 лет, доверие к тебе от 40 и 4 энергии.</small>')+'</div>')+'</section>';
}
export function bindMargins(root:HTMLElement,w:World,p:Person,done:(message:string)=>void){
  for(const b of root.querySelectorAll<HTMLButtonElement>('[data-annotate]')){
    const {volume,year,annotate:kind}=b.dataset;
    b.addEventListener('click',()=>done(annotate(w,p,Number(volume),Number(year),kind!,
      Number(root.querySelector<HTMLSelectElement>('#reader-'+volume)?.value))));
  }
}
