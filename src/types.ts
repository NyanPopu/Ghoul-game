export type Dir = 0 | 1 | 2 | 3; // 0 down, 1 left, 2 right, 3 up

export const DIRS: Dir[] = [0, 1, 2, 3];
export const DIR_DX = [0, -1, 1, 0];
export const DIR_DY = [1, 0, 0, -1];

export interface Look {
  gender: 'm' | 'f';
  hair: number;
  hairColor: string;
  eyeColor: string;
  outfit: number;
  outfitColor: string;
  accessory: number;
  build: number;
  height: number;
  skin: string;
}

export const HAIR_STYLES = ['Короткая', 'Растрёпанная', 'Боб', 'Хвост', 'Ирокез', 'Длинная', 'Косички', 'Пучок'];
export const HAIR_COLORS = ['#141019', '#2c1d16', '#5a3423', '#8a5a2b', '#c99a4b', '#b8b8c8', '#d94b6a', '#4b7bd9', '#5a3b8a', '#e8e0d0'];
export const EYE_COLORS = ['#3a2a22', '#6b4a2f', '#2f6b4a', '#2f4b8a', '#7a2f5a', '#b03a3a', '#8a8a8a', '#d0c090'];
export const OUTFITS = ['Худи', 'Куртка', 'Школьная форма', 'Пальто', 'Футболка', 'Кимоно'];
export const OUTFIT_COLORS = ['#2a3a5a', '#5a2a3a', '#2a4a3a', '#3a3a44', '#6a5a3a', '#8a3a2a', '#3a2a5a', '#e8e0d0'];
export const ACCESSORIES = ['Без аксессуара', 'Очки', 'Маска', 'Серьга', 'Шарф', 'Наушники'];
export const BUILDS = ['Худощавое', 'Среднее', 'Крепкое'];

export interface KaguneState {
  type: 'ukaku' | 'koukaku' | 'rinkaku' | 'bikaku' | null;
  awakened: boolean;
  level: number;
  points: number;
  skills: Record<string, number>;
  hunger: number;
  exposed: number;
  mask: boolean;
}

export interface Relation {
  affinity: number;
  trust: number;
  met: boolean;
  notes: string[];
  romance: number;
}

export interface Message {
  from: string;
  text: string;
  time: number;
  read: boolean;
}

export interface Stats {
  strength: number;
  intellect: number;
  charisma: number;
  observation: number;
  combat: number;
  ghoulPower: number;
  repHuman: number;
  repGhoul: number;
  repCCG: number;
  stress: number;
}

export interface PlayerState {
  name: string;
  surname: string;
  age: number;
  look: Look;
  mapId: string;
  x: number;
  y: number;
  dir: Dir;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  mood: number;
  hunger: number;
  stamina: number;
  maxStamina: number;
  money: number;
  moveSpeed: number;
}

export interface GameState {
  version: number;
  createdAt: number;
  player: PlayerState;
  stats: Stats;
  ghoul: KaguneState;
  inventory: Record<string, number>;
  equipment: { outfit: number; weapon: string | null; mask: boolean };
  flags: Record<string, number | boolean | string>;
  relations: Record<string, Relation>;
  quests: Record<string, { status: 'active' | 'done' | 'failed'; stage: number }>;
  time: number;
  day: number;
  job: { id: string; level: number; shifts: number } | null;
  home: 'dorm' | 'apartment' | 'penthouse';
  messages: Message[];
  log: string[];
  ending: string | null;
  chapter: number;
  playedMs: number;
  deaths: number;
  kills: number;
  saveCount: number;
}

export interface Door {
  x: number;
  y: number;
  to: string;
  tx: number;
  ty: number;
  label?: string;
}

export interface Prop {
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
  solid?: boolean;
  layer?: 'ground' | 'over';
  variant?: number;
  text?: string;
  color?: string;
  color2?: string;
  doorX?: number;
  style?: string;
  lit?: boolean;
}

export type Ambient = 'city' | 'indoor' | 'park' | 'sewer' | 'hideout';

export interface GameMap {
  id: string;
  name: string;
  w: number;
  h: number;
  tiles: Uint8Array;
  solid: Uint8Array;
  props: Prop[];
  doors: Door[];
  npcs: { id: string; x: number; y: number }[];
  ambient: Ambient;
  light: number;
  music: string;
  spawn: { x: number; y: number };
  danger?: number;
  outdoor?: boolean;
  base?: string;
}

export interface NpcPlacement {
  id: string;
  x: number;
  y: number;
}

export interface NpcEntity {
  id: string;
  name: string;
  x: number;
  y: number;
  dir: Dir;
  frame: number;
  walkT: number;
  moving: boolean;
  look: Look;
  color: string;
  mapId: string;
  homeX: number;
  homeY: number;
  wanderT: number;
  talkT: number;
  scheduleLabel: string;
  targetX?: number;
  targetY?: number;
}

export interface EnemyEntity {
  id: string;
  kind: string;
  name: string;
  x: number;
  y: number;
  dir: Dir;
  frame: number;
  walkT: number;
  moving: boolean;
  hp: number;
  maxHp: number;
  dmg: number;
  speed: number;
  range: number;
  state: 'idle' | 'chase' | 'windup' | 'attack' | 'hurt' | 'dead';
  stateT: number;
  attackCd: number;
  boss: boolean;
  look: Look;
  color: string;
  hitFlash: number;
  vx: number;
  vy: number;
  mapId: string;
  loot: string[];
  xp: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  kind: 'spark' | 'blood' | 'smoke' | 'ring' | 'shard';
}

export interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  vy: number;
  size: number;
}
