import {isSeal,sealHistory} from './nightWatch';
import {glassArchive} from './glassMemory';
import {familyLessons} from './lessonArchive';
import {estateAssets} from './assets';
import {foodForecast,petPlacement} from './companions';
import type {World, Person} from './types';
import {fmtMoney} from './core';
import {estateFunds,inheritancePlan,cashPlan,relatives,type Kin} from './family';
import {esc,years} from './journal';
import {chronicle} from './chronicle';
import {ageOf} from './model';
import {portrait} from './portrait';

export function familyMap(w:World,p:Person,zoom:number,branch:number):string{
  const kin=relatives(w,p);
  const levels=new Map<number,Kin[]>();
  const visible=[...kin.values()].filter(r=>!branch||r.path[1]===branch||r.path.length===1||r.spouse||r.up===0);
  for(const r of visible){
    const level=r.down-r.up;
    if(!levels.has(level))levels.set(level,[]);
    levels.get(level)!.push(r);
  }
  const numbers=[...levels.keys()].sort((a,b)=>a-b);
  const width=Math.max(...numbers.map(i=>levels.get(i)!.length))*158+12;
  const height=numbers.length*132;
  const pos=new Map<number,{x:number;y:number}>();
  numbers.forEach((level,j)=>{
    const row=levels.get(level)!.sort((a,b)=>a.path[1]-b.path[1]||a.person.born-b.person.born);
    row.forEach(({person},i)=>pos.set(person.id,{x:(width-158*row.length)/2+i*158+79,y:j*132+9}));
  });
  const links:string[]=[],nodes:string[]=[];
  for(const r of visible){
    const a=r.person,{x,y}=pos.get(a.id)!;
    for(const id of a.parents){
      const parent=pos.get(id);
      if(!parent)continue;
      const mid=(parent.y+96+y)/2;
      links.push(`<path d="M${parent.x} ${parent.y+96} V${mid} H${x} V${y}"/>`);
    }
    nodes.push(`<button class="leaf ${a.id===p.id?'me':a.died!=null?'past':''}" style="left:${x-73}px;top:${y}px" ${a.id===p.id?'id="kin-me"':'data-person="'+a.id+'"'}>
      <small>${portrait(a,w.year,26)} ${esc(r.label)}</small><b>${esc(a.name)} ${esc(a.surname)}</b>
      <span>${a.born} ${a.died!=null?'– '+a.died:'· '+years(ageOf(w,a))}</span></button>`);
  }
  return `<section class="kin-panel"><div class="kin-tools">
    <strong>${numbers.length} пок. · ${visible.length} чел.</strong>
    <button id="kin-out" aria-label="Уменьшить" ${zoom<=50?'disabled':''}>−</button>
    <button id="kin-reset">${zoom}%</button>
    <button id="kin-in" aria-label="Увеличить" ${zoom>=150?'disabled':''}>+</button>
    </div>
    ${p.parents.length?`<select id="kin-branch" aria-label="Ветвь рода"><option value="0">Все ветви</option>${p.parents.map(id=>`<option value="${id}" ${branch===id?'selected':''}>Линия · ${esc(w.people.get(id)?.name)}</option>`).join('')}</select>`:''}
    <div id="kin-window"><div style="width:${width*zoom/100}px;height:${height*zoom/100}px;overflow:hidden">
    <div class="kin-canvas" style="width:${width}px;height:${height}px;transform:scale(${zoom/100})">
    <svg aria-hidden="true" width="${width}" height="${height}" fill="none" stroke="#90abc9" stroke-width="2">${links.join('')}</svg>
    ${nodes.join('')}</div></div></div>
    <p class="mini">Перемещай древо пальцем. Нажми на имя, чтобы открыть биографию.</p></section>`;
}

