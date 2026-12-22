// ─── Игрок: жизнь, решения, события, наследие ──────────────────────────────
import { clamp, Rng } from './core';
import { CASES, CLUBS, ENDINGS, ERAS, INSTITUTIONS, JOBS, MAJORS, PLAYER_EVENTS, PLAYER_EVENTS_EXTRA, TRAITS } from './data';
import { makePerson, randomSpecies, speciesOf } from './model';
import { addRel, ageOf, alivePeople, eraOf, findMate, getRel, inherit, killPerson, makeChild, recordEvent, relScore } from './sim';
import type { Gender, Person, SpeciesId, World } from './types';

export interface PlayerOpts {
  name: string;
  surname: string;
  gender: Gender;
  species: SpeciesId;
  origin: 'poor' | 'middle' | 'rich' | 'noble';
  settlement: string;
}

export function createPlayer(w: World, rng: Rng, o: PlayerOpts): Person {
  const originMoney = { poor: 200, middle: 2500, rich: 22000, noble: 90000 }[o.origin];
  const originRep = { poor: 5, middle: 15, rich: 35, noble: 55 }[o.origin];
  const p = makePerson(w, rng, {
    gender: o.gender, born: w.year - 6, species: o.species, location: o.settlement, surname: o.surname,
  });
  p.name = o.name;
  if (w.playerId != null) {
    const old = w.people.get(w.playerId);
    if (old) old.isPlayer = false;
  }
  p.isPlayer = true;
  p.money = originMoney;
  p.rep.human = clamp(originRep + rng.range(-5, 10), 0, 100);
  p.rep.public = clamp(originRep / 2, 0, 100);
  if (o.origin === 'noble') {
    p.titles.push(rng.pick(['Наследник рода', 'Младший лорд', 'Представитель древней семьи']));
  }
  w.playerId = p.id;
  w.playerDead = false;
  w.ending = null;
  const originText = { poor: 'бедной семье', middle: 'обычной семье', rich: 'богатой семье', noble: 'древнем роде' }[o.origin];
  const place = w.settlements.get(o.settlement);
  w.log.push(`${w.year}|Ты родился(ась) в ${place?.name || 'неизвестном месте'} — ${speciesOf(o.species).name.toLowerCase()} в ${originText}.`);
  w.log.push(`${w.year}|Твоя цель жизни: ${goalOf(p).title.toLowerCase()}.`);
  return p;
}

export function player(w: World): Person | null {
  return w.playerId != null ? w.people.get(w.playerId) || null : null;
}

export interface GameEvent {
  title: string;
  text: string;
  options: { label: string; effect: string; result: string }[];
}

export interface ActionResult {
  lines: string[];
  event?: GameEvent;
}

/** Влияние характера на успех действий. */
export function traitMod(p: Person, kind: 'risky' | 'social' | 'money' | 'magic' | 'study' | 'family'): number {
  let m = 0;
  const has = (t: string) => p.traits.includes(t);
  if (kind === 'risky') { if (has('храбрый')) m += 0.15; if (has('трусливый')) m -= 0.15; if (has('импульсивный')) m += 0.05; }
  if (kind === 'social') { if (has('романтичный')) m += 0.15; if (has('застенчивый')) m -= 0.1; if (has('харизма')) m += 0.1; if (p.temperament === 'Сангвиник') m += 0.08; }
  if (kind === 'money') { if (has('жадный')) m += 0.12; if (has('щедрый')) m -= 0.05; if (has('расчётливый')) m += 0.12; }
  if (kind === 'magic') { if (has('любопытный')) m += 0.1; if (p.temperament === 'Меланхолик') m += 0.05; }
  if (kind === 'study') { if (has('любопытный')) m += 0.12; if (has('ленивый')) m -= 0.15; }
  if (kind === 'family') { if (has('добрый')) m += 0.12; if (has('эгоист') ) m -= 0.1; if (p.values.includes('семья')) m += 0.1; }
  return m;
}

const log = (w: World, text: string) => {
  w.log.push(`${w.year}|${text}`);
  if (w.log.length > 2500) w.log = w.log.slice(-2000);
};


// ── цели жизни ─────────────────────────────────────────────────────────────
export interface Goal {
  id: string;
  title: string;
  desc: string;
  progress: (w: World, p: Person) => number;
}

export const GOALS: Goal[] = [
  { id: 'ruler', title: 'Стать лидером поселения', desc: 'Завоевать власть в городе', progress: (w, p) => ([...w.settlements.values()].some((s) => s.leader === p.id) ? 1 : 0) },
  { id: 'dynasty', title: 'Поднять род', desc: 'Влияние рода — 50+', progress: (w, p) => { const f = familyOf(w, p); return f ? Math.min(1, f.influence / 50) : 0; } },
  { id: 'relics', title: 'Собрать реликвии', desc: 'Найти 3 артефакта', progress: (_w, p) => Math.min(1, p.artifacts.length / 3) },
  { id: 'fame', title: 'Стать легендой', desc: 'Известность — 80+', progress: (_w, p) => Math.min(1, p.rep.public / 80) },
  { id: 'protector', title: 'Защитник своего народа', desc: 'Репутация среди существ — 70+', progress: (_w, p) => Math.min(1, p.rep.supernatural / 70) },
  { id: 'revenge', title: 'Победить соперника', desc: 'Свести счёты с врагом', progress: (_w, p) => (p.rels.some((r) => r.type === 'enemy' || r.type === 'rival') ? 0.6 : 0) },
  { id: 'rich', title: 'Накопить богатство', desc: '100 000 ₽', progress: (_w, p) => Math.min(1, p.money / 100000) },
  { id: 'magic', title: 'Постичь магию', desc: 'Магия — 80+', progress: (_w, p) => Math.min(1, p.stats.magic / 80) },
  { id: 'family', title: 'Обрести семью', desc: 'Брак и ребёнок', progress: (_w, p) => (p.rels.some((r) => r.type === 'spouse') && p.children.length > 0 ? 1 : p.rels.some((r) => r.type === 'spouse') ? 0.5 : 0) },
  { id: 'reform', title: 'Изменить мир', desc: 'Политика — 70+', progress: (_w, p) => Math.min(1, p.rep.political / 70) },
  { id: 'immortal', title: 'Стать бессмертным', desc: 'Магия — 95+', progress: (_w, p) => Math.min(1, p.stats.magic / 95) },
  { id: 'chaos', title: 'Уничтожить порядок', desc: 'Криминал — 80+', progress: (_w, p) => Math.min(1, p.rep.criminal / 80) },
];

const AMBITION_GOAL: Record<string, string> = {
  'стать правителем': 'ruler', 'основать династию': 'dynasty', 'раскрыть древнюю тайну': 'relics',
  'стать легендой': 'fame', 'защитить свой народ': 'protector', 'отомстить врагу': 'revenge',
  'накопить богатство': 'rich', 'постичь магию': 'magic', 'обрести семью': 'family',
  'изменить мир': 'reform', 'стать бессмертным': 'immortal', 'уничтожить порядок': 'chaos',
};

export function careerTitle(p: Person): string {
  const lvl = p.careerLevel;
  const base = p.job || 'работник';
  if (lvl <= 0) return base;
  const prefix = ['', 'младший ', 'старший ', 'ведущий ', 'главный ', ' '] [lvl] || '';
  if (lvl >= 4) return `директор (${base})`;
  return `${prefix}${base}`;
}

export function goalOf(p: Person): Goal {
  return GOALS.find((g) => g.id === AMBITION_GOAL[p.ambition]) || GOALS[7];
}

export function goalProgress(w: World, p: Person): number {
  return Math.max(0, Math.min(1, goalOf(p).progress(w, p)));
}

// ── действия ───────────────────────────────────────────────────────────────
export interface Action {
  id: string;
  label: string;
  hint: string;
  minAge: number;
  maxAge?: number;
  cost: number;
  run: (w: World, rng: Rng, p: Person) => ActionResult;
}

