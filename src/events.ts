// ─── События игрока: выбор с последствиями ──────────────────────────────────
import { clamp } from './core';
import { TRAITS } from './data';
import { RACES } from './races';
import { addRel, ageOf, bioLine, personAlive, recordHistory } from './sim';
import type { GameEvent, Person, World as W } from './types';

type Ev = GameEvent;

const pickTrait = (rng: { pick<T>(a: readonly T[]): T }) => rng.pick(Object.keys(TRAITS));

export const PLAYER_EVENTS: Ev[] = [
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
      { label: 'Дать сдачу', apply: (w, rng, p) => { p.stats.strength = clamp(p.stats.strength + 5); p.stats.reputation = clamp(p.stats.reputation + 3); p.stats.suspicion = clamp(p.stats.suspicion + 5); bioLine(w, p, 'Дал(а) сдачу обидчикам.'); return ['Обидчики запомнили. Некоторые уважают, некоторые ненавидят.']; } },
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
      { label: 'Готовиться всерьёз', apply: (w, rng, p) => { p.stats.intelligence = clamp(p.stats.intelligence + rng.range(3, 7)); p.needs.energy = clamp(p.needs.energy - 15); p.stats.xp += 30; bioLine(w, p, 'Сдал(а) экзамены блестяще.'); return ['Экзамены сданы на «отлично». Знания растут.']; } },
      { label: 'Списать', hint: 'риск', apply: (w, rng, p) => { if (rng.chance(0.35)) { p.stats.suspicion = clamp(p.stats.suspicion + 10); p.stats.reputation = clamp(p.stats.reputation - 6); return ['Тебя поймали на списывании. Репутация пострадала.']; } p.stats.intelligence = clamp(p.stats.intelligence + 3); return ['Ты списал(а) и не попался(ась). Экзамен сдан.']; } },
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
          const cand = [...w.people.values()].filter((o) => o.id !== p.id && o.died == null && o.spouseIds.length === 0 && Math.abs(o.born - p.born) < 30 && (o.orientation === 'hetero' ? o.gender !== p.gender : true));
          if (!cand.length) return ['Никто не был рядом. Симпатия растворилась.'];
          const other = rng.pick(cand);
          addRel(p, other, w.year, { affection: 30, trust: 15 });
          addRel(other, p, w.year, { affection: 25, trust: 10 });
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
      { label: 'Отнести в музей', apply: (w, rng, p) => { p.money += 3000; p.stats.reputation = clamp(p.stats.reputation + 5); p.stats.xp += 25; bioLine(w, p, 'Отдал(а) находку в музей.'); return ['Музей доволен: +3000 ₽ и уважение города.']; } },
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
      { label: 'Выполнить блестяще', apply: (w, rng, p) => { p.money += 4000; p.stats.xp += 60; p.factionRank = clamp(p.factionRank + 1, 0, 4); p.stats.reputation = clamp(p.stats.reputation + 4); bioLine(w, p, 'Выполнил(а) задание фракции.'); return ['Задание выполнено: +4000 ₽ и повышение ранга.']; } },
      { label: 'Выполнить как получится', apply: (w, rng, p) => { p.money += 1500; p.stats.xp += 25; return ['Задание выполнено вполсилы: +1500 ₽.']; } },
      { label: 'Провалить', apply: (w, rng, p) => { p.stats.reputation = clamp(p.stats.reputation - 8); p.needs.mood = clamp(p.needs.mood - 8); const f = p.factionId != null ? w.factions.get(p.factionId) : null; if (f) f.rep = clamp(f.rep - 5); bioLine(w, p, 'Провалил(а) задание фракции.'); return ['Провал: репутация фракции пострадала.']; } },
    ],
  },
  // ── деньги и имущество ──
  {
    id: 'gamble', title: 'Азарт', minAge: 18,
    text: (w, p) => 'Карты, ставки, удача. Деньги любят смелых — и ненавидят жадных.',
    options: [
      { label: 'Ставить всё', hint: 'риск', apply: (w, rng, p) => { if (rng.chance(0.4)) { p.money += p.money > 0 ? 5000 : 3000; p.needs.mood = clamp(p.needs.mood + 10); return ['Удача на твоей стороне: выигрыш!']; } p.money = Math.max(0, p.money - 3000); p.needs.mood = clamp(p.needs.mood - 10); return ['Ставка проиграна. Карман легче.']; } },
      { label: 'Ставить немного', apply: (w, rng, p) => { if (rng.chance(0.55)) { p.money += 800; return ['Маленький выигрыш: +800 ₽.']; } p.money = Math.max(0, p.money - 500); return ['Мелкий проигрыш: −500 ₽.']; } },
      { label: 'Не играть', apply: (w, rng, p) => { p.stats.stability = clamp(p.stats.stability + 2); return ['Ты сохранил(а) деньги и спокойствие.']; } },
    ],
  },
  {
    id: 'sick_relative', title: 'Болезнь близкого', minAge: 14,
    when: (w, p) => p.parents.length > 0 || p.children.length > 0 || p.spouseIds.length > 0,
    text: (w, p) => 'Близкий человек заболел. Лечение стоит денег, время — нет.',
    options: [
      { label: 'Оплатить лечение', hint: '−3000 ₽', apply: (w, rng, p) => {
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
      { label: 'Скрыться в толпе', apply: (w, rng, p) => { p.stats.suspicion = clamp(p.stats.suspicion + rng.range(-5, 5)); p.stats.agility = clamp(p.stats.agility + 2); return ['Ты растворился(ась) в городе.']; } },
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
