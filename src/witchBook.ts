import {bookmarkPage,sendBookmark,validateBookmark,canDedicate} from './bookmark';
import {clamp} from './core';
import {getRel} from './model';
import {nature,schools} from './lineage';
import {relatives,ancestors} from './family';
import {relocateWithWarning} from './bansheeWarning';
import {noteLife} from './life';
import {esc} from './journal';
import type {World,Person} from './types';

const rites=[
  {id:'garden',title:'Сад в пепле',effect:'Здоровье +8, энергия +18'},
  {id:'veil',title:'Свет за спиной',effect:'Подозрения −15, репутация +4'},
  {id:'thread',title:'Алая нить',effect:'Защита близкого на 4 года · здоровье ведьмы −5'},
  {id:'door',title:'Знакомая дверь',effect:'Вернуться без платы за дорогу в посещённый регион'},
  {id:'candle',title:'Воск времени',effect:'Связь с фамильяром +10, мастерство магии +8. Открывает отправку семейной закладки до конца года.'}
] as const;
type Rite=typeof rites[number]['id'];
export type Page={school:number;year:number};
type Source={author:number;written:number;school:number};
type Study=Source & {start:number;result?:'restored'|'lost'};
export type Folio={
  secondHand?:import('./bookmark').Hand;
  familyNote?:import('./bookmark').FamilyNote;
  bookmark?:import('./bookmark').Bookmark;
  study?:Study;
  pages:Page[];
  trace?:Page;
  rite?:{id:Rite;year:number;target?:number;destination?:string};
};

function available(w:World,p:Person){
  return p.race==='witch'&&p.id===w.playerId&&w.people.get(p.id)===p&&p.died==null&&
    !w.pending&&(p.jailedUntil??-Infinity)<=w.year;
}
function has(p:Person,index:number,year=Infinity){
  return p.nature?.folio?.pages.some(x=>x.school===index&&x.year<=year)??false;
}
function pageCost(p:Person,index:number){
  return p.nature?.mentoring?.courses.some(c=>c.school===schools[index]&&c.lessons.length===3)?3:6;
}
export function pageFree(w:World,p:Person){
  const b=p.nature?.folio;
  return !(b?.study&&!b.study.result)&&!b?.pages.some(x=>x.year===w.year);
}

// Выбор по школе. Если школа повторяется, сохраняем самый старый
// сохранившийся оригинал, а при равенстве дат — меньший постоянный ID.
function fragments(w:World,p:Person){
  const pool=new Map<number,Source>();
  if(p.race!=='witch'||p.nature?.folio?.study)return pool;
  for(const id of ancestors(w,p)){
    const q=w.people.get(id);
    if(!q||q.race!=='witch'||q.died==null||q.died>w.year)continue;
    for(const page of q.nature?.folio?.pages??[]){
      if(has(p,page.school)||page.year>q.died)continue;
      const prev=pool.get(page.school);
      if(!prev||prev.written>page.year||(prev.written===page.year&&prev.author>q.id))
        pool.set(page.school,{author:q.id,written:page.year,school:page.school});
    }
  }
  return pool;
}
function denyStudy(w:World,p:Person){
  if(!available(w,p)||w.year-p.born<14)return 'Вернись на свободе с 14 лет.';
  if(p.nature?.folio?.study)return 'За жизнь можно восстановить одну страницу.';
  if(!pageFree(w,p))return 'В этом году запись уже сделана.';
  if(p.needs.energy<8||p.gauges.mana<8)return 'Нужно 8 энергии и 8 резерва.';
  return '';
}
export function studyPage(w:World,p:Person,year:number,index:number){
  if(w.year!==year)return 'Календарь изменился.';
  const denied=denyStudy(w,p);
  if(denied)return denied;
  const source=fragments(w,p).get(index);
  if(!source)return 'Такой страницы в архиве нет.';
  const book:Folio=nature(p).folio??={pages:[]};
  p.needs.energy-=8;p.gauges.mana-=8;
  delete book.trace;
  book.study={...source,start:w.year};
  return noteLife(w,p,'Под старыми чернилами проступили знаки школы «'+schools[index]+'». Расшифровка завершится в '+(w.year+1)+' г.');
}

