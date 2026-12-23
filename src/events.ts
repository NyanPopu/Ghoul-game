// ─── События игрока: выбор с последствиями ──────────────────────────────────
import { clamp, fmtMoney } from './core';
import { FEARS, JOBS, TRAITS, illnessById } from './data';
import { RACES } from './races';
import { addRel, ageOf, bioLine, orientationOk, personAlive, recordHistory } from './sim';
import { makePerson } from './model';
import type { GameEvent, Person, RaceId, World as W } from './types';

type Ev = GameEvent;

const pickTrait = (rng: { pick<T>(a: readonly T[]): T }) => rng.pick(Object.keys(TRAITS));

/** Приговор: тюремный срок как состояние (годы идут в мире, не пропуском). */
function jailTime(w: W, p: Person, years: number): string[] {
  p.jailedUntil = w.year + years;
  p.job = null;
  p.stats.suspicion = clamp(p.stats.suspicion - 40);
  p.stats.reputation = clamp(p.stats.reputation - 8);
  p.needs.mood = clamp(p.needs.mood - 25);
  p.stats.health = clamp(p.stats.health - 8, 1, 100);
  p.bio.push({ year: w.year, text: `Приговорён(а) к ${years} г. тюрьмы.` });
  w.history.push({ year: w.year, type: 'Правосудие', title: `${p.name} ${p.surname}: срок ${years} г.`, text: 'Заключение по подозрению.', people: [p.id] });
  w.flags['ever_jailed'] = true;
  return [`Приговор: ${years} г. за решёткой. Работа потеряна, репутация и настроение упали. Каждый год в тюрьме — отдельный выбор.`];
}

function ageOfSafeEv(w: W, a: Person, b: Person): boolean {
  return Math.abs(a.born - b.born) < 100 && w.year - Math.max(a.born, b.born) >= 14;
}

/** Лечение худшей болезни (локальная — чтобы не делать цикл с sim). */
function cureIllnessLocal(p: Person, rng: { chance(p: number): boolean }, bonus: number): string | null {
  if (!p.illnesses.length) return null;
  const worst = [...p.illnesses].sort((a, b) => b.sev - a.sev)[0];
  const def = illnessById(worst.id);
  if (rng.chance(Math.min(0.95, (def?.cure ?? 0.5) + bonus))) {
    p.illnesses = p.illnesses.filter((x) => !(x.id === worst.id && x.sev === worst.sev));
    p.stats.health = clamp(p.stats.health + 4, 1, 100);
    return def?.name ?? worst.id;
  }
  worst.sev = Math.max(4, worst.sev - 3);
  return null;
}

