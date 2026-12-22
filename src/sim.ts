// ─── Живой мир: симуляция населения, семей, организаций, войн и истории ─────
import { Rng, clamp } from './core';
import { ERAS, JOBS, MAJORS, SETTLEMENTS, SPECIES_MAP } from './data';
import { inheritSpecies, inheritStats, makePerson, randomSpecies, speciesOf } from './model';
import type { HistoryEvent, Legend, Person, Org, Settlement, War, World } from './types';

const MAX_POP = 620;

export function eraOf(w: World) {
  return ERAS[w.eraIndex];
}

export function updateEra(w: World, rng: Rng): boolean {
  let idx = 0;
  for (let i = 0; i < ERAS.length; i++) if (w.year >= ERAS[i].from) idx = i;
  if (idx !== w.eraIndex) {
    w.eraIndex = idx;
    recordEvent(w, 'Эпоха', `Началась ${ERAS[idx].name}`, ERAS[idx].desc, 8, [], [], []);
    // организации адаптируются к новой эпохе
    for (const org of w.orgs.values()) {
      org.power = clamp(org.power + rng.range(-10, 14), 5, 100);
      org.treasury = Math.max(0, org.treasury + rng.range(-15000, 30000));
      if (rng.chance(0.5)) org.history.push(`${w.year}: адаптация к эпохе «${ERAS[idx].name}».`);
    }
    return true;
  }
  return false;
}

let evSeq = 1;

export function recordEvent(w: World, type: string, title: string, text: string, importance: number, people: number[] = [], families: number[] = [], orgs: number[] = []): void {
  const e: HistoryEvent = { id: evSeq++, year: w.year, era: eraOf(w).name, type, title, text, importance, people, families, orgs };
  w.history.push(e);
  if (w.history.length > 6000) {
    // выбрасываем наименее важные старые записи
    const keep = w.history.filter((h, i) => i < 400 || h.importance >= 5 || i > w.history.length - 3000);
    w.history = keep;
  }
}

export function alivePeople(w: World): Person[] {
  const out: Person[] = [];
  for (const p of w.people.values()) if (p.alive) out.push(p);
  return out;
}

export function ageOf(w: World, p: Person) {
  return w.year - p.born;
}

function lifespanOf(p: Person): number {
  const sp = speciesOf(p.species);
  const [a, b] = sp.lifespan;
  // здоровье и магия продлевают жизнь
  const bonus = (p.stats.health - 60) * 0.6 + (p.stats.magic - 40) * 0.35;
  return Math.round(a + (b - a) * 0.45 + bonus);
}

export function killPerson(w: World, p: Person, cause: string, importance = 3): void {
  if (!p.alive) return;
  p.alive = false;
  p.died = w.year;
  p.causeOfDeath = cause;
  w.stats.deaths++;
  const fam = p.familyId != null ? w.families.get(p.familyId) : null;
  if (fam) {
    fam.members = fam.members.filter((id) => id !== p.id || w.people.get(id)?.alive);
  }
  if (importance >= 5 || p.isPlayer) {
    recordEvent(w, 'Смерть', `Умер(ла) ${p.name} ${p.surname}`, `${p.name} ${p.surname} (${speciesOf(p.species).name.toLowerCase()}) умер(ла): ${cause}.`, importance, [p.id], fam ? [fam.id] : [], []);
  }
  // близкие узнают о смерти
  if (!p.isPlayer && w.playerId != null) {
    const pl = w.people.get(w.playerId);
    if (pl && pl.alive) {
      const rel = getRel(pl, p.id);
      if (rel) {
        const label = rel.type === 'parent' ? 'родитель' : rel.type === 'child' ? 'ребёнок' : rel.type === 'spouse' ? 'супруг(а)' : rel.type === 'sibling' ? 'брат/сестра' : rel.type === 'friend' ? 'друг' : 'близкий человек';
        w.log.push(`${w.year}|Умер(ла) ${p.name} ${p.surname} — твой ${label}. Причина: ${cause}.`);
        pl.stats.happiness = clamp(pl.stats.happiness - (rel.type === 'child' || rel.type === 'spouse' ? 15 : 8), 0, 100);
        pl.stats.sanity = clamp(pl.stats.sanity - 4, 0, 100);
      }
    }
  }
  inherit(w, p);
  if (p.isPlayer) {
    w.playerDead = true;
  }
}

