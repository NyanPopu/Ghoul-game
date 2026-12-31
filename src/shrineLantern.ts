import {clamp,type Rng} from './core';
import {getRel} from './model';
import {blocked,cast} from './powers';
import {RACES} from './races';
import {relatives} from './family';
import {nature} from './lineage';
import {noteLife} from './life';
import {relocateWithWarning} from './bansheeWarning';
import {esc} from './journal';
import type {World,Person} from './types';

type Light={year:number;target?:number;origin?:string};
export type Lantern={teacher:number;graduation:number;lit:number;tails:number;arrival?:'given'|'lost';uses:Light[]};
const fire=RACES.kitsune.abilities.find(ab=>ab.id==='spiritFire')!;
const size=(tails:number)=>tails===9?3:tails>=7?2:1;
const ready=(w:World,p:Person)=>p.died==null&&w.people.get(p.id)===p&&w.playerId===p.id&&!w.pending&&
  (p.jailedUntil??-Infinity)<=w.year;
const nearby=(w:World,p:Person,q:Person)=>q!==p&&q.died==null&&q.location===p.location&&
  (q.jailedUntil??-Infinity)<=w.year&&getRel(p,q.id)?.met&&getRel(q,p.id)?.met;
function graduating(w:World,p:Person){
  return (p.nature?.shrineTeaching?.pupils??[]).flatMap(course=>{
    const q=w.people.get(course.id);
    return course.years.length===3&&q&&!q.nature?.lantern&&nearby(w,p,q)?
      [{person:q,graduation:course.years[2]}]:[];
  });
}
function deny(w:World,p:Person){
  if(p.race!=='kitsune'||!ready(w,p))return 'Подношение недоступно.';
  if(!p.nature?.shrineTeaching)return 'Сначала проведи три урока для одного ученика.';
  if(p.location!==p.nature.shrineTeaching.region)return 'Вернись к святилищу, где прошли уроки.';
  return blocked(w,p,fire);
}
export function lightLantern(w:World,p:Person,year:number,id:number,rng:Rng){
  if(year!==w.year)return 'Календарь изменился.';
  const reason=deny(w,p);
  if(reason)return reason;
  const graduate=graduating(w,p).find(a=>a.person.id===id);
  if(!graduate)return 'Выпускник должен быть рядом. Каждому полагается один фонарь.';
  const result=cast(w,p,fire.id,rng);
  if(!result.ok)return result.msg;
  const tails=p.gauges.tails;
  nature(graduate.person).lantern={teacher:p.id,graduation:graduate.graduation,lit:w.year,tails,uses:[]};
  return noteLife(w,p,'Огонь запечатан до '+(w.year+1)+' г. Огней внутри · '+size(tails)+'.');
}
export function tickLanterns(w:World,lines:string[]){
  for(const p of w.people.values()){
    const item=p.nature?.lantern;
    if(!item||item.arrival||w.year!==item.lit+1)continue;
    item.arrival=p.died==null?'given':'lost';
    const message=item.arrival==='given'?'Фонарь раскрылся. Устойчивость +5. Огней внутри · '+size(item.tails)+'.':'Фонарь погас по дороге.';
    if(item.arrival==='given'){
      p.stats.stability=clamp(p.stats.stability+5);
      p.memories.push(w.year+' · В старом фонаре загорелся свет.');
    }
    if(w.playerId===p.id||w.playerId===item.teacher)lines.push(message);
    w.history.push({year:w.year,type:'Семейная память',title:'Огни возвращения',
      text:item.arrival==='given'?'После долгой зимы в бумажном фонаре вспыхнул свет.':'Бумажный фонарь погас.',people:[p.id]});
  }
}
function home(w:World,item:Lantern){
  const region=w.people.get(item.teacher)?.nature?.shrineTeaching?.region;
  return w.regions.find(r=>r.id===region)!;
}
function closeFamily(w:World,p:Person){
  return [...relatives(w,p).values()].map(row=>row.person).filter(q=>nearby(w,p,q));
}
function maySpend(w:World,p:Person,item:Lantern){
  if(!ready(w,p)||item.arrival!=='given')return 'Фонарь сейчас недоступен.';
  if(item.uses.length>=size(item.tails))return 'Фонарь погас. На бумаге остался след огней.';
  if(item.uses.some(u=>u.year===w.year))return 'До нового года фонарь остывает.';
  return '';
}
export function spendLight(w:World,p:Person,year:number,action:string,target?:number){
  const item=p.nature?.lantern;
  if(!item||year!==w.year)return 'Огонь недоступен.';
  const reason=maySpend(w,p,item);
  if(reason)return reason;
  if(action==='home'){
    const r=home(w,item);
    if(p.location===r.id)return 'Ты уже у святилища.';
    item.uses.push({year:w.year,origin:p.location});
    relocateWithWarning(p,r.id);
    if(!p.visited.includes(r.id))p.visited.push(r.id);
    return noteLife(w,p,'Фонарь осветил тропу домой. Переезд без платы · '+r.name+'.');
  }
  const q=action==='share'&&closeFamily(w,p).find(person=>person.id===target);
  if(!q)return 'Нужен знакомый родственник рядом.';
  const a=getRel(p,q.id)!,b=getRel(q,p.id)!;
  if(q.stats.stability>=100&&q.needs.mood>=100&&a.trust>=100&&b.trust>=100)return 'Поддержка сейчас не нужна.';
  item.uses.push({year:w.year,target:q.id});
  q.stats.stability=clamp(q.stats.stability+10);q.needs.mood=clamp(q.needs.mood+12);
  a.trust=clamp(a.trust+4);b.trust=clamp(b.trust+4);
  noteLife(w,q,'Родной человек поделился огнём фонаря. Устойчивость +10, настроение +12.');
  return noteLife(w,p,'Мы разделили огонь. Взаимное доверие +4.');
}