export const ACTIONS: Action[] = [
  {
    id: 'study', label: 'Учиться', hint: 'Знания растут, настроение падает', minAge: 6, maxAge: 26, cost: 1,
    run: (w, rng, p) => {
      p.stats.intelligence = clamp(p.stats.intelligence + rng.range(2, 5), 1, 100);
      p.stats.happiness = clamp(p.stats.happiness - rng.range(1, 4), 0, 100);
      p.rep.academic = clamp(p.rep.academic + 2, 0, 100);
      return { lines: [`${p.name} учится: знания +${rng.range(2, 5)}.`] };
    },
  },
  {
    id: 'read', label: 'Читать', hint: 'Знания и покой', minAge: 6, cost: 1,
    run: (w, rng, p) => {
      p.stats.intelligence = clamp(p.stats.intelligence + rng.range(1, 3), 1, 100);
      p.stats.sanity = clamp(p.stats.sanity + 2, 0, 100);
      return { lines: ['Хорошая книга. Мир стал чуть понятнее.'] };
    },
  },
  {
    id: 'play', label: 'Играть', hint: 'Счастье и друзья', minAge: 4, maxAge: 17, cost: 1,
    run: (w, rng, p) => {
      p.stats.happiness = clamp(p.stats.happiness + rng.range(3, 8), 0, 100);
      p.stats.charisma = clamp(p.stats.charisma + 1, 1, 100);
      const other = rng.pick(alivePeople(w));
      if (other && other.id !== p.id && Math.abs(ageOf(w, other) - ageOf(w, p)) < 15) {
        addRel(p, other, 'friend', rng.range(5, 15), rng.range(5, 15), 0);
        return { lines: [`Игра с ${other.name}: появится друг?`] };
      }
      return { lines: ['Игра удалась. Настроение +.'] };
    },
  },
  {
    id: 'sport', label: 'Тренироваться', hint: 'Здоровье и сила', minAge: 8, cost: 1,
    run: (w, rng, p) => {
      p.stats.health = clamp(p.stats.health + rng.range(2, 5), 1, 100);
      p.stats.looks = clamp(p.stats.looks + rng.range(0, 2), 1, 100);
      return { lines: ['Тренировка. Тело слушается лучше.'] };
    },
  },
  {
    id: 'rest', label: 'Отдыхать', hint: 'Счастье и рассудок', minAge: 6, cost: 1,
    run: (w, rng, p) => {
      p.stats.happiness = clamp(p.stats.happiness + rng.range(2, 6), 0, 100);
      p.stats.sanity = clamp(p.stats.sanity + rng.range(1, 4), 0, 100);
      return { lines: ['Тихий вечер. Никто не умер — уже неплохо.'] };
    },
  },
  {
    id: 'social', label: 'Общаться', hint: 'Харизма и связи', minAge: 12, cost: 1,
    run: (w, rng, p) => {
      p.stats.charisma = clamp(p.stats.charisma + rng.range(1, 3), 1, 100);
      const other = rng.pick(alivePeople(w));
      if (other && other.id !== p.id) {
        addRel(p, other, 'friend', rng.range(3, 12), rng.range(2, 8), 0);
        addRel(other, p, 'friend', rng.range(3, 12), rng.range(2, 8), 0);
        return { lines: [`Разговор с ${other.name} ${other.surname}.`] };
      }
      return { lines: ['Светская беседа. Характер +.'] };
    },
  },
  {
    id: 'work', label: 'Работать', hint: 'Деньги', minAge: 16, cost: 1,
    run: (w, rng, p) => {
      if (!p.job) p.job = rng.pick(JOBS[p.species] || JOBS.human);
      const inc = rng.range(400, 1600) + Math.round(p.stats.intelligence * 8);
      p.money += inc;
      p.stats.happiness = clamp(p.stats.happiness - rng.range(0, 2), 0, 100);
      return { lines: [`Работа (${p.job}): +${inc} ₽.`] };
    },
  },
  {
    id: 'magic', label: 'Изучать магию', hint: 'Магический потенциал', minAge: 10, cost: 1,
    run: (w, rng, p) => {
      const sp = speciesOf(p.species);
      const gain = Math.round(rng.range(1, 4) * (0.4 + sp.magic));
      p.stats.magic = clamp(p.stats.magic + gain, 1, 100);
      if (rng.chance(0.2)) p.stats.sanity = clamp(p.stats.sanity - 2, 0, 100);
      return { lines: [`Магия растёт (+${gain}).`] };
    },
  },
  {
    id: 'date', label: 'Свидание', hint: 'Романтика', minAge: 16, cost: 1,
    run: (w, rng, p) => {
      const mate = findMate(w, rng, p);
      if (!mate) return { lines: ['Никого не нашлось. Город пуст.'] };
      addRel(p, mate, 'friend', rng.range(5, 20), rng.range(5, 20), rng.range(5, 25));
      addRel(mate, p, 'friend', rng.range(5, 20), rng.range(5, 20), rng.range(5, 25));
      p.stats.happiness = clamp(p.stats.happiness + rng.range(2, 6), 0, 100);
      return { lines: [`Свидание с ${mate.name} ${mate.surname}.`] };
    },
  },
  {
    id: 'confess', label: 'Признаться в любви', hint: 'Риск и награда', minAge: 16, cost: 1,
    run: (w, rng, p) => {
      const cand = p.rels.filter((r) => r.type === 'friend' || r.type === 'lover').map((r) => w.people.get(r.with)).filter((x): x is Person => !!x && x.alive);
      if (!cand.length) return { lines: ['Признаваться некому.'] };
      const t = rng.pick(cand);
      const r = getRel(p, t.id);
      const ok = !!r && relScore(p, t.id) > 25 && rng.chance(clamp(0.55 + (p.stats.charisma - 50) / 200 + traitMod(p, 'social'), 0.05, 0.95));
      if (ok) {
        addRel(p, t, 'lover', 20, 20, 35);
        addRel(t, p, 'lover', 20, 20, 35);
        return { lines: [`${t.name} отвечает взаимностью. Начались отношения.`] };
      }
      if (r) r.sympathy = clamp(r.sympathy - 15, -100, 100);
      p.stats.happiness = clamp(p.stats.happiness - 8, 0, 100);
      return { lines: [`${t.name} не готов(а) к отношениям. Больно.`] };
    },
  },
  {
    id: 'marry', label: 'Сделать предложение', hint: 'Брак', minAge: 18, cost: 1,
    run: (w, rng, p) => {
      const lover = p.rels.find((r) => r.type === 'lover');
      if (!lover) return { lines: ['Нет возлюбленного.'] };
      const t = w.people.get(lover.with);
      if (!t || !t.alive) return { lines: ['Возлюбленный исчез.'] };
      const ok = rng.chance(0.4 + relScore(p, t.id) / 150);
      if (!ok) {
        if (lover) lover.sympathy -= 10;
        return { lines: [`${t.name} отказывает. Отношения под угрозой.`] };
      }
      addRel(p, t, 'spouse', 15, 25, 20);
      addRel(t, p, 'spouse', 15, 25, 20);
      const r1 = getRel(p, t.id); if (r1) r1.married = true;
      const r2 = getRel(t, p.id); if (r2) r2.married = true;
      p.stats.happiness = clamp(p.stats.happiness + 10, 0, 100);
      const f1 = familyOf(w, p);
      const f2 = familyOf(w, t);
      let alliance = '';
      if (f1 && f2 && f1.id !== f2.id && !f1.allies.includes(f2.id)) {
        f1.allies.push(f2.id);
        f2.allies.push(f1.id);
        alliance = ` Роды ${f1.name} и ${f2.name} заключили союз.`;
      }
      recordEvent(w, 'Свадьба', `Свадьба: ${p.name} и ${t.name}`, `${p.name} ${p.surname} и ${t.name} ${t.surname} поженились.`, 5, [p.id, t.id], [], []);
      return { lines: [`Свадьба! ${t.name} ${t.surname} — теперь ваша семья.${alliance}`] };
    },
  },
  {
    id: 'child', label: 'Завести ребёнка', hint: 'Продолжение рода', minAge: 20, cost: 1,
    run: (w, rng, p) => {
      const spouse = p.rels.find((r) => r.type === 'spouse' || r.type === 'lover');
      const mate = spouse ? w.people.get(spouse.with) : null;
      const mother = p.gender === 'f' ? p : mate;
      const father = p.gender === 'm' ? p : mate;
      if (!mother || mother.gender !== 'f') return { lines: ['Для ребёнка нужна пара.'] };
      if (ageOf(w, mother) > 46) return { lines: ['Уже поздно.'] };
      const child = makeChild(w, rng, mother, father);
      if (!child) return { lines: ['Не получилось.'] };
      addRel(p, child, 'child', 60, 80, 0);
      addRel(child, p, 'parent', 60, 80, 0);
      p.stats.happiness = clamp(p.stats.happiness + 8, 0, 100);
      return { lines: [`Родился ребёнок — ${child.name}. Вид: ${speciesOf(child.species).name.toLowerCase()}.`] };
    },
  },
  {
    id: 'adopt', label: 'Усыновить ребёнка', hint: 'Семья без крови', minAge: 21, cost: 1,
    run: (w, rng, p) => {
      const orphans = alivePeople(w).filter((o) => !o.mother && !o.father && w.year - o.born < 12 && !o.isPlayer);
      const child = orphans.length ? rng.pick(orphans) : makePerson(w, rng, { gender: rng.chance(0.5) ? 'm' : 'f', born: w.year - rng.range(1, 6), species: randomSpecies(rng), location: p.location });
      if (!child) return { lines: ['Не удалось.'] };
      child.adopted = true;
      child.mother = p.id;
      child.familyId = p.familyId;
      p.children.push(child.id);
      addRel(p, child, 'child', 60, 70, 0);
      addRel(child, p, 'parent', 60, 70, 0);
      p.stats.happiness = clamp(p.stats.happiness + 10, 0, 100);
      recordEvent(w, 'Семья', `${p.name} усыновил(а) ребёнка`, `${p.name} ${p.surname} взял(а) в семью ${child.name}.`, 4, [p.id, child.id], [], []);
      return { lines: [`Усыновлён ребёнок ${child.name}.`] };
    },
  },
  {
    id: 'joinOrg', label: 'Вступить в организацию', hint: 'Власть и связи', minAge: 16, cost: 1,
    run: (w, rng, p) => {
      const free = [...w.orgs.values()].filter((o) => !o.members.some((m) => m.person === p.id));
      if (!free.length) return { lines: ['Ты уже состоишь везде, где мог.'] };
      const org = rng.pick(free);
      org.members.push({ person: p.id, rank: 0 });
      p.orgs.push({ orgId: org.id, rank: 0, joined: w.year });
      p.rep.supernatural = clamp(p.rep.supernatural + 5, 0, 100);
      p.rep.political = clamp(p.rep.political + 2, 0, 100);
      return { lines: [`Вступил(а) в «${org.name}» (${org.type}).`] };
    },
  },
  {
    id: 'rankUp', label: 'Повышение в организации', hint: 'Влияние', minAge: 18, cost: 1,
    run: (w, rng, p) => {
      const myOrg = p.orgs.map((o) => ({ o, org: w.orgs.get(o.orgId) })).find((x) => x.org);
      if (!myOrg) return { lines: ['Ты нигде не состоишь.'] };
      const { o, org } = myOrg;
      if (o.rank >= 5) return { lines: ['Ты уже глава.'] };
      if (rng.chance(clamp(0.35 + p.stats.charisma / 300 + p.stats.intelligence / 400 + traitMod(p, 'social'), 0.05, 0.95))) {
        o.rank = (o.rank + 1) as Person['orgs'][0]['rank'];
        const m = org!.members.find((mm) => mm.person === p.id);
        if (m) m.rank = o.rank;
        p.rep.political = clamp(p.rep.political + 6, 0, 100);
        p.money += rng.range(300, 1500);
        if (o.rank === 5) {
          org!.leader = p.id;
          recordEvent(w, 'Организация', `${p.name} возглавил(а) «${org!.name}»`, `${p.name} ${p.surname} — новый лидер «${org!.name}».`, 6, [p.id], [], [org!.id]);
          return { lines: [`Ты возглавил(а) «${org!.name}»!`] };
        }
        return { lines: [`Повышение в «${org!.name}». Ранг ${o.rank}.`] };
      }
      return { lines: ['Повышение не дали. Внутренняя политика.'] };
    },
  },
  {
    id: 'investigate', label: 'Расследовать тайну', hint: 'Знания и артефакты', minAge: 16, cost: 1,
    run: (w, rng, p) => {
      p.stats.intelligence = clamp(p.stats.intelligence + rng.range(1, 4), 1, 100);
      p.rep.academic = clamp(p.rep.academic + 3, 0, 100);
      if (rng.chance(0.25)) {
        const list = [...w.artifacts.values()].filter((a) => a.owner == null);
        if (list.length) {
          const a = rng.pick(list);
          a.owner = p.id;
          p.artifacts.push(a.id);
          a.history.push({ year: w.year, owner: p.id, note: `Найден ${p.name} ${p.surname}.` });
          recordEvent(w, 'Артефакт', `${p.name} нашёл(ла) «${a.name}»`, `${a.name}: ${a.effect}`, 6, [p.id], [], []);
          return { lines: [`Найден артефакт «${a.name}» (${a.rarity}).`] };
        }
      }
      if (rng.chance(0.3)) {
        p.money += rng.range(500, 3000);
        return { lines: ['Расследование принесло деньги и связи.'] };
      }
      return { lines: ['Тайна оказалась глубже, чем казалось.'] };
    },
  },
  {
    id: 'crime', label: 'Тёмное дело', hint: 'Деньги и криминал', minAge: 16, cost: 1,
    run: (w, rng, p) => {
      const gain = rng.range(1500, 9000);
      p.money += gain;
      p.rep.criminal = clamp(p.rep.criminal + rng.range(4, 12), 0, 100);
      p.rep.human = clamp(p.rep.human - rng.range(2, 6), 0, 100);
      if (rng.chance(0.12)) {
        p.stats.health = clamp(p.stats.health - rng.range(5, 20), 1, 100);
        return { lines: [`Дело принесло +${gain}, но пришлось драться.`] };
      }
      return { lines: [`Тёмное дело: +${gain}. Криминальная слава растёт.`] };
    },
  },
  {
    id: 'help', label: 'Помогать людям', hint: 'Репутация', minAge: 12, cost: 1,
    run: (w, rng, p) => {
      p.rep.human = clamp(p.rep.human + rng.range(2, 6), 0, 100);
      p.rep.public = clamp(p.rep.public + rng.range(1, 4), 0, 100);
      p.stats.happiness = clamp(p.stats.happiness + 2, 0, 100);
      return { lines: ['Доброе дело. Люди запомнили.'] };
    },
  },
  {
    id: 'travel', label: 'Путешествие', hint: 'Впечатления', minAge: 18, cost: 1,
    run: (w, rng, p) => {
      const cost = rng.range(800, 4000);
      if (p.money < cost) return { lines: ['Не хватает денег на дорогу.'] };
      p.money -= cost;
      p.stats.happiness = clamp(p.stats.happiness + rng.range(4, 10), 0, 100);
      p.stats.intelligence = clamp(p.stats.intelligence + rng.range(1, 3), 1, 100);
      const s = rng.pick([...w.settlements.values()]);
      p.location = s.id;
      return { lines: [`Путешествие в ${s.name}. Мир стал шире.`] };
    },
  },
  {
    id: 'invest', label: 'Инвестировать', hint: 'Риск и прибыль', minAge: 18, cost: 1,
    run: (w, rng, p) => {
      const stake = Math.min(p.money, rng.range(2000, 12000));
      if (stake < 1000) return { lines: ['Нужен капитал.'] };
      p.money -= stake;
      if (rng.chance(clamp(0.55 + traitMod(p, 'money'), 0.1, 0.9))) {
        const gain = Math.round(stake * rng.range(1.2, 2.4));
        p.money += gain;
        return { lines: [`Инвестиция принесла +${gain - stake}.`] };
      }
      return { lines: [`Потеряно ${stake}. Рынок не прощает.`] };
    },
  },
  {
    id: 'business', label: 'Открыть дело', hint: 'Пассивный доход', minAge: 20, cost: 2,
    run: (w, rng, p) => {
      const cost = 25000;
      if (p.money < cost) return { lines: ['Нужно 25 000 ₽.'] };
      p.money -= cost;
      p.rep.political = clamp(p.rep.political + 5, 0, 100);
      p.rep.public = clamp(p.rep.public + 5, 0, 100);
      p.ventures.push(rng.pick(['лавка древностей', 'малая лавка', 'мастерская', 'контора', 'чайный дом']));
      recordEvent(w, 'Экономика', `${p.name} открыл(а) дело`, `${p.name} ${p.surname} основал(а) предприятие в ${p.location}.`, 5, [p.id], [], []);
      return { lines: ['Дело открыто. Теперь оно будет приносить доход каждый год.'] };
    },
  },
  {
    id: 'divorce', label: 'Развестись', hint: 'Конец брака', minAge: 18, cost: 1,
    run: (w, rng, p) => {
      const sp = p.rels.find((r) => r.type === 'spouse');
      if (!sp) return { lines: ['Ты не в браке.'] };
      const t = w.people.get(sp.with);
      sp.type = 'ex';
      sp.married = false;
      sp.sympathy = clamp(sp.sympathy - 30, -100, 100);
      sp.romance = 0;
      if (t) {
        const back = getRel(t, p.id);
        if (back) { back.type = 'ex'; back.married = false; back.sympathy = clamp(back.sympathy - 25, -100, 100); back.romance = 0; }
        recordEvent(w, 'Семья', `Развод: ${p.name} и ${t.name}`, `${p.name} ${p.surname} и ${t.name} ${t.surname} расторгли брак.`, 4, [p.id, t.id], p.familyId != null ? [p.familyId] : [], []);
      }
      p.stats.happiness = clamp(p.stats.happiness - 12, 0, 100);
      p.rep.family = clamp(p.rep.family - 8, 0, 100);
      return { lines: ['Брак расторгнут. Семья этого не забудет.'] };
    },
  },
  {
    id: 'reconcile', label: 'Помириться', hint: 'Вернуть отношения', minAge: 16, cost: 1,
    run: (w, rng, p) => {
      const ex = p.rels.filter((r) => r.type === 'ex' || r.type === 'rival').map((r) => ({ r, o: w.people.get(r.with) })).filter((x) => !!x.o && x.o!.alive);
      if (!ex.length) return { lines: ['Враждовать некому — и мириться не с кем.'] };
      const { r, o } = rng.pick(ex);
      r.sympathy = clamp(r.sympathy + rng.range(10, 30), -100, 100);
      r.trust = clamp(r.trust + rng.range(5, 15), 0, 100);
      r.type = 'friend';
      const back = getRel(o!, p.id);
      if (back) { back.sympathy = clamp(back.sympathy + rng.range(10, 30), -100, 100); back.type = 'friend'; }
      p.stats.happiness = clamp(p.stats.happiness + 5, 0, 100);
      return { lines: [`Ты помирился(лась) с ${o!.name}.`] };
    },
  },
  {
    id: 'useArtifact', label: 'Использовать артефакт', hint: 'Сила и цена', minAge: 16, cost: 1,
    run: (w, rng, p) => {
      if (!p.artifacts.length) return { lines: ['Артефактов нет.'] };
      const a = w.artifacts.get(p.artifacts[0]);
      if (!a) return { lines: ['Артефакт исчез.'] };
      const good = rng.chance(0.68);
      a.history.push({ year: w.year, owner: p.id, note: `Использован ${p.name} ${p.surname}.` });
      if (good) {
        p.stats.magic = clamp(p.stats.magic + rng.range(5, 15), 1, 100);
        p.stats.health = clamp(p.stats.health + rng.range(3, 10), 1, 100);
        p.money += rng.range(500, 4000);
        return { lines: [`«${a.name}» раскрыл силу: магия и здоровье выросли.`] };
      }
      if (a.curse) {
        p.stats.sanity = clamp(p.stats.sanity - rng.range(5, 15), 0, 100);
        return { lines: [`«${a.name}» обернулся проклятием: ${a.curse}`] };
      }
      p.stats.health = clamp(p.stats.health - rng.range(3, 8), 1, 100);
      return { lines: [`«${a.name}» не поддался.`] };
    },
  },
  {
    id: 'runForLeader', label: 'Баллотироваться на пост', hint: 'Власть в городе', minAge: 25, cost: 2,
    run: (w, rng, p) => {
      const s = w.settlements.get(p.location);
      if (!s) return { lines: ['Неизвестно, где ты живёшь.'] };
      if (p.money < 10000) return { lines: ['Нужно 10 000 ₽ на кампанию.'] };
      if (p.rep.political < 45) return { lines: ['Нужно политическое влияние 45+.'] };
      p.money -= 10000;
      const ok = rng.chance(clamp(0.4 + p.stats.charisma / 250 + traitMod(p, 'social'), 0.1, 0.9));
      if (!ok) {
        p.rep.political = clamp(p.rep.political - 3, 0, 100);
        return { lines: ['Кампания провалилась. Деньги и репутация потрачены.'] };
      }
      s.leader = p.id;
      if (!p.titles.includes(`Лидер ${s.name}`)) p.titles.push(`Лидер ${s.name}`);
      p.rep.political = clamp(p.rep.political + 12, 0, 100);
      p.rep.public = clamp(p.rep.public + 8, 0, 100);
      recordEvent(w, 'Политика', `${p.name} — новый лидер ${s.name}`, `${p.name} ${p.surname} возглавил(а) ${s.name}.`, 6, [p.id], p.familyId != null ? [p.familyId] : [], []);
      return { lines: [`Ты стал(а) лидером ${s.name}.`] };
    },
  },
  {
    id: 'reform', label: 'Провести реформу', hint: 'Сменить строй', minAge: 25, cost: 2,
    run: (w, rng, p) => {
      const s = w.settlements.get(p.location);
      if (!s) return { lines: ['Неизвестно, где ты живёшь.'] };
      if (s.leader !== p.id) return { lines: ['Реформы проводит только лидер поселения.'] };
      const govs = ['Монархия', 'Совет старейшин', 'Клановое правление', 'Выборное руководство', 'Теократия', 'Военная власть', 'Независимая коммуна'] as const;
      const old = s.government;
      s.government = rng.pick(govs as unknown as (typeof govs)[number][]);
      p.rep.political = clamp(p.rep.political + 8, 0, 100);
      p.rep.public = clamp(p.rep.public + 4, 0, 100);
      s.history.push(`${w.year}: реформа — ${old} → ${s.government}.`);
      recordEvent(w, 'Политика', `Реформа в ${s.name}`, `${s.name}: ${old} → ${s.government}. Инициатор — ${p.name}.`, 6, [p.id], [], []);
      return { lines: [`Реформа: ${old} → ${s.government}.`] };
    },
  },
  {
    id: 'sellArtifact', label: 'Продать артефакт', hint: 'Скрытый рынок', minAge: 18, cost: 1,
    run: (w, rng, p) => {
      if (!p.artifacts.length) return { lines: ['Продавать нечего.'] };
      const a = w.artifacts.get(p.artifacts[0]);
      if (!a) return { lines: ['Артефакт исчез.'] };
      const eraK = 1 + w.eraIndex * 0.35;
      const price = Math.round(({ 'Обычный': 1500, 'Редкий': 6000, 'Очень редкий': 18000, 'Легендарный': 45000, 'Мифический': 120000 }[a.rarity] || 2000) * eraK);
      p.artifacts = p.artifacts.filter((x) => x !== a.id);
      a.owner = null;
      a.history.push({ year: w.year, owner: null, note: `Продан ${p.name} ${p.surname} за ${price}.` });
      p.money += price;
      p.rep.criminal = clamp(p.rep.criminal + 2, 0, 100);
      return { lines: [`«${a.name}» продан за ${price} ₽.`] };
    },
  },
  {
    id: 'buyArtifact', label: 'Купить артефакт', hint: 'Торговец древностями', minAge: 18, cost: 1,
    run: (w, rng, p) => {
      const free = [...w.artifacts.values()].filter((a) => a.owner == null);
      if (!free.length) return { lines: ['На рынке ничего нет.'] };
      const a = rng.pick(free);
      const eraK = 1 + w.eraIndex * 0.35;
      const price = Math.round(({ 'Обычный': 2000, 'Редкий': 8000, 'Очень редкий': 25000, 'Легендарный': 60000, 'Мифический': 150000 }[a.rarity] || 3000) * eraK);
      if (p.money < price) return { lines: [`Нужно ${price} ₽.`] };
      p.money -= price;
      a.owner = p.id;
      p.artifacts.push(a.id);
      a.history.push({ year: w.year, owner: p.id, note: `Куплен ${p.name} ${p.surname}.` });
      return { lines: [`Куплен «${a.name}» (${a.rarity}) за ${price} ₽.`] };
    },
  },
  {
    id: 'donateArtifact', label: 'Передать артефакт музею', hint: 'Наука и слава', minAge: 25, cost: 1,
    run: (w, rng, p) => {
      if (!p.artifacts.length) return { lines: ['Артефактов нет.'] };
      const a = w.artifacts.get(p.artifacts[0]);
      if (!a) return { lines: ['Артефакт исчез.'] };
      p.artifacts = p.artifacts.filter((x) => x !== a.id);
      a.owner = null;
      a.history.push({ year: w.year, owner: null, note: `Передан музею ${p.name} ${p.surname}.` });
      p.rep.academic = clamp(p.rep.academic + 12, 0, 100);
      p.rep.public = clamp(p.rep.public + 5, 0, 100);
      p.stats.happiness = clamp(p.stats.happiness + 3, 0, 100);
      recordEvent(w, 'Наука', `${p.name} передал(а) «${a.name}» музею`, `Реликвия стала доступна исследователям.`, 4, [p.id], [], []);
      return { lines: [`«${a.name}» теперь в музее. Учёные благодарны.`] };
    },
  },
  {
    id: 'followLegend', label: 'Идти по следам легенды', hint: 'Поиск древних мест', minAge: 18, cost: 2,
    run: (w, rng, p) => {
      if (!w.legends.length) return { lines: ['Легенд пока нет — мир слишком молод.'] };
      const l = rng.pick(w.legends);
      const roll = rng.next();
      if (roll < 0.3) {
        const free = [...w.artifacts.values()].filter((a) => a.owner == null);
        if (free.length) {
          const a = rng.pick(free);
          a.owner = p.id;
          p.artifacts.push(a.id);
          a.history.push({ year: w.year, owner: p.id, note: `Найден ${p.name} по следам легенды.` });
          return { lines: [`Легенда «${l.title}» привела к находке: «${a.name}».`] };
        }
      }
      p.stats.intelligence = clamp(p.stats.intelligence + rng.range(3, 6), 1, 100);
      p.rep.academic = clamp(p.rep.academic + 6, 0, 100);
      p.stats.happiness = clamp(p.stats.happiness + 3, 0, 100);
      if (rng.chance(0.4)) p.money += rng.range(1000, 6000);
      return { lines: [`Ты прошёл(шла) по следам легенды «${l.title}». Мир стал понятнее.`] };
    },
  },
  {
    id: 'foundColony', label: 'Основать колонию', hint: 'Космическая экспансия', minAge: 30, cost: 2,
    run: (w, rng, p) => {
      if (w.eraIndex < 6) return { lines: ['Человечество ещё не вышло в космос.'] };
      if (p.money < 200000) return { lines: ['Нужно 200 000 ₽.'] };
      p.money -= 200000;
      w.colony += 1;
      p.rep.political = clamp(p.rep.political + 15, 0, 100);
      p.rep.public = clamp(p.rep.public + 10, 0, 100);
      const name = rng.pick(['Новая Надежда', 'Заря', 'Тихая Гавань', 'Последний Рубеж', 'Колыбель']);
      recordEvent(w, 'Космос', `Основана колония ${name}`, `${p.name} ${p.surname} основал(а) колонию «${name}». Колоний: ${w.colony}.`, 7, [p.id], p.familyId != null ? [p.familyId] : [], []);
      return { lines: [`Колония «${name}» основана. Твой род теперь среди звёзд.`] };
    },
  },
  {
    id: 'readSpellbook', label: 'Изучить книгу заклинаний', hint: 'Знание из реликвии', minAge: 14, cost: 2,
    run: (w, rng, p) => {
      const book = p.artifacts.map((id) => w.artifacts.get(id)).find((a) => a && a.kind === 'Книга');
      if (!book) return { lines: ['Среди артефактов нет книг заклинаний.'] };
      p.stats.intelligence = clamp(p.stats.intelligence + rng.range(3, 8), 1, 100);
      p.stats.magic = clamp(p.stats.magic + rng.range(4, 12), 1, 100);
      p.stats.sanity = clamp(p.stats.sanity - rng.range(1, 6), 0, 100);
      book.history.push({ year: w.year, owner: p.id, note: `Изучена ${p.name} ${p.surname}.` });
      const learned = rng.pick(['Щит рассвета', 'Шёпот теней', 'Кровавый узор', 'Зов дождя', 'Печать молчания', 'Нить судьбы']);
      recordEvent(w, 'Магия', `${p.name} изучил(а) «${learned}»`, `Из книги «${book.name}» извлечено заклинание.`, 5, [p.id], [], []);
      return { lines: [`Из «${book.name}» изучено заклинание «${learned}».`] };
    },
  },
  {
    id: 'tradeRoute', label: 'Открыть торговый маршрут', hint: 'Космическая торговля', minAge: 25, cost: 2,
    run: (w, rng, p) => {
      if (w.eraIndex < 6) return { lines: ['Межзвёздной торговли ещё нет.'] };
      if (p.money < 50000) return { lines: ['Нужно 50 000 ₽.'] };
      if (p.ventures.some((v) => v.includes('маршрут'))) return { lines: ['Маршрут уже открыт.'] };
      p.money -= 50000;
      p.ventures.push('межзвёздный маршрут');
      p.rep.political = clamp(p.rep.political + 6, 0, 100);
      recordEvent(w, 'Космос', `${p.name} открыл(а) торговый маршрут`, `Маршрут между колониями принадлежит роду ${p.surname}.`, 5, [p.id], [], []);
      return { lines: ['Межзвёздный маршрут открыт: он будет приносить доход каждый год.'] };
    },
  },
  {
    id: 'startCase', label: 'Взяться за расследование', hint: 'Новое дело', minAge: 16, cost: 1,
    run: (w, rng, p) => {
      const active = w.cases.find((c) => !c.solved);
      if (active) return { lines: [`У тебя уже есть открытое дело: «${active.title}».`] };
      const t = rng.pick(CASES);
      const c = { id: w.nextId++, title: t.title, desc: t.desc, clues: t.clues, found: 0, solved: false, reward: rng.range(3000, 12000), year: w.year };
      w.cases.push(c);
      p.stats.happiness = clamp(p.stats.happiness + 2, 0, 100);
      return { lines: [`Новое дело: «${c.title}». ${c.desc}`] };
    },
  },
  {
    id: 'investigateCase', label: 'Искать улики', hint: 'Продолжить дело', minAge: 16, cost: 1,
    run: (w, rng, p) => {
      const c = w.cases.find((x) => !x.solved);
      if (!c) return { lines: ['Открытых дел нет.'] };
      const clue = c.clues[c.found] || 'Стоп. Дело раскрыто.';
      c.found++;
      let extra = '';
      if (rng.chance(0.18)) {
        p.stats.health = clamp(p.stats.health - rng.range(4, 12), 1, 100);
        extra = ' Пришлось драться.';
      }
      if (c.found >= c.clues.length) {
        c.solved = true;
        p.money += c.reward;
        p.rep.public = clamp(p.rep.public + 6, 0, 100);
        p.rep.academic = clamp(p.rep.academic + 6, 0, 100);
        p.stats.intelligence = clamp(p.stats.intelligence + 4, 1, 100);
        recordEvent(w, 'Расследование', `Дело раскрыто: ${c.title}`, `${p.name} ${p.surname} раскрыл(а) дело «${c.title}».`, 5, [p.id], p.familyId != null ? [p.familyId] : [], []);
        if (rng.chance(0.25)) {
          const free = [...w.artifacts.values()].filter((a) => a.owner == null);
          if (free.length) {
            const a = rng.pick(free);
            a.owner = p.id;
            p.artifacts.push(a.id);
            a.history.push({ year: w.year, owner: p.id, note: `Найден при расследовании «${c.title}».` });
            return { lines: [`Улика: ${clue}. Дело раскрыто! Награда ${c.reward} ₽ и артефакт «${a.name}».`] };
          }
        }
        return { lines: [`Улика: ${clue}. Дело раскрыто! Награда ${c.reward} ₽.`] };
      }
      return { lines: [`Улика: ${clue}.${extra}`] };
    },
  },
  {
    id: 'bankDeposit', label: 'Положить в банк', hint: '5% годовых', minAge: 18, cost: 1,
    run: (w, rng, p) => {
      const amount = Math.round(p.money / 2);
      if (amount < 1000) return { lines: ['Нужно больше свободных денег.'] };
      p.money -= amount;
      p.bank += amount;
      return { lines: [`В банке теперь ${p.bank} ₽ (5% годовых).`] };
    },
  },
  {
    id: 'bankWithdraw', label: 'Снять с вклада', hint: 'Вернуть деньги', minAge: 18, cost: 1,
    run: (w, rng, p) => {
      if (p.bank <= 0) return { lines: ['Вклад пуст.'] };
      p.money += p.bank;
      const amount = p.bank;
      p.bank = 0;
      return { lines: [`Снято ${amount} ₽.`] };
    },
  },
  {
    id: 'writeWill', label: 'Написать завещание', hint: 'Выбрать наследника', minAge: 40, cost: 1,
    run: (w, rng, p) => {
      const heirs = p.children.map((id) => w.people.get(id)).filter((c): c is Person => !!c && c.alive);
      if (!heirs.length) return { lines: ['Наследников нет.'] };
      const heir = heirs.sort((a, b) => (getRel(p, b.id)?.sympathy ?? 0) - (getRel(p, a.id)?.sympathy ?? 0))[0];
      w.wills[String(p.id)] = heir.id;
      p.stats.sanity = clamp(p.stats.sanity + 3, 0, 100);
      recordEvent(w, 'Наследство', `${p.name} составил(а) завещание`, `Наследник — ${heir.name} ${heir.surname}.`, 4, [p.id, heir.id], p.familyId != null ? [p.familyId] : [], []);
      return { lines: [`Завещание составлено: наследник — ${heir.name} ${heir.surname}.`] };
    },
  },
  {
    id: 'familyArchive', label: 'Изучить семейный архив', hint: 'Тайны и знания рода', minAge: 20, cost: 2,
    run: (w, rng, p) => {
      const fam = familyOf(w, p);
      if (!fam) return { lines: ['У твоей семьи нет архива.'] };
      p.stats.intelligence = clamp(p.stats.intelligence + rng.range(4, 8), 1, 100);
      p.rep.academic = clamp(p.rep.academic + 5, 0, 100);
      const out: string[] = ['Ты изучил(а) семейный архив.'];
      if (fam.secrets.length && rng.chance(0.6)) {
        const sec = rng.pick(fam.secrets);
        p.stats.sanity = clamp(p.stats.sanity - rng.range(2, 6), 0, 100);
        out.push(`Найден секрет рода: ${sec}.`);
      }
      if (fam.founded < w.year - 300) out.push(`Роду ${fam.name} уже ${w.year - fam.founded} лет.`);
      if (rng.chance(0.2)) {
        const free = [...w.artifacts.values()].filter((a) => a.owner == null);
        if (free.length) {
          const a = rng.pick(free);
          a.owner = p.id; p.artifacts.push(a.id);
          a.history.push({ year: w.year, owner: p.id, note: `Найден в архиве рода ${fam.name}.` });
          out.push(`В архиве найден артефакт «${a.name}».`);
        }
      }
      return { lines: out };
    },
  },
  {
    id: 'buyEstate', label: 'Купить поместье', hint: 'Родовое имущество', minAge: 25, cost: 2,
    run: (w, rng, p) => {
      const fam = familyOf(w, p);
      if (!fam) return { lines: ['У тебя нет рода.'] };
      if (p.money < 30000) return { lines: ['Нужно 30 000 ₽.'] };
      if (fam.estates.length >= 4) return { lines: ['У рода уже четыре поместья.'] };
      p.money -= 30000;
      const est = rng.pick(['родовое поместье', 'башня в старом городе', 'вилла у моря', 'замок в горах', 'особняк в столице']);
      fam.estates.push(est);
      fam.influence = clamp(fam.influence + 6, 0, 100);
      p.stats.happiness = clamp(p.stats.happiness + 4, 0, 100);
      return { lines: [`Род пополнился поместьем: ${est}.`] };
    },
  },
  {
    id: 'arrangeMarriage', label: 'Сосватать ребёнка', hint: 'Союз с другим родом', minAge: 35, cost: 1,
    run: (w, rng, p) => {
      const kids = p.children.map((id) => w.people.get(id)).filter((c): c is Person => !!c && c.alive && w.year - c.born >= 18 && !c.rels.some((r) => r.type === 'spouse'));
      if (!kids.length) return { lines: ['Нет совершеннолетних детей без пары.'] };
      const c = rng.pick(kids);
      const pool = alivePeople(w).filter((o) => o.alive && o.id !== c.id && o.gender !== c.gender && Math.abs(w.year - o.born - (w.year - c.born)) < 12 && o.familyId != null && o.familyId !== c.familyId);
      if (!pool.length) return { lines: ['Не нашлось подходящей партии.'] };
      const partner = rng.pick(pool);
      addRel(c, partner, 'spouse', 30, 40, 20);
      addRel(partner, c, 'spouse', 30, 40, 20);
      const f1 = familyOf(w, c);
      const f2 = familyOf(w, partner);
      let alliance = '';
      if (f1 && f2 && f1.id !== f2.id && !f1.allies.includes(f2.id)) {
        f1.allies.push(f2.id);
        f2.allies.push(f1.id);
        alliance = ` Роды ${f1.name} и ${f2.name} стали союзниками.`;
      }
      recordEvent(w, 'Свадьба', `Брак: ${c.name} и ${partner.name}`, `Сосван союз между ${f1?.name || '—'} и ${f2?.name || '—'}.`, 5, [c.id, partner.id], [f1?.id, f2?.id].filter((x): x is number => x != null), []);
      p.rep.family = clamp(p.rep.family + 6, 0, 100);
      return { lines: [`${c.name} ${c.surname} женится на ${partner.name} ${partner.surname}.${alliance}`] };
    },
  },
  {
    id: 'parent', label: 'Воспитывать ребёнка', hint: 'Характер и знания ребёнка', minAge: 20, cost: 1,
    run: (w, rng, p) => {
      const kids = p.children.map((id) => w.people.get(id)).filter((c): c is Person => !!c && c.alive && w.year - c.born < 18);
      if (!kids.length) return { lines: ['Детей для воспитания нет.'] };
      const c = rng.pick(kids);
      c.stats.intelligence = clamp(c.stats.intelligence + rng.range(2, 5), 1, 100);
      c.stats.happiness = clamp(c.stats.happiness + rng.range(2, 5), 0, 100);
      if (rng.chance(0.5)) {
        const t = rng.pick(['добрый', 'честный', 'любопытный', 'амбициозный', 'храбрый']);
        if (!c.traits.includes(t)) c.traits.push(t);
      }
      p.stats.happiness = clamp(p.stats.happiness + 3, 0, 100);
      addRel(c, p, 'parent', 8, 8, 0);
      return { lines: [`Занятие с ${c.name}: ребёнок растёт.`] };
    },
  },
  {
    id: 'educateChild', label: 'Оплатить образование ребёнка', hint: 'Поступление и знания', minAge: 25, cost: 2,
    run: (w, rng, p) => {
      const kids = p.children.map((id) => w.people.get(id)).filter((c): c is Person => !!c && c.alive && w.year - c.born >= 15);
      if (!kids.length) return { lines: ['Нет совершеннолетних детей.'] };
      const c = rng.pick(kids);
      if (p.money < 8000) return { lines: ['Нужно 8 000 ₽.'] };
      p.money -= 8000;
      c.education = { institutionId: 'university', stage: 'university', startYear: w.year, endYear: w.year + 4, grades: [], graduated: false, degree: rng.pick(MAJORS) };
      c.stats.intelligence = clamp(c.stats.intelligence + rng.range(4, 10), 1, 100);
      c.rep.academic = clamp(c.rep.academic + 10, 0, 100);
      recordEvent(w, 'Семья', `${c.name} поступил(а) в университет`, `${p.name} оплатил(а) обучение ${c.name}.`, 4, [p.id, c.id], [], []);
      return { lines: [`${c.name} поступил(а) в университет.`] };
    },
  },
  {
    id: 'giveArtifact', label: 'Передать артефакт наследнику', hint: 'Реликвия останется в роду', minAge: 30, cost: 1,
    run: (w, rng, p) => {
      if (!p.artifacts.length) return { lines: ['У тебя нет артефактов.'] };
      const kids = p.children.map((id) => w.people.get(id)).filter((c): c is Person => !!c && c.alive);
      if (!kids.length) return { lines: ['Некому передавать.'] };
      const c = rng.pick(kids);
      const aid = p.artifacts[0];
      const a = w.artifacts.get(aid);
      if (!a) return { lines: ['Артефакт исчез.'] };
      p.artifacts = p.artifacts.filter((x) => x !== aid);
      c.artifacts.push(aid);
      a.owner = c.id;
      a.history.push({ year: w.year, owner: c.id, note: `Передан ${c.name} ${c.surname}.` });
      addRel(c, p, 'parent', 12, 12, 0);
      return { lines: [`«${a.name}» передан ${c.name}. Реликвия осталась в семье.`] };
    },
  },
  {
    id: 'foundOrg', label: 'Создать организацию', hint: 'Своя власть', minAge: 25, cost: 2,
    run: (w, rng, p) => {
      if (p.money < 20000) return { lines: ['Нужно 20 000 ₽.'] };
      if (p.rep.political < 25) return { lines: ['Нужно политическое влияние 25+.'] };
      p.money -= 20000;
      const names = ['Орден', 'Круг', 'Синдикат', 'Лига', 'Братство'];
      const org = makeOrgLocal(w, `${rng.pick(names)} «${p.surname}»`, rng.pick(['Тайное общество', 'Лига защиты существ', 'Орден охотников', 'Криминальная группировка']), p);
      p.rep.political = clamp(p.rep.political + 10, 0, 100);
      recordEvent(w, 'Организация', `Основана «${org.name}»`, `${p.name} ${p.surname} создал(а) новую организацию.`, 6, [p.id], [], [org.id]);
      return { lines: [`Организация «${org.name}» создана. Ты — её глава.`] };
    },
  },
  {
    id: 'moveHidden', label: 'Переехать в скрытый город', hint: 'Жизнь среди существ', minAge: 18, cost: 1,
    run: (w, rng, p) => {
      if (p.rep.supernatural < 35) return { lines: ['Существа тебе не доверяют (нужно 35+).'] };
      const hidden = [...w.settlements.values()].filter((s) => s.hidden && s.population > 0);
      if (!hidden.length) return { lines: ['Скрытых городов не осталось.'] };
      const s = rng.pick(hidden);
      p.location = s.id;
      p.rep.supernatural = clamp(p.rep.supernatural + 6, 0, 100);
      p.rep.human = clamp(p.rep.human - 4, 0, 100);
      return { lines: [`Ты переехал(а) в ${s.name} — ${s.kind}.`] };
    },
  },
  {
    id: 'enrollAcademy', label: 'Поступить в академию', hint: 'Магическое образование', minAge: 16, cost: 2,
    run: (w, rng, p) => {
      if (p.stats.intelligence < 55) return { lines: ['Нужен интеллект 55+.'] };
      if (p.money < 5000) return { lines: ['Нужно 5 000 ₽.'] };
      p.money -= 5000;
      p.education = { institutionId: 'academy', stage: 'academy', startYear: w.year, endYear: w.year + 5, grades: [], graduated: false, degree: 'магическая теория' };
      p.stats.magic = clamp(p.stats.magic + rng.range(6, 14), 1, 100);
      p.rep.academic = clamp(p.rep.academic + 8, 0, 100);
      return { lines: ['Ты принят(а) в Академию Арканы. Магия растёт.'] };
    },
  },
];

