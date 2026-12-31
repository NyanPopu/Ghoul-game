import {getRel} from './model';
import {esc} from './journal';
import {relocateWithWarning} from './bansheeWarning';
import type {World,Person} from './types';
import type {TrialRecord} from './fallenTrial';

type Flight={year:number;by:number;from:string;to:string};
export type Wings={
  trials:[TrialRecord,TrialRecord];last:number;streak:number;
  keeper?:{year:number;person:number};flights:Flight[];
};
const sites=['evermore','forgotten'];
const ready=(w:World,p:Person)=>p.died==null&&(p.jailedUntil??-Infinity)<=w.year;
function kin(w:World,p:Person){
  return [...p.parents,...p.children].map(id=>w.people.get(id)).filter((q):q is Person=>
    !!q&&q.race!=='ghost'&&ready(w,q)&&q.location===p.location&&w.year-q.born>=12&&
    !!getRel(p,q.id)?.met&&!!getRel(q,p.id)?.met);
}
export function growWings(w:World,p:Person){
  const n=p.nature?.wings;
  if(!n||p.died!=null||w.year<=n.last||n.streak===3)return;
  const previous=n.streak;
  n.streak=p.gauges.balance>=80?(n.last===w.year-1?previous+1:1):0;
  n.last=w.year;
  if(n.streak===3){
    const text='Оба пера раскрылись. Теперь ими можно поделиться в «Активностях».';
    p.memories.push(w.year+' · '+text);
    w.history.push({year:w.year,type:'Семейная память',title:'Парные перья',text,people:[p.id]});
  }
}
function canUse(w:World,p:Person,n:Wings){
  return n.streak===3&&n.flights.length<2&&!n.flights.some(row=>row.year===w.year)&&
    p.needs.energy>=8&&ready(w,p)&&!w.pending;
}
export function wingsAction(w:World,p:Person,owner:number,year:number,act:string,other?:number){
  const g=w.people.get(owner),n=g?.nature?.wings,deny='Перо сейчас недоступно.';
  if(!g||!n||w.year!==year||p.id!==w.playerId||w.people.get(p.id)!==p||w.pending||
      !ready(w,p)||n.streak!==3||n.flights.length>=2)return deny;
  if(act==='share'){
    if(g!==p||n.keeper)return deny;
    const q=kin(w,p).find(q=>q.id===other);
    if(!q)return 'Нужен знакомый родитель или ребёнок с 12 лет поблизости.';
    n.keeper={year:w.year,person:q.id};
    q.memories.push(w.year+' · На ладони осталось перо с двумя прожилками.');
    const text='Теперь в семье один запас перелётов на двоих.';
    w.history.push({year:w.year,type:'Семейная память',title:'Перо на ладони',text,people:[p.id,q.id]});
    return text;
  }
  if((g!==p&&n.keeper?.person!==p.id)||!canUse(w,p,n)||!sites.includes(act)||act===p.location)return deny;
  const r=w.regions.find(region=>region.id===act);
  if(!r)return deny;
  if(r.claim)return 'Над воротами идёт бой.';
  n.flights.push({year:w.year,by:p.id,from:p.location,to:act});
  p.needs.energy-=8;
  relocateWithWarning(p,act);
  if(!p.visited.includes(act))p.visited.push(act);
  const text='Перо осыпалось искрами. Новое место жительства · '+r.name+'.';
  p.memories.push(w.year+' · '+text);
  w.history.push({year:w.year,type:'Дорога',title:'Путь двух перьев',text,people:p===g?[p.id]:[g.id,p.id]});
  return text;
}
export function validateWings(w:World){
  const fail=()=>{throw Error('Повреждены сведения о парных перьях');};
  for(const g of w.people.values()){
    const n=g.nature?.wings;
    if(n===undefined)continue;
    const cutoff=Math.min(g.died??Infinity,w.year);
    if(!n||g.race!=='fallen'||!Array.isArray(n.trials)||n.trials.length!==2||
      !Number.isSafeInteger(n.last)||n.last>cutoff||!Number.isInteger(n.streak)||n.streak<0||n.streak>3||
      !Array.isArray(n.flights)||n.flights.length>2)return fail();
    let last=g.born+15;
    for(const trial of n.trials){
      if(!trial||!Number.isSafeInteger(trial.year)||trial.year<=last||!['dark','light'].includes(trial.side))return fail();
      last=trial.year;
    }
    const latest=g.nature?.fallenTrial;
    if(n.trials[0].side===n.trials[1].side||!latest||latest.year<last||
       latest.year===last&&latest.side!==n.trials[1].side||n.last<last+n.streak||
       (n.streak<3&&(n.keeper!==undefined||n.flights.length)))return fail();
    const k=n.keeper;
    if(k!==undefined){
      const p=w.people.get(k?.person);
      if(!p||p===g||!Number.isSafeInteger(k.year)||k.year<Math.max(n.last,p.born+12)||
        k.year>Math.min(cutoff,p.died??Infinity)||![...g.parents,...g.children].includes(p.id))return fail();
    }
    last=n.last-1;
    for(const s of n.flights){
      const p=w.people.get(s?.by);
      if(!p||!Number.isSafeInteger(s.year)||s.year<=last||s.year>Math.min(w.year,p.died??Infinity)||
          (p!==g&&(!k||k.person!==s.by||k.year>s.year))||s.from===s.to||!sites.includes(s.to)||
          !w.regions.some(r=>r.id===s.from)||!w.regions.some(r=>r.id===s.to))return fail();
      last=s.year;
    }
  }
}

