import type {World, Person, Faction} from './types';
import {clamp} from './core';
import {noteLife} from './life';
import {esc} from './journal';

export const tides = ['Отлив', 'Прилив', 'Сильное течение'] as const;
export const routes = [
  { id: 'shore', name: 'Промерить прибрежные рифы', phases: [0, 1, 2], depth: 0, water: 8, gain: 6, reward: 0 },
  { id: 'arch', name: 'Пройти затопленную арку', phases: [0], depth: 25, water: 18, gain: 12, reward: 350 },
  { id: 'drift', name: 'Проследить путь прилива', phases: [1], depth: 40, water: 24, gain: 15, reward: 500 },
] as const;
export type Route = typeof routes[number];


export function coastalTide(world: World, year = world.year): number {
  return ((year + world.seed) % tides.length + tides.length) % tides.length;
}

type Way=Route['id'];
type Course='open'|'veil';
type Mark={route:Way;scout:number;year:number};
type Passage={year:number;war:boolean;safer:number;gain:number};
type Pact={speaker:number;year:number;course:Course;passages:Passage[]};
export type TideChart={court:number;marks:Mark[];pact?:Pact};

const names={shore:'Семь рифов',arch:'Арка окон',drift:'Обратная струя'};
const courses={open:'Огни для всех',veil:'Тихий фарватер'};
const title='Лоция трёх огней';
const court=(w:World)=>[...w.factions.values()].find(f=>f.key==='tide');
const coast=(w:World)=>w.regions.find(r=>r.id==='silvercoast');
function dates(w:World,start:number){
  const first=start+1+(2-coastalTide(w,start+1));
  return [first,first+3,first+6];
}

// В открытой хронике нет списка участников. Имена не сохраняются даже в тайной лоции.
function report(w:World,f:Faction,step:string,text:string,personId?:number){
  w.history.push({year:w.year,type:'Побережье',title,text,people:[],
    tide:{court:f.id,step,...(personId!=null?{personId}:{})}});
  if(w.history.length>4000)w.history.splice(0,1500);
  return text;
}

// Только успешный новый спуск. Из одного diveYear старого сохранения маршрут не восстановить.
export function markCoast(w:World,p:Person,route:Route){
  const f=court(w);
  if(!f||!coast(w)||p.race!=='siren'||w.people.get(p.id)!==p||p.id!==w.playerId||
    p.nature?.diveYear!==w.year||p.location!=='silvercoast'||p.died!=null||w.year-p.born<12||
    !routes.includes(route)||!(route.phases as readonly number[]).includes(coastalTide(w)))return;
  const chart=f.chart??={court:f.id,marks:[]};
  if(chart.marks.some(m=>m.route===route.id||m.scout===p.id&&m.year===w.year))return;
  chart.marks.push({route:route.id,year:w.year,scout:p.id});
  const result='На карте зажёгся огонь «'+names[route.id]+'» · '+chart.marks.length+' из 3.';
  return report(w,f,route.id,result,p.id);
}

function gate(w:World,p:Person){
  if(p.died!=null||p.race!=='siren'||w.playerId!==p.id||w.people.get(p.id)!==p||
    w.pending||(p.jailedUntil??0)>w.year)return 'Совет сейчас недоступен.';
  if(w.year-p.born<16)return 'Право голоса появится в 16 лет.';
  if(p.location!=='silvercoast')return 'Вернись на Серебряное побережье.';
  if(!(p.gauges.song>=20)||p.needs.energy<6)return 'Нужно 20 силы голоса и 6 энергии.';
  return '';
}
export function signChart(w:World,p:Person,id:number,choice:string){
  const f=w.factions.get(id),chart=f?.chart;
  if(!f||f.key!=='tide'||!coast(w)||chart?.court!==id||chart.pact||chart.marks.length!==routes.length||
    choice!=='open'&&choice!=='veil')return 'Путь сейчас нельзя выбрать.';
  const denied=gate(w,p);
  if(denied)return denied;
  p.gauges.song-=20;p.needs.energy-=6;
  chart.pact={speaker:p.id,course:choice,year:w.year,passages:[]};
  if(choice==='open'){
    p.stats.reputation=clamp(p.stats.reputation+8);
    p.stats.suspicion=clamp(p.stats.suspicion+7);
  }else p.stats.suspicion=clamp(p.stats.suspicion-6);
  report(w,f,'pact','Хранители берега утвердили путь на три сильных течения.',p.id);
  return noteLife(w,p,'Выбран путь «'+courses[choice]+'». Первое сильное течение в '+dates(w,w.year)[0]+' г.');
}