// После смертей текущего года, включая потери при войнах. Загрузка и
// переключение персонажа этот код не вызывают. Авторские страницы неизменны.
export function tickFolios(w:World,lines:string[]){
  for(const p of w.people.values()){
    const b=p.nature?.folio,s=b?.study;
    if(!b||!s||s.result||s.start+1!==w.year)continue;
    if(p.died!=null){s.result='lost';continue;}
    s.result='restored';
    b.pages.push({year:w.year,school:s.school});
    w.history.push({year:w.year,type:'Семейная память',title:'Строки под пеплом',
      text:'В семейном архиве удалось прочесть затёртую страницу.',people:[p.id]});
    const message='В гримуар вернулась страница «'+schools[s.school]+'». Обряд «'+rites[Math.floor(s.school/2)].title+'» теперь стоит 9 резерва.';
    if(w.playerId===p.id)lines.push(message);
    else noteLife(w,p,'Удалось восстановить страницу из семейного архива.');
  }
}
function riteCost(p:Person,i:number){
  const s=p.nature?.folio?.study;
  return s?.result==='restored'&&Math.floor(s.school/2)===i?9:12;
}

// След оставляет только успешное заклинание. Простая смена школы его не меняет.
export function traceSpell(w:World,p:Person){
  if(!available(w,p)||w.year-p.born<14||!pageFree(w,p))return '';
  const n=nature(p),school=schools.indexOf(n.school??schools[0]);
  if(school<0||has(p,school))return '';
  const book:Folio=n.folio??={pages:[]};
  book.trace={school,year:w.year};
  return ' До конца года можно записать эту школу в гримуар.';
}
function denyCopy(w:World,p:Person,index:number){
  if(!available(w,p)||w.year-p.born<14)return 'Книга доступна на свободе с 14 лет.';
  if(!pageFree(w,p))return 'В этом году страница уже заполнена.';
  const trace=p.nature?.folio?.trace;
  if(!trace||trace.year!==w.year||trace.school!==index||has(p,index))return 'Сначала примени заклинание новой школы.';
  return p.needs.energy<pageCost(p,index)?'Недостаточно энергии.':'';
}
export function copySpell(w:World,p:Person,year:number,index:number){
  if(year!==w.year)return 'Чернила высохли.';
  const denied=denyCopy(w,p,index);
  if(denied)return denied;
  const book=p.nature!.folio!,cost=pageCost(p,index);
  p.needs.energy-=cost;
  book.pages.push({year:w.year,school:index});
  delete book.trace;
  return noteLife(w,p,'Заполнена страница «'+schools[index]+'». Энергия −'+cost+'.');
}

