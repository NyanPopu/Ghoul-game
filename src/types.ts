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
  confided?:boolean;
  met: boolean;
}

export interface BioEntry {
  year: number;
  text: string;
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
  threshold?:import('./thresholdStory').Threshold;
  homeOffer?:import('./familyRepair').HomeOffer;
  grantYear?:number;
  housedYear?:number;
  childMove?:{help?:'walk'|'school';year:number;region:string;parent:number};
  transferYear?:number;
  logistics?:{level:number;year:number};
  businessLessonYear?:number;
  businessPupil?:{id:number;shop:number};
  tradeSkill?:{level:number;year:number};
  medicine?:import('./medicine').Medicine;
  mind?:import('./mind').Mind;
  annualFinance?: import('./annualFinance').AnnualFinance;
  everyday?:import('./everyday').EverydayState;
  companions?:import('./companions').Companion[];
  justice?:import('./justice').Case[];
  publicity?:import('./publicity').Publicity;
  life?:import('./life').LifeState;
  ventures?:import('./markets').Venture[];
  employment?:import('./enterprise').Employment;
  certificates?:string[];
  nature?: import('./lineage').Nature;
  widowed?: number[];
  estate?: {total:number;summary:string};
  gift?: {from:number;stat:'strength'|'magic'|'intelligence'|'agility';active:boolean};
  face?:import('./portrait').Face;
  baseStrength?:number;
  appearance?: string;
  birthplace?: string;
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
  assetRecords?: import('./assets').OwnedAsset[];
  pets: string[];
  factionId: number | null;
  factionRank: number;
  location: string;
  origin: string;
  bio: BioEntry[];
  memories: string[];
  goals: LifeGoal[];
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
  seats?: number;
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
  eventOnly?: boolean;
  availableFrom?: number;
  availableTo?: number;
  rarity?: 'ordinary' | 'unusual' | 'rare' | 'legendary';
  effect?: { stat: string; per: number; label: string };
}

export interface Region {
  colony?:import('./colony').Colony;
  benches?:import('./benches').Benches;
  landingKey?:import('./landingKey').LandingKey;
  landing?:import('./landing').Landing;
  mountain?:import('./mountain').Mountain;
  guard?:number;
  claim?:{by:number;year:number};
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
  pledges?:import('./packPledge').Pledge[];
  thirds?:import('./moonCircle').Third[];
  trails?:import('./moonCircle').Trail[];
  circles?:import('./moonCircle').MoonCircle[];
  equinox?:import('./equinox').Equinox;
  ink?:import('./inkCourt').InkCase;
  gateLetters?:import('./inkMargin').GateLetter[];
  gateDays?:import('./inkMargin').GateDay[];
  margins?:import('./inkMargin').Margin[];
  shoal?:import('./shoal').Shoal;
  chart?:import('./tideChart').TideChart;
  allies?:number[];
  treasury?:number;
  decision?:number;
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
  watch?:import('./nightWatch').Watch;
  id: number;
  name: string;
  kind: string;
  power: number;
  origin: string;
  ownerId: number | null;
  region: string | null;
  history: { year: number; text: string; holderId?:number }[];
}

export type LessonPhase='lesson'|'team'|'left'|'inherited'|'memory';
export interface HistoryEvent {
  colony?:{home:string;owner:number;keeper:number;start:number;step:string;heir?:number};
  festivalAt?:string;
  familyNote?:{owner:number;sent:number;step:string};
  bookmark?:{owner:number;target:number;sent:number;step:string};
  testimony?:{owner:number;witness:number;issued:number};
  gateKey?:{court:number;opened:number};
  gateDay?:{court:number;opened:number;home:string};
  margin?:{court:number;opened:number;sides:number[]};
  pledge?:{pack:number;start:number};
  secondVoice?:{seer:number;issued:number};
  thirdTrace?:{pack:number;start:number};
  wolfTrail?:{pack:number;start:number};
  circle?:{pack:number;start:number};
  benchRegion?:string;
  keyRegion?:string;
  landingId?:string;
  equinoxId?:number;
  ink?:{court:number;year:number;broker:number;sides:number[];step:string};
  vein?:{actor:number;source:number;original:number;year:number;step:'print'|'end'};
  lostLine?:{owner:number;volume:number;method:'voice'|'place';listener?:number};
  decoy?:{owner:number;target:number};
  crossing?:{actor:number;from:string;to:string};
  shoal?:{court:number;finder:number;reader:number;opened:number;step:string};
  tide?:{court:number;step:string;personId?:number};
  frost?:{start:number;region:string;step:string;stored?:number};
  sealId?:number;
  vision?:{issued:number;region:string;sides?:number[]};
  echo?:{seal:number;imprint:number;faction:number};
  hearing?:{faction:number;opened:number;owner:number};
  lesson?:{shop:number;year:number;phase:LessonPhase;origin?:{id:number;year:number;transfer:number}};
  petAid?: {pet:number; kind:string; service:'vet'|'food'; cost:number; automatic:boolean};
  repairAid?: {asset:number; cost:number; before:number; after:number};
  year: number;
  type: string;
  title: string;
  text: string;
  people: number[];
}

export interface OptionNeeds {
  money?: number;
  trait?: string;
  stat?: string;
  min?: number;
  rep?: keyof RepAxes;
  repMin?: number;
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
