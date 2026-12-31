import {shoalPanel} from './shoal';
import {breathPanel,breathing,diveWater} from './breath';
import { ownedAssets, usable, sirenShelterFee } from './assets';
import { clamp, fmtMoney } from './core';
import { noteLife } from './life';
import { nature } from './lineage';
import type { Person, World } from './types';

import {tides,routes,coastalTide,markCoast,chartPanel,type Route} from './tideChart';
export {coastalTide} from './tideChart';
const energy = 12;

function diveGate(world: World, person: Person, route: Route): string {
  if (person.race !== 'siren' || person.died != null || world.pending ||
      (person.jailedUntil ?? 0) > world.year) return 'Разведка сейчас недоступна';
  if (world.year - person.born < 12) return 'Разведка доступна с 12 лет';
  if (person.location !== 'silvercoast') return 'Нужно находиться на Серебряном побережье';
  if (person.nature?.diveYear === world.year) return 'Разведка уже проведена в этом году';
  if (breathing(world,person)==='land') return 'В земном облике погрузиться нельзя';
  const phases: readonly number[] = route.phases;
  if (!phases.includes(coastalTide(world))) return 'Маршрут закроет течение. Подходящая фаза: ' + phases.map(i => tides[i]).join(', ');
  if (person.gauges.depth < route.depth) return 'Нужно ' + route.depth + ' глубины превращения';
  if (person.gauges.waterPower < diveWater(world,person,route.water) || person.needs.energy < energy) return 'Не хватает водной энергии или сил';
  return '';
}

export function exploreCoast(world: World, person: Person, routeId: string): string {
  const route = routes.find(item => item.id === routeId);
  if (!route) return 'Неизвестный маршрут';
  const gate = diveGate(world, person, route);
  if (gate) return gate;
  const state = nature(person);
  state.diveYear = world.year;
  state.mastery += 15;
  person.needs.energy -= energy;
  person.gauges.waterPower -= diveWater(world,person,route.water);
  person.gauges.depth = clamp(person.gauges.depth + route.gain);
  person.money += route.reward;
  const rewards = ['Глубина +' + route.gain];
  if (route.reward) rewards.push('Находки ' + fmtMoney(route.reward));
  if (route.id !== 'shore') {
    const place = world.regions.find(region => region.id === 'silvercoast');
    const secret = place?.secrets.find(item => !place.knownSecrets.includes(item));
    if (place && secret) {
      place.knownSecrets.push(secret);
      rewards.push('Открыта тайна: ' + secret);
    }
  }
  const marked=markCoast(world,person,route);
  if(marked)rewards.push(marked);
  return noteLife(world, person, 'Разведка · ' + route.name + '. ' + rewards.join(' · '));
}

export function sirenCoastPanel(world: World, person: Person, esc: (value: string) => string): string {
  if (person.race !== 'siren') return '';
  const tide = Array.from({ length: 3 }, (_, index) =>
    (world.year + index) + ' г. · ' + tides[coastalTide(world, world.year + index)]).join(' / ');
  const shelter = ownedAssets(world, person).some(asset => asset.catalogId === 's_dome' && usable(world, asset));
  const status = !shelter ? 'Купол можно купить на Серебряном побережье. Для отдыха нужен исправный объект во владении.' :
    person.location !== 'silvercoast' ? 'Купол доступен после возвращения на побережье.' :
      'В годовом расчёте купол восстанавливает 14 водной энергии за ' + fmtMoney(sirenShelterFee) + '.';
  return '<details id="siren-coast" class="box"><summary>Приливы и подводное убежище</summary>' +
    '<p class="mini">' + esc(tide) + '</p><p class="mini">' + esc(status) + '</p>' +
    breathPanel(world,person) + routes.map(route => {
      const reason = diveGate(world, person, route);
      const details = '−' + diveWater(world,person,route.water) + ' водной энергии · −' + energy + ' сил · глубина +' + route.gain +
        (route.reward ? ' · ' + fmtMoney(route.reward) + ' за находки' : '');
      return '<div class="mini"><button data-siren-dive="' + route.id + '"' + (reason ? ' disabled' : '') + '>' +
        esc(route.name) + '</button><div>' + esc(reason || details) + '</div></div>';
    }).join('') + chartPanel(world,person) + shoalPanel(world,person) + '</details>';
}
