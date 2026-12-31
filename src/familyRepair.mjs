                                          
import {related} from './family.mjs';
import {getRel,addRel} from './model.mjs';
import {PROPERTY_BY_ID} from './data.mjs';
import {fmtMoney} from './core.mjs';
import {noteAsset,repairCost,repairAmount,usable} from './assets.mjs';
import {tenant,depotOwner} from './depot.mjs';
import {careCatalog} from './companions.mjs';
import {esc} from './journal.mjs';

export function familyQuotes(w      ,payer       ,owner       ){
 if(payer===owner||w.people.get(payer.id)!==payer||w.people.get(owner.id)!==owner||
    payer.died!=null||owner.died!=null||w.year-payer.born<18||(payer.jailedUntil??0)>w.year||
    !getRel(payer,owner.id)?.met||!getRel(owner,payer.id)?.met||!related(w,payer,owner))return [];
 return (owner.assetRecords??[]).flatMap(a=>{
  const d=PROPERTY_BY_ID.get(a.catalogId);
  if(!d||!['house','flat','estate'].includes(d.kind)||d.region!==owner.location||
   ['n_mill','o_shop'].includes(d.id)||a.owners[a.owners.length-1]?.id!==owner.id||
   a.status!=='owned'||a.listing||a.stored||a.madeYear>w.year||a.condition>=25||
   a.restoredYear===w.year||tenant(w,a)||depotOwner(w,a))return [];
  const cost=repairCost(a),after=a.condition+repairAmount(a);
  const key=[w.year,payer.id,owner.id,a.id,a.owners.length,a.condition,cost].join('_');
  return [{a,cost,after,key,label:d.name+' №'+a.id}];
 }).sort((a,b)=>a.a.condition-b.a.condition||a.a.id-b.a.id);
}
function fund(w      ,payer       ,owner       ,key       ){
 const row=familyQuotes(w,payer,owner).find(r=>r.key===key);
 if(!row||w.pending)return 'Условия изменились. Проверьте жильё заново.';
 if(payer.money<row.cost)return 'Не хватает '+fmtMoney(row.cost-payer.money);
 const before=row.a.condition;
 payer.money-=row.cost;row.a.condition=row.after;row.a.restoredYear=w.year;
 addRel(owner,payer,w.year,{trust:6,affection:3});
 addRel(payer,owner,w.year,{trust:2});
 const amount=fmtMoney(row.cost);
 w.history.push({year:w.year,type:"Семья",title:"Семейный ремонт",people:[payer.id,owner.id],
  text:payer.name+" "+payer.surname+" → "+owner.name+" "+owner.surname+" · "+row.label+" · "+amount,
  repairAid:{asset:row.a.id,cost:row.cost,before,after:row.after}});
 noteAsset(w,owner,'Ремонт жилья · '+row.label+' · помощь от '+payer.name+' '+payer.surname+' · '+amount);
 noteAsset(w,payer,'Ремонт для семьи · '+owner.name+' '+owner.surname+' · '+row.label+' · −'+amount);
 return 'Ремонт завершён · '+row.label+' · '+amount;
}
export function payFamilyRepair(w      ,p       ,q       ,key       ){
 if(w.playerId!==p.id)return 'Активный герой изменился';
 return fund(w,p,q,key);
}
export function familyRepairView(w      ,p       ,q       ){
 const rows=familyQuotes(w,p,q);
 if(!rows.length)return '';
 return '<div class="box life-panel" data-family-repair><div class="boxtitle">Ремонт для семьи</div>'+
 '<p class="mini">После ремонта жильё останется у владельца. Его доверие +6, привязанность +3. Один ремонт объекта в год.</p>'+
 rows.map(({a,key,after,cost,label})=>'<div class="mini"><b>'+esc(label)+'</b> · '+a.condition+'% → '+after+'%'+
 (usable(w,{...a,condition:after})?' · снова пригодно для жизни':'')+'</div><button class="mbtn small" data-help-home="'+key+'" '+(w.pending||p.money<cost?'disabled':'')+'>Оплатить · '+fmtMoney(cost)+'</button>'+
 (p.money<cost?'<div class="mini">Не хватает '+fmtMoney(cost-p.money)+'</div>':'')).join('')+'</div>';
}

                                                                                      
function candidate(w      ,p       ,q       ){
 if((getRel(q,p.id)?.trust??0)<40||(getRel(p,q.id)?.trust??0)<25)return [];
 return familyQuotes(w,q,p).filter(r=>p.money<r.cost&&q.money>=r.cost+1000);
}
export function proposeHome(w      ,p       ){
 if(w.playerId!==p.id||p.homeOffer?.year===w.year||!p.assetRecords?.some(a=>a.status==='owned'&&a.condition<25))return;
 const choices=p.rels.flatMap(r=>{
  const q=w.people.get(r.with);
  return q&&r.met?candidate(w,p,q).map(row=>({q,row,trust:getRel(q,p.id) .trust})):[];
 });
 choices.sort((a,b)=>a.row.a.condition-b.row.a.condition||b.trust-a.trust||a.q.id-b.q.id);
 if(!choices.length)return;
 const {q,row}=choices[0];
 p.homeOffer={year:w.year,donor:q.id,asset:row.a.id,key:row.key};
 return noteAsset(w,p,q.name+' '+q.surname+' предлагает оплатить ремонт · '+row.label+'. Ответьте в разделе «Имущество» до конца года.');
}
function checkOffer(w      ,p       ){
 const offer=p.homeOffer;
 if(!offer||offer.closed||offer.year!==w.year||w.playerId!==p.id||p.died!=null)return;
 const donor=w.people.get(offer.donor);
 if(!donor)return;
 const row=candidate(w,p,donor).find(x=>x.key===offer.key&&x.a.id===offer.asset);
 if(row)return {offer,donor,row};
}
export function respondHome(w      ,p       ,key       ,yes        ){
 const active=checkOffer(w,p);
 if(!active||active.offer.key!==key||w.pending)return 'Предложение уже недоступно';
 active.offer.closed=true;
 if(!yes)return noteAsset(w,p,'Отказ от помощи с ремонтом · '+active.row.label+'.');
 return fund(w,active.donor,p,key);
}
export function offerPanel(w      ,p       ){
 const active=checkOffer(w,p);if(!active)return '';
 const {donor:q,row:r}=active;
 return `<div class="box life-panel" data-home-offer>
 <div class="boxtitle">Семья предлагает помощь</div>
 <p class="mini">${esc(q.name+' '+q.surname)} предлагает оплатить ремонт до конца ${w.year} года. Деньги спишутся у родственника только после вашего согласия.</p>
 <b>${esc(r.label)}</b><p class="mini">${r.a.condition}% → ${r.after}% · ${fmtMoney(r.cost)} · без возврата долга</p>
 <div class="row-actions"><button class="mbtn small primary" data-home-yes="${r.key}" ${w.pending?'disabled':''}>Принять помощь</button>
 <button class="mbtn small" data-home-no="${r.key}" ${w.pending?'disabled':''}>Отказаться</button></div></div>`;
}
export function validateOffer(w      ,p       ){
 const o=p.homeOffer;if(o===undefined)return;
 if(!o||o.year!==w.year||!w.people.has(o.donor)||o.donor===p.id||!Number.isSafeInteger(o.asset)||o.asset<=0||
    typeof o.key!=='string'||o.key.length>160||!o.key.startsWith([o.year,o.donor,p.id,o.asset,''].join('_'))||
    o.closed!==undefined&&o.closed!==true)throw Error('Повреждено предложение ремонта');
}

