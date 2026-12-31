import {historyText} from './journal';
import { clamp, fmtMoney, hashStr, makeRng } from './core';
import { noteLife } from './life';
import { market } from './markets';
import { addRel, getRel } from './model';
import { recordHistory } from './sim';
import type { Person, World } from './types';

interface Festival {
  region: string;
  title: string;
  tradition: string;
  firstYear: number;
  lastYear?: number;
  period: number;
  minAge: number;
  cost: number;
  mood: number;
  reputation: number;
}

export const festivals: readonly Festival[] = [
  { region: 'northwood', title: 'Вечер фонарей', tradition: 'Семьи оставляют фонари на окнах и рассказывают истории о лесных тропах.', firstYear: 1200, period: 1, minAge: 6, cost: 0, mood: 5, reputation: 1 },
  { region: 'blackforest', title: 'Круг имён', tradition: 'У старых деревьев жители делятся историями о тех, кто жил здесь до них.', firstYear: 1200, period: 3, minAge: 12, cost: 0, mood: 3, reputation: 3 },
  { region: 'bloodquarter', title: 'Вечер красных стекол', tradition: 'Мастера открывают ночные галереи цветного стекла.', firstYear: 1200, period: 2, minAge: 12, cost: 80, mood: 7, reputation: 3 },
  { region: 'evermore', title: 'День открытых башен', tradition: 'Ученики показывают опыты и принимают вопросы гостей.', firstYear: 1700, period: 1, minAge: 6, cost: 40, mood: 5, reputation: 2 },
  { region: 'forgotten', title: 'Праздник первых воспоминаний', tradition: 'Хранители подвешивают ленты с воспоминаниями на ветви у входа.', firstYear: 1200, period: 5, minAge: 12, cost: 0, mood: 6, reputation: 2 },
  { region: 'underground', title: 'Ярмарка свободных мастеров', tradition: 'На один вечер дворы уступают подземные залы ремесленникам.', firstYear: 1800, period: 2, minAge: 12, cost: 100, mood: 4, reputation: 4 },
  { region: 'silvercoast', title: 'Фонари прилива', tradition: 'Рыбаки и семьи сирен зажигают фонари на пристани.', firstYear: 1200, lastYear: 1899, period: 1, minAge: 6, cost: 30, mood: 6, reputation: 2 },
  { region: 'silvercoast', title: 'Неделя маяков', tradition: 'Маяки приглашают гостей на выставку морских карт.', firstYear: 1900, period: 1, minAge: 6, cost: 50, mood: 7, reputation: 2 },
  { region: 'oldtown', title: 'День гильдий', tradition: 'На площади собираются ученические и ремесленные мастерские.', firstYear: 1200, lastYear: 1999, period: 2, minAge: 6, cost: 30, mood: 5, reputation: 2 },
  { region: 'oldtown', title: 'Ночь открытых архивов', tradition: 'Архивы и музеи оставляют читальные залы открытыми допоздна.', firstYear: 2000, period: 1, minAge: 6, cost: 50, mood: 6, reputation: 2 },
];

const festivalEnergy = 6;
export const RESIDENT_FESTIVAL = 'Традиции жителей';
const flag = (person: Person, region: string) => 'festival_' + person.id + '_' + region;

export function nextFestivalYear(festival: Festival, year: number): number | undefined {
  const offset = Math.max(0, year - festival.firstYear);
  const next = festival.firstYear + Math.ceil(offset / festival.period) * festival.period;
  return next <= (festival.lastYear ?? Infinity) ? next : undefined;
}

export function attended(w:World,p:Person,place:string){return w.flags[flag(p,place)]===w.year}
export function festivalAt(id:string,year:number){
  return festivals.find(f=>f.region===id&&nextFestivalYear(f,year)===year);
}

export function festivalGate(world: World, person: Person, festival: Festival): string {
  const next = nextFestivalYear(festival, world.year);
  if (next !== world.year) return next ? 'Ближайший праздник в ' + next + ' г.' : 'Традиция завершилась';
  if (person.location !== festival.region) return 'Нужно находиться в регионе';
  if (person.died != null || world.pending || (person.jailedUntil ?? 0) > world.year) return 'Сейчас недоступно';
  const { war, r } = market(world, festival.region);
  if (war || r?.claim) return 'Праздник отменён из-за войны';
  if (world.year - person.born < festival.minAge) return 'Доступно с ' + festival.minAge + ' лет';
  if (attended(world,person,festival.region)) return 'Уже посещено в этом году';
  if (person.money < festival.cost) return 'Нужно ' + fmtMoney(festival.cost);
  if (person.needs.energy < festivalEnergy) return 'Нужно ' + festivalEnergy + ' энергии';
  return '';
}

function applyAttendance(world: World, person: Person, festival: Festival): void {
  person.money -= festival.cost;
  person.needs.energy -= festivalEnergy;
  person.needs.mood = clamp(person.needs.mood + festival.mood);
  person.stats.reputation = clamp(person.stats.reputation + festival.reputation);
  world.flags[flag(person, festival.region)] = world.year;
}

