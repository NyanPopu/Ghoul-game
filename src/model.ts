// ─── Фабрики сущностей и генетика ─────────────────────────────────────────
import { Rng, clamp, mulberry32 } from './core';
import {
  AMBITIONS, ARTIFACTS, CULTURES, DESIRES, FEARS, GIFTS, NAMES, ORG_TEMPLATES, SECRETS, SETTLEMENTS, SPECIES,
  SPECIES_MAP, TEMPERAMENTS, TRAITS, VALUES, MOTTOES, ESTATES, TITLES,
} from './data';
import type { Artifact, Family, Gender, Org, Person, Settlement, SpeciesId, Stats, World } from './types';

const r = (rng: Rng, a: number, b: number) => rng.range(a, b);

export function genName(rng: Rng, culture: string, gender: Gender): { name: string; surname: string } {
  const c = NAMES[culture] || NAMES.russian;
  return { name: rng.pick(c.first[gender]), surname: rng.pick(c.last) };
}

export function randomSpecies(rng: Rng): SpeciesId {
  return rng.pick(SPECIES.filter((s) => s.rarity > 0)).id as SpeciesId;
}

export function speciesOf(id: SpeciesId) {
  return SPECIES_MAP[id] || SPECIES_MAP.human;
}

/** Генетика: вид ребёнка при разных родителях. */
export function inheritSpecies(rng: Rng, mother: SpeciesId, father: SpeciesId): { species: SpeciesId; hybrid: [SpeciesId, SpeciesId] | null } {
  if (mother === father) {
    if (rng.chance(0.03)) return { species: randomSpecies(rng), hybrid: null };
    return { species: mother, hybrid: null };
  }
  const roll = rng.next();
  if (roll < 0.1) return { species: 'hybrid', hybrid: [mother, father] };
  if (roll < 0.55) return { species: mother, hybrid: null };
  return { species: father, hybrid: null };
}

export function inheritStats(rng: Rng, a: Stats, b: Stats, species: SpeciesId): Stats {
  const sp = speciesOf(species);
  const mix = (x: number, y: number, base: number) => clamp(Math.round((x + y) / 2 + rng.range(-8, 8) + base), 1, 100);
  return {
    health: mix(a.health, b.health, 0),
    happiness: mix(a.happiness, b.happiness, 0),
    intelligence: mix(a.intelligence, b.intelligence, 0),
    charisma: mix(a.charisma, b.charisma, 0),
    looks: mix(a.looks, b.looks, 0),
    magic: clamp(Math.round((a.magic + b.magic) / 2 + rng.range(-12, 12) + sp.magic * 35), 1, 100),
    sanity: mix(a.sanity, b.sanity, 0),
  };
}

export function randomStats(rng: Rng, species: SpeciesId): Stats {
  const sp = speciesOf(species);
  return {
    health: r(rng, 55, 95),
    happiness: r(rng, 45, 85),
    intelligence: r(rng, 25, 75),
    charisma: r(rng, 25, 75),
    looks: r(rng, 25, 85),
    magic: clamp(Math.round(r(rng, 5, 45) + sp.magic * 40), 1, 100),
    sanity: r(rng, 55, 95),
  };
}

export function makePerson(world: World, rng: Rng, opts: {
  gender: Gender; born: number; species: SpeciesId; culture?: string; familyId?: number | null;
  mother?: number | null; father?: number | null; surname?: string; stats?: Stats; location?: string;
}): Person {
  const culture = opts.culture || rng.pick(CULTURES);
  const nm = genName(rng, culture, opts.gender);
  const surname = opts.surname ?? nm.surname;
  const sp = speciesOf(opts.species);
  const temperament = rng.pick(TEMPERAMENTS);
  const traits = rng.shuffle(TRAITS).slice(0, rng.range(2, 4));
  const fears = rng.shuffle(FEARS).slice(0, rng.range(1, 2));
  const desires = rng.shuffle(DESIRES).slice(0, rng.range(1, 2));
  const values = rng.shuffle(VALUES).slice(0, rng.range(1, 3));
  const stats = opts.stats || randomStats(rng, opts.species);
  const id = world.nextId++;
  const p: Person = {
    id,
    name: nm.name,
    surname,
    gender: opts.gender,
    born: opts.born,
    died: null,
    causeOfDeath: null,
    species: opts.species,
    hybridOf: opts.species === 'hybrid' ? [rng.pick(SPECIES).id, rng.pick(SPECIES).id] as [SpeciesId, SpeciesId] : null,
    mother: opts.mother ?? null,
    father: opts.father ?? null,
    children: [],
    familyId: opts.familyId ?? null,
    traits,
    gifts: rng.chance(0.12) ? [rng.pick(GIFTS).name] : [],
    temperament,
    fears,
    desires,
    values,
    ambition: rng.pick(AMBITIONS),
    orientation: rng.chance(0.12) ? 'bi' : rng.chance(0.06) ? 'homo' : 'hetero',
    stats,
    rep: {
      public: 0, human: rng.range(10, 40), supernatural: rng.range(10, 40),
      political: 0, family: 0, criminal: 0, academic: 0,
    },
    money: 0,
    titles: [],
    artifacts: [],
    orgs: [],
    education: null,
    job: null,
    careerLevel: 0,
    bank: 0,
    employer: null,
    location: opts.location || rng.pick(SETTLEMENTS).id,
    alive: true,
    memories: [],
    isPlayer: false,
    adopted: false,
    rels: [],
    ventures: [],
  };
  world.people.set(id, p);
  return p;
}