function effects(p:Pact,s:Passage){
  return 'Опасность −'+s.safer+(p.course==='open'?', достаток +':', сила двора +')+s.gain+'.'+
    (s.war?' Война сократила помощь вдвое.':'');
}
// Обязательство принадлежит двору, даже если его глава или автор лоции умер.
export function tickChart(w:World,lines:string[]=[]){
  const f=court(w),p=f?.chart?.pact;
  if(!f||!p||p.passages.length>=3||dates(w,p.year)[p.passages.length]!==w.year)return;
  const r=coast(w);
  if(!r)return;
  const war=f.atWarWith.length>0,portion=war?0.5:1,open=p.course==='open';
  const danger=r.danger,original=open?r.wealth:f.power;
  r.danger=clamp(danger-(open?8:4)*portion);
  if(open)r.wealth=clamp(r.wealth+4*portion);
  else f.power=clamp(f.power+6*portion);
  const receipt={year:w.year,war,safer:danger-r.danger,gain:(open?r.wealth:f.power)-original};
  p.passages.push(receipt);
  const idx=p.passages.length;
  const text=(open?'Береговые огни провели суда между рифами. ':'Поутру в гавань вернулись пропавшие лодки. ')+
    'Проход '+idx+' из 3. '+effects(p,receipt);
  report(w,f,'passage'+idx,text);
  r.history.push(w.year+' · '+text);
  f.history.push(w.year+' · '+text);
  lines.push(text);
}

export function validateChart(w:World){
  const fail=()=>{throw Error('Повреждена лоция побережья');};
  function valid(id:number,y:number,min:number){
    const who=w.people.get(id);
    return who&&who.race==='siren'&&Number.isSafeInteger(y)&&y>=who.born+min&&y<=Math.min(w.year,who.died??Infinity);
  }
  for(const f of w.factions.values()){
    const chart=f.chart;
    if(chart===undefined)continue;
    if(!chart||chart.court!==f.id||f.key!=='tide'||!coast(w)||!Array.isArray(chart.marks)||
      !chart.marks.length||chart.marks.length>routes.length)return fail();
    const seen=new Set<Way>(),trips=new Set<string>();
    let last=-Infinity;
    for(const mark of chart.marks){
      const route=mark&&routes.find(x=>x.id===mark.route);
      if(!route||!valid(mark.scout,mark.year,12)||seen.has(mark.route)||mark.year<last||
        (w.people.get(mark.scout)!.nature?.diveYear??-Infinity)<mark.year||
        !(route.phases as readonly number[]).includes(coastalTide(w,mark.year)))return fail();
      const trip=mark.scout+'/'+mark.year;
      if(trips.has(trip))return fail();
      seen.add(mark.route);trips.add(trip);last=mark.year;
    }
    const p=chart.pact;
    if(p===undefined)continue;
    if(!p||seen.size!==routes.length||!valid(p.speaker,p.year,16)||p.year<last||
      p.course!=='open'&&p.course!=='veil'||!Array.isArray(p.passages))return fail();
    const due=dates(w,p.year).filter(y=>y<=w.year);
    if(p.passages.length!==due.length)return fail();
    for(const [i,s] of p.passages.entries()){
      if(!s||s.year!==due[i]||typeof s.war!=='boolean')return fail();
      const k=s.war?0.5:1;
      if(!Number.isFinite(s.safer)||!Number.isFinite(s.gain)||s.safer<0||s.gain<0||
        s.safer>(p.course==='open'?8:4)*k||s.gain>(p.course==='open'?4:6)*k)return fail();
    }
  }
}

