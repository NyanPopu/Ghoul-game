import type {World,Person} from './types';
import {noteLife} from './life';

const titles={land:'Земной облик',water:'Водный облик'};
type Mode=keyof typeof titles;
export type Breath={year:number;tide:number;mode:Mode};

// Облик привязан к действующему сроку, а не к месту или текущему герою.
function season(w:World,p:Person) {
  const end=p.nature?.tide;
  return p.race==='siren' && end!=null && Number.isSafeInteger(end) &&
    w.year>=end-3 && w.year<=end ? end : undefined;
}
export function breathing(w:World,p:Person){
  const b=p.nature?.breath;
  return b && b.tide===season(w,p) && b.year<=w.year ? b.mode : undefined;
}
export function diveWater(w:World,p:Person,water:number){
  return breathing(w,p)==='water' ? Math.max(0,water-6) : water;
}
function gate(w:World,p:Person,mode:Mode){
  const until=season(w,p);
  if(until==null)return 'Сначала нужна «Морская форма»';
  if(w.playerId!==p.id || w.people.get(p.id)!==p || p.died!=null || w.pending ||
     (p.jailedUntil??0)>w.year || w.year-p.born<12)return 'Сейчас сменить облик нельзя';
  if(p.nature?.breath?.year===w.year)return 'Облик уже выбран в этом году';
  if(breathing(w,p)===mode)return 'Сейчас у тебя этот облик';
  if(mode==='land' && w.year===until)return 'До следующего года защита уже не продержится';
  if(mode==='water' && p.location!=='silvercoast')return 'Вернись на Серебряное побережье';
  if(p.needs.energy<4)return 'Нужно 4 энергии';
  return '';
}
export function takeBreath(w:World,p:Person,mode:string){
  if(mode!=='water' && mode!=='land')return 'Неизвестный облик';
  const reason=gate(w,p,mode);
  if(reason)return reason;
  p.needs.energy-=4;
  const tide=p.nature!.tide!;
  p.nature!.breath={year:w.year,tide,mode};
  return noteLife(w,p,'Два дыхания · '+titles[mode]+' до конца '+tide+' г. Энергия −4.');
}
export function validateBreath(w:World,p:Person){
  const b=p.nature?.breath;
  if(b===undefined)return;
  if(!b || p.race!=='siren' || !Number.isSafeInteger(b.tide) || b.tide!==p.nature?.tide ||
    !Number.isSafeInteger(b.year) || b.year<p.born+12 || b.year>(p.died??w.year) ||
    b.year<b.tide-3 || b.year>b.tide || (b.mode==='land' && b.year===b.tide) ||
    (b.mode!=='land' && b.mode!=='water'))throw Error('Повреждены сведения об облике сирены');
}
export function breathPanel(w:World,p:Person){
  const end=season(w,p),mode=breathing(w,p);
  if(end==null)return '<p class="mini">Примени «Морскую форму», чтобы выбрать облик для суши или глубины.</p>';
  const buttons=(['land','water'] as const).map(m=>{
    if(mode===m)return '';
    const why=gate(w,p,m);
    return '<div><button data-breath="'+m+'"'+(why?' disabled':'')+'>'+titles[m]+' · −4 энергии</button>'+
      (why?'<div class="mini">'+why+'</div>':'')+'</div>';
  }).join('');
  return '<section class="box" id="two-breaths"><b>Два дыхания · '+(mode?titles[mode]:'Выбор облика')+'</b>'+
    '<p class="mini">До конца '+end+' г. Облик можно менять раз в год.</p>'+
    '<p>На суше земной облик защищает от ежегодной потери 5 водной энергии и урона от засухи, но не даёт нырять. В водном облике каждое погружение стоит на 6 водной энергии меньше.</p>'+
    buttons+'</section>';
}
