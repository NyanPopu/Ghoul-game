import {careEligible,manageAsset,ownedAssets,repairCost,repairAmount,usable} from './assets.mjs';
import {depotOwner} from './depot.mjs';
import {PROPERTY_BY_ID} from './data.mjs';
import {fmtMoney} from './core.mjs';
                                          

export function repairOptions(w      ,p       ){
 if(w.playerId!==p.id||w.people.get(p.id)!==p||p.died!=null||w.pending||(p.jailedUntil??0)>w.year)return [];
 return ownedAssets(w,p).filter(a=>careEligible(a)&&a.owners[a.owners.length-1]?.id===p.id&&a.condition<100&&
  a.restoredYear!==w.year&&!a.listing&&a.madeYear<=w.year).sort((a,b)=>a.condition-b.condition||a.id-b.id).map(a=>{
  const cost=repairCost(a),after=Math.min(100,a.condition+repairAmount(a)),depot=depotOwner(w,a)?.detail?.id;
  const key=[w.year,p.id,a.id,a.condition,cost,Number(a.stored),depot].join('_');
  const label=PROPERTY_BY_ID.get(a.catalogId) .name+' №'+a.id;
  const use=a.stored?'На консервации':!usable(w,a)&&usable(w,{...a,condition:after})?'Снова в работе после ремонта':depot?'Склад предприятия №'+depot:'В работе';
  return {id:a.id,key,label,cost,after,condition:a.condition,use};
 });
}
export function batchRepair(w      ,p       ,keys         ){
 const options=new Map(repairOptions(w,p).map(row=>[row.key,row]));
 if(!keys.length||keys.length!==new Set(keys).size||keys.some(k=>!options.has(k)))return 'Список изменился. Выберите объекты заново.';
 const selected=keys.map(k=>options.get(k) );
 const total=selected.reduce((sum,row)=>sum+row.cost,0);
 if(p.money<total)return 'Не хватает '+fmtMoney(total-p.money)+'. Ремонт не начат.';
 for(const row of selected)manageAsset(w,p,row.id+':repair');
 return 'Отремонтировано объектов · '+selected.length+' · −'+fmtMoney(total);
}
export function repairsView(w      ,p       ){
 const rows=repairOptions(w,p);if(!rows.length)return '';
 const pct=(n       )=>Number(n.toFixed(2)).toLocaleString('ru-RU')+'%';
 return `<details class="box life-panel" data-repairs><summary>Общий ремонт · ${rows.length}</summary>
 <p class="mini">Сначала самые изношенные. Ниже 25% объект не работает. Ремонт доступен раз в год и не снимает консервацию.</p>
 ${rows.map(r=>`<label class="repair-item"><input type="checkbox" value="${r.key}" data-cost="${r.cost}"><span><b>${r.label}</b><br>${pct(r.condition)} → ${pct(r.after)} · ${fmtMoney(r.cost)}<br>${r.use}</span></label>`).join('')}
 <div class="row-actions"><button class="mbtn small" data-urgent ${rows.some(r=>r.condition<25)?'':'disabled'}>Выбрать ниже 25%</button><button class="mbtn small" data-clear-repairs>Сбросить</button></div>
 <div class="mini" aria-live="polite" data-repair-total>Выберите объекты</div>
 <button class="mbtn small primary" data-approve-repairs disabled>Оплатить ремонт</button></details>`;
}
export function bindRepairs(root            ,w      ,p       ,done                       ){
 const box=root.querySelector             ('[data-repairs]');if(!box)return;
 const items=[...box.querySelectorAll                  ('input[data-cost]')];
 const submit=box.querySelector                   ('[data-approve-repairs]') ;
 const urgent=new Set(repairOptions(w,p).filter(r=>r.condition<25).map(r=>r.key));
 function update(){
  const selected=items.filter(i=>i.checked),total=selected.reduce((sum,i)=>sum+Number(i.dataset.cost),0);
  submit.disabled=!selected.length||total>p.money;
  box .querySelector('[data-repair-total]') .textContent='Выбрано · '+selected.length+' · '+fmtMoney(total)+(total>p.money?' · не хватает '+fmtMoney(total-p.money):' · останется '+fmtMoney(p.money-total));
  return {selected,total};
 }
 box.addEventListener('change',update);
 box.querySelector('[data-urgent]') .addEventListener('click',()=>{items.forEach(i=>i.checked=urgent.has(i.value));update();});
 box.querySelector('[data-clear-repairs]') .addEventListener('click',()=>{items.forEach(i=>i.checked=false);update();});
 submit.addEventListener('click',()=>{
  const {selected,total}=update();
  if(!submit.disabled&&window.confirm('Оплатить ремонт '+selected.length+' объектов за '+fmtMoney(total)+'?'))done(batchRepair(w,p,selected.map(i=>i.value)));
 });
}
