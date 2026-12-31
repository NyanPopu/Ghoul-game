import {walkPartners,guestOptions,foodRecipients,vetRecipients} from './familyWalk';
import type {World,Person} from './types';
import {PETS} from './data';
import {reclaimBlock,careCatalog,foodForecast,settlePetBlock,settlingEnergy,petOwnershipYears,type Companion} from './companions';
import {currentCase,charges} from './justice';
import {getPublicity} from './publicity';
import {fmtMoney} from './core';
import {esc,publicLines} from './journal';
const button=(attr:string,id:string,label:string,off=false)=>'<button class="mbtn small" data-'+attr+'="'+id+'"'+(off?' disabled':'')+'>'+label+'</button>';
const stat=(label:string,v:number)=>'<div class="kv"><span>'+label+'</span><b>'+Math.round(v)+'/100</b></div><div class="life-meter" aria-label="'+label+'"><div style="width:'+v+'%"></div></div>';
const disabled=(w:World,p:Person)=>!!w.pending||(p.jailedUntil??0)>w.year;
function petOwnership(w:World,c:Companion){
 const years=petOwnershipYears(c);
 return '<details data-pet-owners><summary>Хозяева · '+c.owners.length+'</summary>'+
  c.owners.map((id,i)=>{
   const owner=w.people.get(id);
   return '<div class="mini">'+esc(owner?owner.name+' '+owner.surname:'Неизвестный хозяин')+
    ' · №'+id+' · '+(years[i]===null?'год неизвестен':years[i]+' г.')+'</div>';
  }).join('')+'</details>';
}
export function companionPanel(w:World,p:Person){
 const clean=publicLines(w);
 const block=disabled(w,p),list=p.companions??[],live=list.filter(c=>c.status==='home'),past=list.filter(c=>c.status!=='home');
 const forecast=foodForecast(w,p);
 const foodPanel=forecast.rows.length?'<details class="box" data-pet-forecast><summary>Корм на '+forecast.year+' г. · '+fmtMoney(forecast.paid)+' из наличных</summary>'+
  '<p class="mini">Прогноз при текущем остатке денег. До кормления баланс может измениться. Запас действует один год и списывается при передаче в приют.</p>'+
  forecast.rows.map(({pet,cost,source},index)=>'<div class="depot"><div class="kv"><span>'+(index+1)+'. '+esc(pet.name)+'</span><b>'+
   (source==='gift'?(pet.foodGift?.donor===p.id?'Оплачено заранее':'Запас от семьи'):source==='cash'?fmtMoney(cost):'Не хватает на корм · '+fmtMoney(cost))+'</b></div>'+
   (index?button('pet-care',pet.id+':food-first','Кормить первым',block||w.year-p.born<6):'')+
   (source!=='gift'&&w.year-p.born>=18?button('pet-care',pet.id+':stock-food','Купить запас · '+fmtMoney(cost),block||p.money<cost):'')+'</div>').join('')+
  (forecast.extra?'<p class="mini">Чтобы хватило всем, добавьте '+fmtMoney(forecast.extra)+'.</p>':'')+'</details>':'';
 const recipients=foodRecipients(w,p);
 const gifts=recipients.length?'<details class="box food-gifts"><summary>Корм для питомцев родных</summary><p class="mini">Оплатить питание на следующий год. Доверие родственника +3. При наследовании запас сохранится, при передаче в приют он спишется. Возврата денег нет.</p>'+
  recipients.map(({q,c,price})=>'<div class="depot"><b>'+esc(q.name+' '+q.surname)+'</b><br>'+esc(c.name)+' №'+c.id+' · '+
   (c.foodGift?'Запас на '+(w.year+1)+' г. есть':button('food-gift',q.id+':'+c.id,'Подарить корм · '+fmtMoney(price),p.money<price))+'</div>').join('')+'</details>':'';
 const vet=vetRecipients(w,p).filter(({c})=>c.health<100||c.vetYear===w.year);
 const vetPanel=vet.length?'<details class="box" data-vet-help><summary>Ветеринар для питомцев родных</summary>'+
  '<p class="mini">Один приём в год на питомца. До +30 здоровья и +3 доверия хозяина.</p>'+
  vet.map(({q,c,price,key})=>'<div class="depot"><b>'+esc(c.name)+'</b> · '+esc(q.name+' '+q.surname)+' · здоровье '+c.health+'/100<br>'+
   (c.vetYear===w.year?'Приём в этом году уже оплачен':button('vet-gift',key,'Оплатить приём · '+fmtMoney(price),p.money<price))+'</div>').join('')+'</details>':'';
 const guests=live.length?guestOptions(walkPartners(w,p)):'';
 const items=live.map(c=>{
  const d=careCatalog[c.kind],kind=PETS.find(x=>x.id===c.kind)!;
  const btn=(act:string,label:string,off=false)=>button('pet-care',c.id+':'+act,label,block||off);
  const reason=settlePetBlock(w,p,c);
  const settle=c.arrival?.year===w.year?'<div class="depot" data-pet-settle><b>Новый дом</b>'+
   (c.arrival.settled?'<p class="mini">Питомцу уже помогли освоиться.</p>':
    '<p class="mini">Организовать тихое место · '+settlingEnergy+' энергии, до +6 привязанности.</p>'+
    btn('settle','Помочь освоиться',!!reason)+(reason?'<p class="mini">'+reason+'</p>':''))+'</div>':'';
  return '<div class="box life-panel pet-detail"><div class="boxtitle">🐾 '+esc(c.name)+'</div><div class="mini muted">'+esc(kind.name)+' · '+(w.year-c.born)+' лет · ID '+c.id+' · содержание '+fmtMoney(d.food)+'/год</div>'+
   (c.foodGift?'<div class="mini">'+(c.foodGift.donor===p.id?'Корм оплачен заранее на ':'Семья оплатила корм на ')+(w.year+1)+' г.</div>':'')+
   settle+stat('Здоровье',c.health)+stat('Сытость',100-c.hunger)+stat('Привязанность',c.bond)+stat('Обучение',c.training)+
   '<div class="mini muted">Привязанность 65+, навык 45+: ежегодный бонус к '+({stability:'стабильности',selfControl:'самоконтролю',intelligence:'интеллекту',agility:'ловкости',magic:'магии'}[d.stat]??'показателю')+'.</div>'+
   '<div class="row-actions">'+btn('care','Уход · '+fmtMoney(d.food),c.careYear===w.year||p.money<d.food||p.needs.energy<5)+btn('train','Обучить',c.trainYear===w.year||c.health<40||c.hunger>65||p.needs.energy<12)+btn('vet','Ветеринар · '+fmtMoney(d.food*3),c.vetYear===w.year||p.money<d.food*3)+btn('feed','Покормить · '+fmtMoney(Math.ceil(d.food/2)),c.feedYear===w.year||p.money<Math.ceil(d.food/2)||w.year-p.born<6)+btn('walk','Прогулка',c.walkYear===w.year||c.health<30||c.hunger>75||p.needs.energy<6||w.year-p.born<6)+btn('play','Поиграть',c.playYear===w.year||c.health<30||c.hunger>75||p.needs.energy<4||w.year-p.born<6)+btn('rename','Кличка')+btn('shelter','Передать в приют')+'</div>'+
   (c.walkYear===w.year?'<div class="mini muted">В этом году вы уже гуляли вместе.</div>':
    '<details class="family-walk"><summary>Семейная прогулка</summary><p class="mini">Вместо обычной прогулки. Нужно 6 энергии у вас и 4 у спутника. Доверие у обоих +4, привязанность питомца +10.</p>'+
    (guests?'<label class="field">С кем пойти<select style="width:100%;min-width:0" id="walk-'+c.id+'">'+guests+'</select></label><div class="row-actions">'+button('family-walk',String(c.id),'Гулять вместе',block||c.health<30||c.hunger>75||p.needs.energy<6)+'</div>':'<div class="mini">Нужен знакомый родственник в этом регионе с взаимным доверием от 25 и запасом энергии. Оба участника должны быть старше 5 лет, хотя бы один — взрослым.</div>')+'</details>')+
   petOwnership(w,c)+'<details><summary>История питомца</summary>'+c.history.slice().reverse().map(e=>'<div class="mini">'+e.year+' · '+esc(clean(e.text))+'</div>').join('')+'</details></div>';
 }).join('');
 const arch=past.length?'<details class="box life-panel" data-shelter><summary>Память о питомцах ('+past.length+')</summary>'+past.slice().reverse().map(c=>'<div class="mini">'+esc(c.name)+' · '+(c.ended??w.year)+' · '+(c.status==='shelter'?'передан в приют · '+(reclaimBlock(w,p,c)||button('pet-care',c.id+':reclaim','Вернуть домой до конца '+Math.min(c.ended!+2,c.born+c.lifeSpan-1)+' г.')):'завершение жизни')+petOwnership(w,c)+'</div>').join('')+'</details>':'';
 return '<div class="sectionbar sub">Питомцы · '+live.length+'/8</div><div class="box life-panel"><div class="mini">Ежегодный уход из наличных, возраст, здоровье и привязанность. Питомцы остаются в семье при наследовании.</div><div class="row-actions">'+button('act','pets','Зоомагазин',block||w.year-p.born<6||live.length>=8)+'</div></div>'+foodPanel+gifts+vetPanel+items+arch;
}
export function lawPanel(w:World,p:Person){
 const c=currentCase(p),all=p.justice??[];
 if(!all.length)return '';
 const off=disabled(w,p);
 const outcome={open:'Рассмотрение',cleared:'Оправдан(а)',fine:'Штраф',custody:'Заключение'};
 return '<div class="box life-panel"><div class="boxtitle">⚖️ Судебные дела</div>'+
 (c?'<div class="mini"><b>'+charges[c.charge]+' №'+c.id+'</b> · '+c.year+' г.</div>'+stat('Вес улик',c.evidence)+
 '<div class="mini muted">Дело будет рассмотрено автоматически при переходе года, если не выбрать способ защиты. Адвокат уменьшает вес улик, но не гарантирует оправдание.</div><div class="row-actions">'+button('court','contest','Оспорить обвинение',off)+button('court','counsel','Защитник · $1 500',off||p.money<1500)+button('court','accept','Признать вину',off)+'</div>':'')+
 '<details'+(c?'':' open')+'><summary>История дел ('+all.length+')</summary>'+all.slice().reverse().map(x=>'<div class="histrow"><span class="histyear">'+x.year+'</span><div><b>'+charges[x.charge]+' №'+x.id+'</b><div class="mini">'+outcome[x.outcome]+(x.fine?' · '+fmtMoney(x.fine):'')+(x.until?' · срок до '+x.until:'')+(x.release?' · освобождение '+x.release:'')+'</div></div></div>').join('')+'</details></div>';
}
export function famePanel(w:World,p:Person){
 if(w.year-p.born<16)return socialPanel(w,p);
 const n=getPublicity(p),off=disabled(w,p),used=off||n.private||n.actionYear===w.year||p.needs.energy<14;
 const audience=w.year>=1900?'Аудитория СМИ':w.year>=1800?'Читатели и зрители':'Почитатели';
 return '<div class="box life-panel"><div class="boxtitle">✨ Публичная жизнь</div>'+stat('Известность',n.fame)+'<div class="kv"><span>'+audience+'</span><b>'+n.audience.toLocaleString('ru-RU')+'</b></div><div class="kv"><span>Доход за прошлый год</span><b>'+fmtMoney(n.revenue)+'</b></div><div class="kv"><span>Опубликовано трудов</span><b>'+n.works+'</b></div><div class="kv"><span>Режим</span><b>'+(n.private?'Закрытый':'Открытый')+'</b></div>'+
 '<div class="row-actions">'+button('publicity','show','Выступление · $300',used||p.money<300)+button('publicity','publish','Публикация · $600',used||p.money<600||p.stats.intelligence<40)+button('publicity','benefit','Благотворительная встреча · $1 200',used||p.money<1200)+button('publicity','interview',w.year>=1900?'Интервью':'Встреча с хронистом',used||n.fame<35)+button('publicity','privacy',n.private?'Вернуться к публике':'Уйти от публичности',off||n.privacyYear===w.year)+'</div>'+
 '<div class="mini muted">Одно публичное действие в год · 14 энергии. Известность 40+ даёт доход. Для сверхъестественных существ открытость повышает подозрения; закрытый режим их уменьшает.</div></div>'+socialPanel(w,p);
}