export function wingsPanel(w:World,p:Person){
  let out='';
  const label=(id:string)=>esc(w.regions.find(r=>r.id===id)?.name??id);
  for(const g of w.people.values()){
    const n=g.nature?.wings;
    if(!n||p!==g&&p.id!==n.keeper?.person)continue;
    const button=(act:string,text:string)=>'<button data-wings="'+act+'" data-owner-id="'+g.id+'" data-date="'+w.year+'">'+text+'</button>';
    out+='<section class="wings" data-family-owner="'+g.id+'"><b>'+(g===p?'Парные перья':'Семейные перья')+' · '+n.trials[1].year+' г.</b>';
    if(n.streak<3){
      out+='<p>Три года подряд удерживай равновесие от 80. При срыве останутся оба испытания.</p>'+
        '<div class="plumes" aria-hidden="true">'+[0,1,2].map(i=>'<i class="'+(i<n.streak?'lit':'')+'"></i>').join('')+'</div>'+
        '<p>Зачтено '+n.streak+' из 3 · сейчас '+p.gauges.balance+'/100</p>'+
        '<small>Свет '+p.gauges.holy+' · тьма '+p.gauges.dark+'. Проверка после годового изменения сил.</small></section>';
      continue;
    }
    out+='<p>Осталось перелётов · '+(2-n.flights.length)+' из 2'+(n.keeper?' на двоих':'')+'.</p>';
    for(const flight of n.flights)out+='<small>'+flight.year+' г. · '+(flight.by===p.id?'Твой путь':'Путь близкого')+' · '+label(flight.from)+' → '+label(flight.to)+'</small>';
    if(n.flights.length<2){
      if(!n.keeper&&g===p){
        const list=kin(w,p);
        out+=list.length?'<label>С кем разделить оставшиеся перелёты<select>'+list.map(q=>'<option value="'+q.id+'">'+esc(q.name+' '+q.surname)+'</option>').join('')+'</select></label>'+
          button('share','Разделить право полёта')+'<small>Выбор навсегда. Родственник сохранит право и после твоей смерти.</small>':
          '<small>Правом можно поделиться со знакомым родителем или ребёнком с 12 лет в своём регионе.</small>';
      }
      out+='<p>Полёт меняет место жительства. Цена · 8 энергии. Машина и деньги не нужны.</p>';
      if(canUse(w,p,n)){
        for(const site of sites)if(site!==p.location){
          const r=w.regions.find(r=>r.id===site);
          if(r)out+=r.claim?'<small>'+label(site)+' · идёт бой</small>':button(site,'Перелететь · '+label(site));
        }
      }else out+='<small>'+(n.flights.some(row=>row.year===w.year)?'Один перелёт в год на двоих.':'Нужны свобода и 8 энергии.')+'</small>';
    }
    out+='</section>';
  }
  return out;
}
