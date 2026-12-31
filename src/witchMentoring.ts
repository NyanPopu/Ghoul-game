import {known} from './portrait';
import { clamp, fmtMoney } from './core';
import { nature, schools } from './lineage';
import { noteLife } from './life';
import { addRel, getRel } from './model';
import type { Person, World } from './types';

const fee = 180;
const lessonsToSpecialize = 3;
const studyEnergy = 12;
const teachingEnergy = 6;
const school = (p: Person) => p.nature?.school ?? schools[0];
export const specializedSchool = (p: Person) =>
  p.race === 'witch' && (p.nature?.mentoring?.courses.find(course => course.school === school(p))?.lessons.length ?? 0) >= lessonsToSpecialize;

function available(world: World, person: Person): boolean {
  return person.died == null && (person.jailedUntil ?? 0) <= world.year;
}

export function eligibleMentor(world: World, pupil: Person, candidate: Person): boolean {
  return world.people.get(candidate.id)===candidate && known(pupil,candidate) && candidate.id !== pupil.id && candidate.race === 'witch' && available(world, candidate) &&
    candidate.location === pupil.location && world.year - candidate.born >= 25 &&
    candidate.rank >= 2 && candidate.gauges.covenRep >= 35 && school(candidate) === school(pupil) &&
    candidate.needs.energy >= teachingEnergy && getRel(pupil, candidate.id)?.met === true &&
    (getRel(candidate, pupil.id)?.trust ?? 0) >= 30 && getRel(candidate, pupil.id)?.met === true &&
    world.flags['taughtSchool_' + candidate.id] !== world.year;
}

function lessonGate(world: World, pupil: Person): string {
  if (world.playerId!==pupil.id || world.people.get(pupil.id)!==pupil || pupil.race !== 'witch' || !available(world, pupil) || world.pending) return 'Урок сейчас недоступен';
  if (world.year - pupil.born < 16 || pupil.gauges.covenRep < 25) return 'Нужны возраст 16+ и уважение ковена 25+';
  if (pupil.nature?.mentoring?.lastYear === world.year) return 'Урок уже пройден в этом году';
  if (specializedSchool(pupil)) return 'Специализация уже выбрана';
  if (pupil.money < fee || pupil.needs.energy < studyEnergy) return 'Нужно ' + fmtMoney(fee) + ' и 12 энергии';
  return '';
}

export function takeWitchLesson(world: World, pupil: Person, mentorId: number): string {
  const gate = lessonGate(world, pupil);
  if (gate) return gate;
  const mentor = world.people.get(mentorId);
  if (!mentor || !eligibleMentor(world, pupil, mentor)) return 'Этот наставник сейчас недоступен';
  const state = nature(pupil);
  const study = state.mentoring ??= { courses: [], lastYear: world.year };
  let course = study.courses.find(item => item.school === school(pupil));
  if (!course) {
    course = { school: school(pupil), lessons: [] };
    study.courses.push(course);
  }
  course.lessons.push({ year: world.year, mentorId });
  study.lastYear = world.year;
  world.flags['taughtSchool_' + mentorId] = world.year;
  pupil.money -= fee;
  mentor.money += fee;
  pupil.needs.energy -= studyEnergy;
  mentor.needs.energy -= teachingEnergy;
  pupil.gauges.covenRep = clamp(pupil.gauges.covenRep + 3);
  state.mastery += 15;
  addRel(pupil, mentor, world.year, { trust: 3 });
  addRel(mentor, pupil, world.year, { trust: 3 });
  const title = 'Урок школы «' + course.school + '»';
  noteLife(world, mentor, 'Урок проведён · школа «' + course.school + '».');
  return noteLife(world, pupil, title +
    (specializedSchool(pupil) ? '. Освоена специализация. Заклинание школы даёт +2 магии дополнительно.' : '.'));
}

export function witchMentoringPanel(world: World, pupil: Person, esc: (value: string) => string): string {
  if (pupil.race !== 'witch') return '';
  const lessons = pupil.nature?.mentoring?.courses.find(item => item.school === school(pupil))?.lessons ?? [];
  const mentors = pupil.rels.map(rel => world.people.get(rel.with)).filter((candidate): candidate is Person =>
    !!candidate && eligibleMentor(world, pupil, candidate));
  const reason = lessonGate(world, pupil) || (!mentors.length ? 'Нужна ведьма твоей школы в этом регионе, чья природа тебе известна. Условия · возраст 25+, ранг 3+, уважение ковена 35+, доверие 30+. Спросить о природе можно в «Связях» при доверии от 50.' : '');
  const list = lessons.map(lesson => {
    const mentor = world.people.get(lesson.mentorId);
    return '<div class="mini">' + lesson.year + ' г. · ' + esc(mentor && known(pupil,mentor) ? mentor.name + ' ' + mentor.surname + ' · №' + mentor.id : 'Запись об уроке') + '</div>';
  }).join('');
  return '<details id="witch-mentoring" class="box"><summary>Уроки школы «' + esc(school(pupil)) + '» · ' +
    lessons.length + '/' + lessonsToSpecialize + '</summary>' +
    '<p class="mini">После трёх уроков заклинание этой школы даёт +2 магии дополнительно.</p>' + list +
    (reason ? '<p class="mini">' + esc(reason) + '</p>' :
      '<label>Наставник<select id="witch-mentor">' + mentors.map(mentor =>
        '<option value="' + mentor.id + '">' + esc(mentor.name + ' ' + mentor.surname) + '</option>').join('') +
      '</select></label><button id="witch-lesson">Взять урок · ' + fmtMoney(fee) + ' · −12 энергии</button>') + '</details>';
}