function makeOrgLocal(w: World, name: string, type: string, leader: Person) {
  const id = w.nextId++;
  const org = {
    id, name, type, ideology: 'Новая сила в старом мире.', founded: w.year, leader: leader.id,
    members: [{ person: leader.id, rank: 5 as const }], power: 30, territory: leader.location,
    treasury: 10000, allies: [], enemies: [], secrets: [], history: [`${w.year}: основана ${leader.name}.`],
  };
  w.orgs.set(id, org);
  leader.orgs.push({ orgId: id, rank: 5, joined: w.year });
  return org;
}

export function availableActions(w: World, p: Person): Action[] {
  const age = w.year - p.born;
  return ACTIONS.filter((a) => age >= a.minAge && (a.maxAge == null || age <= a.maxAge));
}

// ── эффекты ────────────────────────────────────────────────────────────────
export function applyEffect(w: World, p: Person, effect: string): void {
  for (const tok of effect.split(',')) {
    const m = tok.trim().match(/^([a-z]+)([+-]\d+)$/);
    if (!m) continue;
    const [, key, d] = m;
    const v = parseInt(d, 10);
    switch (key) {
      case 'int': p.stats.intelligence = clamp(p.stats.intelligence + v, 1, 100); break;
      case 'money': p.money += v; break;
      case 'health': p.stats.health = clamp(p.stats.health + v, 1, 100); break;
      case 'mood': p.stats.happiness = clamp(p.stats.happiness + v, 0, 100); break;
      case 'sanity': p.stats.sanity = clamp(p.stats.sanity + v, 0, 100); break;
      case 'magic': p.stats.magic = clamp(p.stats.magic + v, 1, 100); break;
      case 'charisma': p.stats.charisma = clamp(p.stats.charisma + v, 1, 100); break;
      case 'looks': p.stats.looks = clamp(p.stats.looks + v, 1, 100); break;
      case 'rep': p.rep.public = clamp(p.rep.public + v, 0, 100); p.rep.human = clamp(p.rep.human + v, 0, 100); break;
      case 'political': p.rep.political = clamp(p.rep.political + v, 0, 100); break;
      case 'criminal': p.rep.criminal = clamp(p.rep.criminal + v, 0, 100); break;
      case 'trust': p.rels.forEach((r) => (r.trust = clamp(r.trust + v, 0, 100))); break;
      case 'energy': break;
      case 'artifact': {
        const free = [...w.artifacts.values()].filter((a) => a.owner == null);
        if (free.length) {
          const a = free[Math.floor(Math.random() * free.length)];
          a.owner = p.id; p.artifacts.push(a.id);
          a.history.push({ year: w.year, owner: p.id, note: `Получен ${p.name}.` });
        }
        break;
      }
      default: break;
    }
  }
}