/** Наследство: деньги, артефакты, титулы, долги. */
export function inherit(w: World, p: Person): void {
  const heirs = p.children.map((id) => w.people.get(id)).filter((c): c is Person => !!c && c.alive);
  if (!heirs.length) {
    // выморочное имущество уходит роду или государству
    const fam = p.familyId != null ? w.families.get(p.familyId) : null;
    if (fam) fam.wealth += Math.max(0, p.money) * 0.5;
    for (const aid of p.artifacts) {
      const a = w.artifacts.get(aid);
      if (a) { a.owner = null; a.history.push({ year: w.year, owner: null, note: 'Утрачен после смерти владельца.' }); }
    }
    p.artifacts = [];
    return;
  }
  const willId = w.wills[String(p.id)];
  const chosen = willId ? heirs.find((h) => h.id === willId) : null;
  const share = Math.round(p.money / heirs.length);
  heirs.forEach((h, i) => {
    h.money += share;
    if (i === 0 || (chosen && h.id === chosen.id)) {
      h.artifacts.push(...p.artifacts);
      for (const aid of p.artifacts) {
        const a = w.artifacts.get(aid);
        if (a) { a.owner = h.id; a.history.push({ year: w.year, owner: h.id, note: `Унаследован ${h.name} ${h.surname}.` }); }
      }
      h.titles.push(...p.titles.filter((t) => !h.titles.includes(t)));
      h.ventures.push(...p.ventures);
      p.ventures = [];
      if (chosen && h.id === chosen.id) recordEvent(w, 'Наследство', `Исполнено завещание ${p.name}`, `${h.name} ${h.surname} получил(а) наследство по завещанию.`, 4, [h.id], h.familyId != null ? [h.familyId] : [], []);
    }
  });
  // споры о наследстве
  if (heirs.length > 1 && p.money > 20000) {
    const fam = p.familyId != null ? w.families.get(p.familyId) : null;
    recordEvent(w, 'Наследство', 'Спор о наследстве', `Наследники ${p.surname} делят имущество на сумму ${Math.round(p.money)}.`, 4, heirs.map((h) => h.id), fam ? [fam.id] : [], []);
    heirs.forEach((h, i) => {
      if (i > 0 && Math.random() < 0.5) h.rep.family = clamp(h.rep.family - 3, 0, 100);
    });
  }
  p.artifacts = [];
  p.money = 0;
}

// ── отношения ──────────────────────────────────────────────────────────────
export function getRel(a: Person, bId: number) {
  return a.rels.find((r) => r.with === bId);
}

const REL_RANK: Record<string, number> = { enemy: 0, rival: 0, ex: 1, friend: 2, relative: 2, sibling: 2, parent: 3, child: 3, lover: 3, spouse: 4 };

export function addRel(a: Person, b: Person, type: Person['rels'][0]['type'], sym = 0, trust = 30, romance = 0): void {
  let r = getRel(a, b.id);
  if (!r) {
    a.rels.push({ with: b.id, type, sympathy: sym, trust, romance, since: 0 });
    return;
  }
  // не понижаем статус связи (супруг не становится «другом»)
  if ((REL_RANK[type] || 0) > (REL_RANK[r.type] || 0)) r.type = type;
  r.sympathy = clamp(r.sympathy + sym, -100, 100);
  r.trust = clamp(r.trust + trust, 0, 100);
  r.romance = clamp(r.romance + romance, 0, 100);
}

export function relScore(a: Person, bId: number): number {
  const r = getRel(a, bId);
  if (!r) return 0;
  return r.sympathy * 0.5 + r.trust * 0.3 + r.romance * 0.2;
}