function near(w:World,p:Person){
  return [...relatives(w,p).values()].map(row=>row.person).filter(q=>q!==p&&q.died==null&&
    q.location===p.location&&getRel(p,q.id)?.met&&getRel(q,p.id)?.met&&
    (q.nature?.ward??-Infinity)<w.year+4);
}
const destinations=(w:World,p:Person)=>w.regions.filter(r=>r.id!==p.location&&p.visited.includes(r.id));
function gate(w:World,p:Person,i:number,target:string){
  if(!available(w,p)||w.year-p.born<16)return 'Обряды доступны с 16 лет на свободе.';
  if(i<0||!has(p,2*i)||!has(p,2*i+1))return 'Нужны обе страницы.';
  if(p.nature?.folio?.rite?.year===w.year)return 'Обряд уже проведён в этом году.';
  const cost=riteCost(p,i);
  if(!(p.gauges.mana>=cost))return 'Нужно '+cost+' резерва.';
  switch(rites[i].id){
    case 'garden':if(p.stats.health>=100&&p.needs.energy>=100)return 'Силы восстановлены.';break;
    case 'veil':if(p.stats.suspicion<=0&&p.stats.reputation>=100)return 'Подозрений нет, репутация на высоте.';break;
    case 'thread':
      if(p.stats.health<=5)return 'Нужно больше 5 здоровья.';
      if(!near(w,p).some(q=>String(q.id)===target))return 'Нужен знакомый родственник рядом без более долгой защиты.';
      break;
    case 'door':if(!destinations(w,p).some(r=>r.id===target))return 'Сначала посети другой регион.';break;
    case 'candle':
      if(!p.nature?.familiar)return 'Сначала призови фамильяра.';
      if(p.nature.familiar.bond>=100&&p.gauges.mastery>=100&&!canDedicate(w,p))return 'Связь и мастерство уже на пределе.';
  }
  return '';
}
export function bindPages(w:World,p:Person,year:number,id:string,target=''){
  if(w.year!==year)return 'Календарь изменился.';
  const i=rites.findIndex(r=>r.id===id),reason=gate(w,p,i,target);
  if(reason)return reason;
  const n=p.nature!,book=n.folio!,s=p.stats,g=p.gauges,rite=rites[i];
  const entry:NonNullable<Folio['rite']>={year,id:rite.id};
  book.rite=entry;
  const cost=riteCost(p,i);
  g.mana-=cost;
  let outcome:string=rite.effect;
  switch(rite.id){
    case 'garden':s.health=clamp(s.health+8);p.needs.energy=clamp(p.needs.energy+18);break;
    case 'veil':s.suspicion=clamp(s.suspicion-15);s.reputation=clamp(s.reputation+4);break;
    case 'thread':{
      const q=w.people.get(Number(target))!;
      entry.target=q.id;
      s.health-=5;
      nature(q).ward=w.year+4;
      outcome='Близкий №'+q.id+' под защитой до конца '+(w.year+4)+' г. Здоровье −5.';
      noteLife(w,q,'Родные оставили оберег до конца '+(w.year+4)+' г.');
      break;
    }
    case 'door':
      entry.destination=target;
      relocateWithWarning(p,target);
      outcome='Переход в регион «'+w.regions.find(r=>r.id===target)!.name+'».';
      break;
    case 'candle':
      n.familiar!.bond=clamp(n.familiar!.bond+10);g.mastery=clamp(g.mastery+8);break;
  }
  return noteLife(w,p,rite.title+' · '+outcome+' Резерв −'+cost+'.');
}
export function validateFolio(w:World,p:Person){
  const b=p.nature?.folio;
  if(b===undefined)return;
  const fail=()=>{throw Error('Повреждены страницы гримуара');};
  const date=(y:number,age=14)=>Number.isSafeInteger(y)&&y>=p.born+age&&y<=Math.min(w.year,p.died??Infinity);
  const index=(i:number)=>Number.isInteger(i)&&i>=0&&i<schools.length;
  if(!b||p.race!=='witch'||!Array.isArray(b.pages)||b.pages.length>schools.length)return fail();
  const unique=new Set<number>();
  let last=-Infinity;
  for(const x of b.pages){
    if(!x||!index(x.school)||unique.has(x.school)||!date(x.year)||x.year<=last)return fail();
    unique.add(x.school);last=x.year;
  }
  const t=b.trace,r=b.rite;
  if(t!==undefined&&(!t||!index(t.school)||!date(t.year)||t.year<=last||unique.has(t.school)))return fail();
  const study=b.study;
  if(study!==undefined){
    if(!study||!date(study.start)||!index(study.school)||!ancestors(w,p).has(study.author))return fail();
    const q=w.people.get(study.author),due=study.start+1;
    if(!q||q.race!=='witch'||q.died==null||q.died>study.start||study.written>q.died||
      !Array.isArray(q.nature?.folio?.pages)||!q.nature.folio.pages.some(x=>x?.school===study.school&&x.year===study.written))return fail();
    if(b.pages.some(x=>x.year===study.start)||t&&t.year>=study.start&&t.year<=due)return fail();
    const page=b.pages.find(x=>x.school===study.school);
    if(w.year<due){
      if(study.result!==undefined||page)return fail();
    }else if(study.result==='restored'){
      if(page?.year!==due)return fail();
    }else if(study.result!=='lost'||page||p.died==null||p.died>due||last>=due)return fail();
  }
  if(r!==undefined){
    const i=rites.findIndex(a=>a.id===r?.id);
    if(!r||i<0||!date(r.year,16)||!has(p,2*i,r.year)||!has(p,2*i+1,r.year))return fail();
    const q=w.people.get(r.target??-1);
    if(r.id==='thread'?!q||q===p||q.born>r.year||(q.died??Infinity)<r.year:r.target!==undefined)return fail();
    if(r.id==='door'?!p.visited.includes(r.destination!)||!w.regions.some(d=>d.id===r.destination):r.destination!==undefined)return fail();
    if(r.id==='candle'&&!p.nature?.familiar)return fail();
  }
  validateBookmark(w,p);
}

