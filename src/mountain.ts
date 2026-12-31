import {keeperPanel,ring,type Bell} from './bell';
import {clamp} from './core';
import {usable} from './assets';
import {elements} from './lineage';
import {esc} from './journal';
import {noteLife} from './life';
import {RACES} from './races';
import type {World,Person,Region} from './types';

type Element=typeof elements[number];
type Route='haven'|'road';
export type Chapter={year:number;actor:number;element:Element;route:Route;hall?:number};
export type Mountain={steps:Chapter[];seasons:number[];bell?:Bell};
export type Ember={year:number;region:string};
const breath=RACES.dragon.abilities.find(ab=>ab.id==='breath')!;
const routeName:Record<Route,string>={haven:'Приют',road:'Дорога'};
const marks:Record<Element,{name:string;effect:string;touch:(r:Region)=>void}>={
  'Огонь':{name:'Обжечь кирпичи',effect:'защита +8',touch:r=>{r.guard=clamp((r.guard??0)+8);}},
  'Лёд':{name:'Сковать осыпь',effect:'опасность −6',touch:r=>{r.danger=clamp(r.danger-6);}},
  'Молния':{name:'Запустить кузницу',effect:'достаток +6',touch:r=>{r.wealth=clamp(r.wealth+6);}},
  'Земля':{name:'Поднять насыпь',effect:'защита +5, опасность −2',touch:r=>{r.guard=clamp((r.guard??0)+5);r.danger=clamp(r.danger-2);}},
  'Ветер':{name:'Разогнать пыль',effect:'опасность −3, достаток +3',touch:r=>{r.danger=clamp(r.danger-3);r.wealth=clamp(r.wealth+3);}},
  'Вода':{name:'Провести родник',effect:'население +8',touch:r=>{r.population+=8;}},
  'Тьма':{name:'Скрыть вход',effect:'опасность −4, защита +3',touch:r=>{r.danger=clamp(r.danger-4);r.guard=clamp((r.guard??0)+3);}},
  'Свет':{name:'Зажечь маяк',effect:'население +4, достаток +3',touch:r=>{r.population+=4;r.wealth=clamp(r.wealth+3);}}
};
const scenes=[
  ['Вода под площадью','За стеной старого колодца открылся тёплый лаз. На той стороне кто-то раз в сутки звонит в колокол.','Укрыть здесь жителей','Проложить тропу'],
  ['Звонари','Колокол раскачивают сквозняки. Под ним видны две лестницы. Камня хватит на одну.','Починить ступени к очагу','Вернуть лестницу к перевалу'],
  ['Первая оттепель','Из камня выступили три двери. На рассвете они сольются в одну. На пороге уже ждут люди.','Зажечь общий очаг','Распахнуть ворота']
];
function notes(steps:Chapter[]){
  if(steps.length===1)return steps[0].route==='haven'?'Под сводом ночуют семьи с затопленной улицы.':'На новой тропе появились следы чужого каравана.';
  if(steps.length===2)return steps[0].route!==steps[1].route?'Город разделился. Последний голос решит спор.':
    steps[0].route==='haven'?'Община выбрала приют. Осталось решить, кого впустить первым.':'Община выбрала дорогу. Кто откроет ворота, тот оставит на них знак.';
  return '';
}
function verdict(m:Mountain):Route{return m.steps.filter(s=>s.route==='haven').length>=2?'haven':'road';}
const title=(route:Route)=>route==='haven'?'Очаг под горой':'Ворота перевала';
const yearly=(route:Route)=>route==='haven'?'защита +8, опасность −4':'достаток +4, население +6';
const inside=(w:World,p:Person)=>w.regions.find(r=>r.id===p.location);
const attuned=(p:Person)=>elements.filter(x=>p.nature?.element?.split(' + ').includes(x));
const due=(steps:Chapter[])=>steps.length?steps[steps.length-1].year+(steps.length===1?2:3):-Infinity;
function hall(w:World,p:Person,r:Region,e:Element){
  return p.assetRecords?.find(a=>a.lairProject?.region===r.id&&a.lairProject.element===e&&
    a.lairProject.work.length===2&&usable(w,a));
}
function ready(w:World,p:Person,r:Region){
  if(w.playerId!==p.id||p.race!=='dragon'||w.people.get(p.id)!==p||p.died!=null||w.pending||
    (p.jailedUntil??-Infinity)>w.year||w.year-p.born<16)return 'Нужны свобода и возраст от 16 лет.';
  const steps=r.mountain?.steps??[];
  if(steps.length===3)return 'История здесь завершена.';
  if(w.year<due(steps))return 'Следующая глава откроется в '+due(steps)+' г.';
  return '';
}