// ── основной шаг года ─────────────────────────────────────────────────────
export function yearTick(w: World, rng: Rng): void {
  w.year++;
  updateEra(w, rng);
  const era = eraOf(w);
  // технологический прогресс
  w.tech = clamp(w.tech + rng.range(0, 2) + (w.year % 7 === 0 ? 1 : 0), 0, 400);
  if (w.tech > era.tech + 120 && w.eraIndex < ERAS.length - 1) {
    // эпоха может смениться раньше времени при прорыве
    w.eraIndex++;
    recordEvent(w, 'Прорыв', `Технологический прорыв`, `Мир перешагнул в ${ERAS[w.eraIndex].name} раньше срока.`, 7, [], [], []);
  }

  const people = alivePeople(w);
  const pop = people.length;

  // ── жизненный цикл NPC
  for (const p of people) {
    const age = w.year - p.born;
    // смерть от старости
    if (age > lifespanOf(p)) {
      killPerson(w, p, 'старость', p.rep.public > 60 ? 6 : 2);
      continue;
    }
    if (age > 40 && rng.chance(0.004 + Math.max(0, age - 55) * 0.0012)) {
      killPerson(w, p, 'болезнь', 2);
      continue;
    }
    // дрейф характеристик
    p.stats.health = clamp(p.stats.health - (age > 45 ? rng.range(0, 1) : 0), 1, 100);
    p.stats.magic = clamp(p.stats.magic + (p.species === 'witch' || p.species === 'fae' ? rng.range(0, 1) : 0), 1, 100);
    p.rep.human = clamp(p.rep.human + rng.range(-1, 1), 0, 100);
    p.rep.supernatural = clamp(p.rep.supernatural + rng.range(-1, 1), 0, 100);
    if (p.money < 0 && rng.chance(0.2)) p.money += Math.round(-p.money * 0.1);

    if (!p.isPlayer && rng.chance(0.45)) lifeDecision(w, rng, p, age, people);
  }

  // ── рождаемость (компенсирует смертность)
  const women = people.filter((p) => p.alive && !p.isPlayer && p.gender === 'f' && w.year - p.born >= 18 && w.year - p.born <= 46);
  const targetBirths = Math.max(0, Math.min(14, Math.round(pop * 0.022)));
  let births = 0;
  for (const m of rng.shuffle(women)) {
    if (births >= targetBirths || pop + births >= MAX_POP) break;
    if (rng.chance(0.22)) {
      const partner = findMate(w, rng, m, people);
      const child = makeChild(w, rng, m, partner);
      if (child) births++;
    }
  }

  // ── организации
  for (const org of w.orgs.values()) orgTick(w, rng, org);

  // ── поселения
  for (const s of w.settlements.values()) settlementTick(w, rng, s);

  // ── новые поселения
  if (rng.chance(0.006) && w.settlements.size < 14) {
    const kind = rng.pick(['деревня', 'поселение', 'форт', 'торговый пост', 'убежище', 'святилище']);
    const sp = rng.pick(['human', 'vampire', 'werewolf', 'witch', 'fae', 'hybrid']);
    const id = `new_${w.year}_${rng.int(999)}`;
    const name = rng.pick(['Новый', 'Тихий', 'Старый', 'Лунный', 'Туманный', 'Красный']) + ' ' + rng.pick(['Брод', 'Холм', 'Дол', 'Град', 'Ключ', 'Лес']);
    w.settlements.set(id, {
      id, name, kind, population: rng.range(300, 2500), speciesMix: { [sp]: 0.8 },
      government: (rng.pick(['Совет старейшин', 'Выборное руководство', 'Независимая коммуна', 'Клановое правление']) as Settlement['government']),
      leader: null, wealth: rng.range(15, 45), danger: rng.range(20, 70), founded: w.year,
      hidden: rng.chance(0.6), history: [`${w.year}: поселение основано.`],
    });
    recordEvent(w, 'Основание', `Основано поселение ${name}`, `В мире появился новый населённый пункт: ${name} (${kind}).`, 4, [], [], []);
  }

  // ── войны
  for (const war of w.wars) {
    if (war.end == null) {
      war.casualties += rng.range(0, 30);
      if (rng.chance(0.22) || w.year - war.start > 14) endWar(w, rng, war);
    }
  }

  // ── легенды и история
  if (w.year % 25 === 0) formLegends(w, rng);
  if (w.year % 12 === 0) majorEvent(w, rng);
  if (w.eraIndex >= 6) spaceTick(w, rng);

  // ── уборка мира
  if (w.year % 20 === 0) pruneWorld(w);

  // ── контроль численности
  const alive = alivePeople(w);
  if (alive.length > MAX_POP + 60) {
    const elderly = alive.filter((p) => w.year - p.born > 55).sort((a, b) => (w.year - a.born) - (w.year - b.born));
    for (const p of elderly.slice(0, alive.length - MAX_POP)) killPerson(w, p, 'старость', 1);
  }
}