// ── динамические события из состояния мира ─────────────────────────────────
export function dynamicEvent(w: World, rng: Rng, p: Person): GameEvent | null {
  const age = w.year - p.born;
  if (p.stats.sanity < 25 && rng.chance(0.25)) {
    return {
      title: 'Голоса',
      text: 'Рассудок на пределе. Голоса в голове становятся громче.',
      options: [
        { label: 'Идти к целителю', effect: 'money-3000,sanity+15', result: 'Лечение помогло.' },
        { label: 'Переждать', effect: 'sanity-8,magic+4', result: 'Стало хуже. Но магия выросла.' },
      ],
    };
  }
  if (p.rep.criminal > 55 && rng.chance(0.2)) {
    return {
      title: 'Охота на тебя',
      text: 'Орден охотников вышел на твой след.',
      options: [
        { label: 'Сражаться', effect: 'health-12,criminal+5', result: 'Ты отбился(ась), но ранен(а).' },
        { label: 'Заплатить за информацию', effect: 'money-6000,criminal-8', result: 'Тебя перестали искать — на время.' },
        { label: 'Бежать из города', effect: 'money-1500,mood-4', result: 'Ты покинул(а) город.' },
      ],
    };
  }
  if (p.rep.human > 75 && p.rep.supernatural < 25 && rng.chance(0.15)) {
    return {
      title: 'Подозрения',
      text: 'Существа не доверяют тебе: слишком много друзей среди людей.',
      options: [
        { label: 'Доказать лояльность', effect: 'rep-4,trust+5', result: 'Ты пожертвовал(а) репутацией ради доверия.' },
        { label: 'Остаться собой', effect: 'mood+3', result: 'Ты решил(а) не менять себя.' },
      ],
    };
  }
  if (p.education && !p.education.graduated && w.year >= p.education.endYear - 1 && rng.chance(0.5)) {
    return {
      title: 'Экзамены',
      text: `Завершается обучение (${p.education.stage}). Впереди экзамены.`,
      options: [
        { label: 'Готовиться всерьёз', effect: 'int+6,mood-4', result: 'Экзамены сданы блестяще.' },
        { label: 'Списать', effect: 'cheat', result: 'Рискнул(а) — и не попался(ась).' },
        { label: 'Забить на учёбу', effect: 'mood+5,int-3', result: 'Экзамены провалены, зато весело.' },
      ],
    };
  }
  const war = w.wars.find((x) => x.end == null);
  if (war && age >= 18 && age <= 55 && rng.chance(0.22)) {
    return {
      title: 'Война зовёт',
      text: `Идёт война: ${war.name}. Тебя призывают на фронт.`,
      options: [
        { label: 'Уйти на войну', effect: 'war', result: 'Ты встал(а) в строй.' },
        { label: 'Помочь тылу', effect: 'money+1500,rep+3', result: 'Ты работал(а) в тылу — это тоже вклад.' },
        { label: 'Уклониться', effect: 'criminal+4,mood-5', result: 'Ты избежал(а) призыва, но об этом знают.' },
      ],
    };
  }
  const teen = p.children.map((id) => w.people.get(id)).find((c): c is Person => !!c && c.alive && w.year - c.born >= 12 && w.year - c.born <= 18);
  if (teen && rng.chance(0.16)) {
    return {
      title: `${teen.name} в беде`,
      text: `${teen.name} ${teen.surname} попал(а) в неприятности: ${rng.pick(['драка в школе', 'плохая компания', 'ссора с учителем', 'побег из дома'])}.`,
      options: [
        { label: 'Поддержать и разобраться', effect: 'mood+4', result: 'Ты помог(ла) — ребёнок это запомнит.' },
        { label: 'Наказать строго', effect: 'sanity-2', result: 'Порядок восстановлен, но доверие подорвано.' },
      ],
    };
  }
  const spouse = p.rels.find((r) => r.type === 'spouse');
  if (spouse && spouse.sympathy < 15 && rng.chance(0.25)) {
    const s2 = w.people.get(spouse.with);
    return {
      title: 'Охлаждение',
      text: `${s2 ? s2.name : 'Супруг(а)'} всё дальше от тебя. Брак трещит.`,
      options: [
        { label: 'Попытаться вернуть', effect: 'trust+10,mood+4', result: 'Вы поговорили. Тепло вернулось.' },
        { label: 'Отпустить', effect: 'mood-6', result: 'Вы отдалились ещё сильнее.' },
      ],
    };
  }
  const rival = p.rels.find((r) => r.type === 'rival' || r.type === 'enemy');
  if (rival && rng.chance(0.14)) {
    const e = w.people.get(rival.with);
    return {
      title: 'Вызов',
      text: `${e ? e.name : 'Соперник'} бросает тебе вызов: ${rng.pick(['публичный спор', 'поединок', 'соревнование за пост', 'интрига'])}.`,
      options: [
        { label: 'Принять вызов', effect: 'rep+4,mood+3', result: 'Ты не отступил(а). Уважение выросло.' },
        { label: 'Игнорировать', effect: 'rep-2', result: 'Ты промолчал(а). Кто-то счёл это слабостью.' },
      ],
    };
  }
  if (age >= 16 && rng.chance(0.1)) {
    const cand = p.rels.filter((r) => r.sympathy > 45 && r.type === 'friend').map((r) => w.people.get(r.with)).find((x): x is Person => !!x && x.alive);
    if (cand) {
      return {
        title: 'Признание',
        text: `${cand.name} ${cand.surname} признаётся тебе в чувствах.`,
        options: [
          { label: 'Ответить взаимностью', effect: 'mood+10', result: 'Начались отношения.' },
          { label: 'Остаться друзьями', effect: 'mood-3', result: 'Отказ. Дружба уцелела, но с трещиной.' },
        ],
      };
    }
  }
  if (p.orgs.length && rng.chance(0.15)) {
    return {
      title: 'Поручение организации',
      text: `${w.orgs.get(p.orgs[0].orgId)?.name || 'Организация'} даёт тебе задание.`,
      options: [
        { label: 'Выполнить', effect: 'money+2500,political+4', result: 'Задание выполнено. В организации тебя заметили.' },
        { label: 'Отказаться', effect: 'political-3', result: 'Отказ зафиксировали.' },
      ],
    };
  }
  if (rng.chance(0.07)) {
    return {
      title: 'Слух о реликвии',
      text: 'В таверне шепчутся о забытом артефакте в старых катакомбах.',
      options: [
        { label: 'Отправиться на поиски', effect: 'artifact', result: 'Поиски увенчались находкой.' },
        { label: 'Не верить слухам', effect: 'sanity+2', result: 'Слухи остаются слухами.' },
      ],
    };
  }
  return null;
}


