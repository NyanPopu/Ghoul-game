import type {World,LessonPhase} from './types';
import type {Venture} from './enterprise';
import {fmtMoney} from './core';
import {esc} from './journal';
const lessonLabels:Record<LessonPhase,string>={
 lesson:'Урок проведён',team:'Продолжают работать вместе',left:'Ученик покинул штат',
 inherited:'Ученик унаследовал дело',memory:'В память о наставнике'
};
function groups(w:World,accept:(shop:number,a:number,b:number)=>boolean){
 const all=new Map<number,Map<string,Lesson>>();
 for(const e of w.history){
  const m=e.lesson;
  if(!m)continue;
  const [teacher,pupil]=e.people;
  if(!accept(m.shop,teacher,pupil))continue;
  const entries=all.get(m.shop)??new Map<string,Lesson>();
  const key=[teacher,pupil,m.year].join('/');
  const previous=entries.get(key);
  entries.set(key,{teacher,pupil,year:m.year,phase:m.phase==='lesson'&&previous?previous.phase:m.phase,
   origin:m.origin&&accept(m.shop,m.origin.id,teacher)?m.origin:previous?.origin});
  all.set(m.shop,entries);
 }
 return all;
}
type Lesson={origin?:NonNullable<import('./types').HistoryEvent['lesson']>['origin'];year:number;teacher:number;pupil:number;phase:LessonPhase};
export function lessonHistory(w:World,v:Venture){
 const d=v.detail;
 if(!d)return '';
 const entries=groups(w,id=>id===d.id).get(d.id);
 return entries?draw(w,entries,d.id,d):'';
}
function draw(w:World,entries:Map<string,Lesson>,shop:number,d?:NonNullable<Venture['detail']>,archive=false){
 const name=(id:number)=>{
  const q=w.people.get(id);
  return (q?esc(q.name+' '+q.surname)+' ':'')+'№'+id;
 };
 const title=archive?'Предприятие №'+shop+(d?'':' · закрыто или продано'):'Семейные уроки';
 return '<details data-shop-lessons><summary>'+title+' · <span data-lesson-count>'+entries.size+'</span></summary>'+
 Array.from(entries.values()).reverse().map(({year,teacher,pupil,phase,origin})=>{
  const handover=d?.handovers?.find(h=>h.from===teacher&&h.to===pupil&&h.year>=year);
  return '<div class="depot" data-lesson-row data-teacher="'+teacher+'" data-pupil="'+pupil+'" data-phase="'+phase+'"><b>'+year+' г. · '+name(teacher)+' → '+name(pupil)+'</b>'+
   '<p class="mini">'+(phase==='lesson'?'':year+1+' г. · ')+lessonLabels[phase]+'</p>'+
   (origin?'<p class="mini" data-craft-relay><b>Эстафета мастерства</b><br>'+name(origin.id)+' обучил(а) наставника в '+origin.year+' г. Дело перешло к ученику в '+origin.transfer+' г.</p>':'')+
   (!archive&&handover?'<p class="mini">Передача предприятия · '+handover.year+' г. · склад '+handover.stock+' ед. · долг '+fmtMoney(handover.debt)+'</p>':'')+'</div>';
 }).join('')+'</details>';
}

export function familyLessons(w:World,kin:{has:(id:number)=>boolean}){
 const all=groups(w,(_,a,b)=>kin.has(a)&&kin.has(b));
 if(!all.size)return '';
 const shops=new Map<number,NonNullable<Venture['detail']>>();
 for(const p of w.people.values())for(const v of p.ventures??[])if(v.detail)shops.set(v.detail.id,v.detail);
 const ids=new Set<number>(),phases=new Set<LessonPhase>();
 for(const lessons of all.values())for(const l of lessons.values()){
  ids.add(l.teacher);ids.add(l.pupil);phases.add(l.phase);
 }
 return '<details class="box" data-family-lessons><summary>Наставничество в семье</summary>'+
  '<label>Участник<select data-lesson-who><option value="">Все участники</option>'+
  [...ids].map(id=>{const p=w.people.get(id)!;return '<option value="'+id+'">'+esc(p.name+' '+p.surname)+' №'+id+'</option>';}).join('')+
  '</select></label><label>Итог<select data-lesson-phase><option value="">Все итоги</option>'+
  [...phases].map(k=>'<option value="'+k+'">'+lessonLabels[k]+'</option>').join('')+
  '</select></label><button class="mbtn small" data-reset-lessons>Сбросить фильтры</button>'+
  '<p class="mini" role="status" data-lesson-total></p>'+
  [...all].reverse().map(([id,list])=>draw(w,list,id,shops.get(id),true)).join('')+'</details>';
}

export function bindLessons(root:HTMLElement){
 const panel=root.querySelector<HTMLElement>('[data-family-lessons]');
 if(!panel)return;
 const who=panel.querySelector<HTMLSelectElement>('[data-lesson-who]')!;
 const phase=panel.querySelector<HTMLSelectElement>('[data-lesson-phase]')!;
 const filter=()=>{
  let total=0;
  panel.querySelectorAll<HTMLElement>('[data-shop-lessons]').forEach(shop=>{
   let count=0;
   shop.querySelectorAll<HTMLElement>('[data-lesson-row]').forEach(row=>{
    const d=row.dataset;
    row.hidden=!!who.value&&who.value!==d.teacher&&who.value!==d.pupil||!!phase.value&&phase.value!==d.phase;
    if(!row.hidden)count++;
   });
   shop.hidden=count===0;
   shop.querySelector<HTMLElement>('[data-lesson-count]')!.textContent=String(count);
   total+=count;
  });
  panel.querySelector<HTMLElement>('[data-lesson-total]')!.textContent=total?'Найдено уроков · '+total:'Совпадений нет';
 };
 panel.addEventListener('change',filter);
 panel.querySelector('[data-reset-lessons]')!.addEventListener('click',()=>{who.value='';phase.value='';filter();});
 filter();
}