export const PLAYER_EVENTS: Ev[] = [
  // ── день рождения ──
  // ── раннее детство: первые годы жизни не пустуют ──
  {
    id: 'first_steps', title: 'Первые шаги', minAge: 1, maxAge: 2,
    text: () => 'Ты стоишь на ножках и смотришь на мир снизу вверх.',
    options: [
      { label: 'Побежал(а) к родителям', apply: (w, rng, p) => {
          p.needs.mood = clamp(p.needs.mood + 8);
          p.rep.family = clamp(p.rep.family + 3);
          p.stats.stability = clamp(p.stats.stability + 2);
          bioLine(w, p, 'Сделал(а) первые шаги — прямо в объятия.');
          return ['Первые шаги заканчиваются объятиями: настроение +8, семья +3, стабильность +2.'];
        } },
      { label: 'Упал(а), но засмеялся(ась)', apply: (w, rng, p) => {
          p.stats.health = clamp(p.stats.health - 3, 1, 100);
          p.stats.endurance = clamp(p.stats.endurance + 2);
          p.needs.mood = clamp(p.needs.mood + 5);
          return ['Падение закалывает: −3 здоровья, +2 выносливости, а смех лечит лучше мамы.'];
        } },
      { label: 'Отказал(ся) идти', apply: (w, rng, p) => {
          p.needs.mood = clamp(p.needs.mood + 3);
          p.stats.stability = clamp(p.stats.stability - 2);
          p.stats.influence = clamp(p.stats.influence + 1);
          return ['Свой характер: не пошёл, пока не донесли. Влияние +1, стабильность −2.'];
        } },
    ],
  },
  {
    id: 'first_words', title: 'Первые слова', minAge: 2, maxAge: 4,
    text: () => 'Семья ждёт: что первым скажет малыш?',
    options: [
      { label: 'Поздравил(а) всех подряд', apply: (w, rng, p) => {
          p.stats.intelligence = clamp(p.stats.intelligence + 2);
          p.needs.mood = clamp(p.needs.mood + 6);
          p.rep.family = clamp(p.rep.family + 2);
          bioLine(w, p, 'Заговорил(а) рано и обрадовал(а) всех.');
          return ['Раннее развитие: интеллект +2, настроение +6, семья +2.'];
        } },
      { label: 'Первое слово было… невежливым', apply: (w, rng, p) => {
          p.needs.mood = clamp(p.needs.mood + 8);
          p.rep.family = clamp(p.rep.family - 2);
          p.stats.influence = clamp(p.stats.influence + 1);
          return ['Весь дом смеялся, бабушка ужаснулась: настроение +8, семья −2, харизма +1.'];
        } },
      { label: 'Молчал(а) почти до трёх', apply: (w, rng, p) => {
          p.stats.intelligence = clamp(p.stats.intelligence + 1);
          p.stats.stability = clamp(p.stats.stability + 3);
          p.needs.mood = clamp(p.needs.mood - 2);
          return ['Наблюдал(а) молча: стабильность +3, интеллект +1, но настроение −2.'];
        } },
    ],
  },
  {
    id: 'child_fear', title: 'Детский страх', minAge: 3, maxAge: 6,
    text: () => 'Ночью что-то шевелится в шкафу. Или это только кажется?',
    options: [
      { label: 'Рассказать родителям', apply: (w, rng, p) => {
          const fear = rng.pick(FEARS);
          p.rep.family = clamp(p.rep.family + 3);
          p.needs.mood = clamp(p.needs.mood + 5);
          p.stats.stability = clamp(p.stats.stability + 2);
          return [`Родители прогнали монстра из шкафа. Страх «${fear}» побеждён семьёй — семья +3.`];
        } },
      { label: 'Перерасти страх самому', apply: (w, rng, p) => {
          const fear = rng.pick(FEARS);
          if (!p.fears.includes(fear)) p.fears.push(fear);
          p.stats.intelligence = clamp(p.stats.intelligence + 1);
          p.needs.mood = clamp(p.needs.mood - 3);
          return [`Страх «${fear}» остался с тобой навсегда. Интеллект +1 (пришлось думать), настроение −3.`];
        } },
      { label: 'Сделать вид, что ничего нет', apply: (w, rng, p) => {
          p.stats.stability = clamp(p.stats.stability - 3);
          p.stats.influence = clamp(p.stats.influence + 1);
          p.needs.mood = clamp(p.needs.mood + 2);
          return ['Твёрдый характер с трёх лет: влияние +1, но стабильность −3.'];
        } },
    ],
  },
  {
    id: 'first_friend', title: 'Первый друг', minAge: 4, maxAge: 6,
    text: () => 'На дворе ребёнок ровесник. Кажется, это дружба.',
    options: [
      { label: 'Познакомиться', apply: (w, rng, p) => {
          const friend = makePerson(w, rng as never, {
            race: p.race === 'hybrid' ? 'human' : p.race,
            gender: rng.chance(0.5) ? 'm' : 'f',
            born: p.born + rng.range(-1, 1),
            region: p.location,
          });
          w.people.set(friend.id, friend);
          addRel(p, friend, w.year, { affection: 70, trust: 60 });
          addRel(friend, p, w.year, { affection: 65, trust: 55 });
          const r1 = p.rels.find((r) => r.with === friend.id);
          const r2 = friend.rels.find((r) => r.with === p.id);
          if (r1) r1.type = 'friend';
          if (r2) r2.type = 'friend';
          p.needs.mood = clamp(p.needs.mood + 10);
          p.rep.people = clamp(p.rep.people + 2);
          bioLine(w, p, `Подружился(ась) с ${friend.name} ${friend.surname}.`);
          return [`Первый друг — ${friend.name} ${friend.surname}: настроение +10, репутация среди людей +2.`];
        } },
      { label: 'Поделиться игрушкой', apply: (w, rng, p) => {
          const friend = makePerson(w, rng as never, {
            race: p.race === 'hybrid' ? 'human' : p.race,
            gender: rng.chance(0.5) ? 'm' : 'f',
            born: p.born + rng.range(-1, 1),
            region: p.location,
          });
          w.people.set(friend.id, friend);
          addRel(p, friend, w.year, { affection: 75, trust: 70 });
          addRel(friend, p, w.year, { affection: 70, trust: 65 });
          const r1 = p.rels.find((r) => r.with === friend.id);
          const r2 = friend.rels.find((r) => r.with === p.id);
          if (r1) r1.type = 'bestfriend';
          if (r2) r2.type = 'bestfriend';
          p.needs.mood = clamp(p.needs.mood + 8);
          p.rep.people = clamp(p.rep.people + 4);
          p.stats.stability = clamp(p.stats.stability + 2);
          return [`Щедрость с детства: ${friend.name} теперь лучший друг. Люди +4, стабильность +2.`];
        } },
      { label: 'Подраться из-за игрушки', apply: (w, rng, p) => {
          p.stats.influence = clamp(p.stats.influence + 2);
          p.stats.strength = clamp(p.stats.strength + 1);
          p.rep.people = clamp(p.rep.people - 2);
          p.needs.mood = clamp(p.needs.mood + 3);
          return ['Показал(а), кто хозяин песочницы: влияние +2, сила +1, но репутация среди людей −2.'];
        } },
    ],
  },
  // ── детство и юность: праздник каждые 5 лет ──
  {
    id: 'birthday', title: 'День рождения', minAge: 5, maxAge: 95,
    when: (w, p) => (w.year - p.born) % 5 === 0,
    text: (w, p) => `Сегодня твой день рождения — ${w.year - p.born} лет. Близкие не забыли.`,
    options: [
      { label: 'Праздник с друзьями', apply: (w, rng, p) => {
          const spend = Math.min(p.money, 2000);
          p.money -= spend;
          p.needs.mood = clamp(p.needs.mood + 15);
          p.rep.people = clamp(p.rep.people + 3);
          const friends = p.rels.filter((r) => r.met && r.affection >= 60).length;
          if (friends > 0) p.stats.xp += friends * 10;
          bioLine(w, p, `Отпраздновал(а) день рождения (${w.year - p.born} лет).`);
          return [`День рождения: −$${spend}, настроение +15${friends ? `, ${friends} близких поздравили (+${friends * 10} опыта)` : ''}.`];
        } },
      { label: 'Семейный ужин', apply: (w, rng, p) => {
          p.rep.family = clamp(p.rep.family + 6);
          p.needs.mood = clamp(p.needs.mood + 10);
          p.stats.stability = clamp(p.stats.stability + 2);
          const kids = p.children.filter((id) => (w.people.get(id)?.died ?? null) == null).length;
          return [`Семейный ужин: семья +6, настроение +10${kids ? `, детей за столом: ${kids}` : ''}.`];
        } },
      { label: 'Подарок себе', apply: (w, rng, p) => {
          if (p.money < 5000) { p.needs.mood = clamp(p.needs.mood + 4); return ['Денег мало — подарил(а) себе немного радости.']; }
          p.money -= 5000;
          p.stats.beauty = clamp(p.stats.beauty + 3);
          p.needs.mood = clamp(p.needs.mood + 12);
          return ['Щедрый подарок себе: −$5000, красота +3, настроение +12.'];
        } },
    ],
  },
  // ── старость: пенсия и годы мудрости ──
  {
    id: 'retirement', title: 'Выход на пенсию', minAge: 65,
    when: (w, p) => p.job != null && w.flags[`retired_${p.id}`] !== true,
    text: (w, p) => `Стаж, седина и накопленное дело (${p.careerLevel ?? 0} ур. карьеры). Пора решать: продолжать или свобода?`,
    options: [
      { label: 'Уйти на пенсию', apply: (w, rng, p) => {
          p.job = null;
          w.flags[`retired_${p.id}`] = true;
          p.needs.mood = clamp(p.needs.mood + 10);
          p.stats.influence = clamp(p.stats.influence - 3);
          bioLine(w, p, 'Вышел(ла) на пенсию.');
          recordHistory(w, 'Карьера', `${p.name} ${p.surname}: пенсия`, `Годовой доход — $${1200 + (p.careerLevel ?? 0) * 900}.`, [p.id]);
          return [`Пенсия! Доход теперь $${1200 + (p.careerLevel ?? 0) * 900}/год без работы. Настроение +10, влияние −3.`];
        } },
      { label: 'Остаться работать', apply: (w, rng, p) => {
          p.money += 5000;
          p.stats.health = clamp(p.stats.health - 5, 1, 100);
          p.stats.influence = clamp(p.stats.influence + 3);
          p.needs.mood = clamp(p.needs.mood + 2);
          return ['Работа даёт +$5000 и +3 влияния, но здоровье −5.'];
        } },
      { label: 'Уйти и путешествовать', apply: (w, rng, p) => {
          p.job = null;
          w.flags[`retired_${p.id}`] = true;
          const spend = Math.min(p.money, 10000);
          p.money -= spend;
          const dest = rng.pick(w.regions);
          p.location = dest.id;
          if (!p.visited.includes(dest.id)) p.visited.push(dest.id);
          p.needs.mood = clamp(p.needs.mood + 15);
          p.stats.influence = clamp(p.stats.influence - 2);
          bioLine(w, p, `Ушёл(ла) на пенсию и уехал(а) в ${dest.name}.`);
          return [`Пенсия в дороге: −$${spend}, новый дом — ${dest.name}, настроение +15.`];
        } },
    ],
  },
  {
    id: 'grandkids', title: 'Внучата', minAge: 65,
    when: (w, p) => p.children.some((id) => (w.people.get(id)?.children.length ?? 0) > 0),
    text: () => 'Двор гудит от маленьких ножек. Это твои внуки.',
    options: [
      { label: 'Играть во дворе', apply: (w, rng, p) => {
          p.needs.mood = clamp(p.needs.mood + 12);
          p.rep.family = clamp(p.rep.family + 5);
          p.stats.stability = clamp(p.stats.stability + 2);
          return ['Игры с внуками: настроение +12, семья +5, стабильность +2.'];
        } },
      { label: 'Покупать подарки', apply: (w, rng, p) => {
          const spend = Math.min(p.money, 3000);
          p.money -= spend;
          p.rep.family = clamp(p.rep.family + 8);
          p.needs.mood = clamp(p.needs.mood + 6);
          return [`Сладости и игрушки: −$${spend}, семья +8, настроение +6.`];
        } },
      { label: 'Рассказывать истории', apply: (w, rng, p) => {
          p.stats.xp += 40;
          p.rep.family = clamp(p.rep.family + 4);
          p.stats.influence = clamp(p.stats.influence + 2);
          bioLine(w, p, 'Рассказывал(а) внукам истории рода.');
          return ['Истории рода: +40 опыта, семья +4, влияние +2.'];
        } },
    ],
  },
  {
    id: 'old_wisdom', title: 'Мудрость лет', minAge: 70,
    text: () => 'Ты видел(а) столько, сколько не видели многие. Что делать с этим богатством?',
    options: [
      { label: 'Написать мемуары', apply: (w, rng, p) => {
          p.stats.xp += 60;
          p.stats.influence = clamp(p.stats.influence + 5);
          p.stats.reputation = clamp(p.stats.reputation + 3);
          p.needs.mood = clamp(p.needs.mood + 5);
          bioLine(w, p, 'Начал(а) писать мемуары.');
          return ['Мемуары: +60 опыта, влияние +5, репутация +3.'];
        } },
      { label: 'Наставлять молодых', apply: (w, rng, p) => {
          p.stats.influence = clamp(p.stats.influence + 4);
          p.rep.academic = clamp(p.rep.academic + 5);
          p.needs.mood = clamp(p.needs.mood + 8);
          return ['Мудрый голос: влияние +4, академическая репутация +5, настроение +8.'];
        } },
      { label: 'Наслаждаться покоем', apply: (w, rng, p) => {
          p.stats.stability = clamp(p.stats.stability + 8);
          p.needs.mood = clamp(p.needs.mood + 10);
          p.stats.health = clamp(p.stats.health + 3, 1, 100);
          return ['Тихая старость: стабильность +8, настроение +10, здоровье +3.'];
        } },
    ],
  },
  // ── семья: свадьба и воспитание ──
  {
    id: 'wedding', title: 'Свадьба', minAge: 18,
    when: (w, p) => w.flags[`wedding_${p.id}`] === w.year && p.spouseIds.length > 0,
    text: (w, p) => {
      const sp = personAlive(w, p.spouseIds[0] ?? -1);
      return `Церемония! ${sp ? `${p.name} и ${sp.name}` : 'Вы с супругом(ой)'} официально становитесь семьёй. Как отпраздновать?`;
    },
    options: [
      { label: 'Пышная свадьба', apply: (w, rng, p) => {
          const spend = Math.min(p.money, 10000);
          p.money -= spend;
          p.needs.mood = clamp(p.needs.mood + 15);
          p.rep.people = clamp(p.rep.people + 8);
          p.rep.family = clamp(p.rep.family + 10);
          const friends = p.rels.filter((r) => r.met && r.affection >= 60).length;
          p.stats.xp += friends * 5;
          bioLine(w, p, 'Пышная свадьба: гости, музыка и подарки.');
          return [`Свадьба мечты: −${spend} $, настроение +15, люди +8, семья +10${friends ? `, ${friends} близких подарили ${friends * 5} опыта` : ''}.`];
        } },
      { label: 'Скромная церемония', apply: (w, rng, p) => {
          const spend = Math.min(p.money, 1500);
          p.money -= spend;
          p.needs.mood = clamp(p.needs.mood + 8);
          p.rep.family = clamp(p.rep.family + 6);
          p.stats.stability = clamp(p.stats.stability + 3);
          bioLine(w, p, 'Скромная свадьба: только самые близкие.');
          return [`Тихая церемония: −${spend} $, настроение +8, семья +6, стабильность +3.`];
        } },
      { label: 'Сбежать вдвоём', apply: (w, rng, p) => {
          p.needs.mood = clamp(p.needs.mood + 12);
          p.stats.influence = clamp(p.stats.influence + 3);
          p.rep.people = clamp(p.rep.people - 2);
          p.stats.stability = clamp(p.stats.stability + 2);
          bioLine(w, p, 'Сбежали со свадьбы вдвоём — самое романтичное.');
          return ['Свадьба сорвалась, но брак состоялся: настроение +12, влияние +3, люди −2.'];
        } },
    ],
  },
  {
    id: 'parenting', title: 'Воспитание', minAge: 16,
    when: (w, p) => p.children.some((id) => {
      const c = w.people.get(id);
      return !!c && c.died == null && ageOf(w, c) >= 1 && ageOf(w, c) <= 17;
    }),
    text: (w, p) => {
      const c = p.children.map((id) => w.people.get(id)).find((x) => !!x && x.died == null && ageOf(w, x) >= 1 && ageOf(w, x) <= 17)!;
      return `${c.name} (${ageOf(w, c)} лет) ждёт твоего решения. Чему учить и как растить?`;
    },
    options: [
      { label: 'Строгие рамки', apply: (w, rng, p) => {
          const c = p.children.map((id) => w.people.get(id)).find((x) => !!x && x.died == null && ageOf(w, x) >= 1 && ageOf(w, x) <= 17)!;
          c.stats.stability = clamp(c.stats.stability + 6);
          c.needs.mood = clamp(c.needs.mood - 6);
          addRel(p, c, w.year, { affection: -4 });
          bioLine(w, p, `Строгое воспитание: ${c.name}.`);
          return [`${c.name}: дисциплина +6 стабильности, но настроение −6 и отношения охладели.`];
        } },
      { label: 'Свобода и поддержка', apply: (w, rng, p) => {
          const c = p.children.map((id) => w.people.get(id)).find((x) => !!x && x.died == null && ageOf(w, x) >= 1 && ageOf(w, x) <= 17)!;
          c.needs.mood = clamp(c.needs.mood + 8);
          c.stats.intelligence = clamp(c.stats.intelligence + 2);
          addRel(p, c, w.year, { affection: 4 });
          bioLine(w, p, `Поддерживал(а) свободу: ${c.name}.`);
          return [`${c.name}: настроение +8, интеллект +2, вы ближе.`];
        } },
      { label: 'Отдать в лучшую школу', apply: (w, rng, p) => {
          const c = p.children.map((id) => w.people.get(id)).find((x) => !!x && x.died == null && ageOf(w, x) >= 1 && ageOf(w, x) <= 17)!;
          if (p.money < 3000) {
            p.money -= Math.min(p.money, 500);
            c.stats.intelligence = clamp(c.stats.intelligence + 2);
            return [`Денег мало — лишь на дешёвые уроки (−$500): ${c.name} +2 интеллекта.`];
          }
          p.money -= 3000;
          c.stats.intelligence = clamp(c.stats.intelligence + 5);
          c.stats.xp += 30;
          c.needs.mood = clamp(c.needs.mood + 3);
          bioLine(w, p, `Оплатил(а) лучшую школу для ${c.name}.`);
          return [`Лучшая школа: −$3000, ${c.name} +5 интеллекта и +30 опыта.`];
        } },
    ],
  },
  // ── карьера и утраты ──
  {
    id: 'job_fired', title: 'Сокращение', minAge: 18, maxAge: 64,
    when: (w, p) => p.job != null,
    text: (w, p) => {
      const job = JOBS.find((j) => j.id === p.job);
      return `На «${job?.name ?? 'работе'}» идут сокращения. Твоё имя — в первом списке.`;
    },
    options: [
      { label: 'Бороться за место', apply: (w, rng, p) => {
          const job = JOBS.find((j) => j.id === p.job);
          const statVal = job ? ((p.stats as unknown as Record<string, number>)[job.stat] ?? 30) : 30;
          if (rng.chance(0.35 + statVal / 300)) {
            p.stats.influence = clamp(p.stats.influence + 2);
            p.needs.mood = clamp(p.needs.mood + 3);
            return [`Ты отстоял(а) своё место: ${job?.name ?? 'работа'} сохранена, влияние +2.`];
          }
          p.job = null;
          p.needs.mood = clamp(p.needs.mood - 12);
          p.stats.influence = clamp(p.stats.influence - 2);
          bioLine(w, p, 'Проиграл(а) борьбу за рабочее место.');
          return ['Рисковал(а) и проиграл(а): работа потеряна, настроение −12, влияние −2.'];
        } },
      { label: 'Уйти с компенсацией', apply: (w, rng, p) => {
          const job = JOBS.find((j) => j.id === p.job);
          const severance = (job?.pay ?? 1000) * 2;
          p.money += severance;
          p.job = null;
          p.needs.mood = clamp(p.needs.mood - 5);
          p.stats.influence = clamp(p.stats.influence + 1);
          bioLine(w, p, 'Ушёл(ла) с работы с компенсацией.');
          return [`Компенсация: +$${severance}, работа потеряна, настроение −5.`];
        } },
      { label: 'Уйти по-своему', apply: (w, rng, p) => {
          p.job = null;
          p.needs.mood = clamp(p.needs.mood - 10);
          p.stats.stability = clamp(p.stats.stability + 4);
          bioLine(w, p, 'Уволился(лась) по собственному желанию.');
          return ['Свобода без плана: настроение −10, стабильность +4.'];
        } },
    ],
  },
  {
    id: 'widow', title: 'Потеря', minAge: 18,
    when: (w, p) => w.flags[`lost_${p.id}`] === w.year,
    text: () => 'Супруг(а) не вернулся(лась) домой. Дом стал слишком тихим.',
    options: [
      { label: 'Гореть в тишине', apply: (w, rng, p) => {
          p.needs.mood = clamp(p.needs.mood - 20);
          p.stats.stability = clamp(p.stats.stability - 10);
          p.rep.family = clamp(p.rep.family + 4);
          bioLine(w, p, 'Горел(ла) о потерянном супруге.');
          return ['Тяжёлая скорбь: настроение −20, стабильность −10, но семья +4.'];
        } },
      { label: 'Найти утешение в работе', apply: (w, rng, p) => {
          p.money += 8000;
          p.needs.mood = clamp(p.needs.mood - 10);
          p.stats.influence = clamp(p.stats.influence + 3);
          bioLine(w, p, 'Залился работой после потери.');
          return ['Работа спасает: +$8000, влияние +3, настроение −10.'];
        } },
      { label: 'Сохранить память', apply: (w, rng, p) => {
          p.stats.xp += 50;
          p.needs.mood = clamp(p.needs.mood - 5);
          p.rep.family = clamp(p.rep.family + 6);
          p.stats.stability = clamp(p.stats.stability + 3);
          bioLine(w, p, 'Сохранил(а) память о супруге: фотографии и истории.');
          return ['Память светла: +50 опыта, семья +6, стабильность +3, настроение −5.'];
        } },
    ],
  },
  // ── жизнь в регионе: где живёшь — то и происходит ──
  {
    id: 'local_danger', title: 'Криминал во дворе', minAge: 14,
    when: (w, p) => (w.regions.find((r) => r.id === p.location)?.danger ?? 0) >= 35,
    text: (w, p) => {
      const r = w.regions.find((x) => x.id === p.location);
      return `${r?.name ?? 'Район'}: на улицах неспокойно — шаги за спиной слышно отчётливо.`;
    },
    options: [
      { label: 'Пустить питомца наперерез', hint: 'пёс или змей', when: (w, p) => p.pets.some((x) => x.id === 'dog' || x.id === 'serpent'), apply: (w, rng, p) => {
          if (rng.chance(0.55 + p.stats.agility / 300)) {
            p.needs.mood = clamp(p.needs.mood + 5);
            return ['Питомец отпугнул банду. Настроение +5.'];
          }
          const loss = Math.min(p.money, rng.range(100, 400));
          p.money -= loss;
          return [`Питомец облаял, но банду не остановил: −$${loss}.`];
        } },
      { label: 'Отдать кошелёк', apply: (w, rng, p) => {
          const loss = Math.min(p.money, rng.range(100, 600));
          p.money -= loss;
          p.needs.mood = clamp(p.needs.mood - 5);
          p.stats.suspicion = clamp(p.stats.suspicion - 5);
          return [`Отдал(а) $${loss} — отпустили. Настроение −5.`];
        } },
      { label: 'Дать отпор', needs: { energy: 15 }, apply: (w, rng, p) => {
          if (rng.chance(0.3 + p.stats.strength / 250)) {
            const loot = rng.range(50, 300);
            p.money += loot;
            p.stats.influence = clamp(p.stats.influence + 1);
            p.needs.mood = clamp(p.needs.mood + 5);
            return [`Отпор удался: +$${loot}, влияние +1, настроение +5.`];
          }
          p.stats.health = clamp(p.stats.health - 8, 1, 100);
          const loss = Math.min(p.money, rng.range(100, 400));
          p.money -= loss;
          p.needs.mood = clamp(p.needs.mood - 8);
          return [`Не вышло: −8 здоровья, −$${loss}, настроение −8.`];
        } },
      { label: 'Позвать стражу', apply: (w, rng, p) => {
          if (p.stats.influence >= 30) {
            p.rep.people = clamp(p.rep.people + 3);
            p.needs.mood = clamp(p.needs.mood + 3);
            p.stats.suspicion = clamp(p.stats.suspicion - 3);
            return ['Стража вовремя: репутация среди людей +3, настроение +3.'];
          }
          p.needs.mood = clamp(p.needs.mood - 2);
          p.stats.suspicion = clamp(p.stats.suspicion + 4);
          return ['Стража приехала поздно: настроение −2, подозрение +4.'];
        } },
    ],
  },
  {
    id: 'local_prosperity', title: 'Деловая удача', minAge: 16,
    when: (w, p) => (w.regions.find((r) => r.id === p.location)?.wealth ?? 0) >= 55,
    text: (w, p) => {
      const r = w.regions.find((x) => x.id === p.location);
      return `${r?.name ?? 'Район'}: деньги здесь крутятся быстро. Деловое предложение на каждом углу.`;
    },
    options: [
      { label: 'Инвестировать $3000', apply: (w, rng, p) => {
          if (p.money < 3000) { p.needs.mood = clamp(p.needs.mood - 1); return ['Денег на сделку нет — упустил(а) выгоду.']; }
          p.money -= 3000;
          if (rng.chance(0.55)) {
            const profit = rng.range(2000, 7000);
            p.money += profit;
            p.needs.mood = clamp(p.needs.mood + 6);
            return [`Сделка удалась: +$${profit} сверх вложений, настроение +6.`];
          }
          p.needs.mood = clamp(p.needs.mood - 5);
          return ['Рынок просел: −$3000, настроение −5.'];
        } },
      { label: 'Продать впрок', apply: (w, rng, p) => {
          const earn = rng.range(800, 1500);
          p.money += earn;
          p.needs.mood = clamp(p.needs.mood + 3);
          return [`Товары разошлись: +$${earn}, настроение +3.`];
        } },
      { label: 'Пропустить мимо', apply: (w, rng, p) => {
          p.needs.mood = clamp(p.needs.mood + 2);
          p.stats.stability = clamp(p.stats.stability + 2);
          return ['Спокойствие лучше спекуляций: настроение +2, стабильность +2.'];
        } },
    ],
  },
  {
    id: 'local_mystery', title: 'Странности региона', minAge: 10,
    when: (w, p) => {
      const r = w.regions.find((x) => x.id === p.location);
      return !!r && r.knownSecrets.length < r.secrets.length;
    },
    text: (w, p) => {
      const r = w.regions.find((x) => x.id === p.location);
      return `${r?.name ?? 'Район'}: что-то не сходится. Слухи пахнут тайной.`;
    },
    options: [
      { label: 'Изучить тайну (бесплатно)', apply: (w, rng, p) => {
          const r = w.regions.find((x) => x.id === p.location);
          if (!r) return ['Тайна растворилась в тумане.'];
          const unknown = r.secrets.filter((sec) => !r.knownSecrets.includes(sec));
          if (!unknown.length) return ['Все тайны уже известны.'];
          const sec = rng.pick(unknown);
          r.knownSecrets.push(sec);
          p.stats.xp += 25;
          p.needs.mood = clamp(p.needs.mood + 5);
          bioLine(w, p, `Тайна региона «${r.name}»: ${sec}`);
          return [`Открытая тайна «${r.name}»: ${sec} (+25 опыта).`];
        } },
      { label: 'Промолчать', apply: (w, rng, p) => {
          p.stats.stability = clamp(p.stats.stability + 2);
          p.needs.mood = clamp(p.needs.mood + 2);
          return ['Знание — сила, но молчание — золото: стабильность +2.'];
        } },
      { label: 'Раздуть слух', apply: (w, rng, p) => {
          p.stats.influence = clamp(p.stats.influence + 2);
          p.stats.suspicion = clamp(p.stats.suspicion + 8);
          p.needs.mood = clamp(p.needs.mood + 4);
          return ['Слухи разлетелись: влияние +2, подозрение +8, настроение +4.'];
        } },
    ],
  },
  // ── долги ──
  {
    id: 'debt_collector', title: 'Коллекторы', minAge: 18,
    when: (w, p) => ((p.debt ?? 0) >= 30000),
    text: () => 'Долг перевалил за $30 000 — чужие люди стоят у двери и напоминают о тебе.',
    options: [
      { label: 'Заплатить всё', apply: (w, rng, p) => {
          const pay = Math.min(p.money, p.debt ?? 0);
          p.money -= pay;
          p.debt = Math.max(0, (p.debt ?? 0) - pay);
          if (p.debt === 0) w.flags[`creditrepaid_${p.id}`] = true;
          p.needs.mood = clamp(p.needs.mood - 4);
          return [`Отдал(а) ${fmtMoney(pay)}${p.debt === 0 ? ' — долг закрыт' : `, осталось ${fmtMoney(p.debt)}`}. Настроение −4.`];
        } },
      { label: 'Сбежать', hint: 'ловкость 60+ и удача', needs: { energy: 15 }, apply: (w, rng, p) => {
          if (p.stats.agility >= 60 && rng.chance(0.6)) {
            p.debt = Math.round((p.debt ?? 0) * 1.2);
            p.stats.suspicion = clamp(p.stats.suspicion + 8);
            return [`Сбежал(а)! Но долг вырос: ${fmtMoney(p.debt)}, подозрение +8.`];
          }
          p.jailedUntil = w.year + 1;
          p.debt = Math.round((p.debt ?? 0) * 1.1);
          return [`Поймали. Срок до ${w.year + 1}, долг вырос: ${fmtMoney(p.debt)}.`];
        } },
      { label: 'Уговорить', hint: 'влияние 40+', apply: (w, rng, p) => {
          if (p.stats.influence >= 40 && rng.chance(0.5)) {
            p.debt = Math.round((p.debt ?? 0) * 0.7);
            p.stats.influence = clamp(p.stats.influence - 2);
            return [`Договорился(ась): списали 30%, осталось ${fmtMoney(p.debt)}. Влияние −2.`];
          }
          p.debt = Math.round((p.debt ?? 0) * 1.1);
          return [`Не вышло: проценты капнули, долг ${fmtMoney(p.debt)}.`];
        } },
    ],
  },

  // ── сезоны: праздники с последствиями ──
  {
    id: 'festival_winter', title: 'Зимний фестиваль', minAge: 8,
    when: (w) => w.year % 4 === 0,
    text: () => 'Мороз, огни и ярмарка. Город гудёт от гулянок.',
    options: [
      { label: 'Праздновать', apply: (w, rng, p) => {
          if (p.money < 500) { p.needs.mood = clamp(p.needs.mood + 6); return ['Праздник без кошелька: зато душа легче.']; }
          p.money -= 500;
          p.needs.mood = clamp(p.needs.mood + 15);
          const cand = [...w.people.values()].filter((o) => o.id !== p.id && o.died == null && ageOfSafeEv(w, p, o));
          if (cand.length && rng.chance(0.4)) {
            const other = rng.pick(cand);
            addRel(p, other, w.year, { affection: 10, attraction: 15 });
            addRel(other, p, w.year, { affection: 8, attraction: 12 });
            return [`Фестиваль: −$500, отличное настроение. Познакомился(ась) с ${other.name} ${other.surname}.`];
          }
          return ['Фестиваль удался: −$500, настроение +15.'];
        } },
      { label: 'Помочь бедным', apply: (w, rng, p) => {
          const give = Math.min(p.money, 1000);
          p.money -= give;
          p.rep.people = clamp(p.rep.people + 8);
          p.rep.family = clamp(p.rep.family + 3);
          p.needs.mood = clamp(p.needs.mood + 6);
          return [`Щедрость: −$${give}, репутация среди людей +8.`];
        } },
      { label: 'Поработать на ярмарке', apply: (w, rng, p) => {
          p.money += 2000;
          p.needs.energy = clamp(p.needs.energy - 15);
          p.needs.mood = clamp(p.needs.mood - 3);
          return ['Ярмарка оплатила работу: +$2000, но сил ушло много.'];
        } },
    ],
  },
  {
    id: 'festival_spring', title: 'Весеннее равноденствие', minAge: 8,
    when: (w) => w.year % 4 === 1,
    text: () => 'Первый день, когда ночь короче дня. Мир просыпается — и магия тоже.',
    options: [
      { label: 'Ритуал обновления', apply: (w, rng, p) => {
          p.stats.magic = clamp(p.stats.magic + 6);
          p.stats.stability = clamp(p.stats.stability + 4);
          p.stats.xp += 30;
          bioLine(w, p, 'Провёл(ла) весенний ритуал.');
          return ['Ритуал: +6 магии, +4 стабильности, +30 опыта.'];
        } },
      { label: 'Молитва у источника', apply: (w, rng, p) => {
          p.stats.health = clamp(p.stats.health + 12);
          p.needs.mood = clamp(p.needs.mood + 5);
          return ['Источник услышал: здоровье +12.'];
        } },
      { label: 'Пикник с друзьями', apply: (w, rng, p) => {
          p.needs.mood = clamp(p.needs.mood + 10);
          p.rep.people = clamp(p.rep.people + 3);
          p.stats.beauty = clamp(p.stats.beauty + 1);
          return ['Весна в кругу близких: настроение +10, общий вес +1.'];
        } },
    ],
  },
  {
    id: 'festival_summer', title: 'Летняя ярмарка', minAge: 10,
    when: (w) => w.year % 4 === 2,
    text: () => 'Пыль, шатры, схватки и лотереи. Лето — время ставок.',
    options: [
      { label: 'Торговать на лотке', apply: (w, rng, p) => {
          if (rng.chance(0.45 + p.stats.intelligence / 400)) {
            const profit = Math.round(rng.range(1500, 5000));
            p.money += profit;
            p.rep.people = clamp(p.rep.people + 2);
            return [`Лоток окупился: +$${profit}.`];
          }
          p.money = Math.max(0, p.money - 800);
          p.needs.mood = clamp(p.needs.mood - 4);
          return ['Товар залежался: −$800.'];
        } },
      { label: 'Состязания', apply: (w, rng, p) => {
          if (rng.chance(0.4 + p.stats.strength / 300)) {
            p.money += 3000;
            p.rep.people = clamp(p.rep.people + 6);
            p.stats.strength = clamp(p.stats.strength + 1);
            return ['Победа в турнире: +$3000 и слава.'];
          }
          p.stats.health = clamp(p.stats.health - 8, 1, 100);
          p.needs.mood = clamp(p.needs.mood - 5);
          return ['Поражение с синяками: здоровье −8.'];
        } },
      { label: 'Гулять до утра', apply: (w, rng, p) => {
          p.needs.mood = clamp(p.needs.mood + 12);
          p.needs.energy = clamp(p.needs.energy - 20);
          p.stats.beauty = clamp(p.stats.beauty + 1);
          return ['Ночь без сна: настроение +12, но сил меньше.'];
        } },
    ],
  },
  {
    id: 'festival_autumn', title: 'День жатвы', minAge: 8,
    when: (w) => w.year % 4 === 3,
    text: () => 'Последний урожай перед холодами. Пора подвести итоги и запастись.',
    options: [
      { label: 'Благодарность', apply: (w, rng, p) => {
          p.needs.mood = clamp(p.needs.mood + 8);
          p.rep.family = clamp(p.rep.family + 4);
          p.stats.stability = clamp(p.stats.stability + 3);
          return ['Благодарность роду: настроение +8, семья +4.'];
        } },
      { label: 'Запастись провизией', apply: (w, rng, p) => {
          p.money += 1200;
          p.needs.hunger = clamp(p.needs.hunger - 15);
          return ['Закрома полны: +$1200 и сытость.'];
        } },
      { label: 'Ночь суеверий', apply: (w, rng, p) => {
          if (rng.chance(0.6)) {
            p.stats.magic = clamp(p.stats.magic + 4);
            p.stats.selfControl = clamp(p.stats.selfControl + 3);
            return ['Деды были правы: суеверия сработали (+магия).'];
          }
          p.needs.mood = clamp(p.needs.mood - 6);
          p.stats.suspicion = clamp(p.stats.suspicion + 3);
          return ['Что-то шевельнулось в темноте… настроение вниз, подозрение +3.'];
        } },
    ],
  },
  // ── болезнь ──
  {
    id: 'sick_event', title: 'Нездоровье', minAge: 5,
    when: (w, p) => p.illnesses.length > 0 && ((w.flags[`sick_${p.id}`] as number) ?? -1) === w.year,
    text: (w, p) => {
      const worst = [...p.illnesses].sort((a, b) => b.sev - a.sev)[0];
      const name = illnessById(worst.id)?.name ?? worst.id;
      return `Тебя настигла болезнь: ${name} (тяжесть ${worst.sev}). Лечить или терпеть?`;
    },
    options: [
      { label: 'Лечиться в лечебнице', apply: (w, rng, p) => {
          const worst = [...p.illnesses].sort((a, b) => b.sev - a.sev)[0];
          const def = illnessById(worst.id);
          const price = def?.price ?? 1000;
          if (p.money < price) {
            p.needs.mood = clamp(p.needs.mood - 6);
            bioLine(w, p, 'Не смог(ла) оплатить лечение.');
            return [`Лечение стоит $${price} — у тебя нет денег. Пришлось терпеть.`];
          }
          p.money -= price;
          const cured = cureIllnessLocal(p, rng, 0.25);
          if (cured) {
            bioLine(w, p, `Вылечился(лась): ${cured}.`);
            return [`Лечение удалось: ${cured} побеждена. −$${price}.`];
          }
          p.needs.mood = clamp(p.needs.mood - 4);
          return [`Дорого, но без толка: болезнь ушла на неделю, потом вернулась. −$${price}.`];
        } },
      { label: 'Терпеть', apply: (w, rng, p) => {
          p.needs.mood = clamp(p.needs.mood - 8);
          if (rng.chance(0.25)) {
            const mild = p.illnesses.find((x) => x.sev < 20);
            if (mild) {
              p.illnesses = p.illnesses.filter((x) => x !== mild);
              bioLine(w, p, 'Переболел(а) самостоятельно.');
              return ['Организм справился сам.'];
            }
          }
          p.stats.health = clamp(p.stats.health - 3, 1, 100);
          bioLine(w, p, 'Терпел(а) болезнь.');
          return ['Ты терпел(а). Здоровье уходит, настроение падает.'];
        } },
      { label: 'Магическое исцеление', needs: { stat: 'magic', min: 40 }, apply: (w, rng, p) => {
          p.stats.magic = clamp(p.stats.magic - 5, 0, 100);
          const def = illnessById(([...p.illnesses].sort((a, b) => b.sev - a.sev)[0] ?? { id: '' }).id);
          const cured = cureIllnessLocal(p, rng, def?.magical ? 0.3 : 0.15);
          if (cured) {
            bioLine(w, p, `Исцелил(а) магией: ${cured}.`);
            return [`Магия вытянула болезнь: ${cured}. −5 магии.`];
          }
          return ['Заклинание сорвалось — болезнь сильнее, чем казалась.'];
        } },
    ],
  },
  // ── правосудие ──
  {
    id: 'jail_event', title: 'Правосудие', minAge: 16,
    when: (w, p) => p.stats.suspicion >= 60,
    text: (w, p) => `Стража идёт за тобой — подозрение ${Math.round(p.stats.suspicion)}. Выбирай.`,
    options: [
      { label: 'Заплатить штраф', apply: (w, rng, p) => {
          const fine = Math.max(1000, Math.round(p.money * 0.3));
          p.money = Math.max(0, p.money - fine);
          p.stats.suspicion = clamp(p.stats.suspicion - 30);
          bioLine(w, p, `Заплатил(а) штраф $${fine}.`);
          return [`Штраф $${fine} ушёл в казну. Подозрение упало.`];
        } },
      { label: 'Отсидеть срок', apply: (w, rng, p) => jailTime(w, p, rng.range(1, 3)) },
      { label: 'Сбежать', needs: { stat: 'agility', min: 60, energy: 15 }, apply: (w, rng, p) => {
          if (rng.chance(0.45 + p.stats.agility / 400)) {
            p.stats.suspicion = clamp(p.stats.suspicion + 10);
            const region = rng.pick(w.regions);
            p.location = region.id;
            bioLine(w, p, 'Сбежал(а) от стражи.');
            return [`Побег удался! Ты скрылся(ась) в ${region.name}, но подозрение выросло.`];
          }
          return jailTime(w, p, rng.range(2, 4));
        } },
    ],
  },
  // ── детство ──
  {
    id: 'first_awakening', title: 'Первая сила', minAge: 8, maxAge: 15,
    race: undefined,
    text: (w, p) => `Впервые проявилась твоя природа (${RACES[p.race].name}). Тело горит, разум шепчет что-то новое.`,
    options: [
      // флаг «awakened» ставится в каждом варианте ниже
      { label: 'Принять силу', apply: (w, rng, p) => { w.flags['awakened'] = true; p.stats.magic = clamp(p.stats.magic + 8); p.stats.xp += 40; bioLine(w, p, 'Принял(а) первую силу своей природы.'); return ['Ты принял(а) дар. Сила растёт.']; } },
      { label: 'Спрятать от всех', apply: (w, rng, p) => { w.flags['awakened'] = true; p.stats.suspicion = clamp(p.stats.suspicion - 5); p.stats.stability = clamp(p.stats.stability + 5); p.memories.push('силы скрыты'); bioLine(w, p, 'Спрятал(а) природу от посторонних.'); return ['Ты хранил(а) тайну. Пока — безопасно.']; } },
      { label: 'Отказаться', apply: (w, rng, p) => { w.flags['awakened'] = true; p.stats.stability = clamp(p.stats.stability + 8); p.stats.magic = clamp(p.stats.magic - 10); p.gauges && (p.gauges.stabilityG = clamp((p.gauges.stabilityG ?? 50) + 10)); bioLine(w, p, 'Пытался(лась) отказаться от природы.'); return ['Ты сопротивлялся(лась). Природа не отступила — но ты стойче.']; } },
    ],
  },
  {
    id: 'school_bully', title: 'Травля', minAge: 7, maxAge: 17,
    text: (w, p) => `Одноклассники травят тебя: «Чудак», «Странный». Мир детства бывает жесток.`,
    options: [
      { label: 'Дать сдачу', needs: { stat: 'strength', min: 35 }, apply: (w, rng, p) => { p.stats.strength = clamp(p.stats.strength + 5); p.stats.reputation = clamp(p.stats.reputation + 3); p.rep.people = clamp(p.rep.people + 4); p.stats.suspicion = clamp(p.stats.suspicion + 5); bioLine(w, p, 'Дал(а) сдачу обидчикам.'); return ['Обидчики запомнили. Некоторые уважают, некоторые ненавидят.']; } },
      { label: 'Пожаловаться учителю', apply: (w, rng, p) => { p.stats.intelligence = clamp(p.stats.intelligence + 3); p.stats.reputation = clamp(p.stats.reputation - 2); bioLine(w, p, 'Пожаловался(ась) учителю.'); return ['Порядок наведен, но репутация «ябеды» держится.']; } },
      { label: 'Перетерпеть', apply: (w, rng, p) => { p.stats.stability = clamp(p.stats.stability + 4); p.needs.mood = clamp(p.needs.mood - 8); bioLine(w, p, 'Перетерпел(а) травлю.'); return ['Ты стёр(а) зубы на молчании. Характер закаляется.']; } },
    ],
  },
  // ── природа и раса ──
  {
    id: 'vampire_thirst_event', title: 'Жажда', race: 'vampire', minAge: 16,
    when: (w, p) => (p.gauges.thirst ?? 0) > 60,
    text: (w, p) => `Жажда давит: ${Math.round(p.gauges.thirst ?? 0)}/100. Вены гудят, самоконтроль трещит.`,
    options: [
      { label: 'Погасить жажду тихо', hint: '−жажда, но растёт подозрение', apply: (w, rng, p) => { p.gauges.thirst = clamp((p.gauges.thirst ?? 60) - 45); p.gauges.blood = clamp((p.gauges.blood ?? 30) + 15); p.stats.suspicion = clamp(p.stats.suspicion + 4); p.stats.selfControl = clamp(p.stats.selfControl - 2); bioLine(w, p, 'Утолил(а) жажду незаметно.'); return ['Жажда утихла. Кто-то мог что-то заметить…']; } },
      { label: 'Использовать силу крови', hint: 'тратит кровь', apply: (w, rng, p) => { if ((p.gauges.blood ?? 0) < 15) { p.stats.health = clamp(p.stats.health - 5); return ['Крови не хватило — жажда возвращается сильнее.']; } p.gauges.blood = clamp((p.gauges.blood ?? 0) - 15); p.gauges.thirst = clamp((p.gauges.thirst ?? 0) - 30); p.stats.xp += 30; return ['Ты направил(а) кровь внутрь себя. Жажда утихла.']; } },
      { label: 'Держаться', hint: 'риск потери контроля', apply: (w, rng, p) => { p.stats.selfControl = clamp(p.stats.selfControl + 6); p.needs.mood = clamp(p.needs.mood - 12); if (rng.chance(0.3)) { p.stats.suspicion = clamp(p.stats.suspicion + 10); return ['Ты не удержался(лась) — были слышны крики.']; } return ['Ты выстоял(а). Самоконтроль окреп.']; } },
    ],
  },
  {
    id: 'wolf_moon', title: 'Полнолуние', race: 'werewolf', minAge: 14,
    text: (w, p) => 'Полнолуние. Лунная энергия пульсирует, зверь рвётся наружу.',
    options: [
      { label: 'Выйти в лес', apply: (w, rng, p) => { p.gauges.moon = clamp((p.gauges.moon ?? 0) - 50); p.gauges.control = clamp((p.gauges.control ?? 50) + 5); p.stats.strength = clamp(p.stats.strength + 4); p.stats.suspicion = clamp(p.stats.suspicion + 5); bioLine(w, p, 'Отпустил(а) зверя в лунном лесу.'); return ['Зверь получил волю. Утром — следы, но ты сильнее.']; } },
      { label: 'Сдержаться', apply: (w, rng, p) => { p.gauges.moon = clamp((p.gauges.moon ?? 0) - 25); p.stats.selfControl = clamp(p.stats.selfControl + 5); p.needs.energy = clamp(p.needs.energy - 20); if (rng.chance(0.25)) { p.gauges.control = clamp((p.gauges.control ?? 0) - 15); return ['Ты сдержался(лась), но контроль пошатнулся.']; } return ['Ты удержал(а) облик. Ночь прошла тихо.']; } },
      { label: 'К стае', hint: 'нужна связь со стаей', apply: (w, rng, p) => { p.gauges.moon = clamp((p.gauges.moon ?? 0) - 40); p.gauges.pack = clamp((p.gauges.pack ?? 30) + 10); p.stats.reputation = clamp(p.stats.reputation + 3); bioLine(w, p, 'Ночь провёл(а) со стаей.'); return ['Стая приняла тебя. Связь крепнет.']; } },
    ],
  },
  {
    id: 'wendigo_hunger', title: 'Голод', race: 'wendigo', minAge: 16,
    when: (w, p) => (p.gauges.hunger ?? 0) > 70,
    text: (w, p) => `Голод: ${Math.round(p.gauges.hunger ?? 0)}/100. Холод внутри сильнее мороза.`,
    options: [
      { label: 'Искупать голод', hint: 'сбросить голод', apply: (w, rng, p) => { p.gauges.hunger = clamp((p.gauges.hunger ?? 0) - 55); p.gauges.humanityG = clamp((p.gauges.humanityG ?? 60) - 8); p.stats.humanity = clamp(p.stats.humanity - 4); bioLine(w, p, 'Утолил(а) голод.'); return ['Голод утих, но человечность потемнела.']; } },
      { label: 'Бороться с инстинктом', apply: (w, rng, p) => { p.gauges.hunger = clamp((p.gauges.hunger ?? 0) - 15); p.stats.selfControl = clamp(p.stats.selfControl + 7); p.gauges.humanityG = clamp((p.gauges.humanityG ?? 60) + 5); bioLine(w, p, 'Боролся(лась) с голодом.'); return ['Ты выстоял(а) против проклятия.']; } },
      { label: 'Поддаться', apply: (w, rng, p) => { p.gauges.hunger = clamp((p.gauges.hunger ?? 0) - 70); p.stats.humanity = clamp(p.stats.humanity - 12); p.gauges.humanityG = clamp((p.gauges.humanityG ?? 0) - 15); p.stats.reputation = clamp(p.stats.reputation - 6); p.stats.suspicion = clamp(p.stats.suspicion + 8); bioLine(w, p, 'Поддался(лась) голоду.'); return ['Голод утолён. О цене — молчат.']; } },
    ],
  },
  // ── учёба и работа ──
  {
    id: 'exam', title: 'Экзамены', minAge: 14, maxAge: 40,
    when: (w, p) => !!p.school || !!p.education,
    text: (w, p) => 'Впереди экзамены. Ставки высокие: оценка, репутация, будущее.',
    options: [
      { label: 'Готовиться всерьёз', apply: (w, rng, p) => { p.stats.intelligence = clamp(p.stats.intelligence + rng.range(3, 7)); p.rep.academic = clamp(p.rep.academic + rng.range(4, 9)); p.needs.energy = clamp(p.needs.energy - 15); p.stats.xp += 30; bioLine(w, p, 'Сдал(а) экзамены блестяще.'); return ['Экзамены сданы на «отлично». Знания и академическая репутация растут.']; } },
      { label: 'Списать', hint: 'риск', apply: (w, rng, p) => { if (rng.chance(0.35)) { p.stats.suspicion = clamp(p.stats.suspicion + 10); p.stats.reputation = clamp(p.stats.reputation - 6); p.rep.academic = clamp(p.rep.academic - 8); p.rep.criminal = clamp(p.rep.criminal + 5); return ['Тебя поймали на списывании. Репутация пострадала.']; } p.stats.intelligence = clamp(p.stats.intelligence + 3); p.rep.criminal = clamp(p.rep.criminal + 3); return ['Ты списал(а) и не попался(ась). Экзамен сдан.']; } },
      { label: 'Забить на учёбу', apply: (w, rng, p) => { p.needs.mood = clamp(p.needs.mood + 6); p.stats.intelligence = clamp(p.stats.intelligence - 3); bioLine(w, p, 'Провалил(а) экзамены.'); return ['Экзамены провалены, зато весело проведено время.']; } },
    ],
  },
  {
    id: 'job_offer', title: 'Предложение о работе', minAge: 18, maxAge: 70,
    when: (w, p) => p.job !== null || p.education !== null,
    text: (w, p) => 'Появилась возможность сделать карьерный шаг: предложение о работе.',
    options: [
      { label: 'Принять предложение', apply: (w, rng, p) => { p.careerLevel = clamp(p.careerLevel + 1, 0, 5); p.money += 2000; p.needs.mood = clamp(p.needs.mood + 8); bioLine(w, p, 'Принял(а) новое предложение о работе.'); return ['Карьера пошла вверх. Доход вырос.']; } },
      { label: 'Отказаться', apply: (w, rng, p) => { p.stats.stability = clamp(p.stats.stability + 4); return ['Ты остался(ась) при своём. Спокойствие сохранено.']; } },
    ],
  },
  // ── отношения ──
  {
    id: 'love_interest', title: 'Симпатия', minAge: 16, maxAge: 80,
    when: (w, p) => p.spouseIds.length === 0 && p.exIds.length < 12,
    text: (w, p) => 'Тебя заметили. Кто-то хочет быть ближе — симпатия явна.',
    options: [
      { label: 'Признаться в симпатии', apply: (w, rng, p) => {
          const cand = [...w.people.values()].filter((o) => o.id !== p.id && o.died == null && o.spouseIds.length === 0 && Math.abs(o.born - p.born) < 30 && orientationOk(o, p));
          if (!cand.length) return ['Никто не был рядом. Симпатия растворилась.'];
          const other = rng.pick(cand);
          addRel(p, other, w.year, { affection: 30, trust: 15, attraction: 45 });
          addRel(other, p, w.year, { affection: 25, trust: 10, attraction: 40 });
          const { a } = { a: p.rels.find((r) => r.with === other.id)! };
          a.type = 'lover';
          bioLine(w, p, `Начал(а) отношения с ${other.name} ${other.surname}.`);
          if (other.isPlayer) w.flags['wooed'] = w.year;
          return [`Ты и ${other.name} ${other.surname} начали встречаться.`];
        } },
      { label: 'Остаться друзьями', apply: (w, rng, p) => { p.stats.stability = clamp(p.stats.stability + 3); return ['Вы остались друзьями — так честнее.']; } },
      { label: 'Игнорировать', apply: (w, rng, p) => { p.needs.mood = clamp(p.needs.mood - 5); p.stats.reputation = clamp(p.stats.reputation - 1); return ['Симпатия осталась без ответа.']; } },
    ],
  },
  {
    id: 'jealousy', title: 'Ревность', minAge: 18,
    when: (w, p) => p.spouseIds.length > 0 || p.rels.some((r) => r.type === 'lover'),
    text: (w, p) => 'Ревность: кажется, близкий кто-то скрывает. Сердце сжимается.',
    options: [
      { label: 'Спросить напрямую', apply: (w, rng, p) => {
          let other: Person | null = null;
          for (const id of p.spouseIds) { const s = personAlive(w, id); if (s) { other = s; break; } }
          if (!other) { const lr = p.rels.find((r) => r.type === 'lover'); if (lr) other = w.people.get(lr.with) ?? null; }
          if (other && rng.chance(0.6)) { addRel(p, other, w.year, { trust: 10 }); return ['Разговор прояснил всё: доверие укрепилось.']; }
          if (other) addRel(p, other, w.year, { trust: -10, jealousy: 10 });
          return ['Разговор только разозлил(а). Доверие пошатнулось.'];
        } },
      { label: 'Промолчать', apply: (w, rng, p) => { p.stats.stability = clamp(p.stats.stability - 3); p.needs.mood = clamp(p.needs.mood - 6); return ['Обида копится внутри.']; } },
      { label: 'Устроить сцену', apply: (w, rng, p) => { p.stats.reputation = clamp(p.stats.reputation - 5); p.needs.mood = clamp(p.needs.mood - 10); const sp = p.spouseIds[0]; if (sp != null) { const other = w.people.get(sp); if (other) addRel(p, other, w.year, { trust: -20, affection: -15, grudge: 15 }); } return ['Сцена устроена. Отношения накалены.']; } },
    ],
  },
  // ── тайны и артефакты ──
  {
    id: 'artifact_found', title: 'Находка', minAge: 12,
    when: (w, p) => w.artifacts.size > 0,
    text: (w, p) => 'Ты нашёл(а) древний предмет. Он тёплый на ощупь и пахнет прошлым.',
    options: [
      { label: 'Забрать себе', apply: (w, rng, p) => {
          const free = [...w.artifacts.values()].filter((a) => a.ownerId == null);
          if (!free.length) return ['Предмет исчез, прежде чем ты до него дотянулся.'];
          const art = rng.pick(free);
          art.ownerId = p.id;
          art.history.push({ year: w.year, text: `${p.name} ${p.surname} забрал(а) артефакт.` });
          p.artifacts.push(art.id);
          p.stats.magic = clamp(p.stats.magic + 5);
          bioLine(w, p, `Нашёл(ла) артефакт «${art.name}».`);
          return [`Твой трофей: «${art.name}». Сила артефакта течёт в тебе.`];
        } },
      { label: 'Отнести в музей', apply: (w, rng, p) => { p.money += 3000; p.stats.reputation = clamp(p.stats.reputation + 5); p.stats.xp += 25; bioLine(w, p, 'Отдал(а) находку в музей.'); return ['Музей доволен: +$3000 и уважение города.']; } },
      { label: 'Изучить', apply: (w, rng, p) => { p.stats.intelligence = clamp(p.stats.intelligence + 4); p.stats.magic = clamp(p.stats.magic + 4); p.stats.xp += 35; bioLine(w, p, 'Изучил(а) древний предмет.'); return ['Ты разобрался(лась) в предмете: знания и магия усилились.']; } },
    ],
  },
  {
    id: 'secret_relative', title: 'Родня', minAge: 16,
    text: (w, p) => 'Незнакомец утверждает, что он твой родственник. Сходство — не случайное.',
    options: [
      { label: 'Признать родню', apply: (w, rng, p) => {
          const cand = [...w.people.values()].filter((o) => o.id !== p.id && o.died == null && o.surname === p.surname && Math.abs(o.born - p.born) < 70);
          if (!cand.length) return ['Оказалось, ошиблись адресом. Родственника нет.'];
          const other = rng.pick(cand);
          addRel(p, other, w.year, { affection: 25, trust: 20, loyalty: 15 });
          addRel(other, p, w.year, { affection: 25, trust: 20, loyalty: 15 });
          p.memories.push(`родня: ${other.name}`);
          bioLine(w, p, `Узнал(а) о родстве с ${other.name} ${other.surname}.`);
          return [`Вы нашли друг друга: ${other.name} ${other.surname} теперь близкий.`];
        } },
      { label: 'Не верить', apply: (w, rng, p) => { p.stats.suspicion = clamp(p.stats.suspicion + 5); p.stats.stability = clamp(p.stats.stability + 2); return ['Ты остался(ась) при своих. Подозрительность выросла.']; } },
    ],
  },
  // ── фракции ──
  {
    id: 'faction_invite', title: 'Приглашение', minAge: 16,
    when: (w, p) => p.factionId === null,
    text: (w, p) => 'Тебе предлагают вступить в организацию. Идеология — не пустой звук.',
    options: [
      { label: 'Вступить', apply: (w, rng, p) => {
          const f = rng.pick([...w.factions.values()]);
          f.members.push(p.id);
          p.factionId = f.id;
          p.factionRank = 0;
          f.history.push(`${w.year}: ${p.name} ${p.surname} вступил(а).`);
          bioLine(w, p, `Вступил(а) во фракцию «${f.name}».`);
          recordHistory(w, 'Фракции', `${p.name} ${p.surname} вступает в «${f.name}»`, f.ideology, [p.id]);
          return [`Ты теперь член «${f.name}» (${f.ranks[0]}).`];
        } },
      { label: 'Отказаться', apply: (w, rng, p) => { p.stats.stability = clamp(p.stats.stability + 3); return ['Ты прошёл(ла) мимо. Свобода — тоже выбор.']; } },
    ],
  },
  {
    id: 'faction_mission', title: 'Задание фракции', minAge: 16,
    when: (w, p) => p.factionId !== null,
    text: (w, p) => 'Фракция даёт задание. Оплата и ранг — на кону, но и риск тоже.',
    options: [
      { label: 'Выполнить блестяще', apply: (w, rng, p) => { p.money += 4000; p.stats.xp += 60; p.factionRank = clamp(p.factionRank + 1, 0, 4); p.stats.reputation = clamp(p.stats.reputation + 4); bioLine(w, p, 'Выполнил(а) задание фракции.'); return ['Задание выполнено: +$4000 и повышение ранга.']; } },
      { label: 'Выполнить как получится', apply: (w, rng, p) => { p.money += 1500; p.stats.xp += 25; return ['Задание выполнено вполсилы: +$1500.']; } },
      { label: 'Провалить', apply: (w, rng, p) => { p.stats.reputation = clamp(p.stats.reputation - 8); p.needs.mood = clamp(p.needs.mood - 8); const f = p.factionId != null ? w.factions.get(p.factionId) : null; if (f) f.rep = clamp(f.rep - 5); bioLine(w, p, 'Провалил(а) задание фракции.'); return ['Провал: репутация фракции пострадала.']; } },
      {
        label: 'Военная операция',
        hint: 'война · риск',
        when: (w, p) => p.factionId != null && (w.factions.get(p.factionId)?.atWarWith.length ?? 0) > 0,
        apply: (w, rng, p) => {
          const f = p.factionId != null ? w.factions.get(p.factionId) : null;
          p.money += 8000;
          p.stats.xp += 100;
          p.factionRank = clamp(p.factionRank + 1, 0, 4);
          p.rep.politics = clamp(p.rep.politics + 6);
          p.rep.criminal = clamp(p.rep.criminal + 4);
          bioLine(w, p, 'Участвовал(а) в военной операции фракции.');
          if (rng.chance(0.4)) {
            p.stats.health = clamp(p.stats.health - rng.range(10, 25), 1, 100);
            p.stats.suspicion = clamp(p.stats.suspicion + 6);
            if (f) recordHistory(w, 'Война', `Операция «${f.name}»`, `${p.name} ${p.surname} вышел(ла) из операции раненым(ой).`, [p.id]);
            return ['Операция удалась: +$8000 и ранг, но ты ранен(а).'];
          }
          if (f) recordHistory(w, 'Война', `Операция «${f.name}»`, `${p.name} ${p.surname} блестяще выполнил(а) задачу.`, [p.id]);
          return ['Операция удалась: +$8000, опыт и военный ранг.'];
        },
      },
    ],
  },
  // ── деньги и имущество ──
  {
    id: 'gamble', title: 'Азарт', minAge: 18,
    text: (w, p) => 'Карты, ставки, удача. Деньги любят смелых — и ненавидят жадных.',
    options: [
      { label: 'Ставить всё', hint: 'риск', needs: { trait: 'greedy' }, apply: (w, rng, p) => { if (rng.chance(0.4)) { p.money += p.money > 0 ? 5000 : 3000; p.rep.criminal = clamp(p.rep.criminal + 2); p.needs.mood = clamp(p.needs.mood + 10); return ['Удача на твоей стороне: выигрыш!']; } p.money = Math.max(0, p.money - 3000); p.needs.mood = clamp(p.needs.mood - 10); return ['Ставка проиграна. Карман легче.']; } },
      { label: 'Ставить немного', apply: (w, rng, p) => { if (rng.chance(0.55)) { p.money += 800; return ['Маленький выигрыш: +$800.']; } p.money = Math.max(0, p.money - 500); return ['Мелкий проигрыш: −$500.']; } },
      { label: 'Не играть', apply: (w, rng, p) => { p.stats.stability = clamp(p.stats.stability + 2); return ['Ты сохранил(а) деньги и спокойствие.']; } },
    ],
  },
  {
    id: 'sick_relative', title: 'Болезнь близкого', minAge: 14,
    when: (w, p) => p.parents.length > 0 || p.children.length > 0 || p.spouseIds.length > 0,
    text: (w, p) => 'Близкий человек заболел. Лечение стоит денег, время — нет.',
    options: [
      { label: 'Оплатить лечение', hint: '−$3000', apply: (w, rng, p) => {
          const kin = [...p.parents, ...p.children, ...p.spouseIds].map((id) => personAlive(w, id)).find((x) => !!x);
          if (!kin) return ['Оказалось, тревога ложная.'];
          if (p.money < 3000) return ['Денег не хватило. Состояние близкого — под вопросом.'];
          p.money -= 3000;
          kin.stats.health = clamp(kin.stats.health + 30);
          addRel(p, kin, w.year, { loyalty: 15, affection: 10 });
          bioLine(w, p, `Оплатил(а) лечение ${kin.name} ${kin.surname}.`);
          return [`Лечение оплачено. ${kin.name} ${kin.surname} в порядке. Доверие близкого крепнет.`];
        } },
      { label: 'Помочь своими силами', apply: (w, rng, p) => {
          const kin = [...p.parents, ...p.children, ...p.spouseIds].map((id) => personAlive(w, id)).find((x) => !!x);
          if (!kin) return ['Оказалось, тревога ложная.'];
          kin.stats.health = clamp(kin.stats.health + rng.range(5, 18));
          p.needs.energy = clamp(p.needs.energy - 15);
          p.rep.family = clamp(p.rep.family + 5);
          addRel(p, kin, w.year, { loyalty: 10 });
          return ['Ты ухаживал(а) сам. Близкий признателен.'];
        } },
      { label: 'Сказать, что нет денег', apply: (w, rng, p) => {
          const kin = [...p.parents, ...p.children, ...p.spouseIds].map((id) => personAlive(w, id)).find((x) => !!x);
          if (kin) addRel(p, kin, w.year, { trust: -15, loyalty: -10 });
          p.stats.reputation = clamp(p.stats.reputation - 3);
          return ['Отговорка не была убедительной. Доверие подорвано.'];
        } },
    ],
  },
  // ── природа мира ──
  {
    id: 'hunters_near', title: 'Охотники', minAge: 12,
    when: (w, p) => p.race !== 'human',
    text: (w, p) => 'В городе говорят о загонах. Охотники на чудовищ задержались дольше обычного.',
    options: [
      { label: 'Уйти из города', apply: (w, rng, p) => {
          const others = w.regions.filter((r) => r.id !== p.location);
          if (others.length) p.location = rng.pick(others).id;
          p.stats.suspicion = clamp(p.stats.suspicion - 8);
          bioLine(w, p, 'Сменил(а) место жительства из-за охотников.');
          return [`Ты переехал(а): теперь это ${p.location}.`];
        } },
      { label: 'Передать им ложный след', apply: (w, rng, p) => { if (rng.chance(0.6)) { p.stats.suspicion = clamp(p.stats.suspicion - 5); p.stats.intelligence = clamp(p.stats.intelligence + 2); return ['Ложный след сработал: охотники ушли не туда.']; } p.stats.suspicion = clamp(p.stats.suspicion + 15); p.stats.reputation = clamp(p.stats.reputation - 4); return ['Охотники раскусили обман. Подозрение растёт.']; } },
      { label: 'Скрыться в толпе', needs: { stat: 'agility', min: 50 }, apply: (w, rng, p) => { p.stats.suspicion = clamp(p.stats.suspicion + rng.range(-8, -2)); p.stats.agility = clamp(p.stats.agility + 2); p.rep.creatures = clamp(p.rep.creatures + 3); return ['Ты растворился(ась) в городе. Сородичи оценят.']; } },
    ],
  },
  {
    id: 'secret_child', title: 'Тайный ребёнок', minAge: 25,
    when: (w, p) => p.exIds.length > 0 || p.rels.some((r) => r.type === 'lover'),
    text: (w, p) => 'К тебе приходит человек, очень похожий на тебя. «У нас общий род», — говорит он(она).',
    options: [
      { label: 'Признать ребёнка', apply: (w, rng, p) => {
          const cand = makeSecretChild(w, rng, p);
          if (!cand) return ['Оказалось, ошиблись адресом.'];
          p.bio.push({ year: w.year, text: `Узнал(а) о тайном ребёнке: ${cand.name}.` });
          return [`Ты узнал(а) о потомке: ${cand.name} ${cand.surname}. Семья больше не та же.`];
        } },
      { label: 'Отправить прочь', apply: (w, rng, p) => {
          p.stats.stability = clamp(p.stats.stability - 5);
          p.needs.mood = clamp(p.needs.mood - 8);
          return ['Дверь закрылась, но совесть — нет.'];
        } },
      { label: 'Проверить родство', apply: (w, rng, p) => {
          p.stats.intelligence = clamp(p.stats.intelligence + 3);
          if (rng.chance(0.7)) {
            const cand = makeSecretChild(w, rng, p);
            if (!cand) return ['Проверка показала: совпадений нет.'];
            return [`Анализ подтвердил родство. ${cand.name} ${cand.surname} — твой(я) потомок.`];
          }
          return ['Анализ не нашёл совпадений. Ложная тревога.'];
        } },
    ],
  },
  {
    id: 'dream', title: 'Странный сон', minAge: 10,
    text: (w, p) => 'Странный сон: символы, голоса, знакомые лица из прошлого.',
    options: [
      { label: 'Разобрать сон', apply: (w, rng, p) => { p.stats.intelligence = clamp(p.stats.intelligence + 3); p.stats.magic = clamp(p.stats.magic + 3); p.stats.xp += 30; bioLine(w, p, 'Разобрал(а) символы сна.'); return ['Сон раскрылся: это было послание.']; } },
      { label: 'Забыть', apply: (w, rng, p) => { p.needs.mood = clamp(p.needs.mood + 3); return ['Ты проснулся(лась) спокойным.']; } },
      { label: 'Пойти по следу сна', apply: (w, rng, p) => { p.stats.xp += 50; p.needs.energy = clamp(p.needs.energy - 10); if (rng.chance(0.4)) { const free = [...w.artifacts.values()].filter((a) => a.ownerId == null); if (free.length) { const art = rng.pick(free); art.ownerId = p.id; p.artifacts.push(art.id); art.history.push({ year: w.year, text: 'Найден по толчку сна.' }); bioLine(w, p, 'Сон привёл к артефакту.'); return [`Сон привёл тебя к «${art.name}».`]; } } return ['Сон привёл к старым руинам — знаний больше.']; } },
    ],
  },
  {
    id: 'power_choice', title: 'Порог силы', minAge: 25, maxAge: 300,
    when: (w, p) => p.race !== 'human',
    text: (w, p) => 'Ты стоишь на пороге новой силы. Цена — неизбежна.',
    options: [
      { label: 'Принять силу', apply: (w, rng, p) => { p.stats.magic = clamp(p.stats.magic + 10); p.stats.xp += 100; p.stats.stability = clamp(p.stats.stability - 5); for (const g of Object.keys(p.gauges)) p.gauges[g] = clamp((p.gauges[g] ?? 0) + 10); bioLine(w, p, 'Принял(а) новую силу.'); return ['Сила принята. Ты чувствуешь, как она переполняет.']; } },
      { label: 'Отказаться', apply: (w, rng, p) => { w.flags['awakened'] = true; p.stats.stability = clamp(p.stats.stability + 8); p.stats.humanity = clamp(p.stats.humanity + 5); bioLine(w, p, 'Отказался(ась) от новой силы.'); return ['Ты сохранил(а) себя. Спокойствие — тоже сила.']; } },
    ],
  },
];

