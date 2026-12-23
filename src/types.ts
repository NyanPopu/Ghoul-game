// ─── Модели данных мира «Иная жизнь: мир чудовищ» ──────────────────────────

export type Gender = 'm' | 'f';

export type RaceId =
  | 'human'
  | 'vampire'
  | 'werewolf'
  | 'banshee'
  | 'wendigo'
  | 'demon'
  | 'witch'
  | 'siren'
  | 'dragon'
  | 'lich'
  | 'kitsune'
  | 'arachne'
  | 'fallen'
  | 'ghost'
  | 'fairy'
  | 'hybrid';

export type StatKey =
  | 'health'
  | 'intelligence'
  | 'strength'
  | 'agility'
  | 'endurance'
  | 'magic'
  | 'beauty'
  | 'humanity'
  | 'cruelty'
  | 'selfControl'
  | 'stability'
  | 'reputation'
  | 'suspicion'
  | 'influence'
  | 'level'
  | 'xp';

export interface Stats {
  health: number;
  intelligence: number;
  strength: number;
  agility: number;
  endurance: number;
  magic: number;
  beauty: number;
  humanity: number;
  cruelty: number;
  selfControl: number;
  stability: number;
  reputation: number;
  suspicion: number;
  influence: number;
  level: number;
  xp: number;
}

export type StatName = Exclude<StatKey, 'level' | 'xp'>;

export interface Needs {
  hunger: number;
  energy: number;
  mood: number;
}

export type RelType =
  | 'stranger'
  | 'acquaintance'
  | 'crush'
  | 'friend'
  | 'bestfriend'
  | 'rival'
  | 'enemy'
  | 'lover'
  | 'partner'
  | 'spouse'
  | 'ex'
  | 'relative'
  | 'mentor'
  | 'student'
  | 'ally'
  | 'faction';

export type Knowledge = 'personal' | 'stories' | 'documents' | 'legend' | 'none';

export interface Relation {
  with: number;
  type: RelType;
  trust: number;
  affection: number;
  respect: number;
  jealousy: number;
  grudge: number;
  fear: number;
  loyalty: number;
  attraction: number;
  since: number;
  knowledge: Knowledge;
  met: boolean;
}

export interface BioEntry {
  year: number;
  text: string;
}

export interface PetHome {
  id: string;
  /** Год, когда питомец оказался у персонажа (0 — неизвестно, старые сейвы). */
  born: number;
}

export interface LifeGoal {
  id: string;
  kind: string;
  icon: string;
  text: string;
  target: number;
  prog: number;
  done: boolean;
  reward: number;
}

export interface Person {
  id: number;
  name: string;
  surname: string;
  gender: Gender;
  born: number;
  died: number | null;
  deathCause: string | null;
  race: RaceId;
  secondRace: RaceId | null;
  parents: number[];
  children: number[];
  spouseIds: number[];
  exIds: number[];
  orientation: 'hetero' | 'homo' | 'bi';
  stats: Stats;
  gauges: Record<string, number>;
  needs: Needs;
  traits: string[];
  abilities: string[];
  rank: number;
  job: string | null;
  careerLevel: number;
  money: number;
  bank: number;
  artifacts: number[];
  properties: string[];
  pets: PetHome[];
  factionId: number | null;
  factionRank: number;
  location: string;
  origin: string;
  bio: BioEntry[];
  memories: string[];
  goals: LifeGoal[];
  /** Своё дело: id + уровень вложений (0..10). */
  biz?: { id: string; level: number };
  /** Долг по кредиту (растёт ~10%/год). */
  debt?: number;
  secrets: string[];
  illnesses: { id: string; sev: number }[];
  visited: string[];
  jailedUntil: number | null;
  rels: Relation[];
  isPlayer: boolean;
  school: string | null;
  education: string | null;
  pregnantBy: number | null;
  rep: RepAxes;
  fears: string[];
  desires: string[];
  ghostOf: number | null;
  creator: number | null;
  packId: number | null;
  covenant: string | null;
  lastActiveYear: number;
}