export function validateAid(w      ){
 const visits=new Set        ();
 for(const e of w.history){
  const v=e.petAid;
  if(v!==undefined){
   if(!v||e.repairAid!==undefined||typeof v.kind!=='string'||!Object.prototype.hasOwnProperty.call(careCatalog,v.kind)||
     !Number.isSafeInteger(v.pet)||v.pet<1||typeof v.automatic!=='boolean'||!['food','vet'].includes(v.service)||
     v.cost!==careCatalog[v.kind].food*(v.service==='vet'?3:1)||!Number.isInteger(e.year)||e.year>w.year||
     !Array.isArray(e.people)||e.people.length!==2||e.people[0]===e.people[1]||e.people.some(id=>!w.people.has(id))||
     typeof e.text!=='string')throw Error('Повреждена запись помощи питомцу');
   const key=e.year+'_'+v.pet;
   if(v.service==='vet'){
    if(visits.has(key))throw Error('Повторная оплата ветеринара');
    visits.add(key);
   }
  }
  const a=e.repairAid;
  if(a===undefined)continue;
  if(!a||!Number.isSafeInteger(a.cost)||a.cost<=0||!Number.isSafeInteger(a.asset)||a.asset<=0||
     !Number.isInteger(e.year)||e.year>w.year||!Array.isArray(e.people)||e.people.length!==2||
     e.people[0]===e.people[1]||e.people.some(id=>!w.people.has(id))||typeof e.text!=='string'||
     !Number.isFinite(a.before)||a.before<0||a.before>=25||!Number.isFinite(a.after)||
     a.after<=a.before||a.after>100)throw Error('Повреждена запись семейного ремонта');
 }
}
export function aidBook(w      ,p       ){
 const rows=w.history.slice(-1200).filter(e=>(e.repairAid||e.petAid)&&e.people.includes(p.id)).reverse();
 if(!rows.length)return '';
 let paid=0,received=0;
 for(const e of rows){
  const cost=(e.petAid??e.repairAid ).cost;
  if(e.people[0]===p.id)paid+=cost;
  else received+=cost;
 }
 return `<details class="box life-panel" data-aid-book style="overflow-wrap:anywhere">
 <summary style="cursor:pointer">Семейные расходы · ${rows.length}</summary>
 <p class="mini">По сохранившимся записям хроники</p>
 <b>Оплачено для родных · ${fmtMoney(paid)}</b><br>
 <b>Помощь родных · ${fmtMoney(received)}</b>
 <div style="max-height:40vh;overflow:auto">${rows.map(e=>{
  const v=e.petAid;
  if(v){
   const [payer,owner]=e.people.map(id=>w.people.get(id) );
   const name=(q       )=>esc(q.name+' '+q.surname);
   return `<p class="mini" data-pet-expense><b>${e.year} · ${v.service==='vet'?'Ветеринар':'Корм'} · ${fmtMoney(v.cost)}</b><br>
   ${v.automatic?'Семейная встреча':'Личная помощь'} · питомец №${v.pet}<br>
   Плательщик — ${name(payer)}<br>Владелец — ${name(owner)}<br>${esc(e.text)}</p>`;
  }
  const a=e.repairAid ;
  return `<p class="mini"><b>${e.year} · ${e.people[0]===p.id?'Вы оплатили':'Вам помогли'} · ${a.before}% → ${a.after}%</b><br>${esc(e.text)}</p>`;
 }).join('')}</div></details>`;
}
