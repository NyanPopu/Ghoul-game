import {releaseDawn} from './dawn';
import { clamp } from './core';
import { relatives } from './family';
import { nature } from './lineage';
import { noteLife } from './life';
import type { Person, World } from './types';

export interface Memorial {
  witnessId: number;
  region: string;
  since: number;
  movedYear?: number;
  benefitYear?: number;
}
const effort = 8;

function livingKin(world: World, ghost: Person): Person[] {
  const origin = ghost.ghostOf == null ? ghost : world.people.get(ghost.ghostOf);
  if (!origin) return [];
  return [...relatives(world,origin).values()].map(entry=>entry.person)
    .filter(relative=>relative !== origin && relative !== ghost && relative.died == null &&
      relative.race !== 'ghost' && relative.ghostOf == null && relative.born <= world.year);
}

function actionGate(world: World, ghost: Person): string {
  if (ghost.race !== 'ghost' || ghost.died != null || world.pending ||
      (ghost.jailedUntil ?? 0) > world.year) return 'Место памяти сейчас недоступно';
  if (ghost.nature?.memorialActionYear === world.year) return 'Место памяти уже изменено в этом году';
  return '';
}

export function changeMemorial(world: World, ghost: Person, action: 'bind'|'move'|'release', witnessId?: number): string {
  const gate = actionGate(world,ghost);
  if (gate) return gate;
  const state = nature(ghost);
  const old = state.memorial;
  if (action === 'release') {
    if (!old) return 'Нет места памяти';
    releaseDawn(world,ghost);
    delete state.memorial;
    state.memorialActionYear = world.year;
    ghost.gauges.calm = clamp(ghost.gauges.calm + 8);
    return noteLife(world,ghost,'Место памяти отпущено. Покой +8.');
  }
  if (ghost.needs.energy < effort) return 'Нужно 8 энергии';
  if (action === 'bind' && old) return 'Сначала отпусти прежнее место памяти';
  if (action === 'move' && !old) return 'Нет места памяти для переноса';
  const witness = livingKin(world,ghost).find(person=>person.id === (old?.witnessId ?? witnessId));
  if (!witness || witness.location !== ghost.location || (witness.jailedUntil ?? 0) > world.year) {
    return 'Нужен живой родственник в твоём регионе';
  }
  if (old && old.region === witness.location) return 'Место памяти уже здесь';
  if (old) {
    old.region = witness.location;
    old.movedYear = world.year;
  } else {
    state.memorial = { witnessId: witness.id, region: witness.location, since: world.year };
  }
  state.memorialActionYear = world.year;
  ghost.needs.energy -= effort;
  return noteLife(world,ghost,(old ? 'Место памяти перенесено' : 'Создано место памяти')+' · '+witness.name+' '+witness.surname+'.');
}

export function tickMemorial(world: World, ghost: Person): void {
  const place = ghost.nature?.memorial;
  if (!place || ghost.race !== 'ghost' || ghost.died != null || ghost.location !== place.region ||
      place.benefitYear === world.year || (ghost.jailedUntil ?? 0) > world.year ||
      world.year <= (place.movedYear ?? place.since)) return;
  const witness = world.people.get(place.witnessId);
  if (!witness || witness.died != null || witness.location !== place.region ||
      (witness.jailedUntil ?? 0) > world.year) return;
  place.benefitYear = world.year;
  ghost.gauges.anchor = clamp(ghost.gauges.anchor + 5);
  ghost.gauges.ether = clamp(ghost.gauges.ether + 4);
}

export function validateMemorial(world: World, ghost: Person): void {
  const state = ghost.nature;
  const last = state?.memorialActionYear;
  const max = ghost.died ?? world.year;
  const invalid = () => { throw Error('Повреждены сведения о месте памяти'); };
  const date = (year: unknown, min: number): boolean =>
    typeof year === 'number' && Number.isSafeInteger(year) && year >= min && year <= max;
  if (last !== undefined && (ghost.race !== 'ghost' || !date(last,ghost.born))) invalid();
  const place = state?.memorial;
  if (place === undefined) return;
  if (!place || ghost.race !== 'ghost' || !date(last,ghost.born) ||
      !date(place.since,ghost.born) || place.since > last! ||
      !world.regions.some(region=>region.id===place.region) ||
      (place.movedYear !== undefined && (!date(place.movedYear,place.since+1) || place.movedYear > last!)) ||
      (place.benefitYear !== undefined && !date(place.benefitYear,place.since+1))) invalid();
  const witness = world.people.get(place.witnessId);
  if (!witness || witness === ghost || witness.race === 'ghost' || witness.born > place.since ||
      (witness.died != null && witness.died < (place.movedYear ?? place.since))) invalid();
}

export function memorialPanel(world: World, ghost: Person, esc: (value: string)=>string): string {
  if (ghost.race !== 'ghost') return '';
  const place = ghost.nature?.memorial;
  const reason = actionGate(world,ghost);
  const effortReason = ghost.needs.energy < effort ? 'Нужно 8 энергии' : '';
  const base = '<details id="ghost-memorial" class="box"><summary>Место памяти</summary>';
  let controls = '';
  if (place) {
    const witness = world.people.get(place.witnessId);
    const region = world.regions.find(item=>item.id===place.region);
    const remote = witness?.location !== place.region;
    controls = '<p class="mini">'+esc(region?.name??place.region)+' · '+esc(witness ? witness.name+' '+witness.surname : 'Родственник')+
      ' · с '+place.since+' г.'+(witness?.died != null ? ' · осталась память об умершем' : remote ? ' · родственник переехал' : '')+'</p>';
    if (witness && witness.died == null && remote) {
      const blocked = reason || effortReason || (ghost.location !== witness.location ? 'Нужно приехать к родственнику' : '');
      controls += '<button id="memorial-move"'+(blocked?' disabled':'')+'>Перенести место памяти · −8 энергии</button>'+
        (blocked && !reason ? '<p class="mini">'+esc(blocked)+'</p>' : '');
    }
    controls += '<button id="memorial-release"'+(reason?' disabled':'')+'>Отпустить место · покой +8</button>';
  } else {
    const witnesses = livingKin(world,ghost).filter(person=>person.location===ghost.location && (person.jailedUntil??0)<=world.year);
    if (witnesses.length) {
      controls = '<label>Родственник<select id="memorial-witness">'+witnesses.map(person=>
        '<option value="'+person.id+'">'+esc(person.name+' '+person.surname)+'</option>').join('')+'</select></label>'+
        '<button id="memorial-bind"'+(reason||effortReason?' disabled':'')+'>Создать место памяти · −8 энергии</button>'+
        (effortReason&&!reason?'<p class="mini">'+effortReason+'</p>':'');
    } else controls = '<p class="mini">Нужен живой родственник в твоём регионе.</p>';
  }
  return base+'<p class="mini">Со следующего года место даёт +5 привязанности и +4 эфирной энергии, если вы оба здесь.</p>'+
    controls+(reason?'<p class="mini">'+esc(reason)+'</p>':'')+'</details>';
}
