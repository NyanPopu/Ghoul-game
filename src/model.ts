import {passSilk} from './silk';
import {nature,inherit} from './lineage';
import { relatives } from './family';
// ─── Модель мира: создание мира, персонажей, семей ──────────────────────────
import { wingBalance, clamp, makeRng, type Rng } from './core';
import { ARTIFACT_CATALOG, DESIRES, FACTION_DEFS, FEARS, PROPERTY_CATALOG, REGIONS, TRAIT_KEYS } from './data';
import {generate} from './portrait';
import { RACES, RACE_LIST, RACE_START, type RaceDef } from './races';
import { makeFullName } from './names';
import type { Faction, Gender, Person, Property, RaceId, Region, Stats, World } from './types';

export type { Person, World, Faction, Region, Property } from './types';

export const WORLD_VERSION = 11;
export const START_YEAR = 1200;
export const HUMAN_LIFESPAN = [62, 92] as const;
export const IMMORTAL_MAX_AGE = 900;

export function worldRng(w: World): Rng {
  return makeRng((w.seed + w.year * 2654435761 + w.people.size * 97) >>> 0);
}

export function emptyStats(): Stats {
  return {
    health: 70, intelligence: 30, strength: 30, agility: 30, endurance: 35,
    magic: 0, beauty: 45, humanity: 70, cruelty: 10, selfControl: 50,
    stability: 60, reputation: 20, suspicion: 10, influence: 5, level: 1, xp: 0,
  };
}

export function makeWorld(seed: number): World {
  const rng = makeRng(seed);
  const regions: Region[] = REGIONS.map((r) => ({
    id: r.id,
    name: r.name,
    desc: r.desc,
    danger: r.danger,
    population: rng.range(80, 900),
    wealth: r.wealth,
    factionKey: r.factionKey,
    secrets: [...r.secrets],
    knownSecrets: [],
    properties: (PROPERTY_CATALOG[r.id] ?? []).map((p) => ({ ...p })),
    history: [],
  }));

  const w: World = {
    version: WORLD_VERSION,
    year: START_YEAR,
    people: new Map(),
    playerId: null,
    playerDead: false,
    pending: null,
    factions: new Map(),
    artifacts: new Map(),
    regions,
    history: [],
    log: [],
    flags: {worldStart: START_YEAR},
    achievements: {},
    nextId: 1,
    seed,
    wills: {},
    marriages: 0,
    playerChronicle: [],
    raceMatrix: {},
    dynasties: {},
    legends: [],
  };

  FACTION_DEFS.forEach((f, i) => {
    w.factions.set(i + 1, {
      id: i + 1,
      key: f.key,
      name: f.name,
      type: f.type,
      ideology: f.ideology,
      leaderId: null,
      members: [],
      power: rng.range(30, 80),
      rep: rng.range(20, 60),
      founded: START_YEAR - rng.range(50, 400),
      history: [],
      ranks: [...f.ranks],
      treasury:2000,allies:[],atWarWith: [],
    });
  });

  // артефакты мира: часть свободна в регионах, часть «спит» без региона
  ARTIFACT_CATALOG.forEach((t, i) => {
    const id = 100000 + i; // отдельный неймспейс: не занимает id персонажей
    w.artifacts.set(id, {
      id,
      name: t.name,
      kind: t.kind,
      power: t.power,
      origin: t.origin,
      ownerId: null,
      region: i % 2 === 0 ? rng.pick(regions).id : null,
      history: [],
    });
  });

  return w;
}

/** Перерождение: новый персонаж — наследник памяти прошлой жизни. */
export function rebirth(w: World, rng: Rng, old: Person): Person {
  old.isPlayer = false;
  const gender: Gender = rng.chance(0.5) ? 'm' : 'f';
  const baby = makePerson(w, rng, {
    race: old.race, gender, region: old.location, surname: old.surname,
    born: w.year, isPlayer: true,
  });
  const mem = Math.min(12, Math.floor(old.stats.level / 3) + Math.floor(Object.keys(w.achievements).length / 2));
  if(old.race==='hybrid'){
    nature(baby).origins=[...nature(old).origins];baby.secondRace=nature(old).origins[1];
  }
  baby.stats.intelligence = clamp(baby.stats.intelligence + mem);
  baby.stats.magic = clamp(baby.stats.magic + Math.round(mem / 2));
  baby.secrets.push('память прошлой жизни');
  w.playerId = baby.id;
  w.playerDead = false;
  w.flags['reborn'] = ((w.flags['reborn'] as number) ?? 0) + 1;
  return baby;
}

