// ─── Игрок: жизнь, решения, события, наследие ──────────────────────────────
import { clamp, Rng } from './core';
import { CLUBS, ENDINGS, ERAS, INSTITUTIONS, JOBS, MAJORS, PLAYER_EVENTS } from './data';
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
      recordEvent(w, 'Свадьба', `Свадьба: ${p.name} и ${t.name}`, `${p.name} ${p.surname} и ${t.name} ${t.surname} поженились.`, 5, [p.id, t.id], [], []);
      return { lines: [`Свадьба! ${t.name} ${t.surname} — теперь ваша семья.`] };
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
      recordEvent(w, 'Экономика', `${p.name} открыл(а) дело`, `${p.name} ${p.surname} основал(а) предприятие в ${p.location}.`, 5, [p.id], [], []);
      return { lines: ['Дело открыто. Теперь оно будет приносить доход.'] };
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

// ── события года ───────────────────────────────────────────────────────────
export function yearlyEvent(w: World, rng: Rng, p: Person): GameEvent | null {
  const age = w.year - p.born;
  const pool = PLAYER_EVENTS.filter((e) => age >= e.minAge && age <= e.maxAge);
  if (!pool.length) return null;
  return rng.pick(pool) as GameEvent;
}

export function resolveEvent(w: World, rng: Rng, p: Person, ev: GameEvent, idx: number): string[] {
  const opt = ev.options[idx];
  if (!opt) return [];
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
  if (p.job) p.money += rng.range(1500, 6000) + p.stats.intelligence * 10;
  if (p.money < 0) p.stats.happiness = clamp(p.stats.happiness - 3, 0, 100);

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
  const lifespan = sp.lifespan[0] + (sp.lifespan[1] - sp.lifespan[0]) * 0.55 + (p.stats.health - 60) * 0.8;
  if (age > lifespan || p.stats.health <= 1) {
    killPerson(w, p, age > lifespan ? 'старость' : 'болезнь', 9);
    w.playerDead = true;
    lines.push(`${p.name} ${p.surname} умер(ла) в возрасте ${age} лет.`);
    return { lines, event: null, died: true };
  }

  const ev = yearlyEvent(w, rng, p);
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
