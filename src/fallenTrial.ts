import { wingBalance, clamp, fmtMoney } from './core';
import { nature } from './lineage';
import { noteLife } from './life';
import type { Person, World } from './types';

const trials = {
  light: { name:'Свидетельство у Белой арки', region:'evermore', target:'holy', opposite:'dark', energy:12, money:220 },
  dark: { name:'Хранение тени у Туманных ворот', region:'forgotten', target:'dark', opposite:'holy', energy:16, money:0 },
} as const;
type Side = keyof typeof trials;
export interface TrialRecord { year:number; side:Side }
const minimumGap = 16;

function trialGate(world:World, person:Person, side:Side):string {
  const trial=trials[side];
  if(person.race!=='fallen' || person.died!=null || world.pending ||
     (person.jailedUntil??0)>world.year)return 'Испытание сейчас недоступно';
  if(world.year-person.born<16)return 'Доступно с 16 лет';
  if(person.nature?.fallenTrial?.year===world.year)return 'Испытание уже пройдено в этом году';
  if(person.location!==trial.region)return 'Нужно посетить регион испытания';
  if(person.gauges[trial.opposite]-person.gauges[trial.target]<minimumGap)return 'Подходит при перевесе противоположной стороны на 16 и более';
  if(person.needs.energy<trial.energy || person.money<trial.money)return 'Недостаточно энергии или денег';
  return '';
}

export function takeFallenTrial(world:World, person:Person, side:string):string {
  if(side!=='light'&&side!=='dark')return 'Неизвестное испытание';
  const gate=trialGate(world,person,side);
  if(gate)return gate;
  const trial=trials[side];
  const gauges=person.gauges;
  const shift=Math.min(12,Math.floor((gauges[trial.opposite]-gauges[trial.target])/2));
  gauges[trial.opposite]-=shift;
  gauges[trial.target]+=shift;
  gauges.balance=wingBalance(gauges);
  person.needs.energy-=trial.energy;
  person.money-=trial.money;
  if(side==='light')person.stats.reputation=clamp(person.stats.reputation+3);
  else person.stats.suspicion=clamp(person.stats.suspicion+5);
  const n=nature(person),older=n.fallenTrial;
  n.fallenTrial={year:world.year,side};
  if(!n.wings&&older&&older.side!==side&&older.year<world.year)
    n.wings={trials:[{...older},{...n.fallenTrial}],last:world.year,streak:0,flights:[]};
  const text=trial.name+' · перенесено '+shift+' энергии, баланс '+Math.round(gauges.balance)+'/100.';
  world.history.push({year:world.year,type:'Испытание падшего',title:trial.name,text,people:[person.id]});
  if(world.history.length>4000)world.history.splice(0,1500);
  return noteLife(world,person,text);
}

export function validateFallenTrial(world:World, person:Person):void {
  const r=person.nature?.fallenTrial;
  if(r===undefined)return;
  if(!r || person.race!=='fallen' || (r.side!=='light'&&r.side!=='dark') ||
     !Number.isSafeInteger(r.year) || r.year<person.born+16 || r.year>(person.died??world.year)){
    throw Error('Повреждены сведения об испытании падшего');
  }
}

export function trialPanel(world:World,person:Person,esc:(value:string)=>string):string {
  if(person.race!=='fallen')return '';
  const latest=person.nature?.fallenTrial;
  const record=latest?'<p class="mini">Последнее испытание · '+latest.year+' г. · '+esc(trials[latest.side].name)+'</p>':'';
  return '<details id="fallen-trials" class="box"><summary>Испытания равновесия</summary>'+record+
    '<p class="mini">Испытание передаёт до 12 единиц от сильной стороны слабой, не переходя через равновесие. Лимит общий для обеих сторон.</p>'+
    (person.nature?.wings?'':'<p class="mini">Пройди оба испытания в разные годы. Три года равновесия от 80 откроют два семейных перелёта.</p>')+
    (['light','dark'] as const).map(side=>{
      const trial=trials[side], denied=trialGate(world,person,side);
      const region=world.regions.find(place=>place.id===trial.region)?.name??trial.region;
      const terms='−'+trial.energy+' энергии · '+(side==='light'?'−'+fmtMoney(trial.money)+' · репутация +3':'подозрения +5');
      return '<div class="mini">'+esc(region)+' · '+esc(terms)+'<button data-fallen-trial="'+side+'"'+
        (denied?' disabled':'')+'>'+esc(trial.name)+'</button>'+(denied?'<div>'+esc(denied)+'</div>':'')+'</div>';
    }).join('')+'</details>';
}