// ── достижения ─────────────────────────────────────────────────────────────
export interface Achievement { id: string; title: string; desc: string; done: boolean; }

export function achievements(w: World, p: Person): Achievement[] {
  const age = w.year - p.born;
  const fam = familyOf(w, p);
  const list: Achievement[] = [
    { id: 'a10', title: 'Первые десять лет', desc: 'Прожить десять лет', done: age >= 10 },
    { id: 'school', title: 'Учёба', desc: 'Окончить школу', done: !!p.education?.graduated },
    { id: 'love', title: 'Первая любовь', desc: 'Начать отношения', done: p.rels.some((r) => r.type === 'lover' || r.type === 'spouse') },
    { id: 'family', title: 'Родитель', desc: 'Воспитать ребёнка', done: p.children.length > 0 },
    { id: 'rich', title: 'Богач', desc: 'Накопить 100 000 ₽', done: p.money >= 100000 },
    { id: 'art', title: 'Хранитель', desc: 'Владеть артефактом', done: p.artifacts.length > 0 },
    { id: 'art3', title: 'Коллекционер', desc: 'Собрать три артефакта', done: p.artifacts.length >= 3 },
    { id: 'org', title: 'Глава организации', desc: 'Возглавить организацию', done: p.orgs.some((o) => o.rank === 5) },
    { id: 'leader', title: 'Лидер поселения', desc: 'Возглавить город', done: [...w.settlements.values()].some((s) => s.leader === p.id) },
    { id: 'legend', title: 'Легенда при жизни', desc: 'О тебе сложили легенду', done: w.legends.some((l) => l.subject === p.id) },
    { id: 'dyn', title: 'Влиятельный род', desc: 'Влияние рода — 50+', done: !!fam && fam.influence >= 50 },
    { id: 'war', title: 'Ветеран', desc: 'Пережить войну', done: !!w.flags[`war_${p.id}`] },
    { id: 'goal', title: 'Цель достигнута', desc: 'Выполнить цель жизни', done: !!w.flags[`goal_${p.id}`] },
  ];
  return list;
}

