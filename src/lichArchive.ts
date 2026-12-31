import {linePanel} from './lostLine';
import {known} from './portrait';
import {type Margin,validateMargins,marginPanel} from './margins';
import {publicIdentityText} from './journal';
import { clamp } from './core';
import { noteLife } from './life';
import { nature } from './lineage';
import type { Person, World } from './types';

export interface MemoryVolume {
  id: number;
  authorId: number;
  year: number;
  region: string;
  fragment: string;
  family: boolean;
  spentYear?: number;
  margins?:Margin[];
}

export function recordVolume(world: World, author: Person): void {
  const previous = author.bio.slice().reverse().find(entry => entry.text.trim() &&
    !entry.text.startsWith('В библиотеку добавлен том') && !entry.text.startsWith('Том №'));
  const fragment = (previous?.text.trim() || 'Запись о жизни в ' + world.year + ' году.').slice(0,240);
  (nature(author).memoryVolumes ??= []).push({
    id: world.nextId++, authorId: author.id, year: world.year, region: author.location, fragment, family: false,
  });
}

function volumeGate(world: World, person: Person, volume: MemoryVolume): string {
  if (world.pending || person.died != null || (person.jailedUntil ?? 0) > world.year) return 'Действие сейчас недоступно';
  if (person.race !== 'lich' || volume.authorId !== person.id) return 'Том доступен для чтения и наследования';
  if (volume.spentYear !== undefined) return 'Воспоминание уже отдано якорю';
  return '';
}

function restoreGate(world: World, person: Person, volume: MemoryVolume): string {
  const reason = volumeGate(world, person, volume);
  if (reason) return reason;
  if (volume.family) return 'Семейный том защищён от расходования';
  if (person.gauges.anchor >= 100) return 'Якорь уже цел';
  if (person.needs.energy < 10) return 'Нужно 10 энергии';
  if (person.nature?.memoryVolumes?.some(item => item.spentYear === world.year)) return 'Якорь уже восстановлен томом в этом году';
  return '';
}

export function useVolume(world: World, person: Person, id: number, action: 'family' | 'restore'): string {
  if(world.playerId!==person.id||world.people.get(person.id)!==person||(action!=='family'&&action!=='restore'))return 'Том доступен для чтения и наследования';
  const volume = person.nature?.memoryVolumes?.find(item => item.id === id);
  if (!volume) return 'Том недоступен';
  const gate = action === 'family' ? volumeGate(world, person, volume) : restoreGate(world, person, volume);
  if (gate) return gate;
  if (action === 'family') {
    volume.family = !volume.family;
    return noteLife(world, person, volume.family ? 'Том №' + id + ' помечен для семейного наследства.'
      : 'Том №' + id + ' возвращён в личную коллекцию.');
  }
  volume.spentYear = world.year;
  person.needs.energy -= 10;
  const gain = Math.min(35, 100 - person.gauges.anchor);
  person.gauges.anchor = clamp(person.gauges.anchor + gain);
  return noteLife(world, person, 'Воспоминание из тома №' + id + ' отдано якорю. Прочность +' + gain + '.');
}

export function inheritVolumes(world: World, deceased: Person, heir: Person): void {
  const volumes = deceased.nature?.memoryVolumes;
  if (!volumes?.length) return;
  const bequest = volumes.filter(item => item.family && item.spentYear === undefined);
  if (!bequest.length) return;
  deceased.nature!.memoryVolumes = volumes.filter(item => !item.family);
  (nature(heir).memoryVolumes ??= []).push(...bequest);
  noteLife(world, heir, 'Получен семейный архив · томов ' + bequest.length + '.');
}

export function validateVolumes(world: World, ids: Set<number>): void {
  const readings=new Set<string>();
  const invalid = () => { throw Error('Повреждены сведения об архиве воспоминаний'); };
  for (const owner of world.people.values()) {
    const volumes = owner.nature?.memoryVolumes;
    if (volumes === undefined) continue;
    if (!Array.isArray(volumes)) invalid();
    const spentYears = new Set<number>();
    for (const volume of volumes) {
      if (!volume || !Number.isSafeInteger(volume.id) || volume.id < 1 || ids.has(volume.id) ||
          !Number.isSafeInteger(volume.authorId) || !Number.isSafeInteger(volume.year) ||
          !world.regions.some(region => region.id === volume.region) || typeof volume.family !== 'boolean' ||
          typeof volume.fragment !== 'string' || !volume.fragment.trim() || volume.fragment.length > 240) invalid();
      const author = world.people.get(volume.authorId);
      if (!author || author.race !== 'lich' || volume.year < author.born || volume.year > (author.died ?? world.year) ||
          (author !== owner && (!volume.family || author.died == null || (owner.died ?? world.year) < author.died))) invalid();
      if (volume.spentYear !== undefined) {
        if (volume.family || author !== owner || !Number.isSafeInteger(volume.spentYear) || volume.spentYear < volume.year ||
            volume.spentYear > (owner.died ?? world.year) || spentYears.has(volume.spentYear)) invalid();
        spentYears.add(volume.spentYear);
      }
      validateMargins(world,owner,volume,readings);
      ids.add(volume.id);
      world.nextId = Math.max(world.nextId, volume.id + 1);
    }
  }
}

export function archivePanel(world: World, person: Person, esc: (value: string) => string): string {
  const volumes = person.nature?.memoryVolumes ?? [];
  if (person.race !== 'lich' && !volumes.length) return '';
  const rows = volumes.slice().reverse().map(volume => {
    const author = world.people.get(volume.authorId);
    const region = world.regions.find(place => place.id === volume.region);
    const origin = (author && known(person,author) ? author.name + ' ' + author.surname : 'Семейный архив') + ' · ' + (region?.name ?? volume.region);
    const mode = volume.spentYear !== undefined ? 'израсходован в ' + volume.spentYear + ' г.' :
      volume.family ? 'для наследника' : 'личный';
    const own = volume.authorId === person.id && volume.spentYear === undefined;
    const reserve = volumeGate(world, person, volume);
    const spend = restoreGate(world, person, volume);
    return '<div class="mini"><b>Том №' + volume.id + ' · ' + volume.year + ' г. · ' + esc(mode) + '</b><br>' + esc(origin) + '<br>' + esc(publicIdentityText(volume.fragment)) +
      (own ? '<div><button data-memory-family="' + volume.id + '"' + (reserve ? ' disabled' : '') + '>' +
        (volume.family ? 'Вернуть в личные' : 'Оставить семье') + '</button>' +
        (!volume.family ? '<button data-memory-restore="' + volume.id + '"' + (spend ? ' disabled' : '') +
          '>Восстановить якорь</button>' : '') + '</div>' + (reserve || (!volume.family && spend) ?
        '<div>' + esc(reserve || spend) + '</div>' : '') : '') + marginPanel(world,person,volume)+'</div>';
  }).join('');
  return '<details id="memory-archive" class="box"><summary>Архив воспоминаний · ' + volumes.length + '</summary>' +
    (person.race === 'lich' ? '<p class="mini">«Хранение знаний» создаёт том. Личный том раз в год даёт якорю до 35 прочности за 10 энергии. Семейный том переходит наследнику.</p>' : '') +
    linePanel(world,person) + rows + '</details>';
}