export function validateLanterns(w:World){
  const fail=()=>{throw Error('Повреждены сведения о фонаре');};
  const dates=new Map<number,number[]>();
  for(const p of w.people.values()){
    const item=p.nature?.lantern;
    if(item===undefined)continue;
    const source=item&&w.people.get(item.teacher);
    const course=source?.nature?.shrineTeaching?.pupils.find(row=>row.id===p.id);
    if(!item||!source||!course||course.years.length!==3||course.years[2]!==item.graduation||
      !Number.isSafeInteger(item.lit)||item.lit<item.graduation||item.lit>Math.min(w.year,p.died??Infinity,source.died??Infinity)||
      !Number.isInteger(item.tails)||item.tails<1||item.tails>9||!Array.isArray(item.uses)||item.uses.length>size(item.tails))return fail();
    const seen=dates.get(source.id)??[];
    if(seen.some(y=>Math.abs(y-item.lit)<fire.cooldownYears))return fail();
    seen.push(item.lit);dates.set(source.id,seen);
    const due=item.lit+1;
    if(w.year<due){
      if(item.arrival!==undefined||item.uses.length)return fail();
    }else if(item.arrival==='lost'){
      if(item.uses.length||p.died==null||p.died>due)return fail();
    }else if(item.arrival!=='given'||(p.died??Infinity)<due)return fail();
    let last=item.lit;
    for(const entry of item.uses){
      if(!entry||!Number.isSafeInteger(entry.year)||entry.year<=last||entry.year>Math.min(w.year,p.died??Infinity))return fail();
      if(entry.target!==undefined){
        const q=w.people.get(entry.target);
        if(!q||q===p||q.born>entry.year||(q.died??Infinity)<entry.year||entry.origin!==undefined)return fail();
      }else if(!w.regions.some(r=>r.id===entry.origin&&r.id!==home(w,item).id))return fail();
      last=entry.year;
    }
  }
}

const options=(people:Person[])=>people.map(q=>'<option value="'+q.id+'">'+esc(q.name+' '+q.surname)+' · №'+q.id+'</option>').join('');
export function offerLight(w:World,p:Person){
  if(p.race!=='kitsune')return '';
  const graduates=graduating(w,p),reason=deny(w,p)||(!graduates.length?'Пригласи выпускника трёх уроков в регион святилища. Один фонарь на человека.':'');
  return '<section class="shrine-light"><b>Огни возвращения</b><p>Зажги фонарь для выпускника. Через год он сможет поддержать родных или вернуться к храму, даже если тебя не станет.</p>'+
    '<small>До 6 хвостов — один огонь, с 7 — два, с 9 — три. Цена и перерыв общие с «Духовным огнём».</small>'+
    (reason?'<p>'+esc(reason)+'</p>':'<select aria-label="Выпускник" id="lantern-pupil">'+options(graduates.map(g=>g.person))+
      '</select><button data-lantern="light" data-year="'+w.year+'">Зажечь фонарь · −'+fire.cost.amount+' духа</button>')+'</section>';
}
export function lanternPanel(w:World,p:Person){
  const item=p.nature?.lantern;
  if(!item||p.died!=null)return '';
  const r=home(w,item),left=size(item.tails)-item.uses.length;
  const open='<section id="lantern" class="box shrine-light"><b>Огни возвращения · '+esc(r.name)+'</b><p>Уроки завершены в '+item.graduation+' г.</p>';
  if(!item.arrival)return open+'Фонарь откроется в '+(item.lit+1)+' г.</section>';
  const denied=maySpend(w,p,item),family=closeFamily(w,p);
  const uses=item.uses.map(u=>u.year+' г. · '+(u.origin?'Возвращение':'Поддержка близкого')).join('<br>');
  const button=(key:string,name:string)=>'<button data-lantern="'+key+'" data-year="'+w.year+'">'+name+'</button>';
  return open+'<small>Осталось огней · '+left+' из '+size(item.tails)+'. Один в год.</small>'+
    (denied?'<p>'+esc(denied)+'</p>':(p.location!==r.id?button('home','Вернуться к храму без платы'):'<p>Ты рядом с храмом.</p>')+
      (family.length?'<select id="lantern-family" aria-label="Кого поддержать">'+options(family)+'</select>'+
        button('share','Разделить огонь')+'<small>Близкому +10 устойчивости и +12 настроения. Доверие обоих +4.</small>':
        '<p>Разделить огонь можно со знакомым родственником рядом.</p>'))+
    (uses?'<p>'+uses+'</p>':'')+'</section>';
}
export function bindLantern(root:HTMLElement,w:World,p:Person,rng:Rng,done:(msg:string,teacher:boolean)=>void){
  for(const b of root.querySelectorAll<HTMLButtonElement>('[data-lantern]')){
    const action=b.dataset.lantern!,year=Number(b.dataset.year),teacher=action==='light';
    b.addEventListener('click',()=>{
      const id=Number(root.querySelector<HTMLSelectElement>(teacher?'#lantern-pupil':'#lantern-family')?.value);
      done(teacher?lightLantern(w,p,year,id,rng):spendLight(w,p,year,action,id),teacher);
    });
  }
}