function lifeDecision(w: World, rng: Rng, p: Person, age: number, pool: Person[]): void {
  const sp = speciesOf(p.species);
  // образование
  if (!p.education && age >= 6 && age < 19 && rng.chance(0.25)) {
    p.education = { institutionId: 'school', stage: 'school', startYear: w.year, endYear: w.year + 6, grades: [], graduated: false };
  }
  if (p.education && !p.education.graduated && age <= 25 && rng.chance(0.3)) {
    const g = rng.range(2, 5);
    p.education.grades.push(g);
    if (p.education.grades.length >= 6) {
      p.education.graduated = true;
      p.stats.intelligence = clamp(p.stats.intelligence + rng.range(3, 10), 1, 100);
      if (rng.chance(0.35)) p.education = { ...p.education, stage: 'university', endYear: w.year + 4, degree: rng.pick(MAJORS) };
    }
  }
  // работа
  if (age >= 18 && !p.job && rng.chance(0.18)) {
    const list = JOBS[p.species] || JOBS.human;
    p.job = rng.pick(list);
    if (rng.chance(0.12) && w.orgs.size) {
      const org = rng.pick([...w.orgs.values()]);
      p.employer = org.id;
      org.members.push({ person: p.id, rank: 0 });
      p.orgs.push({ orgId: org.id, rank: 0, joined: w.year });
    }
  }
  if (p.job) p.money += rng.range(2, 9) * 100;
  // романтика
  if (age >= 18 && age <= 70 && !p.rels.some((r) => r.type === 'spouse' || r.type === 'lover')) {
    if (rng.chance(0.12)) {
      const mate = findMate(w, rng, p, pool);
      if (mate) {
        const sym = rng.range(20, 70);
        addRel(p, mate, 'lover', sym, rng.range(20, 60), rng.range(30, 90));
        addRel(mate, p, 'lover', sym + rng.range(-20, 20), rng.range(20, 60), rng.range(30, 90));
        if (rng.chance(0.5)) {
          addRel(p, mate, 'spouse', 10, 30, 40);
          addRel(mate, p, 'spouse', 10, 30, 40);
          if (p.gender === 'f' && p.surname !== mate.surname && rng.chance(0.6)) p.surname = mate.surname;
        }
      }
    }
  }
  // дети
  if (p.gender === 'f' && age >= 20 && age <= 44 && p.rels.some((r) => r.type === 'spouse' || r.type === 'lover')) {
    if (rng.chance(0.16)) {
      const mate = p.rels.find((r) => r.type === 'spouse' || r.type === 'lover');
      const father = mate ? w.people.get(mate.with) : null;
      makeChild(w, rng, p, father || undefined);
    }
  }
  // разводы у NPC
  const spouseRel = p.rels.find((r) => r.type === 'spouse');
  if (spouseRel && spouseRel.sympathy < -10 && rng.chance(0.08)) {
    spouseRel.type = 'ex';
    spouseRel.married = false;
    const sp = w.people.get(spouseRel.with);
    if (sp) {
      const back = getRel(sp, p.id);
      if (back) { back.type = 'ex'; back.married = false; }
      recordEvent(w, 'Семья', `Развод: ${p.name} и ${sp.name}`, `${p.name} ${p.surname} и ${sp.name} ${sp.surname} развелись.`, 3, [p.id, sp.id], p.familyId != null ? [p.familyId] : [], []);
    }
  }

  // вступление в организацию
  if (rng.chance(0.02) && w.orgs.size) {
    const org = rng.pick([...w.orgs.values()]);
    if (!org.members.some((m) => m.person === p.id)) {
      org.members.push({ person: p.id, rank: 0 });
      p.orgs.push({ orgId: org.id, rank: 0, joined: w.year });
      p.rep.supernatural = clamp(p.rep.supernatural + 3, 0, 100);
    }
  }
  // повышение
  for (const o of p.orgs) {
    const org = w.orgs.get(o.orgId);
    if (org && rng.chance(0.12) && o.rank < 5) {
      o.rank = (o.rank + 1) as Person['orgs'][0]['rank'];
      const m = org.members.find((mm) => mm.person === p.id);
      if (m) m.rank = o.rank;
      if (o.rank === 5 && (!org.leader || !w.people.get(org.leader)?.alive)) {
        org.leader = p.id;
        recordEvent(w, 'Организация', `Новый лидер: ${org.name}`, `${p.name} ${p.surname} возглавил(а) «${org.name}».`, 5, [p.id], [], [org.id]);
      }
    }
  }
  // преступления
  if (rng.chance(0.006 * (1 + sp.aggression))) {
    p.rep.criminal = clamp(p.rep.criminal + rng.range(2, 8), 0, 100);
    p.money += rng.range(200, 2000);
    if (rng.chance(0.15)) recordEvent(w, 'Преступление', 'Тёмное дело', `${p.name} ${p.surname} замешан(а) в тёмном деле в ${p.location}.`, 3, [p.id], [], []);
  }
  // конфликты между людьми
  if (rng.chance(0.03)) {
    const other = rng.pick(alivePeople(w));
    if (other.id !== p.id) {
      const bad = rng.chance(0.5);
      addRel(p, other, bad ? 'rival' : 'friend', bad ? -rng.range(5, 30) : rng.range(5, 25), rng.range(0, 10), 0);
      addRel(other, p, bad ? 'rival' : 'friend', bad ? -rng.range(5, 30) : rng.range(5, 25), rng.range(0, 10), 0);
    }
  }
  // память
  if (rng.chance(0.01)) p.memories.push(`${w.year}: ${rng.pick(['переехал(а)', 'нашёл(ла) друга', 'потерял(а) близкого', 'открыл(а) в себе дар', 'совершил(а) ошибку', 'победил(а) в споре'])}.`);
}