import {networks,total,thresholds,socialBlock,rewards} from './networks';
function socialPanel(w:World,p:Person){
 const n=getPublicity(p),s=n.social;
 const live=networks.filter(d=>w.year>=d.start&&w.year-p.born>=d.age);
 if(!live.length)return '';
 const sum=total(s),next=thresholds.find(t=>t>(s?.peak??0));
 const fmt=(v:number)=>v.toLocaleString('ru-RU');
 return `<section class="box life-panel" data-networks>
 <div class="boxtitle">📱 Соцсети</div>
 ${w.year-p.born<16?stat('Известность',n.fame):''}
 <div class="kv"><span>Всего подписчиков</span><b>${fmt(sum)}</b></div>
 ${next?stat('Прогресс к '+fmt(next),Math.floor(sum/next*100)):'<div class="mini">Все рубежи пройдены</div>'}
 <div class="mini muted">${next?'Ещё '+fmt(next-sum)+' до бонуса +'+rewards[thresholds.indexOf(next)]+' к известности. ':''}В каждой сети можно публиковаться раз в год. Регулярные выпуски ускоряют рост и поддерживают известность. За год тишины сеть теряет 10% аудитории.</div>
 ${live.map(d=>{
 const c=s?.channels.find(x=>x.id===d.id),reason=socialBlock(w,p,n,d);
 return `<div class="kv"><b>${d.name}</b><span>${fmt(c?.followers??0)} подписч.</span></div>
 <div class="mini muted">С ${d.start} г. · Публикаций ${c?.posts??0}${d.id==='of'?' · 18+ · $2 за подписчика в год выпуска, до $50 000':''}</div>
 <div class="row-actions">${button('publicity','post-'+d.id,reason||d.label+' · ⚡ '+d.energy,!!reason)}</div>`;
 }).join('')}</section>`;
}