/** Оценка жизни 0–100: деньги, достижения, семья, репутация, статус, долголетие. */
export function lifeScore(w: World, p: Person): { score: number; label: string } {
  const ach = Object.keys(w.achievements).length;
  const age = w.year - p.born;
  const raceStages = RACES[p.race].stages.length;
  let score = 0;
  score += Math.min(20, Math.floor((p.estate?.total ?? p.money+p.bank) / 10000));
  score += Math.min(20, ach * 3);
  score += Math.min(12, p.children.length * 3);
  score += Math.min(15, Math.floor(p.stats.reputation / 7));
  score += Math.min(10, Math.floor(p.stats.influence / 10));
  score += Math.min(10, Math.floor((p.rank / Math.max(1, raceStages - 1)) * 10));
  score += Math.min(8, Math.floor(age / 20));
  score += Math.min(5, p.factionRank);
  score = Math.max(0, Math.min(100, score));
  let label = 'Жил(а) незаметно';
  if (score >= 90) label = 'Легенда эпохи';
  else if (score >= 75) label = 'Великая фигура';
  else if (score >= 55) label = 'Заметный след';
  else if (score >= 35) label = 'Обычная судьба';
  else if (score >= 15) label = 'Тихий путь';
  return { score, label };
}

/** Известность для рейтинга мира. */
export function fameOf(p: Person): number {
  return Math.round(p.stats.reputation + p.stats.influence + p.stats.level * 2 + p.stats.xp / 50 + (p.publicity?.fame??0));
}

export interface PersonOpts {
  race: RaceId;
  gender: Gender;
  born?: number;
  region?: string;
  surname?: string;
  name?: string;
  isPlayer?: boolean;
  parents?: number[];
  origin?: string;
  secondRace?: RaceId | null;
}

export function makePerson(w: World, rng: Rng, opts: PersonOpts): Person {
  const raceDef: RaceDef = RACES[opts.race];
  const gender = opts.gender;
  const full = makeFullName(rng, gender, opts.isPlayer?opts.race:'human');
  const stats = emptyStats();
  for (const [k, v] of Object.entries(raceDef.startStats)) {
    (stats as unknown as Record<string, number>)[k] = clamp(v as number + rng.range(-5, 5), 1, 100);
  }
  if (opts.race === 'human') stats.magic = 0;

  const gauges: Record<string, number> = {};
  for (const [k, v] of Object.entries(raceDef.gaugeStart)) {
    gauges[k] = clamp(v + rng.range(-8, 8), 0, 100);
  }

  const traits: string[] = [];
  const traitPool = [...TRAIT_KEYS];
  const traitCount = rng.range(2, 4);
  for (let i = 0; i < traitCount && traitPool.length; i++) {
    traits.push(traitPool.splice(rng.range(0, traitPool.length - 1), 1)[0]);
  }

  const region = opts.region ?? REGIONS[rng.range(0, REGIONS.length - 1)].id;
  const p: Person = {
    id: w.nextId++,
    name: opts.name ?? full.name,
    surname: opts.surname ?? full.surname,
    gender,
    born: opts.born ?? w.year,
    died: null,
    deathCause: null,
    race: opts.race,
    secondRace: opts.secondRace ?? null,
    parents: opts.parents ?? [],
    children: [],
    spouseIds: [],
    exIds: [],
    orientation: rng.chance(0.12) ? (gender === 'm' ? 'homo' : 'homo') : rng.chance(0.08) ? 'bi' : 'hetero',
    stats,
    gauges,
    needs: { hunger: rng.range(10, 40), energy: rng.range(60, 100), mood: rng.range(50, 90) },
    traits,
    birthplace: region,
    abilities: opts.race === 'hybrid' ? [] : raceDef.abilities.filter(a => a.unlockLevel === 0).map(a => a.id),
    rank: 0,
    job: null,
    careerLevel: 0,
    money: opts.isPlayer ? 5000 : rng.range(0, 3000),
    bank: 0,
    artifacts: [],
    properties: [],
    pets: [],
    factionId: null,
    factionRank: 0,
    location: region,
    origin: opts.origin ?? (opts.parents?.length ? 'род' : 'неизвестно'),
    bio: [],
    memories: [],
    goals: [],
    secrets: [],
    illnesses: [],
    visited: [opts.region ?? 'oldtown'],
    jailedUntil: null,
    rels: [],
    isPlayer: !!opts.isPlayer,
    school: null,
    education: null,
    pregnantBy: null,
    rep: {
      people: rng.range(15, 45), creatures: rng.range(10, 40),
      politics: rng.range(5, 30), family: rng.range(20, 50),
      criminal: rng.range(0, 20), academic: rng.range(5, 35),
    },
    fears: [rng.pick(FEARS), rng.pick(FEARS)].filter((f, i, arr) => arr.indexOf(f) === i),
    desires: [rng.pick(DESIRES), rng.pick(DESIRES)].filter((d, i, arr) => arr.indexOf(d) === i),
    ghostOf: null,
    creator: null,
    packId: null,
    covenant: null,
    lastActiveYear: w.year,
  };

  if (opts.isPlayer) {
    p.bio.push({ year: p.born, text: `${p.name} ${p.surname} ${gender === 'f' ? 'родилась' : 'родился'} в регионе ${regionNameOf(w, region)} (${raceDef.name}).` });
  }

  p.face=generate(w.seed+'/'+p.id);p.baseStrength=p.stats.strength;
  if(p.race==='fallen')p.gauges.balance=wingBalance(p.gauges);
  if(p.race==='kitsune')p.gauges.tails=1;
  if(p.race==='demon')p.gauges.pact=0;
  if(p.race!=='human')nature(p);
  w.people.set(p.id, p);
  return p;
}