export function findMate(w: World, rng: Rng, p: Person, pool?: Person[]): Person | null {
  const base = pool || alivePeople(w);
  const candidates = base.filter(
    (o) => o.id !== p.id && o.gender !== p.gender && Math.abs(w.year - o.born - (w.year - p.born)) < 25,
  );
  if (!candidates.length) return null;
  return rng.pick(candidates);
}

export function makeChild(w: World, rng: Rng, mother: Person, father?: Person | null): Person | null {
  const fSpecies = father?.species;
  let { species, hybrid } = fSpecies
    ? inheritSpecies(rng, mother.species, fSpecies)
    : { species: mother.species, hybrid: null };
  // в космическую эпоху рождаются синты
  if (w.eraIndex >= 6 && rng.chance(0.06)) { species = 'synth'; hybrid = null; }
  const stats = father ? inheritStats(rng, mother.stats, father.stats, species) : inheritStats(rng, mother.stats, mother.stats, species);
  const gender = rng.chance(0.5) ? 'm' : 'f';
  const child = makePerson(w, rng, {
    gender, born: w.year, species, familyId: mother.familyId, mother: mother.id,
    father: father?.id ?? null, surname: mother.surname, stats, location: mother.location,
  });
  child.hybridOf = hybrid;
  // редкие генетические дары
  const parentGifts = [...(w.people.get(mother.id)?.gifts || []), ...(father ? father.gifts : [])];
  if (parentGifts.length && rng.chance(0.35)) child.gifts.push(rng.pick(parentGifts));
  mother.children.push(child.id);
  if (father) father.children.push(child.id);
  mother.lastBirth = w.year;
  w.stats.births++;
  // семейная репутация и запись
  const fam = mother.familyId != null ? w.families.get(mother.familyId) : null;
  if (fam) {
    fam.members.push(child.id);
    fam.wealth += rng.range(0, 200);
  }
  if (mother.rep.public > 55 || (father && father.rep.public > 55)) {
    recordEvent(w, 'Рождение', `Родился ребёнок`, `У ${mother.name} ${mother.surname} родился ребёнок — ${speciesOf(species).name.toLowerCase()}.`, 4, [child.id, mother.id], fam ? [fam.id] : [], []);
  }
  return child;
}

function orgTick(w: World, rng: Rng, org: Org): void {
  org.members = org.members.filter((m) => w.people.get(m.person)?.alive);
  const leaderAlive = org.leader != null && w.people.get(org.leader)?.alive;
  if (!leaderAlive) {
    const cand = org.members.slice().sort((a, b) => b.rank - a.rank)[0];
    org.leader = cand ? cand.person : null;
    if (org.leader) recordEvent(w, 'Организация', `Смена власти в «${org.name}»`, `Новым главой стал(а) ${w.people.get(org.leader)?.name}.`, 4, [org.leader], [], [org.id]);
  }
  org.power = clamp(org.power + rng.range(-2, 2), 5, 100);
  org.treasury = Math.max(0, org.treasury + rng.range(-2000, 5000));
  // союзы и вражда
  if (rng.chance(0.06) && w.orgs.size > 1) {
    const other = rng.pick([...w.orgs.values()]);
    if (other.id !== org.id) {
      if (rng.chance(0.5)) {
        if (!org.allies.includes(other.id)) { org.allies.push(other.id); other.allies.push(org.id); }
      } else if (!org.enemies.includes(other.id)) {
        org.enemies.push(other.id);
        other.enemies.push(org.id);
        if (rng.chance(0.25)) startWar(w, rng, org, other);
      }
    }
  }
  // внутренние конфликты
  if (rng.chance(0.04)) {
    org.history.push(`${w.year}: внутренний конфликт — ${rng.pick(['раскол в руководстве', 'переворот', 'утечка секретов', 'бунт младших рангов'])}.`);
  }
}