// Только успешное дыхание оставляет жар в регионе применения.
// Дракон сохраняет обычный эффект всех своих стихий, но выбирает один след.
export function catchEmber(w:World,p:Person){
  const r=inside(w,p);
  if(!r||ready(w,p,r)||!attuned(p).length)return '';
  p.nature!.ember={region:r.id,year:w.year};
  return ' До конца года можно оставить знак в истории «Под горой».';
}
function deny(w:World,p:Person,r:Region){
  const reason=ready(w,p,r);
  if(reason)return reason;
  if(p.rank<breath.unlockLevel)return 'Нужна стадия «'+RACES.dragon.stages[breath.unlockLevel]+'».';
  const t=p.nature?.ember;
  if(t?.year===w.year&&t.region===r.id&&w.flags['cd_'+p.id+'_breath']===w.year+breath.cooldownYears)return '';
  if(t?.year===w.year)return 'Жар остался в регионе применения дыхания.';
  const cd=Number(w.flags['cd_'+p.id+'_breath']??0);
  return cd>w.year?'Дыхание вернётся в '+cd+' г.':'Примени здесь «Стихийное дыхание» за '+breath.cost.amount+' драконьей энергии.';
}

export function carve(w:World,p:Person,region:string,year:number,index:number,choice:string){
  const r=inside(w,p),e=elements[index];
  if(!r||region!==r.id||year!==w.year||!attuned(p).includes(e)||(choice!=='haven'&&choice!=='road'))return 'Знак недоступен.';
  const reason=deny(w,p,r);
  if(reason)return reason;
  const shelter=hall(w,p,r,e);
  const m:Mountain=r.mountain??={steps:[],seasons:[]};
  const step:Chapter={year:w.year,actor:p.id,route:choice,element:e};
  if(shelter)step.hall=shelter.id;
  else p.stats.suspicion=clamp(p.stats.suspicion+5);
  delete p.nature!.ember;
  marks[e].touch(r);
  if(choice==='haven')r.guard=clamp((r.guard??0)+4);
  else r.wealth=clamp(r.wealth+3);
  m.steps.push(step);
  const text=scenes[m.steps.length-1][0]+' · '+routeName[choice]+(m.steps.length===3?'. '+title(verdict(m)):'.');
  // Открытая хроника описывает место. Источник знака есть только в записи региона.
  r.history.push(w.year+' · '+text);
  w.history.push({year:w.year,type:'События',title:'Под горой · '+r.name,text,people:[]});
  const report=ring(w,r);
  return noteLife(w,p,text+' '+marks[e].name+' · '+marks[e].effect+'. '+(shelter?'Зал скрыл след.':'Подозрения +5.')+report);
}

export function tickMountains(w:World,lines:string[]){
  for(const r of w.regions){
    const m=r.mountain;
    if(!m)continue;
    if(m.steps.length<3){
      if(w.year===due(m.steps)&&w.people.get(w.playerId??-1)?.race==='dragon')
        lines.push('Под горой · '+r.name+' · открылась глава «'+scenes[m.steps.length][0]+'».');
      continue;
    }
    const last=m.steps[2];
    if(m.seasons.length>=3||w.year!==last.year+m.seasons.length+1)continue;
    const route=verdict(m);
    if(route==='haven'){r.guard=clamp((r.guard??0)+8);r.danger=clamp(r.danger-4);}
    else{r.wealth=clamp(r.wealth+4);r.population+=6;}
    m.seasons.push(w.year);
    const text=title(route)+' · '+r.name+' · '+m.seasons.length+'/3 · '+yearly(route);
    r.history.push(w.year+' · '+text);
    if(w.people.get(w.playerId??-1)?.location===r.id)lines.push(text);
  }
}