export function regionNameOf(w: World, id: string): string {
  return w.regions.find((r) => r.id === id)?.name ?? id;
}

export function ageOf(w: World, p: Person): number {
  return Math.max(0, (p.died ?? w.year) - p.born);
}

export function personAlive(w: World, id: number | null): Person | null {
  if (id == null) return null;
  const p = w.people.get(id);
  if (!p || p.died != null) return null;
  return p;
}

export function getRel(p: Person, id: number) {
  return p.rels.find((r) => r.with === id) ?? null;
}

export function ensureRel(a: Person, b: Person, year: number): { a: NonNullable<ReturnType<typeof getRel>>; b: NonNullable<ReturnType<typeof getRel>> } {
  let ra = a.rels.find((r) => r.with === b.id);
  if (!ra) {
    ra = { with: b.id, type: 'stranger', trust: 10, affection: 0, respect: 0, jealousy: 0, grudge: 0, fear: 0, loyalty: 0, attraction: 0, since: year, knowledge: 'none', met: false };
    a.rels.push(ra);
  }
  let rb = b.rels.find((r) => r.with === a.id);
  if (!rb) {
    rb = { with: a.id, type: 'stranger', trust: 10, affection: 0, respect: 0, jealousy: 0, grudge: 0, fear: 0, loyalty: 0, attraction: 0, since: year, knowledge: 'none', met: false };
    b.rels.push(rb);
  }
  return { a: ra, b: rb };
}

export function addRel(p: Person, other: Person, year: number, patch: Partial<{ trust: number; affection: number; respect: number; jealousy: number; grudge: number; fear: number; loyalty: number; attraction: number }>): void {
  const { a } = ensureRel(p, other, year);
  a.trust = clamp(a.trust + (patch.trust ?? 0));
  a.affection = clamp(a.affection + (patch.affection ?? 0));
  a.respect = clamp(a.respect + (patch.respect ?? 0));
  a.jealousy = clamp(a.jealousy + (patch.jealousy ?? 0));
  a.grudge = clamp(a.grudge + (patch.grudge ?? 0));
  a.attraction = clamp(a.attraction + (patch.attraction ?? 0));
  a.fear = clamp(a.fear + (patch.fear ?? 0));
  a.loyalty = clamp(a.loyalty + (patch.loyalty ?? 0));
  a.met = true;
  if (a.knowledge === 'none') a.knowledge = 'personal';
}

/** Лимит: нельзя встретиться с тем, кто умер до рождения. */
export function canMeet(w: World, a: Person, b: Person): boolean {
  if (a.died != null && b.born > a.died) return false;
  if (b.died != null && a.born > b.died) return false;
  return true;
}

/** Точное родство: как b связан с a («Элизабет — твоя троюродная племянница»). */
export function relationLabel(w: World, a: Person, b: Person): string {
  return relatives(w,a).get(b.id)?.label ?? 'нет родства';
}

export function lifespanOf(rng: Rng, race: RaceId, bonus = 0): number {
  if (race === 'human') return rng.range(HUMAN_LIFESPAN[0], HUMAN_LIFESPAN[1]) + bonus;
  if (race === 'ghost') return IMMORTAL_MAX_AGE;
  // сверхъестественные: очень долго, но не вечно
  return rng.range(260, 780) + bonus;
}