function settlementTick(w: World, rng: Rng, s: Settlement): void {
  if (s.population <= 0) return;
  const growth = rng.range(-1, 2) * (s.wealth > 60 ? 1.2 : 0.8);
  s.population = Math.max(0, Math.round(s.population * (1 + growth / 100)));
  s.wealth = clamp(s.wealth + rng.range(-2, 2), 5, 100);
  s.danger = clamp(s.danger + rng.range(-2, 2), 5, 95);
  // лидер поселения из влиятельного рода
  if ((!s.leader || !w.people.get(s.leader)?.alive) && rng.chance(0.4)) {
    const pool = alivePeople(w).filter((p) => p.rep.political > 20 && p.familyId != null);
    if (pool.length) {
      const cand = rng.pick(pool);
      s.leader = cand.id;
      const fam = w.families.get(cand.familyId!);
      if (fam) {
        fam.influence = clamp(fam.influence + 4, 0, 100);
        fam.titles.push(`Лидер ${s.name}`);
      }
      if (rng.chance(0.5)) recordEvent(w, 'Политика', `Новый лидер ${s.name}`, `${cand.name} ${cand.surname} возглавил(а) ${s.name}.`, 4, [cand.id], fam ? [fam.id] : [], []);
    }
  }
  // смена власти
  if (rng.chance(0.03)) {
    const gov = ['Монархия', 'Совет старейшин', 'Клановое правление', 'Выборное руководство', 'Теократия', 'Военная власть', 'Независимая коммуна'];
    const old = s.government;
    s.government = rng.pick(gov) as Settlement['government'];
    if (old !== s.government) {
      s.history.push(`${w.year}: сменился строй — ${old} → ${s.government}.`);
      recordEvent(w, 'Политика', `Переворот в ${s.name}`, `${s.name}: ${old} уступила место — ${s.government}.`, 4, [], [], []);
    }
  }
  // тайный город может открыться или разрушиться
  if (s.hidden && rng.chance(0.004)) {
    s.hidden = false;
    s.history.push(`${w.year}: тайное поселение раскрыто.`);
    recordEvent(w, 'Открытие', `${s.name} больше не скрыт`, `Мир узнал о существовании ${s.name}.`, 6, [], [], []);
  }
  if (s.hidden && rng.chance(0.0015)) {
    s.destroyed = w.year;
    s.population = 0;
    recordEvent(w, 'Катастрофа', `${s.name} уничтожен`, `Поселение ${s.name} перестало существовать.`, 7, [], [], []);
  }
}

function startWar(w: World, rng: Rng, a: Org, b: Org): void {
  const war: War = {
    id: w.nextId++,
    name: `${a.name} против ${b.name}`,
    start: w.year,
    end: null,
    sides: [[a.id], [b.id]],
    casualties: 0,
    cause: rng.pick(['спор о территории', 'оскорбление лидера', 'борьба за артефакт', 'идеологический раскол', 'давний долг крови']),
    winner: null,
  };
  w.wars.push(war);
  w.stats.wars++;
  recordEvent(w, 'Война', `Началась война`, `${war.name}. Причина: ${war.cause}.`, 7, [], [], [a.id, b.id]);
}