function spread(w:World,p:Person,i:number){
  const r=rites[i],first=2*i,unlocked=has(p,first)&&has(p,first+1);
  const leaves=[first,first+1].map(k=>{
    const leaf=p.nature?.folio?.pages.find(x=>x.school===k);
    return '<span class="'+(leaf?'inscribed':'blank')+'">'+schools[k]+'<small>'+(leaf?leaf.year+' г.':'нет записи')+'</small></span>';
  }).join('');
  let controls='';
  if(unlocked){
    const options=r.id==='thread'?near(w,p).map(q=>[String(q.id),q.name+' '+q.surname+' · №'+q.id]):
      r.id==='door'?destinations(w,p).map(d=>[d.id,d.name]):[];
    const reason=gate(w,p,i,options[0]?.[0]??'');
    controls=(options.length&&!reason?'<select id="folio-'+r.id+'" aria-label="'+(r.id==='door'?'Куда перейти':'Кого защитить')+'">'+
      options.map(([key,label])=>'<option value="'+esc(key)+'">'+esc(label)+'</option>').join('')+'</select>':'')+
      (reason?'<small>'+esc(reason)+'</small>':'<button data-bind-pages="'+r.id+'" data-year="'+w.year+'">Провести обряд · −'+riteCost(p,i)+' резерва</button>');
  }
  return '<article class="folio-pair"><div>'+leaves+'</div><b>'+r.title+'</b><p>'+r.effect+'</p>'+controls+'</article>';
}
const notes=[
  'Коснись пепла. У каждого уголька свой ветер.',
  'Под корешком книги до весны спит семечко.',
  'У сумерек два края. Сшей их чёрной нитью.',
  'В окне пустого дома оставь свечу для опоздавших.',
  'На полях проступает пульс. Кто-то ещё читает вместе с тобой.',
  'Вшей в подол один стежок за каждого, кто ждёт тебя дома.',
  'Посмотри на отражение с изнанки стекла.',
  'От двери осталась одна петля. Этого хватит, чтобы вернуться.',
  'Имена стёрлись. А голос всё ещё помнит песню.',
  'Между двумя ударами часов прячется лишняя минута.'
];
function studyPanel(w:World,p:Person){
  const b=p.nature?.folio,s=b?.study;
  const heading='<section class="folio-study"><b>Строки под пеплом</b>';
  if(s){
    const status=s.result==='lost'?'Расшифровка прервана.':s.result==='restored'?
      'Восстановлено в '+(s.start+1)+' г. Обряд «'+rites[Math.floor(s.school/2)].title+'» стоит 9 резерва.':
      'Расшифровка займёт место для записи до конца '+(s.start+1)+' г. Можно сменить героя.';
    return heading+'<p>«'+schools[s.school]+'» · '+status+'</p><i>'+notes[s.school]+'</i></section>';
  }
  const options=Array.from(fragments(w,p).keys()).sort((a,b)=>a-b);
  if(!options.length)return '';
  const reason=denyStudy(w,p);
  return heading+'<p>В записях твоего рода нашлись затёртые строки. Раз в жизни можно вернуть одну школу. Её обряд навсегда подешевеет с 12 до 9 резерва.</p>'+
    '<small>Расшифровка займёт этот и следующий год.'+(b?.trace?.year===w.year?' Свежие чернила придётся стереть.':'')+'</small>'+
    (reason?'<p>'+options.map(i=>schools[i]).join(' · ')+'</p><small>'+esc(reason)+'</small>':
      '<select aria-label="Школа из семейного архива" id="folio-school">'+
      options.map(i=>'<option value="'+i+'">'+schools[i]+' · '+rites[Math.floor(i/2)].title+'</option>').join('')+
      '</select><i id="folio-quote">'+notes[options[0]]+'</i>'+
      '<button data-study-page data-year="'+w.year+'">Восстановить · −8 энергии, −8 резерва</button>')+'</section>';
}