// ── события года ───────────────────────────────────────────────────────────
export function yearlyEvent(w: World, rng: Rng, p: Person): GameEvent | null {
  const age = w.year - p.born;
  const pool = [...PLAYER_EVENTS, ...PLAYER_EVENTS_EXTRA].filter((e) => age >= e.minAge && age <= e.maxAge);
  if (!pool.length) return null;
  return rng.pick(pool) as GameEvent;
}

export function resolveEvent(w: World, rng: Rng, p: Person, ev: GameEvent, idx: number): string[] {
  const opt = ev.options[idx];
  if (!opt) return [];
  if (opt.effect === 'cheat') {
    if (rng.chance(0.3)) {
      p.rep.criminal = clamp(p.rep.criminal + 8, 0, 100);
      p.rep.academic = clamp(p.rep.academic - 10, 0, 100);
      return ['Тебя поймали на списывании. Репутация пострадала.'];
    }
    p.rep.academic = clamp(p.rep.academic + 4, 0, 100);
    return ['Списал(а) и не поймали. Экзамен сдан.'];
  }
  if (opt.effect === 'war') {
    if (rng.chance(0.28)) {
      p.stats.health = 0;
      killPerson(w, p, 'война', 9);
      return ['Ты пал(а) на фронте. Война забрала ещё одну жизнь.'];
    }
    w.flags[`war_${p.id}`] = true;
    p.rep.public = clamp(p.rep.public + 12, 0, 100);
    p.rep.political = clamp(p.rep.political + 6, 0, 100);
    p.money += rng.range(2000, 8000);
    p.stats.happiness = clamp(p.stats.happiness + 4, 0, 100);
    return ['Ты вернулся(лась) с войны с честью и наградой.'];
  }
  applyEffect(w, p, opt.effect);
  // характер меняется под влиянием решений
  if (rng.chance(0.3)) {
    const learn = idx === 0 ? rng.pick(['храбрый', 'амбициозный', 'расчётливый']) : idx === 1 ? rng.pick(['осторожный', 'добрый', 'упрямый']) : rng.pick(['циничный', 'скрытный', 'великодушный']);
    if (!p.traits.includes(learn) && p.traits.length < 6) p.traits.push(learn);
  }
  return [opt.result];
}