export interface RaceStory {
  race: RaceId;
  minRank: number;
  flag: string;
  build: (w: W, p: Person) => GameEvent;
}

/** Расовые сюжетные цепочки: открываются рангом, один раз на мир. */
export const RACE_STORIES: RaceStory[] = [
  { race: 'vampire', minRank: 1, flag: 'story_vampire_creator', build: (w, p) => ({
      id: 'st_creator', title: 'Встреча с создателем',
      text: () => 'Ночью тебя находит он — тот, кто проклял твою кровь. «Ты выглядишь как семья», — говорит он.',
      options: [
        { label: 'Принять наставника', apply: (w2, rng, pl) => { pl.stats.magic = clamp(pl.stats.magic + 8); pl.stats.xp += 80; pl.secrets.push('создатель известен'); bioLine(w2, pl, 'Встретил(а) создателя.'); return ['Создатель открыл тебе древние знания.']; } },
        { label: 'Отвергнуть', apply: (w2, rng, pl) => { pl.stats.selfControl = clamp(pl.stats.selfControl + 8); pl.rels.push({ with: -1, type: 'enemy', trust: 0, affection: 0, respect: 0, jealousy: 0, grudge: 80, fear: 20, loyalty: 0, attraction: 0, since: w2.year, knowledge: 'personal', met: true }); bioLine(w2, pl, 'Отверг(ла) создателя.'); return ['Ты отверг(ла) свой исток. Он не простит.']; } },
        { label: 'Убить его', hint: 'риск', apply: (w2, rng, pl) => { if (rng.chance(0.4)) { pl.stats.reputation = clamp(pl.stats.reputation + 10); pl.stats.xp += 150; bioLine(w2, pl, 'Убил(а) создателя.'); return ['Создатель пал. Твоя кровь свободна — и опасна.']; } pl.stats.health = clamp(pl.stats.health - 35); return ['Создатель оказался сильнее. Ты чудом выжил(а).']; } },
      ] }) },
  { race: 'werewolf', minRank: 2, flag: 'story_wolf_alpha', build: (w, p) => ({
      id: 'st_alpha', title: 'Вызов альфы',
      text: () => 'Альфа стаи смотрит в глаза: «Или ты ведёшь, или кормишь лес».',
      options: [
        { label: 'Бросить вызов', apply: (w2, rng, pl) => { if (rng.chance(0.5 + pl.stats.strength / 300)) { pl.rank = Math.max(pl.rank, 4); pl.gauges.pack = clamp((pl.gauges.pack ?? 0) + 30); bioLine(w2, pl, 'Победил(а) альфу.'); return ['Ты новая альфа. Стая за тобой.']; } pl.stats.health = clamp(pl.stats.health - 30); return ['Альфа сильнее. Ты проиграл(а), но выжил(а).']; } },
        { label: 'Признать власть', apply: (w2, rng, pl) => { pl.gauges.pack = clamp((pl.gauges.pack ?? 0) + 20); pl.stats.reputation = clamp(pl.stats.reputation + 3); bioLine(w2, pl, 'Принял(а) власть альфы.'); return ['Стая приняла твою покорность — связь крепнет.']; } },
      ] }) },
  { race: 'wendigo', minRank: 2, flag: 'story_wendigo_origin', build: (w, p) => ({
      id: 'st_curse', title: 'Источник проклятия',
      text: () => 'В глубине зимнего леса ты находишь следы: здесь проклятие родилось.',
      options: [
        { label: 'Снять проклятие', hint: 'нужна человечность 60+', apply: (w2, rng, pl) => { if ((pl.gauges.humanityG ?? 0) >= 60) { pl.gauges.hunger = 0; pl.stats.humanity = clamp(pl.stats.humanity + 15); w2.flags['wendigo_free'] = true; bioLine(w2, pl, 'Снял(а) проклятие голода.'); return ['Проклятие спало. Впервые за века ты сыт(а).']; } return ['Человечности не хватило — проклятие держится.']; } },
        { label: 'Властвовать над голодом', apply: (w2, rng, pl) => { pl.gauges.hunger = clamp((pl.gauges.hunger ?? 0) - 40); pl.stats.strength = clamp(pl.stats.strength + 8); bioLine(w2, pl, 'Взял(а) голод под контроль.'); return ['Голод теперь слушается тебя.']; } },
      ] }) },
  { race: 'demon', minRank: 3, flag: 'story_demon_throne', build: (w, p) => ({
      id: 'st_throne', title: 'Борьба за престол',
      text: () => 'Двор Бездны зовёт: престол пуст, и демоны уже точат когти.',
      options: [
        { label: 'Заявить о праве', apply: (w2, rng, pl) => { if (rng.chance(0.35 + pl.gauges.authority / 300)) { pl.gauges.authority = clamp((pl.gauges.authority ?? 0) + 40); pl.stats.influence = clamp(pl.stats.influence + 15); bioLine(w2, pl, 'Занял(а) трон Бездны.'); return ['Ты сидишь на троне. Двор склоняется.']; } pl.stats.health = clamp(pl.stats.health - 25); return ['Соперники оказались жестче. Ты отступил(а).']; } },
        { label: 'Торговаться о доле', apply: (w2, rng, pl) => { pl.money += 15000; pl.gauges.pact = clamp((pl.gauges.pact ?? 0) + 1); return ['Ты выторговал(а) долю владений: +$15000 и договор.']; } },
      ] }) },
  { race: 'witch', minRank: 2, flag: 'story_witch_book', build: (w, p) => ({
      id: 'st_book', title: 'Древняя книга заклинаний',
      text: () => 'В запретной секции библиотеки книга сама открывается на твоей странице.',
      options: [
        { label: 'Изучить запретное', apply: (w2, rng, pl) => { pl.stats.magic = clamp(pl.stats.magic + 12); pl.stats.stability = clamp(pl.stats.stability - 8); pl.secrets.push('знание запретной магии'); bioLine(w2, pl, 'Изучил(а) запретную книгу.'); return ['Знание вошло в тебя — и просит выхода.']; } },
        { label: 'Закрыть книгу', apply: (w2, rng, pl) => { pl.stats.stability = clamp(pl.stats.stability + 8); pl.stats.selfControl = clamp(pl.stats.selfControl + 5); return ['Ты закрыл(а) книгу. Мудрость — в умении отказаться.']; } },
      ] }) },
  { race: 'dragon', minRank: 3, flag: 'story_dragon_hoard', build: (w, p) => ({
      id: 'st_hoard', title: 'Древнее логово',
      text: () => 'Гора в центре Чёрного леса хранит сокровищницу дракона, умершего век назад.',
      options: [
        { label: 'Занять логово', apply: (w2, rng, pl) => { pl.money += 40000; pl.properties.push('hoard'); pl.gauges.scale = clamp((pl.gauges.scale ?? 0) + 15); bioLine(w2, pl, 'Занял(а) древнее логово.'); return ['Сокровищница твоя: +$40000 и чешуя окрепла.']; } },
        { label: 'Уважить покойного', apply: (w2, rng, pl) => { pl.stats.reputation = clamp(pl.stats.reputation + 6); pl.stats.xp += 60; return ['Дух дракона благословил тебя.']; } },
      ] }) },
  { race: 'lich', minRank: 2, flag: 'story_lich_anchor', build: (w, p) => ({
      id: 'st_anchor', title: 'Древнее филактерия',
      text: () => 'В руинах башни пульсирует якорь, старше твоего существования.',
      options: [
        { label: 'Связать свою душу', apply: (w2, rng, pl) => { pl.gauges.anchor = clamp((pl.gauges.anchor ?? 0) + 40); pl.secrets.push('якорь в руинах'); bioLine(w2, pl, 'Привязал(а) душу к древнему якорю.'); return ['Якорь принял тебя. Смерть отступила.']; } },
        { label: 'Разрушить якорь', apply: (w2, rng, pl) => { pl.stats.xp += 120; pl.gauges.necroPower = clamp((pl.gauges.necroPower ?? 0) + 30); return ['Якорь рассыпался, отдав силу.']; } },
      ] }) },
  { race: 'kitsune', minRank: 3, flag: 'story_kitsune_shrine', build: (w, p) => ({
      id: 'st_shrine', title: 'Забытое святилище',
      text: () => 'Духи ведут тебя к святилищу, где когда-то поклонялись девяти хвостам.',
      options: [
        { label: 'Стать хранителем', apply: (w2, rng, pl) => { pl.gauges.wisdom = clamp((pl.gauges.wisdom ?? 0) + 25); pl.gauges.spirit = clamp((pl.gauges.spirit ?? 0) + 20); pl.properties.push('shrine'); bioLine(w2, pl, 'Стал(а) хранителем святилища.'); return ['Святилище приняло тебя: мудрость и дух растут.']; } },
        { label: 'Продолжить путь', apply: (w2, rng, pl) => { pl.stats.xp += 90; return ['Духи провожают тебя дальше по тропе.']; } },
      ] }) },
  { race: 'fallen', minRank: 2, flag: 'story_fallen_return', build: (w, p) => ({
      id: 'st_return', title: 'Предложение вернуться',
      text: () => 'Небесный гонец: «Падение можно отменить — если ты станешь нашим инструментом».',
      options: [
        { label: 'Отказаться и принять падение', apply: (w2, rng, pl) => { pl.gauges.dark = clamp((pl.gauges.dark ?? 0) + 25); pl.gauges.balance = clamp((pl.gauges.balance ?? 0) + 15); pl.secrets.push('выбрал свободу'); bioLine(w2, pl, 'Принял(а) свою природу.'); return ['Ты выбрал(а) себя. Тёмная сила растёт.']; } },
        { label: 'Согласиться на испытание', apply: (w2, rng, pl) => { pl.gauges.holy = clamp((pl.gauges.holy ?? 0) + 30); pl.stats.humanity = clamp(pl.stats.humanity + 8); return ['Небеса дали испытание: свет вернулся в крылья.']; } },
      ] }) },
  { race: 'fairy', minRank: 3, flag: 'story_fairy_crown', build: (w, p) => ({
      id: 'st_crown', title: 'Спор двора о короне',
      text: () => 'Светлый и тёмный дворы зовут тебя решить, чья корона сияет ярче.',
      options: [
        { label: 'Светлый двор', apply: (w2, rng, pl) => { pl.gauges.courtRep = clamp((pl.gauges.courtRep ?? 0) + 30); pl.gauges.nature = clamp((pl.gauges.nature ?? 0) + 20); bioLine(w2, pl, 'Присоединился(лась) к светлому двору.'); return ['Светлый двор принял тебя. Сады цветут.']; } },
        { label: 'Тёмный двор', apply: (w2, rng, pl) => { pl.gauges.courtRep = clamp((pl.gauges.courtRep ?? 0) + 30); pl.stats.influence = clamp(pl.stats.influence + 8); bioLine(w2, pl, 'Присоединился(лась) к тёмному двору.'); return ['Тёмный двор ценит твою решимость.']; } },
        { label: 'Взять корону себе', hint: 'риск', apply: (w2, rng, pl) => { if (rng.chance(0.3)) { pl.gauges.courtRep = 100; pl.stats.influence = clamp(pl.stats.influence + 15); return ['Корона твоя! Дворы признали власть.']; } pl.gauges.courtRep = clamp((pl.gauges.courtRep ?? 0) - 30); return ['Корона ускользнула. Дворы в ярости.']; } },
      ] }) },
  { race: 'siren', minRank: 3, flag: 'story_siren_song', build: (w, p) => ({
      id: 'st_song', title: 'Древняя песня',
      text: () => 'Из глубин доносится песня, которой не должно было остаться в мире живых.',
      options: [
        { label: 'Допеть песню', apply: (w2, rng, pl) => { pl.gauges.song = clamp((pl.gauges.song ?? 0) + 30); pl.stats.magic = clamp(pl.stats.magic + 8); bioLine(w2, pl, 'Допел(а) песню глубин.'); return ['Песня завершена — океан ответил приливом силы.']; } },
        { label: 'Запомнить и уйти', apply: (w2, rng, pl) => { pl.stats.intelligence = clamp(pl.stats.intelligence + 6); pl.stats.xp += 70; return ['Мелодия сохранена в памяти.']; } },
      ] }) },
  { race: 'banshee', minRank: 2, flag: 'story_banshee_vision', build: (w, p) => ({
      id: 'st_vision', title: 'Видение на поколения',
      text: () => 'Ты видишь лицо через три поколения вперёд — потомок помнит твой крик.',
      options: [
        { label: 'Оставить послание потомку', apply: (w2, rng, pl) => { pl.secrets.push('послание потомкам'); pl.stats.xp += 100; pl.stats.magic = clamp(pl.stats.magic + 6); bioLine(w2, pl, 'Оставил(а) послание будущему.'); return ['Послание вплетено в род. Когда-то его прочтут.']; } },
        { label: 'Изменить видение', hint: 'риск', apply: (w2, rng, pl) => { if (rng.chance(0.5)) { pl.stats.stability = clamp(pl.stats.stability + 10); return ['Будущее подчинилось твоему крику.']; } pl.stats.stability = clamp(pl.stats.stability - 12); return ['Видение сопротивлялось — разум пошатнулся.']; } },
      ] }) },
  { race: 'arachne', minRank: 2, flag: 'story_arachne_colony', build: (w, p) => ({
      id: 'st_colony', title: 'Сеть убежищ',
      text: () => 'Другие ткачихи предлагают объединить логова в единую сеть.',
      options: [
        { label: 'Построить сеть', apply: (w2, rng, pl) => { pl.gauges.web = clamp((pl.gauges.web ?? 0) + 30); pl.stats.influence = clamp(pl.stats.influence + 6); pl.money += 8000; bioLine(w2, pl, 'Объединил(а) логова в сеть.'); return ['Сеть убежищ оплела регион: +$8000 и власть.']; } },
        { label: 'Остаться одной', apply: (w2, rng, pl) => { pl.gauges.web = clamp((pl.gauges.web ?? 0) + 15); return ['Твоя паутина стала плотнее.']; } },
      ] }) },
  { race: 'hybrid', minRank: 2, flag: 'story_hybrid_three', build: (w, p) => ({
      id: 'st_three', title: 'Третья природа',
      text: () => 'В кризисе две природы отзываются третьей — неизвестной никому.',
      options: [
        { label: 'Принять третью природу', apply: (w2, rng, pl) => { pl.gauges.second = clamp((pl.gauges.second ?? 0) + 35); pl.stats.magic = clamp(pl.stats.magic + 10); pl.stats.stability = clamp(pl.stats.stability + 8); pl.secrets.push('третья природа'); bioLine(w2, pl, 'Принял(а) третью природу.'); return ['Три природы зазвучали хором. Ты стал(а) совершеннее.']; } },
        { label: 'Сохранить баланс', apply: (w2, rng, pl) => { pl.gauges.stabilityG = clamp((pl.gauges.stabilityG ?? 0) + 30); return ['Баланс укреплён — ни одна природа не берёт верх.']; } },
      ] }) },
  { race: 'ghost', minRank: 2, flag: 'story_ghost_peace', build: (w, p) => ({
      id: 'st_peace', title: 'Незавершённое дело',
      text: () => 'Ты вспоминаешь то, ради чего остался: дело, слово, обещание.',
      options: [
        { label: 'Завершить дело', apply: (w2, rng, pl) => { pl.gauges.calm = clamp((pl.gauges.calm ?? 0) + 40); pl.gauges.ether = clamp((pl.gauges.ether ?? 0) + 20); bioLine(w2, pl, 'Завершил(а) незавершённое дело.'); return ['Дело завершено. Спокойствие пришло вместе с силой.']; } },
        { label: 'Отпустить', apply: (w2, rng, pl) => { pl.gauges.anchor = clamp((pl.gauges.anchor ?? 0) - 30); pl.gauges.calm = 100; return ['Ты отпустил(а) прошлое. Покой — тоже форма бессмертия.']; } },
      ] }) },
  { race: 'human', minRank: 3, flag: 'story_human_legend', build: (w, p) => ({
      id: 'st_legend', title: 'Песня о тебе',
      text: () => 'Барды слагают балладу о твоих деяниях. Слава обретает голос.',
      options: [
        { label: 'Усилить легенду', apply: (w2, rng, pl) => { pl.stats.reputation = clamp(pl.stats.reputation + 15); pl.stats.influence = clamp(pl.stats.influence + 8); bioLine(w2, pl, 'Баллада о тебе разошлась по свету.'); return ['Балладу поют в каждом трактире. Легенда растёт.']; } },
        { label: 'Скрыться за анонимностью', apply: (w2, rng, pl) => { pl.stats.suspicion = clamp(pl.stats.suspicion - 15); pl.stats.stability = clamp(pl.stats.stability + 6); return ['Ты остался(ась) в тени — и это безопаснее.']; } },
      ] }) },
];