export function kinInfo(w:World,p:Person,other:Person):string{
  const r=relatives(w,p).get(other.id);
  if(!r)return '';
  const overlap=Math.min(p.died??w.year,other.died??w.year);
  const start=Math.max(p.born,other.born);
  const gift=other.gift;
  const source=gift?w.people.get(gift.from):null;
  return `<div class="kin-info"><strong>${p===other?'Личная запись':r.label} · №${other.id}</strong>
    ${p!==other?`<div>${r.path.map(id=>esc(w.people.get(id)?.name)).join(' → ')}</div>
    <div>${start>overlap?'Годы жизни не пересекались':`Пересечение жизней · ${start}–${overlap} гг.`}</div>` : ''}
    ${gift&&source?`<div>${gift.active?'Пробудился дар':'Скрытый дар'} · ${esc(source.name)} ${esc(source.surname)} · ${({strength:'сила',magic:'магия',intelligence:'интеллект',agility:'ловкость'})[gift.stat]}</div>`:''}
    ${other.estate?`<div>Наследство · ${esc(other.estate.summary)}</div>`:''}</div>`;
}

export function archive(w:World,p:Person):string{
  const kin=relatives(w,p);
  const rows=[...kin.values()].sort((a,b)=>a.person.born-b.person.born);

  const relics=[...w.artifacts.values()].filter(a=>a.ownerId!=null&&kin.has(a.ownerId));
  return `<section class="kin-panel"><div class="kin-tools"><strong>Архив семьи</strong><span>${rows.filter(r=>r.person.died==null).length} живых · ${rows.length} всего</span></div>
  <input id="kin-search" type="search" placeholder="Имя, родство или номер" aria-label="Найти родственника"/>
  <div class="kin-register">${rows.map(({person:x,label})=>`<button data-archive="${x.id}" ${x===p?'id="kin-me"':'data-person="'+x.id+'"'}>
  <span><b>${esc(x.name)} ${esc(x.surname)}</b><small>${label} · №${x.id}</small></span><span>${x.born} ${x.died!=null?'– '+x.died:'· жив'}</span></button>`).join('')}</div>
  <div id="kin-empty" hidden>Совпадений нет</div></section>
  ${glassArchive(w,kin)}
  ${familyLessons(w,kin)}
  ${relics.length?`<div class="box"><div class="boxtitle">Семейные реликвии</div>${relics.map(a=>isSeal(a)?sealHistory(a):`<div class="logline">${esc(a.name)} · ${esc(w.people.get(a.ownerId!)?.name)}</div>`).join('')}</div>`:''}
  ${chronicle(w,rows.map(r=>r.person))}`;
}


export function willCash(p:Person,plan:ReturnType<typeof cashPlan>){
 const {loan,refund,heirs,normal,disputed}=plan;
 if(!heirs.length)return '';
 const row=(name:string,n:number)=>'<div class="kv"><span>'+name+'</span><b>'+fmtMoney(n)+'</b></div>';
 return '<details data-will-cash><summary>Деньги к разделу · '+fmtMoney(loan.estate)+'</summary>'+
 row('Наличные',p.money)+row('Банк',p.bank)+(p.nature?.hoard?row('Сокровищница',p.nature.hoard):'')+
 (refund?row('Возврат ставок',refund):'')+(loan.remaining?row('Погашение кредита',loan.due-loan.remaining):'')+
 (loan.due?row('Будет списано кредитором',loan.due):'')+
 '<p class="mini">По сегодняшним остаткам. Долги предприятий учитываются отдельно.</p>'+
 heirs.map((h,i)=>'<div class="depot" data-share="'+h.id+'"><b>'+esc(h.name+' '+h.surname)+' №'+h.id+'</b>'+
 row('Доля',normal[i])+(disputed?row('При споре',disputed[i]):'')+'</div>').join('')+'</details>';
}

export function placementHint(p:Person,candidate:Person){
 const {spaces,moving,shelter}=petPlacement(p,candidate);
 if(!moving.length&&!shelter.length)return '';
 return '<span class="hint" data-pet-spaces>Мест для питомцев · '+spaces+' из 8. Примет '+moving.length+
  (shelter.length?' · в приют попадут '+shelter.length:' · примет всех')+'</span>';
}

export function estateFood(w:World,p:Person,plan:ReturnType<typeof cashPlan>){
 const h=plan.heirs[0];
 if(!h||(!h.companions&&h.pets.length))return;
 const {moving}=petPlacement(p,h);
 if(!moving.length)return;
 const companions=[...(h.companions??[]),...moving];
 const preview=(share:number)=>foodForecast(w,{...h,companions,money:h.money+share});
 return {normal:preview(plan.normal[0]),disputed:plan.disputed&&preview(plan.disputed[0])};
}