export function bookPanel(w:World,p:Person){
  if(p.race!=='witch')return '';
  const book=p.nature?.folio,t=book?.trace,canWrite=t&&t.year===w.year;
  const copy=canWrite?'<button data-write-page="'+t.school+'" data-year="'+t.year+'"'+(denyCopy(w,p,t.school)?' disabled':'')+
    '>Записать «'+schools[t.school]+'» · −'+pageCost(p,t.school)+' энергии</button>':'';
  return '<details id="witch-book" class="box"><summary>Живой гримуар · '+(book?.pages.length??0)+'/10'+(canWrite?' · свежие чернила':'')+
    '</summary><div class="folio-body"><p>С 14 лет записывай по одной школе в год. Выбери школу и примени «Заклинание». До конца года можно записать последнюю новую школу. Специализация вдвое снижает расход энергии.</p>'+
    copy+(canWrite&&denyCopy(w,p,t.school)?'<small>'+esc(denyCopy(w,p,t.school))+'</small>':'')+
    (book?.pages.some(x=>x.year===w.year)?'<b>Запись за этот год сделана.</b>':'')+studyPanel(w,p)+bookmarkPage(w,p)+
    '<p>Две страницы одного разворота открывают обряд. С 16 лет можно провести один обряд в год.</p>'+
    '<div class="folio-grid">'+rites.map((_,i)=>spread(w,p,i)).join('')+'</div></div></details>';
}
export function bindBook(root:HTMLElement,w:World,p:Person,done:(msg:string)=>void){
  const post=root.querySelector<HTMLButtonElement>('[data-bookmark-send]');
  const target=root.querySelector<HTMLSelectElement>('#bookmark-target');
  if(post&&target)post.addEventListener('click',()=>{
    if(post.isConnected)done(sendBookmark(w,p,Number(post.dataset.bookmarkSend),Number(target.value)));
  });
  const select=root.querySelector<HTMLSelectElement>('#folio-school');
  const btn=root.querySelector<HTMLButtonElement>('[data-study-page]');
  const quote=root.querySelector<HTMLElement>('#folio-quote');
  if(select&&btn&&quote){
    select.addEventListener('change',()=>{quote.textContent=notes[Number(select.value)]??'';});
    btn.addEventListener('click',()=>done(studyPage(w,p,Number(btn.dataset.year),Number(select.value))));
  }
  root.querySelectorAll<HTMLButtonElement>('[data-write-page]').forEach(b=>b.addEventListener('click',()=>{
    done(copySpell(w,p,Number(b.dataset.year),Number(b.dataset.writePage)));
  }));
  root.querySelectorAll<HTMLButtonElement>('[data-bind-pages]').forEach(b=>b.addEventListener('click',()=>{
    const k=b.dataset.bindPages!;
    done(bindPages(w,p,Number(b.dataset.year),k,root.querySelector<HTMLSelectElement>('#folio-'+k)?.value));
  }));
}