function makeSecretChild(w: W, rng: { range(a: number, b: number): number; pick<T>(a: readonly T[]): T; chance(p: number): boolean }, p: Person): Person | null {
  const gender = rng.chance(0.5) ? 'm' : 'f';
  const child = makePerson(w, rng as never, {
    race: p.race, gender, born: w.year - rng.range(18, 30),
    region: p.location, surname: p.surname,
  });
  child.parents = [p.id];
  p.children.push(child.id);
  addRel(p, child, w.year, { affection: 30, trust: 20 });
  addRel(child, p, w.year, { affection: 40, trust: 30 });
  child.bio.push({ year: child.born, text: 'Тайное рождение: отец(мать) не знали о существовании.' });
  recordHistory(w, 'Семья', `Тайный потомок: ${child.name} ${child.surname}`, `Родство с ${p.name} ${p.surname} скрывалось годами.`, [p.id, child.id]);
  return child;
}

export function pickEvent(rng: { pick<T>(a: readonly T[]): T }, w: W, p: Person): GameEvent | null {
  const age = ageOf(w, p);
  const pool = PLAYER_EVENTS.filter((e) => {
    if (e.minAge != null && age < e.minAge) return false;
    if (e.maxAge != null && age > e.maxAge) return false;
    if (e.race && e.race !== p.race) return false;
    if (e.when && !e.when(w, p)) return false;
    return true;
  });
  if (!pool.length) return null;
  return rng.pick(pool);
}