function endWar(w: World, rng: Rng, war: War): void {
  war.end = w.year;
  const winnerSide = rng.chance(0.5) ? 0 : 1;
  war.winner = war.sides[winnerSide][0];
  const loser = war.sides[1 - winnerSide][0];
  const wOrg = w.orgs.get(war.winner);
  const lOrg = w.orgs.get(loser);
  if (wOrg) wOrg.power = clamp(wOrg.power + 12, 5, 100);
  if (lOrg) lOrg.power = clamp(lOrg.power - 12, 5, 100);
  recordEvent(w, 'Война', `Война завершена`, `${war.name} окончена. Победа: ${wOrg?.name || '—'}. Потери: ${war.casualties}.`, 7, [], [], [war.winner, loser]);
  // границы меняются — территории переходят
  if (lOrg && wOrg && rng.chance(0.4)) {
    wOrg.territory = lOrg.territory;
    recordEvent(w, 'Политика', 'Границы перерисованы', `${wOrg.name} получила территорию «${lOrg.territory}».`, 5, [], [], [wOrg.id]);
  }
}

function majorEvent(w: World, rng: Rng): void {
  const roll = rng.next();
  if (roll < 0.2) {
    // открытие/утрата артефакта
    const list = [...w.artifacts.values()];
    if (list.length) {
      const a = rng.pick(list);
      const pool = alivePeople(w);
      if (pool.length) {
        const p = rng.pick(pool);
        a.owner = p.id;
        p.artifacts.push(a.id);
        a.history.push({ year: w.year, owner: p.id, note: `Найден ${p.name} ${p.surname}.` });
        recordEvent(w, 'Артефакт', `Найден артефакт`, `${p.name} ${p.surname} обнаружил(а) «${a.name}».`, 5, [p.id], [], []);
      }
    }
  } else if (roll < 0.35) {
    // эпидемия
    const pool = alivePeople(w);
    const victims = rng.shuffle(pool).slice(0, rng.range(2, 12));
    victims.forEach((v) => { if (rng.chance(0.5)) killPerson(w, v, 'эпидемия', 3); });
    recordEvent(w, 'Катастрофа', 'Эпидемия', `Болезнь унесла ${victims.length} жизней.`, 6, [], [], []);
  } else if (roll < 0.5) {
    // прорыв в магии/науке
    w.tech = clamp(w.tech + rng.range(5, 20), 0, 400);
    recordEvent(w, 'Открытие', rng.pick(['Новый ритуал', 'Прорыв в науке', 'Открыт древний архив', 'Создан новый артефакт']), 'Знание мира выросло.', 5, [], [], []);
  } else if (roll < 0.62) {
    // конфликт видов
    const sp = rng.pick(['human', 'vampire', 'werewolf', 'witch', 'fae', 'demon']);
    recordEvent(w, 'Конфликт', `Напряжение: ${SPECIES_MAP[sp].name.toLowerCase()}`, `В городах растёт недоверие к ${SPECIES_MAP[sp].plural}.`, 4, [], [], []);
  } else if (roll < 0.72) {
    // династия усиливается или теряет влияние
    const fams = [...w.families.values()];
    if (fams.length) {
      const f = rng.pick(fams);
      f.influence = clamp(f.influence + rng.range(-12, 12), 0, 100);
      f.reputation = clamp(f.reputation + rng.range(-6, 6), 0, 100);
      if (rng.chance(0.5)) recordEvent(w, 'Династия', `${f.name}: перемены`, `Род ${f.name} ${f.influence > 50 ? 'укрепил' : 'потерял'} влияние.`, 4, [], [f.id], []);
    }
  } else if (roll < 0.78) {
    // союзы и вражда династий
    const fams = [...w.families.values()];
    if (fams.length > 1) {
      const a = rng.pick(fams);
      const b = rng.pick(fams.filter((f) => f.id !== a.id));
      if (b) {
        if (rng.chance(0.5)) {
          if (!a.allies.includes(b.id)) { a.allies.push(b.id); b.allies.push(a.id); }
          recordEvent(w, 'Династия', `Союз родов ${a.name} и ${b.name}`, `Роды заключили союз.`, 4, [], [a.id, b.id], []);
        } else {
          if (!a.enemies.includes(b.id)) { a.enemies.push(b.id); b.enemies.push(a.id); }
          recordEvent(w, 'Династия', `Вражда родов ${a.name} и ${b.name}`, `Роды начали многолетнюю вражду.`, 4, [], [a.id, b.id], []);
        }
      }
    }
  } else if (roll < 0.82) {
    // убийство/заговор
    const pool = alivePeople(w);
    if (pool.length > 5) {
      const v = rng.pick(pool);
      killPerson(w, v, 'убийство', 5);
    }
  } else if (roll < 0.92) {
    // новый вид в космическую эпоху
    if (w.eraIndex >= 6) {
      recordEvent(w, 'Открытие', 'Новая форма жизни', rng.pick(['Синтетический разум объявил о себе.', 'В колониях родился новый вид.', 'Магия и машины слились в единую технологию.']), 6, [], [], []);
    }
  } else {
    recordEvent(w, 'Культура', rng.pick(['Фестиваль искусств', 'Великая ярмарка', 'Паломничество', 'Турнир']), 'Мир помнит не только войны.', 3, [], [], []);
  }
}

