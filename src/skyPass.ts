import type {World,Person,Region} from './types';
import {veinPanel,legacyRoute} from './skyLegacy';
import {RACES} from './races';
import {relocateWithWarning} from './bansheeWarning';
import {clamp} from './core';
import {esc} from './journal';
import {noteLife} from './life';

const skill=RACES.dragon.abilities.find(x=>x.id==='dragonForm')!;
const title='Тень над перевалом';
const tracks={high:'Над облаками',watch:'Дозор у стен'};
type Track=keyof typeof tracks;
export type Crossing={year:number;from:string;to:string;mode:Track;scale:number;seen:number;guard:number};
const sky=(id:string)=>id!=='underground'&&id!=='forgotten';
const point=(w:World,id:string)=>w.regions.find(r=>r.id===id);
const wind=(p:Person)=>p.nature?.element?.split(' + ').includes('Ветер');
const celestial=(p:Person)=>p.nature?.forms.includes('path1');
function active(w:World,p:Person){
  // Берём год уже оплаченной способности, в том числе из сохранения до появления маршрутов.
  return p.race==='dragon' && p.nature?.useYear===w.year &&
    w.flags['cd_'+p.id+'_'+skill.id]===w.year+skill.cooldownYears;
}
function gate(w:World,p:Person){
  if(p.died!=null||w.pending||p.id!==w.playerId||w.people.get(p.id)!==p||(p.jailedUntil??0)>w.year)return 'Сейчас взлететь нельзя.';
  if(!active(w,p))return 'В год применения «Драконьей формы» можно один раз перелететь в другой регион.';
  if(p.nature?.crossings?.some(a=>a.year===w.year))return 'В этом году перелёт уже состоялся.';
  if(!sky(p.location))return 'Для взлёта выйди под открытое небо.';
  if(point(w,p.location)?.claim)return 'Взлёт закрыт на время осады.';
  if(p.needs.energy<8)return 'Нужно 8 энергии.';
  return '';
}
function quote(p:Person,r:Region,mode:Track){
  const high=mode==='high';
  const scale=(high?16:8)+Math.ceil(clamp(r.danger)/20)-(wind(p)?4:0);
  const seen=high?(celestial(p)?0:3):12;
  const guard=high?0:clamp(100-(r.guard??0),0,8);
  return {scale,seen,guard};
}
export function crossPass(w:World,p:Person,year:number,from:string,to:string,mode:string){
  const r=point(w,to);
  if(w.year!==year||p.location!==from||from===to||!r||!sky(to)||
    (mode!=='high'&&mode!=='watch'))return 'Маршрут недоступен.';
  const no=gate(w,p);
  if(no)return no;
  if(r.claim)return 'Во время осады посадка закрыта.';
  const cost=quote(p,r,mode);
  if(p.gauges.scale<cost.scale)return 'Не хватает силы чешуи.';
  const seen=clamp(100-p.stats.suspicion,0,cost.seen);
  p.gauges.scale-=cost.scale;p.needs.energy-=8;p.stats.suspicion+=seen;
  if(cost.guard)r.guard=(r.guard??0)+cost.guard;
  const row:Crossing={year,from,to,mode,...cost,seen};
  (p.nature!.crossings??=[]).push(row);
  relocateWithWarning(p,to);
  if(!p.visited.includes(to))p.visited.push(to);
  const text=mode==='high'?'На перевале ненадолго стемнело.':'С дозорных башен видны следы обходной тропы. Защита +'+Number(cost.guard.toFixed(2))+'.';
  w.history.push({year,type:'Дорога',title,text,people:[],crossing:{actor:p.id,from,to}});
  if(w.history.length>4000)w.history.splice(0,1500);
  return noteLife(w,p,tracks[mode]+' · '+r.name+'. Чешуя −'+cost.scale+', энергия −8, подозрения +'+Number(seen.toFixed(2))+'.');
}
export function validateCrossings(w:World){
  const fail=()=>{throw Error('Повреждены сведения о перелёте дракона');};
  for(const p of w.people.values()){
    const data=p.nature?.crossings;
    if(data===undefined)continue;
    if(p.race!=='dragon'||!Array.isArray(data)||!data.length)return fail();
    let last=-Infinity;
    for(const a of data){
      if(!a||!Number.isSafeInteger(a.year)||a.year<p.born||a.year>(p.died??w.year)||
         a.year-last<skill.cooldownYears || !point(w,a.to)||!point(w,a.from)||!sky(a.to)||!sky(a.from)||
         a.from===a.to || (a.mode!=='high'&&a.mode!=='watch'))return fail();
      const high=a.mode==='high',price=high?16:8;
      if(!Number.isInteger(a.scale)||a.scale<price-4||a.scale>price+5||
        !Number.isFinite(a.seen)||a.seen<0||a.seen>(high?3:12)||
        !Number.isFinite(a.guard)||a.guard<0||a.guard>(high?0:8))return fail();
      last=a.year;
    }
  }
}
export function passChoices(w:World,p:Person,id:string){
  const r=point(w,id);
  if(!r||!sky(id)||id===p.location||gate(w,p))return '';
  if(r.claim)return '<p>Регион осаждён. Посадка закрыта.</p>';
  const option=(mode:Track)=>{
    const {scale,seen,guard}=quote(p,r,mode);
    const lack=p.gauges.scale<scale;
    return '<button data-pass-mode="'+mode+'" data-from="'+esc(p.location)+'" data-to="'+esc(id)+'" data-year="'+w.year+'"'+(lack?' disabled':'')+'><b>'+
      tracks[mode]+'</b><br>Чешуя −'+scale+' · подозрения +'+seen+
      (mode==='watch'?' · защита +'+Number(guard.toFixed(2)):'')+(lack?'<br>Не хватает чешуи':'')+'</button>';
  };
  return legacyRoute(w,p,id)+'<p class="mini">Опасность региона · '+Math.round(r.danger)+' из 100. Чем опаснее посадка, тем больше урон чешуе.</p>'+option('high')+option('watch');
}
export function passPanel(w:World,p:Person){
  if(p.race!=='dragon')return '';
  const locked=gate(w,p);
  const targets=w.regions.filter(r=>sky(r.id)&&r.id!==p.location);
  const past=(p.nature?.crossings??[]).slice(-5).reverse().map(a=>
    '<p class="mini">'+a.year+' г. · '+tracks[a.mode]+'<br>'+esc(point(w,a.from)!.name)+' → '+esc(point(w,a.to)!.name)+
    ' · чешуя −'+a.scale+' · подозрения +'+Number(a.seen.toFixed(2))+' · защита +'+Number(a.guard.toFixed(2))+'</p>').join('');
  return '<details id="dragon-pass" class="box"><summary>'+title+'</summary>'+
    (locked?'<p>'+locked+'</p>':
    '<p>До конца года можно сменить место жительства. Полёт отнимет 8 энергии. Транспорт не изнашивается.</p>'+
    (wind(p)?'<p>Стихия ветра бережёт 4 чешуи.</p>':'')+(celestial(p)?'<p>Небесный дракон не оставляет тени над облаками.</p>':'')+
    '<label>Где приземлиться<select id="pass-to">'+targets.map(r=>'<option value="'+esc(r.id)+'">'+esc(r.name)+'</option>').join('')+
    '</select></label><div id="pass-choices" aria-live="polite">'+passChoices(w,p,targets[0]?.id??'')+'</div>')+
    veinPanel(w,p)+(past?'<b>Последние перелёты</b>'+past:'')+'</details>';
}