export function validateMountains(w:World){
  const fail=()=>{throw Error('Повреждена история под горой');};
  const years=new Map<number,number[]>();
  function visit(key:number,year:number){
    const p=w.people.get(key);
    if(!p||p.race!=='dragon'||!Number.isSafeInteger(year)||year<p.born+16||year>Math.min(w.year,p.died??Infinity))return fail();
    const seen=years.get(key)??[];
    if(seen.some(y=>Math.abs(y-year)<breath.cooldownYears))return fail();
    seen.push(year);years.set(key,seen);
    return p;
  }
  for(const p of w.people.values()){
    const t=p.nature?.ember;
    if(t===undefined)continue;
    if(!t||!w.regions.some(r=>r.id===t.region)||Number(w.flags['cd_'+p.id+'_breath'])!==t.year+breath.cooldownYears)return fail();
    visit(p.id,t.year);
  }
  for(const r of w.regions){
    const m=r.mountain;
    if(m===undefined)continue;
    if(!m||!Array.isArray(m.steps)||!m.steps.length||m.steps.length>3||!Array.isArray(m.seasons))return fail();
    for(const [i,s] of m.steps.entries()){
      if(!s||s.year<due(m.steps.slice(0,i))||!['road','haven'].includes(s.route))return fail();
      const p=visit(s.actor,s.year);
      if(!attuned(p).includes(s.element))return fail();
      if(s.hall!==undefined){
        const a=[...w.people.values()].flatMap(x=>x.assetRecords??[]).find(x=>x.id===s.hall),project=a?.lairProject;
        if(!a||!project||project.work.length!==2||project.work[1]>s.year||project.region!==r.id||
          project.element!==s.element||(a.endYear??Infinity)<s.year||
          !a.owners.some((owner,k)=>owner.id===p.id&&owner.year<=s.year&&(a.owners[k+1]?.year??Infinity)>=s.year))return fail();
      }
    }
    const last=m.steps[2];
    if(m.seasons.length!==(last?Math.min(3,w.year-last.year):0)||m.seasons.some((y,i)=>y!==last.year+i+1))return fail();
  }
}

export function mountainPanel(w:World,p:Person){
  const r=inside(w,p);
  if(p.race!=='dragon'||!r)return '';
  const m=r.mountain,steps=m?.steps??[],i=steps.length;
  const start='<details class="box" id="mountain"><summary>Под горой · '+esc(r.name)+' · '+i+'/3</summary><div class="mount-story">';
  const track='<ol>'+scenes.map(([name],k)=>{
    const step=steps[k];
    return '<li'+(i===k?' class="now"':'')+'>'+(step?step.year+' г. · '+routeName[step.route]:i===k?name:'Глава '+(k+1))+'</li>';
  }).join('')+'</ol>';
  const end=keeperPanel(w,p,r)+'</div></details>';
  if(m&&i===3){
    const path=verdict(m);
    return start+track+'<h3>'+title(path)+'</h3><p>'+(path==='haven'?'Колокол зовёт на ужин. В морозную ночь здесь каждому хватит места.':'Под сводом звучат все языки побережья. Возчики запоминают путь по звону колокола.')+
      '</p><b>Прошло зим · '+m.seasons.length+'/3</b><p>Каждую из трёх зим после открытия · '+yearly(path)+'.</p>'+end;
  }
  const reason=deny(w,p,r);
  const scene=scenes[i];
  const cards=reason?'<p class="mount-wait">'+esc(reason)+'</p>':attuned(p).map(e=>{
    const stamp=hall(w,p,r,e)?'Зал скроет след':'Подозрения +5';
    return '<article><b>'+e+' · '+marks[e].name+'</b><p>'+marks[e].effect+' · '+stamp+'</p>'+
      (['haven','road'] as const).map((route,k)=>'<button data-carve="'+route+'" data-mark="'+elements.indexOf(e)+'" data-place="'+esc(r.id)+'" data-year="'+w.year+'">'+
        scene[k+2]+'<small>'+routeName[route]+' · '+(k?'достаток +3':'защита +4')+'</small></button>').join('')+'</article>';
  }).join('');
  return start+track+'<h3>'+scene[0]+'</h3><p>'+notes(steps)+' '+scene[1]+'</p>'+cards+
    '<small>Сразу после дыхания можно оставить один знак до конца года. Готовый зал этой стихии в регионе скроет след. Продолжить сможет и другой дракон.</small>'+
    '<p>Два голоса из трёх решат судьбу города. Приют даст три зимы защиты, дорога принесёт достаток и новых жителей.</p>'+end;
}
export function bindMountain(root:HTMLElement,w:World,p:Person,done:(message:string)=>void){
  for(const btn of root.querySelectorAll<HTMLButtonElement>('[data-carve]')){
    const {place,year,mark,carve:route}=btn.dataset;
    btn.addEventListener('click',()=>done(carve(w,p,place!,Number(year),Number(mark),route!)));
  }
}