export interface RepAxes {
  people: number;      // отношение простых людей
  creatures: number;   // уважение сверхъестественных
  politics: number;    // вес в фракциях и дворах
  family: number;      // авторитет в роду
  criminal: number;    // криминальный авторитет
  academic: number;    // академическая репутация
}

export interface Dynasty {
  name: string;
  founded: number;
  crest: string;
  motto: string;
  peakWealth: number;
  members: number;
  alive: number;
  bestRank: number;
}

export interface Legend {
  id: number;
  year: number;
  title: string;
  text: string;
  distortion: number; // 0–100, растёт с годами
  region: string;
  used: boolean;
}

export interface Property {
  id: string;
  name: string;
  region: string;
  price: number;
  income: number;
  kind: 'house' | 'flat' | 'estate' | 'lair' | 'tower' | 'lab' | 'shrine' | 'vehicle' | 'collection';
  desc?: string;
  icon?: string;
  /** индекс эпохи, начиная с которой товар в продаже */
  eraFrom?: number;
  /** индекс эпохи, до которой товар в продаже (включительно) */
  eraTo?: number;
  effect?: { stat: string; per: number; label: string };
}

export interface Region {
  id: string;
  name: string;
  desc: string;
  danger: number;
  population: number;
  wealth: number;
  factionKey: string | null;
  secrets: string[];
  knownSecrets: string[];
  properties: Property[];
  history: string[];
}

export interface Faction {
  id: number;
  key: string;
  name: string;
  type: string;
  ideology: string;
  leaderId: number | null;
  members: number[];
  power: number;
  rep: number;
  founded: number;
  history: string[];
  ranks: string[];
  atWarWith: number[];
}

export interface Artifact {
  id: number;
  name: string;
  kind: string;
  power: number;
  origin: string;
  ownerId: number | null;
  region: string | null;
  history: { year: number; text: string }[];
}

export interface HistoryEvent {
  year: number;
  type: string;
  title: string;
  text: string;
  people: number[];
}

export interface OptionNeeds {
  trait?: string;
  stat?: string;
  min?: number;
  rep?: keyof RepAxes;
  repMin?: number;
  /** Требуемый уровень энергии (блокируется при вымотанности). */
  energy?: number;
}

export interface EventOption {
  label: string;
  hint?: string;
  needs?: OptionNeeds;
  when?: (w: World, p: Person) => boolean;
  apply: (w: World, rng: RngLike, p: Person) => string[];
}

export interface RngLike {
  chance(p: number): boolean;
  range(a: number, b: number): number;
  pick<T>(arr: readonly T[]): T;
  int(a: number, b: number): number;
}

export interface GameEvent {
  id: string;
  title?: string;
  minAge?: number;
  maxAge?: number;
  race?: RaceId;
  when?: (w: World, p: Person) => boolean;
  text: (w: World, p: Person) => string;
  options: EventOption[];
}

export interface PendingEvent {
  id: string;
  title: string;
  text: string;
  options: { label: string; hint?: string }[];
}

export interface World {
  version: number;
  year: number;
  people: Map<number, Person>;
  playerId: number | null;
  playerDead: boolean;
  pending: PendingEvent | null;
  factions: Map<number, Faction>;
  artifacts: Map<number, Artifact>;
  regions: Region[];
  history: HistoryEvent[];
  log: string[];
  flags: Record<string, boolean | number | string>;
  achievements: Record<string, number>;
  nextId: number;
  seed: number;
  wills: Record<string, number>;
  marriages: number;
  playerChronicle: string[];
  raceMatrix: Record<string, number>;
  dynasties: Record<string, Dynasty>;
  legends: Legend[];
}

export interface SaveSlot {
  key: string;
  name: string;
  year: number;
  savedAt: number;
  playerName: string;
  data: string;
}