// ── год игрока ─────────────────────────────────────────────────────────────
export function playerYear(w: World, rng: Rng): { lines: string[]; event: GameEvent | null; died: boolean } {
  const p = player(w);
  if (!p || !p.alive) return { lines: [], event: null, died: true };
  const lines: string[] = [];
  const age = w.year - p.born;
  const sp = speciesOf(p.species);

  // школа автоматически
  if (age >= 6 && age <= 17 && !p.education) {
    p.education = { institutionId: 'school', stage: 'school', startYear: w.year, endYear: w.year + 6, grades: [], graduated: false };
  }
  if (p.education && !p.education.graduated && age <= 25) {
    p.education.grades.push(rng.range(2, 5));
    if (p.education.grades.length >= 6) {
      p.education.graduated = true;
      p.stats.intelligence = clamp(p.stats.intelligence + rng.range(4, 12), 1, 100);
      p.rep.academic = clamp(p.rep.academic + 6, 0, 100);
      lines.push(`Обучение завершено. Знания выросли.`);
      if (rng.chance(0.6)) {
        p.education = { ...p.education, stage: 'university', startYear: w.year, endYear: w.year + 4, degree: rng.pick(MAJORS) };
        p.rep.academic = clamp(p.rep.academic + 4, 0, 100);
        lines.push(`Поступление: ${rng.pick(INSTITUTIONS).name}.`);
      }
    }
  }

  // редкие дары действуют всю жизнь
  for (const g of p.gifts) {
    if (g === 'Прорицание') p.stats.magic = clamp(p.stats.magic + rng.range(0, 2), 1, 100);
    else if (g === 'Регенерация') p.stats.health = clamp(p.stats.health + rng.range(0, 2), 1, 100);
    else if (g === 'Красноречие') p.stats.charisma = clamp(p.stats.charisma + rng.range(0, 1), 1, 100);
    else if (g === 'Ясный ум') p.stats.intelligence = clamp(p.stats.intelligence + rng.range(0, 2), 1, 100);
    else if (g === 'Обаяние') p.stats.looks = clamp(p.stats.looks + rng.range(0, 1), 1, 100);
    else if (g === 'Стойкость') p.stats.sanity = clamp(p.stats.sanity + rng.range(0, 2), 0, 100);
  }

  // расходы на жизнь
  const famNow = familyOf(w, p);
  const upkeep = 1200 + p.children.filter((id) => w.people.get(id)?.alive).length * 250 + (famNow?.estates.length || 0) * 600;
  p.money -= upkeep;
  if (p.money < 0) {
    p.stats.happiness = clamp(p.stats.happiness - 5, 0, 100);
    p.rep.public = clamp(p.rep.public - 2, 0, 100);
    if (w.year % 3 === 0) lines.push('Долги давят: расходы превышают доход.');
  }

  // доход с предприятий
  for (const v of p.ventures) {
    const inc = v.includes('маршрут') ? rng.range(7000, 20000) : rng.range(2500, 9000);
    p.money += inc;
    if (rng.chance(0.3)) lines.push(`${v}: +${inc} ₽ за год.`);
  }

  // студенческая жизнь
  if (p.education && !p.education.graduated && age >= 16 && age <= 28 && rng.chance(0.4)) {
    const club = rng.pick(CLUBS);
    const what = rng.next();
    if (what < 0.4) {
      p.stats.charisma = clamp(p.stats.charisma + rng.range(1, 3), 1, 100);
      p.stats.happiness = clamp(p.stats.happiness + rng.range(2, 5), 0, 100);
      lines.push(`Студенческая жизнь: ${club}.`);
    } else if (what < 0.7) {
      const mate = findMate(w, rng, p);
      if (mate) {
        addRel(p, mate, 'friend', rng.range(8, 20), rng.range(5, 15), 0);
        addRel(mate, p, 'friend', rng.range(8, 20), rng.range(5, 15), 0);
        lines.push(`В университете ты подружился(лась) с ${mate.name}.`);
      }
    } else {
      const rival = findMate(w, rng, p);
      if (rival) {
        addRel(p, rival, 'rival', -rng.range(10, 30), 0, 0);
        addRel(rival, p, 'rival', -rng.range(10, 30), 0, 0);
        lines.push(`В университете появился соперник — ${rival.name}.`);
      }
    }
  }

  // если нет работы — иногда устраиваемся
  if (age >= 18 && !p.job && rng.chance(0.35)) {
    p.job = rng.pick(JOBS[p.species] || JOBS.human);
    lines.push(`Ты устроился(лась) на работу: ${p.job}.`);
  }

  // дрейф
  p.stats.health = clamp(p.stats.health - (age > 50 ? rng.range(0, 2) : 0) + (rng.chance(0.3) ? 1 : 0), 1, 100);
  p.stats.magic = clamp(p.stats.magic + (sp.magic > 0.5 ? rng.range(0, 2) : 0), 1, 100);
  p.stats.happiness = clamp(p.stats.happiness + rng.range(-1, 1), 0, 100);
  p.stats.sanity = clamp(p.stats.sanity + rng.range(-1, 1), 0, 100);
  if (p.job) {
    p.money += Math.round((rng.range(1500, 6000) + p.stats.intelligence * 10) * (1 + p.careerLevel * 0.45));
    if (p.careerLevel < 5 && rng.chance(0.1 + p.stats.intelligence / 900 + p.stats.charisma / 1200)) {
      p.careerLevel++;
      p.stats.happiness = clamp(p.stats.happiness + 4, 0, 100);
      p.rep.public = clamp(p.rep.public + 2, 0, 100);
      lines.push(`Повышение: теперь ты ${careerTitle(p)}.`);
    }
  }
  if (p.bank > 0) {
    const profit = Math.round(p.bank * 0.05);
    p.bank += profit;
    if (profit > 100) lines.push(`Банк принёс ${profit} ₽ процентов.`);
  }
  if (p.money < 0) p.stats.happiness = clamp(p.stats.happiness - 3, 0, 100);

  // взросление детей
  for (const cid of p.children) {
    const c = w.people.get(cid);
    if (!c || !c.alive) continue;
    const ca = w.year - c.born;
    const key = `milestone_${cid}_${ca}`;
    if (!w.flags[key] && (ca === 18 || ca === 25)) {
      w.flags[key] = true;
      if (ca === 18) {
        lines.push(`${c.name} ${c.surname} повзрослел(а): ${speciesOf(c.species).name.toLowerCase()}, ${c.gender === 'm' ? 'сын' : 'дочь'}.`);
        c.rep.public = clamp(c.rep.public + 3, 0, 100);
      } else {
        lines.push(`${c.name} ${c.surname} строит собственную жизнь: ${c.job || 'ищет путь'}.`);
      }
    }
  }

  // характер меняется с возрастом
  if ((age === 18 || age === 40 || age === 60) && !w.flags[`trait_${p.id}_${age}`]) {
    w.flags[`trait_${p.id}_${age}`] = true;
    const poolByAge = age === 18 ? ['амбициозный', 'романтичный', 'упрямый', 'любопытный'] : age === 40 ? ['расчётливый', 'великодушный', 'циничный', 'осторожный'] : ['мудрый', 'спокойный', 'усталый', 'великодушный'];
    const candidates = poolByAge.filter((t) => !p.traits.includes(t) && TRAITS.includes(t));
    if (candidates.length && p.traits.length < 7) {
      const t = rng.pick(candidates);
      p.traits.push(t);
      lines.push(`С возрастом в характере проявилось: ${t}.`);
    }
  }

  // цель жизни
  if (!w.flags[`goal_${p.id}`] && goalProgress(w, p) >= 1) {
    w.flags[`goal_${p.id}`] = true;
    const g = goalOf(p);
    lines.push(`Цель достигнута: ${g.title}.`);
    p.stats.happiness = clamp(p.stats.happiness + 12, 0, 100);
    p.rep.public = clamp(p.rep.public + 8, 0, 100);
    recordEvent(w, 'Достижение', `${p.name}: ${g.title}`, `${p.name} ${p.surname} достиг(ла) цели — ${g.title.toLowerCase()}.`, 5, [p.id], p.familyId != null ? [p.familyId] : [], []);
  }

  // династия растёт вместе с достижениями игрока
  const fam = familyOf(w, p);
  if (fam) {
    fam.influence = clamp(fam.influence + (p.rep.public + p.rep.political + p.rep.academic) / 700, 0, 100);
    fam.reputation = clamp(fam.reputation + p.rep.family / 500, 0, 100);
    p.rep.family = clamp(p.rep.family + 0.5, 0, 100);
    if (p.rep.political > 70 && !fam.titles.includes('Влиятельный род')) fam.titles.push('Влиятельный род');
    if (p.stats.magic > 85 && !fam.secrets.includes('магическая кровь')) fam.secrets.push('магическая кровь');
  }

  // смерть
  const lifespan = (sp.lifespan[0] + (sp.lifespan[1] - sp.lifespan[0]) * 0.55 + (p.stats.health - 60) * 0.8) * (p.gifts.includes('Долголетие') ? 1.25 : 1);
  if (age > lifespan || p.stats.health <= 1) {
    killPerson(w, p, age > lifespan ? 'старость' : 'болезнь', 9);
    w.playerDead = true;
    lines.push(`${p.name} ${p.surname} умер(ла) в возрасте ${age} лет.`);
    return { lines, event: null, died: true };
  }

  const ev = dynamicEvent(w, rng, p) || yearlyEvent(w, rng, p);
  if (ev) lines.push(`Событие: ${ev.title}`);
  return { lines, event: ev, died: false };
}

