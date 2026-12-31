import {stampOrder,equinoxPanel,validateEquinox} from './equinox';
import { clamp, fmtMoney } from './core';
import { noteLife } from './life';
import { nature } from './lineage';
import { market } from './markets';
import type { Person, World } from './types';

const orders = {
  'Светлый': [
    { title: 'Вернуть огни на лесную тропу', region: 'blackforest' },
    { title: 'Очистить источник Эвермора', region: 'evermore' },
    { title: 'Посадить сад у туманных ворот', region: 'forgotten' },
  ],
  'Тёмный': [
    { title: 'Разобрать ночные грамоты', region: 'bloodquarter' },
    { title: 'Уладить спор ремесленников', region: 'underground' },
    { title: 'Проверить договоры ярмарки', region: 'oldtown' },
  ],
} as const;
type Court = keyof typeof orders;
function courtOf(person: Person): Court | undefined {
  const court = person.nature?.court;
  return court === 'Светлый' || court === 'Тёмный' ? court : undefined;
}
function slot(world: World, offset=0): number {
  return ((world.year + offset + world.seed) % 3 + 3) % 3;
}

function orderGate(world: World, person: Person, court: Court): string {
  if (person.race !== 'fairy' || person.died != null || world.pending ||
      (person.jailedUntil ?? 0) > world.year) return 'Поручение сейчас недоступно';
  if (world.year - person.born < 14 || person.gauges.courtRep < 30) return 'Нужны возраст 14+ и авторитет 30+';
  if (person.nature?.courtOrderYear === world.year || [...world.factions.values()].some(f=>f.equinox?.marks.some(m=>m.worker===person.id&&m.year===world.year))) return 'Поручение уже выполнено в этом году';
  const place = orders[court][slot(world)].region;
  if (person.location !== place) return 'Нужно находиться в регионе поручения';
  const { war, r } = market(world,place);
  if (!r || r.claim || war) return 'Поручение закрыто во время конфликта';
  if (person.needs.energy < 10) return 'Нужно 10 энергии';
  if (court === 'Светлый' && (person.money < 150 || person.gauges.nature < 18)) return 'Нужно $150 и 18 силы природы';
  if (court === 'Тёмный' && (person.gauges.fairyDust < 22 || person.stats.influence < 20)) return 'Нужно 22 пыльцы и влияние 20+';
  return '';
}

export function completeCourtOrder(world: World, person: Person): string {
  const court = courtOf(person);
  if (!court) return 'Выбери двор в расовой практике';
  const gate = orderGate(world,person,court);
  if (gate) return gate;
  const order = orders[court][slot(world)];
  const region = world.regions.find(place=>place.id===order.region)!;
  nature(person).courtOrderYear = world.year;
  stampOrder(world,person,court==='Светлый'?'sun':'moon',region.id);
  person.needs.energy -= 10;
  person.gauges.courtRep = clamp(person.gauges.courtRep + 6);
  let result: string;
  if (court === 'Светлый') {
    person.money -= 150;
    person.gauges.nature -= 18;
    region.danger = clamp(region.danger - 3);
    person.stats.reputation = clamp(person.stats.reputation + 3);
    result = 'Регион стал безопаснее · репутация +3.';
  } else {
    person.gauges.fairyDust -= 22;
    person.money += 450;
    person.stats.suspicion = clamp(person.stats.suspicion + 4);
    result = 'Награда ' + fmtMoney(450) + ' · подозрения +4.';
  }
  const text = order.title + ' · ' + region.name + '. ' + result;
  region.history.push(world.year + ' г. · ' + order.title);
  if (region.history.length > 50) region.history.splice(0,region.history.length-50);
  world.history.push({year:world.year,type:'Поручение двора',title:order.title,text,people:[person.id]});
  if (world.history.length > 4000) world.history.splice(0,1500);
  return noteLife(world,person,text);
}

export function fairyCourtPanel(world: World, person: Person, esc: (value: string)=>string): string {
  if (person.race !== 'fairy') return '';
  const court = courtOf(person);
  const title = '<details id="fairy-orders" class="box"><summary>Поручения двора</summary>';
  if (!court) return title+'<p class="mini">Выбери Светлый или Тёмный двор в расовой практике.</p>'+equinoxPanel(world,person)+'</details>';
  const terms = court === 'Светлый' ? '−$150 · −18 силы природы · безопасность региона и репутация' :
    '+$450 · −22 пыльцы · подозрения +4';
  const gate = orderGate(world,person,court);
  const forecast = [0,1,2].map(offset=>{
    const order = orders[court][slot(world,offset)];
    return '<div class="mini">'+(world.year+offset)+' г. · '+esc(world.regions.find(r=>r.id===order.region)?.name??order.region)+
      ' · '+esc(order.title)+'</div>';
  }).join('');
  return title+'<p class="mini">'+esc(court)+' двор · '+esc(terms)+' · −10 энергии · авторитет +6</p>'+forecast+
    '<button id="fairy-order"'+(gate?' disabled':'')+'>Выполнить поручение</button>'+
    (gate?'<div class="mini">'+esc(gate)+'</div>':'')+equinoxPanel(world,person)+'</details>';
}

export function validateCourtBook(w:World){
  validateEquinox(w,(side,year)=>orders[side==='sun'?'Светлый':'Тёмный'][slot(w,year-w.year)].region);
}