export function formLegends(w: World, rng: Rng): void {
  const major = w.history.filter((e) => e.importance >= 6).slice(-40);
  if (!major.length) return;
  const e = rng.pick(major);
  const age = w.year - e.year;
  const distortion = clamp(Math.round(age / 12), 0, 100);
  const templates = [
    `Говорят, ${e.title.toLowerCase()} был(а) не таким, как пишут в архивах.`,
    `Старики рассказывают, что ${e.text.toLowerCase()} — лишь малая часть правды.`,
    `Легенда гласит: в ночь, когда ${e.title.toLowerCase()}, небо горело алым.`,
    `Песня слагают о тех, кто ${e.title.toLowerCase()}. С каждым годом — всё громче.`,
  ];
  const legend: Legend = {
    id: w.nextId++,
    year: w.year,
    title: e.title,
    text: rng.pick(templates),
    distortion,
    subject: e.people[0] ?? null,
    region: e.people[0] ? w.people.get(e.people[0])?.location || 'Карасу-Сити' : 'Карасу-Сити',
  };
  w.legends.push(legend);
  w.stats.legends++;
  const subj = legend.subject != null ? w.people.get(legend.subject) : null;
  if (subj && subj.familyId != null) {
    const fam = w.families.get(subj.familyId);
    if (fam) fam.reputation = clamp(fam.reputation + 3, 0, 100);
  }
  if (w.legends.length > 240) w.legends = w.legends.slice(-200);
}

function spaceTick(w: World, rng: Rng): void {
  if (rng.chance(0.3)) w.colony += rng.range(0, 2);
  if (rng.chance(0.12)) {
    recordEvent(w, 'Космос', rng.pick(['Открыта колония', 'Межзвёздный контракт', 'Корабль достиг новой системы', 'Орбитальная станция приняла поселенцев']), `Колоний: ${w.colony}. Торговля растёт.`, 5, [], [], []);
  }
  if (rng.chance(0.04)) {
    const fams = [...w.families.values()];
    if (fams.length) {
      const f = rng.pick(fams);
      f.wealth += rng.range(5000, 40000);
      recordEvent(w, 'Космос', `Род ${f.name} вышел на орбиту`, `${f.name} вложился в космическую торговлю.`, 5, [], [f.id], []);
    }
  }
}

/** Предыстория мира: быстрый прогон лет до старта игрока. */
export function prehistory(w: World, years: number, rng: Rng): void {
  for (let i = 0; i < years; i++) {
    yearTick(w, rng);
    if (i % 100 === 0 && w.history.length > 4000) w.history = w.history.filter((e) => e.importance >= 4);
  }
}

/** Удаляет мёртвых, о которых никто не помнит, и подрезает архив. */
export function pruneWorld(w: World): void {
  const referenced = new Set<number>();
  for (const p of w.people.values()) {
    if (!p.alive) continue;
    for (const r of p.rels) referenced.add(r.with);
    for (const c of p.children) referenced.add(c);
    if (p.mother != null) referenced.add(p.mother);
    if (p.father != null) referenced.add(p.father);
  }
  for (const f of w.families.values()) {
    f.members = f.members.filter((id) => {
      const p = w.people.get(id);
      return !!p && (p.alive || id === f.founder);
    });
    for (const id of f.members) referenced.add(id);
  }
  for (const a of w.artifacts.values()) if (a.owner != null) referenced.add(a.owner);
  for (const [id, p] of w.people) {
    if (p.alive) continue;
    p.rels = [];
    p.memories = p.memories.slice(-3);
    if (p.died != null && w.year - p.died > 120 && !referenced.has(id)) w.people.delete(id);
  }
  if (w.history.length > 1800) {
    w.history = w.history.filter((e, i) => e.importance >= 6 || i > w.history.length - 900);
  }
}

export function populationOf(w: World): number {
  let n = 0;
  for (const p of w.people.values()) if (p.alive) n++;
  return n;
}