export function computeEnding(w: World, p: Person): { title: string; desc: string } {
  const age = w.year - p.born;
  const e = ENDINGS;
  const fam = p.familyId != null ? w.families.get(p.familyId) : null;
  if (p.causeOfDeath === 'война') return e.find((x) => x.id === 'war')!;
  if (p.stats.magic >= 90 && w.eraIndex >= 6) return e.find((x) => x.id === 'ascended')!;
  if (p.rep.public >= 85 && w.legends.some((l) => l.subject === p.id)) return e.find((x) => x.id === 'legend')!;
  if (fam && fam.influence >= 70) return e.find((x) => x.id === 'dynasty')!;
  if (p.rep.criminal >= 80 || p.rep.political >= 80) return e.find((x) => x.id === 'dark')!;
  if (p.rep.academic >= 80) return e.find((x) => x.id === 'sage')!;
  return e.find((x) => x.id === 'forgotten')!;
}

export function continueAsHeir(w: World, rng: Rng): Person | null {
  const p = player(w);
  if (!p) return null;
  const heirs = p.children.map((id) => w.people.get(id)).filter((c): c is Person => !!c && c.alive);
  if (!heirs.length) return null;
  const heir = heirs.sort((a, b) => a.born - b.born)[0];
  p.isPlayer = false;
  heir.isPlayer = true;
  w.playerId = heir.id;
  w.playerDead = false;
  w.ending = null;
  w.lastHeir = heir.id;
  inherit(w, p);
  recordEvent(w, 'Наследие', `Наследник: ${heir.name}`, `${heir.name} ${heir.surname} продолжает род после смерти ${p.name}.`, 6, [heir.id], heir.familyId != null ? [heir.familyId] : [], []);
  return heir;
}

export function lifespanOfPlayer(w: World, p: Person): number {
  const sp = speciesOf(p.species);
  return Math.round(sp.lifespan[0] + (sp.lifespan[1] - sp.lifespan[0]) * 0.55 + (p.stats.health - 60) * 0.8);
}

export function heirsOf(w: World, p: Person): Person[] {
  return p.children.map((id) => w.people.get(id)).filter((c): c is Person => !!c && c.alive);
}

export function familyOf(w: World, p: Person) {
  return p.familyId != null ? w.families.get(p.familyId) || null : null;
}

export { getRel, relScore, ageOf, eraOf, CLUBS, ERAS };
