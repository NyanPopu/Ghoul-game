import { ownedAssets, usable, type OwnedAsset } from './assets';
import { clamp, fmtMoney } from './core';
import { elements } from './lineage';
import { noteLife } from './life';
import type { Person, StatName, World } from './types';

type Element = typeof elements[number];
export interface LairProject {
  region: string;
  element: Element;
  started: number;
  work: number[];
}
const deposit = 6000;
const workEnergy = 12;
const requiredYears = 2;
const bonuses: Record<Element,[StatName,string]> = {
  'Огонь': ['strength','сила'], 'Лёд': ['endurance','выносливость'],
  'Молния': ['agility','ловкость'], 'Земля': ['health','здоровье'],
  'Ветер': ['agility','ловкость'], 'Вода': ['health','здоровье'],
  'Тьма': ['selfControl','самоконтроль'], 'Свет': ['magic','магия'],
};
function elementOf(person: Person): Element {
  const preferred = person.nature?.element?.split(' + ')[0];
  return elements.find(element => element === preferred) ?? 'Огонь';
}

function projectGate(world: World, person: Person, lair: OwnedAsset): string {
  if (person.race !== 'dragon' || person.died != null || world.pending ||
      (person.jailedUntil ?? 0) > world.year) return 'Проект сейчас недоступен';
  if (!usable(world,lair)) return 'Нужно исправное действующее логово';
  if (lair.lairProject) return 'Проект уже начат';
  if (world.year - person.born < 25) return 'Доступно с 25 лет';
  if ((person.nature?.hoard ?? 0) < deposit) return 'Нужно ' + fmtMoney(deposit) + ' в сокровищнице';
  return '';
}

export function startLairProject(world: World, person: Person, id: number): string {
  const lair = ownedAssets(world,person).find(asset=>asset.id===id && asset.catalogId==='hoard');
  if (!lair) return 'Логово недоступно';
  const gate = projectGate(world,person,lair);
  if (gate) return gate;
  person.nature!.hoard! -= deposit;
  const element = elementOf(person);
  lair.lairProject = { region: person.location, started: world.year, element, work: [] };
  return noteLife(world,person,'Начата постройка зала стихии «' + element + '» в логове №' + id + '.');
}

// Called after the real asset has aged and passed its annual usability check.
export function advanceLair(world: World, person: Person, lair: OwnedAsset): void {
  const project = lair.lairProject;
  if (!project || person.race !== 'dragon' || person.died != null || person.location !== project.region ||
      (person.jailedUntil ?? 0) > world.year) return;
  if (project.work.length >= requiredYears) {
    const [stat] = bonuses[project.element];
    person.stats[stat] = clamp(person.stats[stat] + 2);
    return;
  }
  if (world.year <= project.started || person.gauges.dragonEnergy < workEnergy) return;
  person.gauges.dragonEnergy -= workEnergy;
  project.work.push(world.year);
  if (project.work.length === requiredYears) {
    noteLife(world,person,'В логове №' + lair.id + ' завершён зал стихии «' + project.element + '».');
  }
}

export function validateLair(world: World, lair: OwnedAsset): void {
  const p = lair.lairProject;
  if (p === undefined) return;
  if (!p || lair.catalogId !== 'hoard' || !elements.includes(p.element) ||
      !world.regions.some(region=>region.id===p.region) || !Number.isSafeInteger(p.started) ||
      p.started < lair.madeYear || p.started > (lair.endYear ?? world.year) ||
      !Array.isArray(p.work) || p.work.length > requiredYears ||
      p.work.some((year,index)=>!Number.isSafeInteger(year) || year <= p.started ||
        year > (lair.endYear ?? world.year) || (index > 0 && year <= p.work[index-1]))) {
    throw Error('Повреждены сведения о зале логова');
  }
}

export function lairPanel(world: World, person: Person, esc: (value: string)=>string): string {
  const lairs = ownedAssets(world,person).filter(asset=>asset.catalogId==='hoard');
  if (person.race !== 'dragon' && !lairs.some(lair=>lair.lairProject)) return '';
  const rows = lairs.map(lair => {
    const project = lair.lairProject;
    if (!project) {
      const gate = projectGate(world,person,lair);
      return '<div class="mini">Логово №' + lair.id +
        '<button data-build-lair="' + lair.id + '"' + (gate ? ' disabled' : '') + '>Зал стихии · ' +
        esc(elementOf(person)) + ' · ' + fmtMoney(deposit) + ' из сокровищницы</button>' +
        (gate ? '<div>' + esc(gate) + '</div>' : '') + '</div>';
    }
    const place = world.regions.find(region=>region.id===project.region)?.name ?? project.region;
    const complete = project.work.length >= requiredYears;
    const active = usable(world,lair) && person.race === 'dragon' && person.location === project.region &&
      (person.jailedUntil ?? 0) <= world.year;
    return '<div class="mini">Логово №' + lair.id + ' · ' + esc(place) + ' · ' + esc(project.element) + '<br>' +
      (complete ? 'Завершён · ' + bonuses[project.element][1] + ' +2 в год' :
        'Работы ' + project.work.length + '/' + requiredYears + ' · ' + workEnergy + ' энергии дракона за рабочий год') +
      (active ? '' : '<br>Приостановлен. Нужен дракон в регионе исправного логова.') + '</div>';
  }).join('');
  return '<details id="dragon-lair" class="box"><summary>Зал стихии в логове</summary>' +
    (rows || '<p class="mini">Логово открывается в драконьей истории.</p>') + '</details>';
}
