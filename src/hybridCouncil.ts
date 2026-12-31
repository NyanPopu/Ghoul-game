import { clamp } from './core';
import { relatives } from './family';
import { nature } from './lineage';
import { noteLife } from './life';
import { addRel, getRel } from './model';
import { RACES } from './races';
import type { Person, RaceId, World } from './types';

export interface CouncilRecord {
  year:number;
  region:string;
  firstId:number;
  secondId:number;
}
const participantEffort=6;
const ownEffort=15;

function councilGate(world:World, person:Person):string {
  const n=person.nature;
  if(person.race!=='hybrid' || person.died!=null || world.pending ||
     (person.jailedUntil??0)>world.year)return 'Совет сейчас недоступен';
  if(world.year-person.born<14 || !n?.awake || n.origins.length<2)return 'С 14 лет, когда вторая линия пробудится';
  if(n.council?.year===world.year)return 'Совет уже проведён в этом году';
  if(Math.abs(person.gauges.first-person.gauges.second)<8)return 'Нужен перекос между линиями минимум 8';
  if(person.needs.energy<ownEffort)return 'Нужно 15 энергии';
  return '';
}

function participants(world:World, person:Person, race:RaceId):Person[] {
  return [...relatives(world,person).values()].map(entry=>entry.person)
    .filter(kin=>kin!==person && kin.race===race && kin.died==null && kin.born+12<=world.year &&
      kin.location===person.location && kin.needs.energy>=participantEffort &&
      (kin.jailedUntil??0)<=world.year && getRel(person,kin.id)?.met===true &&
      getRel(kin,person.id)?.met===true && (getRel(kin,person.id)?.trust??0)>=25);
}

export function holdCouncil(world:World, person:Person, firstId:number, secondId:number):string{
  const blocked=councilGate(world,person);
  if(blocked)return blocked;
  const n=nature(person);
  const first=participants(world,person,n.origins[0]).find(kin=>kin.id===firstId);
  const second=participants(world,person,n.origins[1]).find(kin=>kin.id===secondId);
  if(!first || !second || first===second)return 'Нужны два живых родственника нужных линий в твоём регионе';
  const g=person.gauges;
  const weak=g.first<g.second?'first':'second';
  const rise=Math.min(12,Math.abs(g.first-g.second));
  const stability=Math.min(12,100-g.stabilityG);
  g[weak]+=rise;
  g.stabilityG=clamp(g.stabilityG+stability);
  person.needs.energy-=ownEffort;
  for(const kin of [first,second]){
    kin.needs.energy-=participantEffort;
    addRel(kin,person,world.year,{trust:4});
    addRel(person,kin,world.year,{trust:4});
    noteLife(world,kin,'Семейный совет помог близкому человеку.');
  }
  n.mastery+=18;
  n.council={year:world.year,region:person.location,firstId,secondId};
  const text='Совет двух линий · слабая линия +'+rise+', устойчивость +'+stability+'.';
  world.history.push({year:world.year,type:'Совет рода',title:'Совет двух линий',text,people:[person.id,firstId,secondId]});
  if(world.history.length>4000)world.history.splice(0,1500);
  return noteLife(world,person,text);
}

export function validateCouncil(world:World, person:Person,record=person.nature?.council):void{
  if(record===undefined)return;
  const a=record && world.people.get(record.firstId), b=record && world.people.get(record.secondId);
  if(!record || person.race!=='hybrid' || !a || !b || a===b || a===person || b===person ||
     a.race!==person.nature?.origins?.[0] || b.race!==person.nature?.origins?.[1] ||
     !Number.isSafeInteger(record.year) || record.year<Math.max(person.born+14,a.born+12,b.born+12) ||
     record.year>Math.min(person.died??world.year,a.died??world.year,b.died??world.year) ||
     !world.regions.some(region=>region.id===record.region))throw Error('Повреждены сведения о совете рода');
}

export function councilPanel(world:World,person:Person,esc:(value:string)=>string):string{
  if(person.race!=='hybrid')return '';
  const n=person.nature;
  const denied=councilGate(world,person);
  const base='<details id="hybrid-council" class="box"><summary>Совет двух линий</summary>';
  const last=n?.council;
  const note=last?'<p class="mini">Последний совет · '+last.year+' г. · '+
    esc(world.regions.find(place=>place.id===last.region)?.name??last.region)+'</p>':'';
  if(denied)return base+note+'<p class="mini">'+esc(denied)+'</p></details>';
  const rows=[0,1].map(index=>{
    const race=n!.origins[index];
    const list=participants(world,person,race);
    return list.length?'<label>'+esc(RACES[race].name)+'<select id="council-member-'+index+'">'+list.map(kin=>
      '<option value="'+kin.id+'">'+esc(kin.name+' '+kin.surname)+'</option>').join('')+'</select></label>':'';
  });
  return base+note+
    '<p class="mini">Герой тратит 15 энергии, каждый родственник — 6. Растут слабая линия, устойчивость и доверие.</p>'+
    (rows.every(Boolean)?rows.join('')+'<button id="council-hold">Провести совет</button>':
      '<p class="mini">Нужен знакомый родственник каждой из двух рас в твоём регионе. Возраст 12+, доверие 25+.</p>')+'</details>';
}
