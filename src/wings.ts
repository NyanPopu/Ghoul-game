import {getRel} from './model';
import {esc} from './journal';
import {relocateWithWarning} from './bansheeWarning';
import type {World,Person} from './types';
import type {TrialRecord} from './fallenTrial';

type Flight={year:number;by:number;from:string;to:string};
export type Wings={
  flame?:Flame;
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
      !ready(w,p)||n.streak!==3)return deny;
  if(act==='sun'||act==='shade')return light(w,p,g,n,act);
  if(n.flights.length>=2)return deny;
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
    const t=n.flame;
    if(t!==undefined){
      if(!t||!shared(n)||!k||!Number.isSafeInteger(t.year)||t.year<n.flights[1]?.year||
        t.year>Math.min(w.year,w.people.get(k.person)!.died??Infinity)||t.site!==n.flights[1]?.to||
        !['sun','shade'].includes(t.side))return fail();
      if(w.year===t.year?t.answer!==undefined:!Object.keys(responses).includes(t.answer??''))return fail();
      const cap=t.answer?{together:12,far:6,memory:4,refused:0,lost:0}[t.answer]:0;
      if(w.year<t.year+2?t.result!==undefined:!t.result||![t.result.gain,t.result.second].every(x=>Number.isFinite(x)&&x>=0&&x<=cap)||
        (t.side==='shade'&&t.result.second!==0))return fail();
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
    out+=flamePanel(w,p,n,button,label)+'</section>';
  }
  return out;
}

type Answer='together'|'far'|'refused'|'memory'|'lost';
type Flame={year:number;site:string;side:'sun'|'shade';answer?:Answer;
  result?:{gain:number;second:number}};
const responses:Record<Answer,string>={
  together:'Рядом вспыхнул второй огонь. Обе руки на этот раз держали одну спичку.',
  far:'За горизонтом мелькнул ответ. До ворот дошла лишь половина тепла.',
  refused:'Второй фитиль остался сухим. Старую обиду не развеять за один вечер.',
  memory:'От второго пера остался след на стекле. Огонь памяти всё ещё греет.',
  lost:'Ветер унёс огонь. У ворот больше некому ждать.'
};
function shared(n:Wings){
  return n.keeper&&n.flights.length===2&&n.flights[0].by!==n.flights[1].by;
}
function recordFlame(w:World,g:Person,p:Person,text:string){
  w.history.push({year:w.year,type:'Семейная память',title:'Два огня',text,people:[g.id,p.id]});
  for(const a of [g,p])if(a.died==null)a.memories.push(w.year+' · '+text);
  return text;
}
function light(w:World,p:Person,g:Person,n:Wings,side:'sun'|'shade'){
  if(!shared(n)||n.flame||p.id!==n.keeper?.person||p.location!==n.flights[1].to)return 'Огонь здесь не зажечь.';
  if(p.needs.energy<6)return 'Понадобится 6 энергии.';
  p.needs.energy-=6;
  n.flame={year:w.year,site:p.location,side};
  return recordFlame(w,g,p,side==='sun'?'Огонь Света зажжён для семьи.':'Огонь Тени зажжён для стражи ворот.');
}
function outcome(t:Flame){
  const r=t.result!;
  if(!r.gain&&!r.second)return 'Огонь погас без перемен.';
  return t.side==='sun'?'Устойчивость хранителя +'+r.gain+', второго участника +'+r.second+'.':'Защита ворот +'+r.gain+'.';
}
export function tickFlames(w:World,lines:string[]=[]){
  for(const g of w.people.values()){
    const n=g.nature?.wings,t=n?.flame;
    if(!t||!n?.keeper||t.result)continue;
    const p=w.people.get(n.keeper.person)!;
    const tell=(text:string)=>{
      recordFlame(w,g,p,text);
      if(w.playerId===g.id||w.playerId===p.id)lines.push('Два огня · '+text);
    };
    if(w.year===t.year+1&&!t.answer){
      const rel=getRel(g,p.id);
      t.answer=p.died!=null?'lost':g.died!=null?'memory':
        !rel?.met||rel.trust-rel.grudge<30?'refused':
        ready(w,g)&&g.location===t.site?'together':'far';
      tell(responses[t.answer]);
    }else if(w.year===t.year+2&&t.answer){
      const amount=p.died!=null?0:{together:12,far:6,memory:4,refused:0,lost:0}[t.answer];
      const support=(a:Person)=>{
        const gain=Math.max(0,Math.min(amount,100-a.stats.stability));
        a.stats.stability+=gain;return Number(gain.toFixed(2));
      };
      t.result={gain:0,second:0};
      if(amount&&t.side==='sun'){
        t.result.gain=support(p);
        if(g.died==null)t.result.second=support(g);
      }else if(amount){
        const r=w.regions.find(x=>x.id===t.site)!;
        t.result.gain=Math.min(amount,100-(r.guard??0));
        r.guard=(r.guard??0)+t.result.gain;
      }
      tell(outcome(t));
    }
  }
}
function flamePanel(w:World,p:Person,n:Wings,button:(k:string,text:string)=>string,label:(id:string)=>string){
  if(!shared(n))return '';
  const t=n.flame,site=n.flights[1].to;
  if(!t&&n.keeper?.person!==p.id)return '';
  let out='<p><b>Два огня · '+label(site)+'</b></p>';
  if(t)return out+'<p>'+t.year+' г. · '+(t.side==='sun'?'Свет для семьи':'Тень у ворот')+'</p>'+
    (t.answer?'<p>'+responses[t.answer]+'</p>':'<small>Ответ в '+(t.year+1)+' г.</small>')+
    (t.result?'<p>'+(t.year+2)+' г. · '+outcome(t)+'</p>':'<small>Итог в '+(t.year+2)+' г.</small>');
  if(p.location!==site)return out+'<small>Вернись к месту последней посадки.</small>';
  if(w.pending||!ready(w,p)||p.needs.energy<6)return out+'<small>Нужны свобода и 6 энергии.</small>';
  return out+'<p>Перья сгорели, но на камне остались два фитиля. За 6 энергии зажги один из них. Ответ через год зависит от доверия, обиды и расстояния. Через два года огонь даст до 12 очков.</p>'+
    button('sun','Свет · поддержать устойчивость обоих')+button('shade','Тень · укрепить ворота');
}