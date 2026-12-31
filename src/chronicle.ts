import type {World,Person,HistoryEvent} from './types';
import {esc,historyTitle,historyText} from './journal';
import {relatives} from './family';

type Filter={person?:number;since?:number;until?:number;page:number};
const chunk=50;

export function entries(w:World,kin:Set<number>,filter:Filter){
  const {person,since,until}=filter;
  if(person!==undefined&&!kin.has(person))return [];
  return w.history.filter(e=>(since===undefined||e.year>=since)&&(until===undefined||e.year<=until)&&
    (person!==undefined?e.people.includes(person):e.people.some(id=>kin.has(id))))
    .reverse().sort((a,b)=>b.year-a.year);
}
function details(w:World,h:HistoryEvent){
  return '<details class="kin-story"><summary>'+h.year+' · '+esc(historyTitle(h,w))+'</summary><p>'+esc(historyText(h,w))+'</p></details>';
}
function show(w:World,kin:Set<number>,filter:Filter){
  if(filter.since!==undefined&&filter.until!==undefined&&filter.since>filter.until)return '<p role="status">Начальный год позже конечного. Проверь даты.</p>';
  const list=entries(w,kin,filter);
  if(!list.length)return '<p role="status">Записей пока нет.</p>';
  const first=filter.page*chunk,selection=list.slice(first,first+chunk);
  return '<p role="status">'+(first+1)+'–'+(first+selection.length)+' из '+list.length+'</p>'+
    (list.length>chunk?'<div class="chron-pages">'+(first?'<button data-chron-page="-1">Новее</button>':'')+
    (first+chunk<list.length?'<button data-chron-page="1">Старше</button>':'')+'</div>':'')+
    selection.map(e=>details(w,e)).join('');
}
export function chronicle(w:World,roster:Person[]){
  const ids=new Set(roster.map(p=>p.id));
  const options=roster.map(p=>'<option value="'+p.id+'">№'+p.id+' · '+esc(p.name+' '+p.surname)+'</option>').join('');
  return '<section class="box chronicle"><div class="boxtitle">Хроника семьи</div>'+
    '<label>Участник<select data-chron-person><option value="">Вся семья</option>'+options+'</select></label>'+
    '<div class="chron-dates"><label>С года<input type="number" step="1" data-chron-start></label>'+
    '<label>По год<input type="number" step="1" data-chron-end></label>'+
    '<button data-chron-clear>Сбросить</button></div><div data-chron-results>'+show(w,ids,{page:0})+'</div></section>';
}
export function bindChronicle(root:HTMLElement,w:World,p:Person){
  const section=root.querySelector<HTMLElement>('.chronicle');
  if(!section)return;
  const person=root.querySelector<HTMLSelectElement>('[data-chron-person]')!;
  const start=root.querySelector<HTMLInputElement>('[data-chron-start]')!;
  const end=root.querySelector<HTMLInputElement>('[data-chron-end]')!;
  const results=root.querySelector<HTMLElement>('[data-chron-results]')!;
  const ids=new Set(relatives(w,p).keys());
  let page=0;
  function refresh(step=0){
    page=step?Math.max(0,page+step):0;
    if(!start.validity.valid||!end.validity.valid){
      results.innerHTML='<p role="status">Укажи целые годы.</p>';
      return;
    }
    results.innerHTML=show(w,ids,{page,person:person.value?Number(person.value):undefined,
      since:start.value?start.valueAsNumber:undefined,until:end.value?end.valueAsNumber:undefined});
    if(step)results.scrollIntoView?.({block:'start'});
  }
  person.addEventListener('change',()=>refresh());
  for(const field of [start,end])field.addEventListener('input',()=>refresh());
  results.addEventListener('click',event=>{
    const button=(event.target as HTMLElement).closest<HTMLButtonElement>('[data-chron-page]');
    if(button)refresh(Number(button.dataset.chronPage));
  });
  root.querySelector('[data-chron-clear]')!.addEventListener('click',()=>{
    person.value=start.value=end.value='';
    refresh();
  });
}
