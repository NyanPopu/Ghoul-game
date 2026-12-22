// ─── Типы мира ────────────────────────────────────────────────────────────
export type Gender = 'm' | 'f';
export type SpeciesId = 'human' | 'vampire' | 'werewolf' | 'witch' | 'banshee' | 'fae' | 'demon' | 'hybrid' | 'synth';
export type Orientation = 'hetero' | 'homo' | 'bi';
export type Rank = 0 | 1 | 2 | 3 | 4 | 5;

export interface Species {
  id: SpeciesId;
  name: string;
  plural: string;
  lifespan: [number, number];
  magic: number;
  strength: number;
  aggression: number;
  rarity: number;
  desc: string;
  weakness: string;
}

export interface Stats {
  health: number;
  happiness: number;
  intelligence: number;
  charisma: number;
  looks: number;
  magic: number;
  sanity: number;
}

export interface Reputation {
  public: number; // известность
  human: number; // среди людей
  supernatural: number; // среди существ
  political: number; // политическое влияние
  family: number; // семейная репутация
  criminal: number; // криминальная известность
  academic: number; // академическая репутация
}

export interface Education {
  institutionId: string;
  stage: 'school' | 'college' | 'university' | 'academy' | 'military' | 'institute';
  startYear: number;
  endYear: number;
  grades: number[];
  graduated: boolean;
  degree?: string;
  major?: string;
}

export interface Relationship {
  with: number;
  type: 'friend' | 'rival' | 'enemy' | 'lover' | 'spouse' | 'ex' | 'parent' | 'child' | 'sibling' | 'relative';
  sympathy: number; // -100..100
  trust: number; // 0..100
  romance: number; // 0..100
  since: number;
  married?: boolean;
}

export interface Person {
  id: number;
  name: string;
  surname: string;
  gender: Gender;
  born: number;
  died: number | null;
  causeOfDeath: string | null;
  species: SpeciesId;
  hybridOf: [SpeciesId, SpeciesId] | null;
  mother: number | null;
  father: number | null;
  children: number[];
  familyId: number | null;
  traits: string[];
  gifts: string[];
  temperament: string;
  fears: string[];
  desires: string[];
  values: string[];
  ambition: string;
  orientation: Orientation;
  stats: Stats;
  rep: Reputation;
  money: number;
  titles: string[];
  artifacts: number[];
  orgs: { orgId: number; rank: Rank; joined: number }[];
  education: Education | null;
  job: string | null;
  careerLevel: number;
  bank: number;
  employer: number | null; // org id
  location: string;
  alive: boolean;
  memories: string[];
  isPlayer: boolean;
  adopted: boolean;
  rels: Relationship[];
  ventures: string[];
  pregnant?: number; // год родов
  lastBirth?: number;
}

export interface Family {
  id: number;
  name: string;
  motto: string;
  crest: string; // svg path data seed
  founded: number;
  founder: number;
  members: number[];
  reputation: number;
  wealth: number;
  allies: number[];
  enemies: number[];
  estates: string[];
  secrets: string[];
  titles: string[];
  influence: number;
}

export interface Org {
  id: number;
  name: string;
  type: string;
  ideology: string;
  founded: number;
  leader: number | null;
  members: { person: number; rank: Rank }[];
  power: number;
  territory: string;
  treasury: number;
  allies: number[];
  enemies: number[];
  secrets: string[];
  history: string[];
}

export type Gov = 'Монархия' | 'Совет старейшин' | 'Клановое правление' | 'Выборное руководство' | 'Теократия' | 'Военная власть' | 'Независимая коммуна';

export interface Settlement {
  id: string;
  name: string;
  kind: string;
  population: number;
  speciesMix: Record<string, number>;
  government: Gov;
  leader: number | null;
  wealth: number;
  danger: number;
  founded: number;
  hidden: boolean;
  history: string[];
  destroyed?: number;
}

export type ArtifactKind = 'Реликвия' | 'Украшение' | 'Оружие' | 'Книга' | 'Печать' | 'Источник' | 'Технология' | 'Реликвия цивилизации';
export type Rarity = 'Обычный' | 'Редкий' | 'Очень редкий' | 'Легендарный' | 'Мифический';

export interface Artifact {
  id: number;
  name: string;
  kind: ArtifactKind;
  rarity: Rarity;
  origin: string;
  year: number;
  effect: string;
  curse: string | null;
  owner: number | null;
  history: { year: number; owner: number | null; note: string }[];
}

export interface Case {
  id: number;
  title: string;
  desc: string;
  clues: string[];
  found: number;
  solved: boolean;
  reward: number;
  year: number;
}

export interface War {
  id: number;
  name: string;
  start: number;
  end: number | null;
  sides: number[][]; // org ids
  casualties: number;
  cause: string;
  winner: number | null;
}

export interface HistoryEvent {
  id: number;
  year: number;
  era: string;
  type: string;
  title: string;
  text: string;
  importance: number; // 1..10
  people: number[];
  families: number[];
  orgs: number[];
}

export interface Legend {
  id: number;
  year: number;
  title: string;
  text: string;
  distortion: number; // 0..100 — насколько искажена со временем
  subject: number | null;
  region: string;
}

export interface Era {
  name: string;
  from: number;
  tech: number;
  desc: string;
}

export interface World {
  id: string;
  name: string;
  seed: number;
  year: number;
  tech: number;
  eraIndex: number;
  people: Map<number, Person>;
  families: Map<number, Family>;
  orgs: Map<number, Org>;
  settlements: Map<string, Settlement>;
  artifacts: Map<number, Artifact>;
  wars: War[];
  cases: Case[];
  history: HistoryEvent[];
  legends: Legend[];
  playerId: number | null;
  nextId: number;
  log: string[];
  flags: Record<string, boolean>;
  wills: Record<string, number>;
  colony: number;
  playerDead: boolean;
  ending: string | null;
  lastHeir: number | null;
  stats: { births: number; deaths: number; wars: number; legends: number };
}