export function makeFamily(world: World, rng: Rng, founder: Person, ancient = false): Family {
  const id = world.nextId++;
  const f: Family = {
    id,
    name: founder.surname,
    motto: rng.pick(MOTTOES),
    crest: crestSvg(rng),
    founded: ancient ? world.year - rng.range(200, 900) : world.year,
    founder: founder.id,
    members: [founder.id],
    reputation: ancient ? rng.range(45, 80) : rng.range(5, 25),
    wealth: ancient ? rng.range(20000, 200000) : rng.range(0, 3000),
    allies: [],
    enemies: [],
    estates: ancient ? rng.shuffle(ESTATES).slice(0, rng.range(1, 3)) : [],
    secrets: ancient ? rng.shuffle(SECRETS).slice(0, rng.range(1, 2)) : [],
    titles: ancient ? [rng.pick(TITLES)] : [],
    influence: ancient ? rng.range(20, 60) : 0,
  };
  world.families.set(id, f);
  founder.familyId = id;
  return f;
}

export function crestSvg(rng: Rng): string {
  const tints = ['#7a1f2b', '#1f3b6e', '#2b4a2f', '#4a2b6e', '#6e4a1f', '#2b5a6e'];
  const t = rng.pick(tints);
  const s = rng.pick(['wolf', 'raven', 'moon', 'rose', 'blade', 'eye']);
  return `${t}|${s}`;
}

export function makeOrg(world: World, rng: Rng, tpl = rng.pick(ORG_TEMPLATES), leader: Person | null): Org {
  const id = world.nextId++;
  const org: Org = {
    id,
    name: tpl.name,
    type: tpl.type,
    ideology: tpl.ideology,
    founded: world.year,
    leader: leader ? leader.id : null,
    members: [],
    power: tpl.power + rng.range(-10, 10),
    territory: tpl.territory,
    treasury: rng.range(5000, 90000),
    allies: [],
    enemies: [],
    secrets: [],
    history: [`${world.year}: основана в ${tpl.territory}.`],
  };
  if (leader) org.members.push({ person: leader.id, rank: 5 });
  world.orgs.set(id, org);
  return org;
}

export function makeSettlement(world: World, rng: Rng, t: (typeof SETTLEMENTS)[number]): Settlement {
  const s: Settlement = {
    id: t.id,
    name: t.name,
    kind: t.kind,
    population: t.population,
    speciesMix: { ...t.species },
    government: t.gov as Settlement['government'],
    leader: null,
    wealth: t.wealth,
    danger: t.danger,
    founded: world.year - rng.range(50, 800),
    hidden: t.hidden,
    history: [],
  };
  world.settlements.set(s.id, s);
  return s;
}

export function makeArtifact(world: World, rng: Rng, t: (typeof ARTIFACTS)[number], year?: number): Artifact {
  const id = world.nextId++;
  const a: Artifact = {
    id,
    name: t.name,
    kind: t.kind,
    rarity: t.rarity,
    origin: t.origin,
    year: year ?? world.year,
    effect: t.effect,
    curse: t.curse,
    owner: null,
    history: [{ year: year ?? world.year, owner: null, note: `Создан в ${t.origin}.` }],
  };
  world.artifacts.set(id, a);
  return a;
}

export function newWorld(seed: number, name: string): World {
  const rng = mulberry32(seed);
  const w: World = {
    id: `w_${seed}_${Math.floor(Math.random() * 1e6)}`,
    name,
    seed,
    year: 0,
    tech: 0,
    eraIndex: 0,
    people: new Map(),
    families: new Map(),
    orgs: new Map(),
    settlements: new Map(),
    artifacts: new Map(),
    wars: [],
    cases: [],
    history: [],
    legends: [],
    playerId: null,
    nextId: 1,
    log: [],
    flags: {},
    wills: {},
    colony: 0,
    playerDead: false,
    ending: null,
    lastHeir: null,
    stats: { births: 0, deaths: 0, wars: 0, legends: 0 },
  };
  for (const t of SETTLEMENTS) makeSettlement(w, rng, t);
  for (const t of ORG_TEMPLATES) makeOrg(w, rng, t, null);
  for (const t of ARTIFACTS) if (rng.chance(0.7)) makeArtifact(w, rng, t, rng.range(-400, 0));
  // древние рода
  for (let i = 0; i < 7; i++) {
    const gender = rng.chance(0.5) ? 'm' : 'f';
    const sp = rng.pick(['vampire', 'fae', 'demon', 'witch', 'human'] as SpeciesId[]);
    const founder = makePerson(w, rng, { gender, born: w.year - rng.range(20, 60), species: sp });
    const fam = makeFamily(w, rng, founder, true);
    fam.influence = rng.range(30, 75);
    for (let k = 0; k < 3; k++) {
      const child = makePerson(w, rng, {
        gender: rng.chance(0.5) ? 'm' : 'f', born: w.year - rng.range(1, 30), species: sp,
        familyId: fam.id, mother: founder.id, surname: founder.surname,
      });
      fam.members.push(child.id);
    }
  }
  // стартовое население
  for (let i = 0; i < 260; i++) {
    const gender = rng.chance(0.5) ? 'm' : 'f';
    const sp = rng.chance(0.72) ? 'human' : randomSpecies(rng);
    const p = makePerson(w, rng, { gender, born: w.year - rng.range(0, 55), species: sp });
    if (rng.chance(0.6)) {
      const f = makeFamily(w, rng, p, false);
      p.familyId = f.id;
    }
  }
  return w;
}