function logbook(w:World,p:Pact){
  return dates(w,p.year).map((year,i)=>{
    const done=p.passages[i];
    return '<div class="tide-date"><b>'+year+' г.</b><span>'+(done?effects(p,done):'Ожидается сильное течение')+'</span></div>';
  }).join('');
}
export function coastNotice(w:World){
  const p=court(w)?.chart?.pact;
  if(!p)return '';
  return '<details class="tide-report"><summary>Судовой журнал · '+p.passages.length+' из 3</summary>'+
    logbook(w,p)+'</details>';
}
function lights(chart?:TideChart){
  const beacons=routes.map(({id},i)=>{
    const mark=chart?.marks.find(x=>x.route===id);
    const x=[36,147,260][i],y=[65,31,53][i];
    return '<g transform="translate('+x+' '+y+')" class="'+(mark?'lit':'unlit')+'">'+
      '<circle r="16"/><path d="M0 -11 L3 -3 9 0 3 3 0 11 -3 3 -9 0 -3 -3Z"/></g>';
  }).join('');
  return '<svg viewBox="0 0 300 92" aria-hidden="true"><path class="coastline" d="M0 13Q36 39 70 17T160 12T300 9V0H0Z M0 81Q58 105 145 77T300 75V92H0Z"/>'+
    '<path class="soundings" d="M-5 41 Q30 39 36 65 T91 61 T147 31 T218 51 T260 53 T311 37"/>'+beacons+'</svg>';
}
export function chartPanel(w:World,p:Person){
  const f=court(w),chart=f?.chart;
  if(!f||p.race!=='siren'||!coast(w))return '';
  const count=chart?.marks.length??0;
  let info='<p class="mini">Исследуй три разных пути. Первые отметки сохраняются для следующих поколений.</p>';
  if(chart?.pact){
    const pact=chart.pact;
    info='<b>'+courses[pact.course]+' · '+(pact.passages.length===3?'путь пройден':pact.passages.length+' из 3')+'</b>'+logbook(w,pact);
  }else if(count===3){
    const denied=gate(w,p);
    const choice=(k:Course,desc:string)=>'<button data-court="'+f.id+'" data-tide-pact="'+k+'"'+(denied?' disabled':'')+'><b>'+
      courses[k]+'</b><br>'+desc+'</button>';
    info='<p>Три огня сложились в проход. Первые корабли выйдут в '+dates(w,w.year)[0]+' г. Затем ещё дважды, каждые три года.</p>'+
      '<p class="mini">Одно решение на весь мир. Цена · 20 силы голоса и 6 энергии. Пока двор воюет, эффект каждого прохода вдвое слабее.</p>'+
      choice('open','Репутация +8, подозрения +7. За проход опасность −8, достаток +4.')+
      choice('veil','Подозрения −6. За проход опасность −4, сила двора +6.')+
      (denied?'<p>'+esc(denied)+'</p>':'');
  }
  return '<div class="tide-atlas"><h4>'+title+' · '+count+'/3</h4>'+lights(chart)+
    routes.map(({id})=>{
      const m=chart?.marks.find(x=>x.route===id);
      return '<div class="tide-date"><b>'+names[id]+'</b><span>'+(m?m.year+' г. · '+(m.scout===p.id?'твой промер':'в архиве'):
        id==='shore'?'любая фаза':id==='arch'?'отлив':'прилив')+'</span></div>';
    }).join('')+'<div class="tide-choice">'+info+'</div></div>';
}
