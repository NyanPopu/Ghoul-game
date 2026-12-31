import {face,haircuts} from './portrait';
import type {World,Person} from './types';
import {everyday,activityGate,styleOptions,social,socialGate,giftGate} from './everyday';
import {ownedAssets} from './assets';
import {PROPERTY_BY_ID} from './data';
import {fmtMoney} from './core';
import {esc} from './journal';
const labels:Record<string,string>={health:'здоровье',intelligence:'интеллект',strength:'сила',agility:'ловкость',endurance:'выносливость',magic:'магия',beauty:'привлекательность',stability:'стабильность',selfControl:'самоконтроль',mood:'настроение',energy:'энергия',hunger:'голод',suspicion:'подозрения'};
export const searchBox=(label:string)=>'<label class="every-search"><span>'+label+'</span><input id="every-search" type="search" placeholder="Поиск…" autocomplete="off"></label>';
export function lookView(p:Person){const e=p.everyday;return e?[e.hair&&'Причёска: '+haircuts(p.gender)[face(p).style],e.clothes&&'Одежда: '+e.clothes,e.tattoo&&'Татуировка: '+e.tattoo].filter(Boolean).map(x=>'<div class="mini">'+esc(x)+'</div>').join(''):'';}
export function everydayPanel(w:World,p:Person){
 const groups=[...new Set(Object.values(everyday).map(d=>d.group))];
 return '<div class="sectionbar sub">Повседневная жизнь</div><div class="box every-panel">'+
 '<div class="mini muted">Занятия доступны по возрасту и году. Каждое — один раз в год.</div>'+lookView(p)+
 '<label class="every-search"><span>Найти занятие</span><input id="daily-search" type="search" placeholder="Книга, спортзал, сон…" autocomplete="off"></label>'+
 '<label class="every-search"><span>Категория</span><select id="daily-filter"><option value="">Все категории</option>'+groups.map(g=>'<option>'+esc(g)+'</option>').join('')+'</select></label>'+
 groups.map(group=>{
  const cards=Object.entries(everyday).filter(([id,d])=>d.group===group&&w.year-p.born>=d.age&&(d.from??-Infinity)<=w.year&&(d.to??Infinity)>=w.year&&(!d.supernatural||p.race!=='human')).map(([id,d])=>{
   const gate=activityGate(w,p,id);
   const detail=[d.cost?fmtMoney(d.cost):'бесплатно',d.energy?'−'+d.energy+' энергии':'',...Object.entries(d.effects).map(([k,v])=>labels[k]+' '+(v>0?'+':'')+v)].filter(Boolean).join(' · ');
   return '<div class="every-card" data-daily-card="'+id+'" data-daily-group="'+esc(group)+'"><div class="every-title"><span>'+d.icon+'</span><div><b>'+esc(d.name)+'</b><small>'+esc(detail)+'</small></div></div>'+
    (d.style?'<select aria-label="'+esc(d.name)+'" data-daily-choice="'+id+'">'+styleOptions(w,d.style,p).map(x=>'<option>'+esc(x)+'</option>').join('')+'</select>':'')+
    '<button class="mbtn small" data-daily="'+id+'"'+(gate?' disabled':'')+'>'+esc(gate||'Выполнить')+'</button></div>';
  }).join('');
  return cards?'<details class="every-group" data-daily-section open><summary>'+esc(group)+'</summary>'+cards+'</details>':'';
 }).join('')+'</div>';
}
export function socialPanel(w:World,p:Person,q:Person){
 if(q.died!=null||p.id===q.id)return '';
 const rows=Object.entries(social).map(([id,d])=>{
  const gate=socialGate(w,p,q,id);
  const title=d.name+(d.cost?' · '+fmtMoney(d.cost):'');
  return '<button class="btn" data-daily-social="'+id+'"'+(gate?' disabled':'')+'>'+esc(title)+(gate?'<span class="hint">'+esc(gate)+'</span>':'')+'</button>';
 }).join('');
 const gifts=ownedAssets(w,p).filter(a=>!giftGate(w,p,q,a.id));
 return '<details class="box every-social"><summary>Повседневное общение</summary><div class="modal-opts">'+rows+'</div>'+
 (gifts.length?'<label class="every-search"><span>Подарить семейное имущество</span><select id="daily-gift-choice">'+gifts.map(a=>'<option value="'+a.id+'">'+esc((a.nickname?a.nickname+' · ':'')+PROPERTY_BY_ID.get(a.catalogId)!.name)+' · №'+a.id+'</option>').join('')+'</select></label><button class="btn" id="daily-gift">Передать вещь</button>':'')+'</details>';
}