export function tickResidentFestivals(world: World, living: readonly Person[]): string[] {
  if (world.pending || world.flags.residentFestivalYear === world.year) return [];
  world.flags.residentFestivalYear = world.year;
  const byRegion = new Map<string, Person[]>();
  for (const person of living) {
    if (person.died != null || person.id === world.playerId || person.isPlayer ||
        (person.jailedUntil ?? 0) > world.year || person.needs.energy < festivalEnergy) continue;
    const residents = byRegion.get(person.location) ?? [];
    residents.push(person);
    byRegion.set(person.location, residents);
  }

  const localNews: string[] = [];
  const hero = world.playerId == null ? undefined : world.people.get(world.playerId);
  for (const festival of festivals) {
    if (nextFestivalYear(festival, world.year) !== world.year) continue;
    const place = world.regions.find(region => region.id === festival.region);
    const residents = byRegion.get(festival.region);
    if (!place || !residents || residents.length < 2 || market(world, festival.region).war || place.claim) continue;
    const interested = residents.filter(person => world.year - person.born >= festival.minAge &&
      person.money >= festival.cost && world.flags[flag(person, festival.region)] !== world.year);
    if (interested.length < 2) continue;
    const rng = makeRng(hashStr(world.seed + ':festival:' + world.year + ':' + festival.region));
    const attendance = Math.min(interested.length, rng.range(2, 4));
    // Take a small sample without replacement rather than sorting the whole region.
    const guests: Person[] = [];
    for (let i = 0; i < attendance; i++) {
      const index = rng.range(0, interested.length - 1);
      const guest = interested[index];
      interested[index] = interested[interested.length - 1];
      interested.pop();
      guests.push(guest);
      applyAttendance(world, guest, festival);
      noteLife(world, guest, 'Местный праздник · ' + festival.title + '.');
    }

    const [first, second] = guests;
    const left = getRel(first, second.id);
    const right = getRel(second, first.id);
    if ((left?.grudge ?? 0) < 40 && (right?.grudge ?? 0) < 40) {
      const hadMet = left?.met && right?.met;
      addRel(first, second, world.year, { trust: 2, affection: 2 });
      addRel(second, first, world.year, { trust: 2, affection: 2 });
      if (!hadMet) {
        const a = getRel(first, second.id)!;
        const b = getRel(second, first.id)!;
        if (a.type === 'stranger') a.type = 'acquaintance';
        if (b.type === 'stranger') b.type = 'acquaintance';
      }
    }
    const title = place.name + ' · ' + festival.title;
    const text = guests.map(person => person.name + ' ' + person.surname).join(', ');
    recordHistory(world, RESIDENT_FESTIVAL, title, 'Участники · ' + text, guests.map(person => person.id));
    if (hero?.died == null && hero?.location === festival.region) localNews.push('Местный праздник · ' + festival.title);
  }
  return localNews;
}

export function joinFestival(world: World, person: Person): string {
  const festival = festivalAt(person.location,world.year);
  if (!festival) return 'В этом году здесь нет праздника';
  const unavailable = festivalGate(world, person, festival);
  if (unavailable) return unavailable;
  applyAttendance(world, person, festival);

  const companion = person.rels.filter(rel => rel.met && rel.trust >= 30 && rel.grudge < 50)
    .map(rel => world.people.get(rel.with))
    .find(other => other && other.id !== person.id && other.died == null && other.born <= world.year - 6 &&
      other.location === person.location && (other.jailedUntil ?? 0) <= world.year &&
      getRel(other, person.id)?.met && (getRel(other, person.id)?.grudge ?? 100) < 50);
  let text = 'Посещение праздника «' + festival.title + '»';
  if (companion) {
    addRel(person, companion, world.year, { affection: 2 });
    addRel(companion, person, world.year, { affection: 2 });
    text += ' вместе с ' + companion.name + ' ' + companion.surname;
    noteLife(world, companion, festival.title + ' · встреча с ' + person.name + ' ' + person.surname + '.');
  }
  recordHistory(world, 'Праздник', festival.title, person.name + ' ' + person.surname + ' · ' + text + '.', companion ? [person.id, companion.id] : [person.id]);
  world.history[world.history.length-1].festivalAt=festival.region;
  return noteLife(world, person, text + '.');
}

export function festivalPanel(world: World, person: Person, esc: (value: string) => string): string {
  // Once superseded, historical traditions disappear from the list of future events.
  const upcoming = festivals.filter(item => nextFestivalYear(item, world.year) !== undefined);
  const current = upcoming.find(item => item.region === person.location && nextFestivalYear(item, world.year) === world.year);
  const rows = [...new Set(upcoming.map(item => item.region))].map(region => {
    const item = upcoming.filter(event => event.region === region).sort((a, b) => nextFestivalYear(a, world.year)! - nextFestivalYear(b, world.year)!)[0];
    const label = world.regions.find(place => place.id === region)?.name ?? region;
    return '<div class="mini">' + esc(label) + ' · ' + esc(item.title) + ' · ' + nextFestivalYear(item, world.year) + ' г.</div>';
  }).join('');
  const gate = current ? festivalGate(world, person, current) : '';
  const recent = world.history.filter(entry => entry.type === RESIDENT_FESTIVAL).slice(-5).reverse();
  const residents = recent.length ? '<details data-resident-festivals><summary>Как праздновали жители</summary>' +
    recent.map(entry => '<div class="mini"><b>' + entry.year + ' г. · ' + esc(entry.title) + '</b><br>' +
      esc(historyText(entry,world)) + '</div>').join('') + '</details>' : '';
  return '<div class="box" data-festival-panel><div class="boxtitle">Календарь праздников</div>' +
    (current ? '<p><b>' + esc(current.title) + '</b> · ' + esc(current.tradition) + '</p>' +
      '<div class="mini">Настроение +' + current.mood + ' · репутация +' + current.reputation + ' · −' + festivalEnergy + ' энергии · ' + (current.cost ? fmtMoney(current.cost) : 'бесплатно') + '</div>' +
      '<button class="mbtn small" id="festival-join"' + (gate ? ' disabled' : '') + '>' + esc(gate || 'Посетить праздник') + '</button>' : '') +
    '<details><summary>Ближайшие праздники по регионам</summary>' + rows + '</details>' + residents + '</div>';
}
