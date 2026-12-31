import {offerLight} from './shrineLantern';
import { clamp, fmtMoney } from './core';
import { nature } from './lineage';
import { noteLife } from './life';
import { addRel, getRel } from './model';
import type { Person, World } from './types';

const fee = 120;
const cost = 12;
const maxLessons = 3;

function teachingGate(world: World, teacher: Person): string {
  if (world.playerId!==teacher.id || world.people.get(teacher.id)!==teacher || teacher.race !== 'kitsune' || teacher.died != null || world.pending ||
      (teacher.jailedUntil ?? 0) > world.year) return 'Урок сейчас недоступен';
  if (world.year - teacher.born < 16 || teacher.gauges.wisdom < 45 || (teacher.nature?.shrine ?? 0) < 2) {
    return 'Нужны возраст 16+, мудрость 45+ и два подношения святилищу';
  }
  const state = teacher.nature?.shrineTeaching;
  if (state && state.region !== teacher.location) return 'Нужно вернуться в регион святилища';
  if (state?.lastYear === world.year) return 'Урок уже проведён в этом году';
  if (teacher.money < fee || teacher.needs.energy < cost) return 'Нужно ' + fmtMoney(fee) + ' и 12 энергии';
  return '';
}

function canTeach(world: World, teacher: Person, pupil: Person): boolean {
  return pupil.id !== teacher.id && pupil.died == null && (pupil.jailedUntil ?? 0) <= world.year &&
    pupil.location === teacher.location && world.year - pupil.born >= 12 &&
    pupil.needs.energy >= 4 && getRel(teacher, pupil.id)?.met === true &&
    getRel(pupil, teacher.id)?.met === true && (getRel(pupil, teacher.id)?.trust ?? 0) >= 30 &&
    (teacher.nature?.shrineTeaching?.pupils.find(record => record.id === pupil.id)?.years.length ?? 0) < maxLessons;
}

export function teachAtShrine(world: World, teacher: Person, pupilId: number): string {
  const gate = teachingGate(world, teacher);
  if (gate) return gate;
  const pupil = world.people.get(pupilId);
  if (!pupil || !canTeach(world, teacher, pupil)) return 'Этот ученик сейчас недоступен';
  const character = nature(teacher);
  const state = character.shrineTeaching ??= { region: teacher.location, lastYear: world.year, pupils: [] };
  let course = state.pupils.find(record => record.id === pupil.id);
  if (!course) {
    course = { id: pupil.id, years: [] };
    state.pupils.push(course);
  }
  course.years.push(world.year);
  state.lastYear = world.year;
  teacher.money -= fee;
  teacher.needs.energy -= cost;
  teacher.gauges.wisdom = clamp(teacher.gauges.wisdom + 3);
  character.mastery += 12;
  pupil.needs.energy -= 4;
  pupil.stats.selfControl = clamp(pupil.stats.selfControl + 4);
  pupil.stats.stability = clamp(pupil.stats.stability + 3);
  addRel(teacher, pupil, world.year, { trust: 3 });
  addRel(pupil, teacher, world.year, { trust: 3 });
  const graduated = course.years.length === maxLessons;
  if (graduated) teacher.stats.influence = clamp(teacher.stats.influence + 5);
  noteLife(world,pupil,'Урок у святилища.'+(graduated?' Обучение завершено.':''));
  return noteLife(world,teacher,'Урок у святилища.'+(graduated?' Обучение завершено · влияние +5.':''));
}

export function shrineTeachingPanel(world: World, teacher: Person, esc: (value: string) => string): string {
  if (teacher.race !== 'kitsune') return '';
  const state = teacher.nature?.shrineTeaching;
  const place = world.regions.find(region => region.id === state?.region)?.name;
  const pupils = teacher.rels.map(rel => world.people.get(rel.with)).filter((pupil): pupil is Person =>
    !!pupil && canTeach(world, teacher, pupil));
  const fail = teachingGate(world, teacher) || (!pupils.length ? 'Нужен знакомый житель региона от 12 лет с доверием 30+ и 4 энергии.' : '');
  const records = (state?.pupils ?? []).slice().sort((a,b) => b.years[b.years.length-1] - a.years[a.years.length-1]).slice(0,12).map(record => {
    const pupil = world.people.get(record.id);
    return '<div class="mini">' + esc(pupil ? pupil.name + ' ' + pupil.surname : 'Ученик') +
      ' · ' + record.years.length + '/' + maxLessons + ' · ' + record.years.join(', ') + ' г.' +
      (record.years.length === maxLessons ? ' · завершено' : '') + '</div>';
  }).join('');
  return '<details id="shrine-teaching" class="box"><summary>Уроки у святилища</summary>' +
    '<p class="mini">' + esc(place ? place + ' · ' : '') +
    'У ученика растут самоконтроль и устойчивость. Третий урок завершает обучение и даёт наставнику +5 влияния.</p>' +
    (records ? '<h4>Последние ученики</h4>' + records : '') +
    (fail ? '<p class="mini">' + esc(fail) + '</p>' :
      '<label>Ученик<select id="shrine-pupil">' + pupils.map(pupil =>
        '<option value="' + pupil.id + '">' + esc(pupil.name + ' ' + pupil.surname) + '</option>').join('') +
      '</select></label><button id="shrine-lesson">Провести урок · ' + fmtMoney(fee) + ' · −12 энергии</button>') + offerLight(world,teacher)+'</details>';
}