export function spawnChild(w: World, rng: Rng, a: Person, b: Person | null, opts: { region?: string; forceRace?: RaceId; born?: number } = {}): Person {
  const gender: Gender = rng.chance(0.5) ? 'm' : 'f';
  const bornYear = opts.born ?? w.year;
  if (bornYear>w.year || a===b || [a,b].some(x=>x && (bornYear-x.born<16 || (x.died!=null && x.died<bornYear))))
    throw new Error('Годы жизни родителей не допускают такое рождение');
  let race: RaceId;
  if (opts.forceRace) race = opts.forceRace;
  else if(a.race==='hybrid'||b?.race==='hybrid'){
    const pool=[...new Set([...nature(a).origins,...(b?nature(b).origins:[])])];
    race=pool.length>1&&rng.chance(.52)?'hybrid':rng.pick(pool);
  }
  else if (b && a.race !== b.race) race = rng.chance(0.45) ? 'hybrid' : rng.chance(0.5) ? a.race : b.race;
  else race = a.race;

  const child = makePerson(w, rng, {
    race,
    gender,
    born: bornYear,
    region: opts.region ?? a.location,
    surname: a.surname,
    parents: b ? [a.id, b.id] : [a.id],
    origin: 'семья',
    secondRace: race === 'hybrid' && b && a.race !== b.race ? (rng.chance(0.5) ? a.race : b.race) : null,
  });

  // генетика: стартовые статы от родителей ± разброс
  const mix = (k: keyof Stats) => Math.round(((a.stats[k] as number) + (b ? (b.stats[k] as number) : (a.stats[k] as number))) / 2 + rng.range(-12, 12));
  child.stats.strength = clamp(mix('strength'), 5, 100);
  child.baseStrength=child.stats.strength;
  if(a.face&&b?.face&&child.face){
    child.face.eyes=child.id%2?a.face.eyes:b.face.eyes;
    child.face.hair=child.id%3?a.face.hair:b.face.hair;
    child.face.skin=Math.round((a.face.skin+b.face.skin)/2);
  }
  child.stats.intelligence = clamp(mix('intelligence'), 5, 100);
  child.stats.beauty = clamp(mix('beauty'), 5, 100);
  child.stats.health = clamp(rng.range(65, 95), 1, 100);
  child.stats.magic = clamp(Math.round((a.stats.magic + (b ? b.stats.magic : a.stats.magic)) / 2 + rng.range(-15, 15)), 0, 100);
  if (race === 'human') child.stats.magic = 0;

  a.children.push(child.id);
  if (b) b.children.push(child.id);
  if (b && a.race !== b.race) {
    const key = [a.race, b.race].sort().join('|');
    w.raceMatrix[key] = Math.min(100, (w.raceMatrix[key] ?? 0) + 3);
  }

  // наследство: черты характера и страхи родителей (с шансом)
  if (rng.chance(0.45)) {
    const pool = [...a.traits, ...(b?.traits ?? [])];
    const t = pool.length ? rng.pick(pool) : null;
    if (t && !child.traits.includes(t)) child.traits.push(t);
  }
  if (rng.chance(0.35)) {
    const fearPool = [...a.fears, ...(b?.fears ?? [])];
    const f = fearPool.length ? rng.pick(fearPool) : null;
    if (f && !child.fears.includes(f)) child.fears.push(f);
  }

  addRel(child, a, w.year, { affection: 40, trust: 35, loyalty: 30 });
  child.rels[0].knowledge = 'personal';
  if (b) {
    addRel(child, b, w.year, { affection: 40, trust: 35, loyalty: 30 });
  }
  addRel(a, child, w.year, { affection: 50, loyalty: 40 });
  if (b) addRel(b, child, w.year, { affection: 50, loyalty: 40 });

  // наследование черт
  const pool = [...a.traits, ...(b ? b.traits : [])];
  for (let i = 0; i < 2 && pool.length; i++) {
    const t = rng.pick(pool);
    if (!child.traits.includes(t) && rng.chance(0.6)) child.traits.push(t);
  }

  const ancestors = [...new Set([a,b].flatMap(x=>x && x.origin!=='приёмная семья'?x.parents:[]))]
    .map(id=>w.people.get(id)).filter((x):x is Person=>!!x);
  if (ancestors.length && rng.chance(.4)) {
    const ancestor=rng.pick(ancestors);
    const stats=['strength','magic','intelligence','agility'] as const;
    const stat=stats.reduce((best,k)=>ancestor.stats[k]>ancestor.stats[best]?k:best);
    child.gift={from:ancestor.id,stat,active:false};
  }
  child.bio.push({year:bornYear,text:`Место рождения — ${regionNameOf(w,child.location)}.`});
  if(a.race!=='human'||b?.race!=='human'||ancestors.length)inherit(w,child,a,b,rng);
  passSilk(w,child);
  return child;
}

export function pickSpawnableRaces(unlocked: RaceId[]): RaceId[] {
  const base = RACE_START.filter((r) => true);
  const extra = unlocked.filter((r) => !RACE_START.includes(r));
  return [...base, ...extra];
}

export const ALL_RACES = RACE_LIST;