// Successors are filtered by the family tree. Calculate funds once per dialog.
export function candidatePreviews(w:World,p:Person,heirs:Person[]){
 const {kids}=inheritancePlan(w,p);
 const funds=estateFunds(w,p);
 return heirs.map(h=>{
  const shares=cashPlan(w,p,{kids,primary:h,valid:h},funds);
  const food=estateFood(w,p,shares);
  const placement=petPlacement(p,h);
  const extra=(amount:number)=>amount?'не хватает '+fmtMoney(amount):'хватит всем';
  const hint=food?'<span class="hint" data-candidate-food>Корм · '+extra(food.normal.extra)+
   (food.disputed?' · при споре '+extra(food.disputed.extra):'')+'</span>':'';
  const supportsAll=!!food&&!placement.shelter.length&&!food.normal.extra&&!food.disputed?.extra;
  return {h,food,placement,shares,supportsAll,hint:placementHint(p,h)+hint};
 });
}

function foodShares(food:ReturnType<typeof estateFood>){
 if(!food)return '';
 const line=(label:string,f:typeof food.normal)=>{
  const missed=f.rows.filter(r=>r.source==='shortage').map(r=>esc(r.pet.name)+' №'+r.pet.id);
  return '<div class="depot" data-food-share><b>'+label+'</b><p class="mini">Из наличных · '+fmtMoney(f.paid)+
   ' · из запаса · '+fmtMoney(f.gifts)+'</p><p class="mini">'+(missed.length?'Не хватает '+fmtMoney(f.extra)+'. Без корма останутся '+missed.join(', '):'Корма хватит всем')+'</p></div>';
 };
 return '<p><b>Корм на '+food.normal.year+' г.</b></p><p class="mini">Учитываем наличные наследника и долю наследства без других доходов и расходов. Сперва едят питомцы наследника, затем переехавшие.</p>'+
 line('При обычном разделе',food.normal)+(food.disputed?line('При споре',food.disputed):'');
}

export function willPets(p:Person,h?:Person,food?:ReturnType<typeof estateFood>){
 const {spaces,moving,shelter}=petPlacement(p,h);
 if(!moving.length&&!shelter.length)return '';
 const list=(items:typeof moving,label:string)=>items.length?'<p><b>'+label+'</b></p>'+
  items.map(c=>'<div class="mini" data-placement="'+c.id+'">'+esc(c.name)+' №'+c.id+'</div>').join(''):'';
 return '<details data-will-pets><summary>Питомцы · к наследнику '+moving.length+' · в приют '+shelter.length+'</summary>'+
  '<p class="mini">'+(h?esc(h.name+' '+h.surname)+' · свободных мест '+spaces+' из 8. Порядок переезда совпадает с очередью кормления.':'Нет живого наследника.')+'</p>'+
  list(moving,'Переедут к наследнику')+list(shelter,'Попадут в приют')+foodShares(food)+'</details>';
}

export function willAssets(w:World,p:Person,h?:Person){
 const rows=estateAssets(w,p,h);
 if(!rows.length)return '';
 const sum=rows.reduce((n,r)=>n+(r.status==='owned'?r.value:0),0);
 return '<details data-will-assets><summary>Имущество · '+rows.length+'</summary>'+
 '<p class="mini">'+(h?'Получатель · '+esc(h.name+' '+h.surname)+' №'+h.id+'. Оценка на '+w.year+' г. · '+fmtMoney(sum)+'. В денежные доли не входит.':'Без наследника имущество останется невостребованным.')+'</p>'+
 rows.map(r=>{
  const notes=[r.status==='retired'?'Скакун завершит жизненный путь':r.status==='unclaimed'?'Без наследника':r.future?'Ещё недоступно':r.stored?'Консервация сохранится':r.usable?'Можно использовать':'Требуется ремонт',
   r.listed?'Объявление снимут':'',r.care?'Ежегодный уход отключится':''].filter(Boolean);
  return '<div class="depot" data-legacy-asset="'+r.id+'"><b>'+esc(r.name)+' №'+r.id+'</b><p class="mini">Состояние '+r.condition+'% · '+fmtMoney(r.value)+'</p>'+notes.join(' · ')+'</div>';
 }).join('')+'</details>';
}
