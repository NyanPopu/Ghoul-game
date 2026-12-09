import type {
  Dir,
  Door,
  EnemyEntity,
  FloatText,
  GameMap,
  GameState,
  KaguneState,
  Look,
  NpcEntity,
  Particle,
  PlayerState,
  Prop,
} from './types';
import { Input, AudioEngine, RNG, clamp, dist, gameTimeString, hasSave, loadGame, saveGame, loadOptions, saveOptions, type GameOptions } from './core';
import { DISTRICTS, buildWorld, isSolid, getTile, type World } from './world';
import { tileIndex } from './art';
import { ITEMS, JOBS, NPCS, QUESTS, KAGUNE_TYPES, GHoul_SKILLS, ENDINGS, CHAPTERS, initialKagune, isGhoul, AMBIENT_LINES } from './data';
import type { Dialogue, DlgNode, Effect } from './dialogues';
import { npcDialogue, storyDialogue } from './dialogues';
import type { UI } from './ui';

const MINUTE_SECONDS = 0.85;

export interface EnemyDef {
  kind: string;
  name: string;
  hp: number;
  dmg: number;
  speed: number;
  range: number;
  color: string;
  look: Look;
  boss?: boolean;
  xp: number;
}

export const ENEMY_TYPES: Record<string, EnemyDef> = {
  thug: {
    kind: 'thug',
    name: 'Хулиган',
    hp: 45,
    dmg: 7,
    speed: 52,
    range: 24,
    color: '#8a6a2a',
    look: { gender: 'm', hair: 1, hairColor: '#c99a4b', eyeColor: '#8a8a8a', outfit: 1, outfitColor: '#5a2a3a', accessory: 0, build: 1, height: 1, skin: '#c89060' },
    xp: 8,
  },
  ghoul: {
    kind: 'ghoul',
    name: 'Гул',
    hp: 90,
    dmg: 13,
    speed: 66,
    range: 30,
    color: '#c83a3a',
    look: { gender: 'm', hair: 1, hairColor: '#141019', eyeColor: '#b03a3a', outfit: 0, outfitColor: '#2a1a22', accessory: 2, build: 2, height: 2, skin: '#e0b088' },
    xp: 15,
  },
  investigator: {
    kind: 'investigator',
    name: 'Следователь',
    hp: 130,
    dmg: 17,
    speed: 62,
    range: 32,
    color: '#5a8ad9',
    look: { gender: 'f', hair: 5, hairColor: '#141019', eyeColor: '#2f4b8a', outfit: 3, outfitColor: '#2a3a5a', accessory: 0, build: 1, height: 2, skin: '#e0b088' },
    xp: 22,
  },
  boss: {
    kind: 'boss',
    name: 'Пожиратель',
    hp: 620,
    dmg: 26,
    speed: 56,
    range: 44,
    color: '#ff2038',
    look: { gender: 'm', hair: 4, hairColor: '#8a1020', eyeColor: '#ff2038', outfit: 5, outfitColor: '#2a0a12', accessory: 2, build: 2, height: 3, skin: '#c89060' },
    boss: true,
    xp: 120,
  },
};

export function createInitialState(name: string, surname: string, age: number, look: Look): GameState {
  const st: GameState = {
    version: 1,
    createdAt: Date.now(),
    player: {
      name,
      surname,
      age,
      look,
      mapId: 'home',
      x: 8 * 24 + 12,
      y: 8 * 24 + 12,
      dir: 0,
      hp: 100,
      maxHp: 100,
      energy: 100,
      maxEnergy: 100,
      mood: 70,
      hunger: 80,
      stamina: 100,
      maxStamina: 100,
      money: 3200,
      moveSpeed: 112,
    },
    stats: {
      strength: 1,
      intellect: 1,
      charisma: 1,
      observation: 1,
      combat: 1,
      ghoulPower: 0,
      repHuman: 10,
      repGhoul: 0,
      repCCG: 0,
      stress: 10,
    },
    ghoul: initialKagune(),
    inventory: { coffee: 1, onigiri: 2, bandage: 1 },
    equipment: { outfit: look.outfit, weapon: null, mask: false },
    flags: {},
    relations: {},
    quests: { q_intro: { status: 'active', stage: 0 } },
    time: 8 * 60,
    day: 1,
    job: null,
    home: 'dorm',
    messages: [
      { from: 'Хидео', text: 'Добро пожаловать в Карасу-Сити. Заходи в «Акари» — угощу кофе.', time: 8 * 60, read: false },
    ],
    log: ['День 1. Ты проснулся в своей квартире на Ханами.'],
    ending: null,
    chapter: 0,
    playedMs: 0,
    deaths: 0,
    kills: 0,
    saveCount: 0,
  };
  for (const id of Object.keys(NPCS)) {
    st.relations[id] = { affinity: NPCS[id].affectionBase, trust: 0, met: false, notes: [], romance: 0 };
  }
  return st;
}

export class Game {
  state: GameState;
  world: World;
  maps: Record<string, GameMap>;
  input: Input;
  audio: AudioEngine;
  ui: UI | null = null;
  npcs: NpcEntity[] = [];
  enemies: EnemyEntity[] = [];
  particles: Particle[] = [];
  floats: FloatText[] = [];
  cam = { x: 0, y: 0 };
  timeAcc = 0;
  paused = false;
  dialogue: Dialogue | null = null;
  dialogueIndex = 0;
  dialogueNpc = '';
  shake = 0;
  hitstop = 0;
  attackCd = 0;
  dodgeT = 0;
  dodgeCd = 0;
  attackAnim = 0;
  attacking = 0;
  options: GameOptions = loadOptions();
  invulnT = 0;
  frame = 0;
  walkT = 0;
  moving = false;
  lastStep = 0;
  rain = 0.35;
  rainTarget = 0.35;
  lightning = 0;
  weatherT = 0;
  spawnT = 0;
  autosaveT = 0;
  eventT = 0;
  toastQueue: string[] = [];
  promptText = '';
  promptAction: (() => void) | null = null;
  promptLabel = '';
  private lastMinute = -1;
  private pendingEnding: string | null = null;
  private endingT = 0;
  private pendingStory: string | null = null;
  private storyT = 0;
  private rng = new RNG(777);

  constructor(state: GameState, input: Input, audio: AudioEngine) {
    this.state = state;
    this.input = input;
    this.audio = audio;
    this.world = buildWorld(12345);
    this.maps = this.world.maps;
    if (!this.maps[state.player.mapId]) state.player.mapId = 'home';
    this.syncNpcs(true);
    this.updateCamera(true);
  }

  get player(): PlayerState {
    return this.state.player;
  }
  get map(): GameMap {
    return this.maps[this.player.mapId];
  }
  get hour(): number {
    return Math.floor(((this.state.time % 1440) + 1440) % 1440 / 60);
  }
  get minuteOfDay(): number {
    return Math.floor(((this.state.time % 1440) + 1440) % 1440);
  }
  get isNight(): boolean {
    const h = this.hour;
    return h >= 20 || h < 5;
  }
  get nightFactor(): number {
    const h = this.minuteOfDay / 60;
    if (h >= 21 || h < 4.5) return 1;
    if (h >= 19) return (h - 19) / 2;
    if (h < 6.5) return (6.5 - h) / 2;
    return 0;
  }
  get mapBase(): string {
    return this.map.base || this.map.id;
  }
  get isIndoor(): boolean {
    return this.map.ambient === 'indoor' || this.map.ambient === 'hideout';
  }
  get ghoul(): KaguneState {
    return this.state.ghoul;
  }
  get weaponDmg(): number {
    const w = this.state.equipment.weapon;
    if (w && ITEMS[w]?.weaponDmg) return ITEMS[w].weaponDmg as number;
    return 4;
  }

  attachUI(ui: UI): void {
    this.ui = ui;
  }

  // ---------- NPC ----------
  private scheduleFor(id: string): { map: string; x: number; y: number; label: string } {
    const n = NPCS[id];
    const m = this.minuteOfDay;
    let best = n.schedule[0];
    for (const s of n.schedule) {
      if (s.from <= s.to) {
        if (m >= s.from && m < s.to) {
          best = s;
          break;
        }
      } else if (m >= s.from || m < s.to) {
        best = s;
        break;
      }
    }
    return { map: best.map, x: best.x, y: best.y, label: best.label };
  }

  syncNpcs(force = false): void {
    const mapId = this.player.mapId;
    const seen = new Set<string>();
    for (const id of Object.keys(NPCS)) {
      const sc = this.scheduleFor(id);
      if (sc.map !== mapId) continue;
      const map = this.maps[mapId];
      if (!map) continue;
      const pos = this.findFree(map, sc.x, sc.y);
      seen.add(id);
      let e = this.npcs.find((n) => n.id === id);
      if (!e) {
        e = {
          id,
          name: NPCS[id].name,
          x: pos.x * 24 + 12,
          y: pos.y * 24 + 12,
          dir: 0,
          frame: 0,
          walkT: 0,
          moving: false,
          look: NPCS[id].look,
          color: NPCS[id].color,
          mapId,
          homeX: pos.x * 24 + 12,
          homeY: pos.y * 24 + 12,
          wanderT: this.rng.next() * 3,
          talkT: 0,
          scheduleLabel: sc.label,
        };
        this.npcs.push(e);
      } else if (force || e.mapId !== mapId) {
        e.mapId = mapId;
        e.x = pos.x * 24 + 12;
        e.y = pos.y * 24 + 12;
        e.homeX = e.x;
        e.homeY = e.y;
      }
    }
    // map-local staff
    const local = this.maps[mapId]?.npcs || [];
    for (let i = 0; i < local.length; i++) {
      const ln = local[i];
      const uid = 'loc:' + mapId + ':' + i;
      seen.add(uid);
      const map2 = this.maps[mapId];
      const pos = this.findFree(map2, ln.x, ln.y);
      let e = this.npcs.find((n) => n.id === uid);
      const lr = new RNG(4200 + i * 17 + mapId.length * 31);
      const look: Look = {
        gender: lr.chance(0.5) ? 'm' : 'f',
        hair: lr.int(0, 7),
        hairColor: lr.pick(['#141019', '#2c1d16', '#5a3423', '#c99a4b', '#8a8a9a']),
        eyeColor: lr.pick(['#3a2a22', '#2f4b8a', '#2f6b4a']),
        outfit: lr.int(0, 5),
        outfitColor: lr.pick(['#2a3a5a', '#3a3a44', '#5a2a3a', '#2a4a3a', '#6a5a3a']),
        accessory: lr.int(0, 3),
        build: lr.int(0, 2),
        height: lr.int(0, 3),
        skin: lr.pick(['#f2c8a0', '#e8b48c', '#d9a878', '#c89060']),
      };
      if (!e) {
        this.npcs.push({
          id: uid,
          name: ln.id,
          x: pos.x * 24 + 12,
          y: pos.y * 24 + 12,
          dir: 0,
          frame: 0,
          walkT: lr.next() * 3,
          moving: false,
          look,
          color: '#8a94a8',
          mapId,
          homeX: pos.x * 24 + 12,
          homeY: pos.y * 24 + 12,
          wanderT: 0,
          talkT: 0,
          scheduleLabel: 'Работает',
        });
      } else {
        e.x = pos.x * 24 + 12;
        e.y = pos.y * 24 + 12;
        e.mapId = mapId;
      }
    }
    this.npcs = this.npcs.filter((n) => seen.has(n.id) || (n.id.startsWith('amb') && mapId === 'city'));
    if (mapId === 'city') this.ensureAmbient();
  }

  private ensureAmbient(): void {
    if (this.npcs.some((n) => n.id.startsWith('amb'))) return;
    const r = new RNG(9091);
    const city = this.maps.city;
    const walkTile = tileIndex('sidewalk');
    const spots: [number, number][] = [];
    for (let y = 2; y < city.h - 2; y += 2) {
      for (let x = 2; x < city.w - 2; x += 2) {
        if (getTile(city, x, y) === walkTile && !isSolid(city, x, y)) spots.push([x, y]);
      }
    }
    const skins = ['#f2c8a0', '#e8b48c', '#d9a878', '#c89060', '#8a5a3a', '#f7d6b8'];
    for (let i = 0; i < 16; i++) {
      const [tx, ty] = r.pick(spots);
      const look: Look = {
        gender: r.chance(0.5) ? 'm' : 'f',
        hair: r.int(0, 7),
        hairColor: r.pick(['#141019', '#2c1d16', '#5a3423', '#8a5a2b', '#c99a4b', '#b8b8c8', '#d94b6a', '#4b7bd9']),
        eyeColor: r.pick(['#3a2a22', '#6b4a2f', '#2f6b4a', '#2f4b8a', '#7a2f5a']),
        outfit: r.int(0, 5),
        outfitColor: r.pick(['#2a3a5a', '#5a2a3a', '#2a4a3a', '#3a3a44', '#6a5a3a', '#8a3a2a', '#3a2a5a', '#e8e0d0']),
        accessory: r.int(0, 5),
        build: r.int(0, 2),
        height: r.int(0, 3),
        skin: r.pick(skins),
      };
      const x = tx * 24 + 12;
      const y = ty * 24 + 12;
      this.npcs.push({
        id: 'amb' + i,
        name: 'Прохожий',
        x,
        y,
        dir: 0,
        frame: 0,
        walkT: r.next() * 3,
        moving: false,
        look,
        color: '#9a94a8',
        mapId: 'city',
        homeX: x,
        homeY: y,
        wanderT: r.next() * 4,
        talkT: 0,
        scheduleLabel: 'Гуляет по городу',
      });
    }
  }

  private findFree(map: GameMap, tx: number, ty: number): { x: number; y: number } {
    for (let r = 0; r <= 3; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const x = tx + dx;
          const y = ty + dy;
          if (x <= 0 || y <= 0 || x >= map.w - 1 || y >= map.h - 1) continue;
          if (!isSolid(map, x, y)) return { x, y };
        }
      }
    }
    return { x: tx, y: ty };
  }

  // ---------- LOOP ----------
  update(dt: number): void {
    if (this.paused || this.dialogue) {
      this.updatePrompt();
      return;
    }
    this.frame += dt;
    this.state.playedMs += dt * 1000;
    this.timeAcc += dt;
    while (this.timeAcc >= MINUTE_SECONDS) {
      this.timeAcc -= MINUTE_SECONDS;
      this.tickMinute();
    }
    this.updatePlayer(dt);
    this.updateNpcs(dt);
    this.updateEnemies(dt);
    this.updateParticles(dt);
    this.updateWeather(dt);
    this.updateCamera();
    this.updatePrompt();
    this.checkStory();
    if (this.attackCd > 0) this.attackCd -= dt;
    if (this.dodgeCd > 0) this.dodgeCd -= dt;
    if (this.attackAnim > 0) this.attackAnim -= dt;
    if (this.invulnT > 0) this.invulnT -= dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    if (this.hitstop > 0) this.hitstop -= dt;
    if (this.pendingEnding) {
      this.endingT += dt;
      if (this.endingT > 2.2) {
        const id = this.pendingEnding;
        this.pendingEnding = null;
        this.state.ending = id;
        this.ui?.showEnding(id);
      }
    }
    this.autosaveT += dt;
    if (this.autosaveT > 50 && this.options.autosave) {
      this.autosaveT = 0;
      if (this.state.ending === null) {
        saveGame(this.state);
        this.ui?.toast('Автосохранение');
      }
    }
  }

  private tickMinute(): void {
    const s = this.state;
    s.time += 1;
    const day = Math.floor(s.time / 1440) + 1;
    if (day !== s.day) {
      s.day = day;
      this.onNewDay();
    }
    this.syncNpcs();
    // needs
    const sleeping = false;
    if (!sleeping) {
      s.player.energy = clamp(s.player.energy - 0.16, 0, 100);
      s.player.hunger = clamp(s.player.hunger - (isGhoul(s) ? 0.22 : 0.12), 0, 100);
      if (isGhoul(s)) s.ghoul.hunger = clamp(s.ghoul.hunger - 0.18, 0, 100);
    }
    if (s.player.hunger <= 0) {
      s.player.hp = clamp(s.player.hp - 0.5, 0, s.player.maxHp);
      s.stats.stress = clamp(s.stats.stress + 0.3, 0, 100);
    }
    if (s.player.hunger > 40 && s.player.energy > 20 && s.player.hp < s.player.maxHp) {
      s.player.hp = clamp(s.player.hp + 0.25, 0, s.player.maxHp);
    }
    if (this.isNight && !this.isIndoor) s.stats.stress = clamp(s.stats.stress + 0.12, 0, 100);
    else s.stats.stress = clamp(s.stats.stress - 0.05, 0, 100);
    if (s.player.energy <= 0) {
      s.player.mood = clamp(s.player.mood - 0.3, 0, 100);
    }
    s.player.stamina = clamp(s.player.stamina + 2.2, 0, s.player.maxStamina);
    if (s.player.hunger < 20) s.player.mood = clamp(s.player.mood - 0.1, 0, 100);
    if (s.player.hunger > 70 && s.player.mood < 60) s.player.mood = clamp(s.player.mood + 0.08, 0, 100);
    if (isGhoul(s) && s.ghoul.hunger <= 0) {
      s.player.hp = clamp(s.player.hp - 1.2, 0, s.player.maxHp);
      s.stats.stress = clamp(s.stats.stress + 0.8, 0, 100);
      if (this.rng.chance(0.02)) this.ui?.toast('Голод гуля мучает тебя. Найди RC-клетки.');
    }
    if (s.player.hp <= 0) this.onDeath();
    this.eventT += 1;
    if (this.eventT > 22) {
      this.eventT = 0;
      this.randomEvent();
    }
  }

  private onNewDay(): void {
    const s = this.state;
    if (s.home === 'dorm') {
      s.player.money -= 800;
      this.addLog(`День ${s.day}. Аренда квартиры: −800¥`);
      if (s.player.money < 0) {
        s.player.money = 0;
        this.ui?.toast('Долг по аренде растёт. Хозяин недоволен.');
        s.stats.stress += 10;
      }
    }
    this.ui?.toast(`День ${s.day}. ${this.map.name}`);
    this.checkStory();
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    if (this.hitstop > 0) return;
    let mx = 0;
    let my = 0;
    const v = this.input.moveVector;
    mx = v.x;
    my = v.y;
    const sprint = this.input.is('sprint') && p.energy > 5 && (mx !== 0 || my !== 0);
    const speed = (p.moveSpeed + (sprint ? 55 : 0) + (isGhoul(this.state) ? 12 : 0)) * dt;
    if (this.dodgeT > 0) {
      this.dodgeT -= dt;
      const sp = 330 * dt;
      this.movePlayer(Math.cos(this.dodgeAngle) * sp, Math.sin(this.dodgeAngle) * sp);
      this.moving = true;
      this.walkT += dt * 14;
    } else if (mx !== 0 || my !== 0) {
      this.movePlayer(mx * speed, my * speed);
      if (mx !== 0) p.dir = mx < 0 ? 1 : 2;
      else p.dir = my < 0 ? 3 : 0;
      this.moving = true;
      this.walkT += dt * (sprint ? 14 : 10);
      if (sprint) p.energy = clamp(p.energy - 0.06, 0, 100);
      this.lastStep += dt;
      if (this.lastStep > 0.32) {
        this.lastStep = 0;
        this.audio.sfx('step');
        // дождь: брызги из-под ног
        if (this.rain > 0.2 && this.map.outdoor) {
          this.spawnParticles(p.x, p.y, 2, 'rgba(170,210,235,0.55)', 'spark');
        }
      }
    } else {
      this.moving = false;
      this.walkT += dt * 2;
    }
    // dodge
    if (this.input.hit('dodge') && this.dodgeCd <= 0 && p.stamina > 14) {
      const v2 = this.input.moveVector;
      this.dodgeAngle = v2.x || v2.y ? Math.atan2(v2.y, v2.x) : [Math.PI / 2, Math.PI, 0, -Math.PI / 2][p.dir];
      this.dodgeT = 0.22;
      this.dodgeCd = 0.9;
      this.invulnT = 0.32;
      p.stamina -= 15;
      this.audio.sfx('step');
      this.spawnParticles(p.x, p.y, 6, '#cfd6e0', 'smoke');
    }
    // attack
    if (this.input.hit('attack') && this.attackCd <= 0 && p.stamina > 8) {
      this.doAttack();
    } else if (
      this.options.mouseAttack &&
      this.input.mouse.clicked &&
      !this.dialogue &&
      !this.ui?.panelOpen &&
      this.attackCd <= 0 &&
      p.stamina > 8
    ) {
      const wx = this.input.mouse.x + this.cam.x;
      const wy = this.input.mouse.y + this.cam.y;
      const ang = Math.atan2(wy - (p.y - 14), wx - p.x);
      const cx = Math.cos(ang);
      const cy = Math.sin(ang);
      p.dir = Math.abs(cx) >= Math.abs(cy) ? (cx < 0 ? 1 : 2) : cy < 0 ? 3 : 0;
      this.doAttack();
    }
    // skills
    for (let i = 1; i <= 4; i++) {
      if (this.input.hit('skill' + i)) this.useSkill(i - 1);
    }
    // interact
    if (this.input.hit('interact') && this.promptAction) {
      const a = this.promptAction;
      a();
      return;
    }
    if (this.input.hit('inventory')) this.ui?.togglePanel('inventory');
    if (this.input.hit('phone')) this.ui?.togglePanel('phone');
    if (this.input.hit('journal')) this.ui?.togglePanel('journal');
    if (this.input.hit('map')) this.ui?.togglePanel('map');
    if (this.input.hit('menu')) this.ui?.togglePanel('pause');
    if (this.input.hit('save')) {
      saveGame(this.state);
      this.ui?.toast('Игра сохранена (F5)');
    }
    if (this.input.hit('load')) {
      const l = loadGame();
      if (l) {
        this.applyLoaded(l);
        this.ui?.toast('Игра загружена (F9)');
      }
    }
  }

  dodgeAngle = Math.PI / 2;

  private movePlayer(dx: number, dy: number): void {
    const p = this.player;
    const map = this.map;
    const tryAxis = (nx: number, ny: number): boolean => {
      const hw = 7;
      const hh = 5;
      const x0 = Math.floor((nx - hw) / 24);
      const x1 = Math.floor((nx + hw) / 24);
      const y0 = Math.floor((ny - hh) / 24);
      const y1 = Math.floor((ny + hh) / 24);
      for (let ty = y0; ty <= y1; ty++) {
        for (let tx = x0; tx <= x1; tx++) {
          if (isSolid(map, tx, ty)) return false;
        }
      }
      return true;
    };
    if (tryAxis(p.x + dx, p.y)) p.x += dx;
    if (tryAxis(p.x, p.y + dy)) p.y += dy;
    p.x = clamp(p.x, 8, map.w * 24 - 8);
    p.y = clamp(p.y, 8, map.h * 24 - 8);
  }

  private updateNpcs(dt: number): void {
    for (const n of this.npcs) {
      n.talkT = Math.max(0, n.talkT - dt);
      n.wanderT -= dt;
      if (n.wanderT <= 0) {
        n.wanderT = 2 + this.rng.next() * 4;
        const dx = this.rng.int(-1, 1);
        const dy = this.rng.int(-1, 1);
        if (dx || dy) {
          const tx = Math.round((n.homeX + dx * 24) / 24);
          const ty = Math.round((n.homeY + dy * 24) / 24);
          const map = this.map;
          if (!isSolid(map, tx, ty) && Math.abs(tx * 24 - n.homeX) < 70 && Math.abs(ty * 24 - n.homeY) < 70) {
            n.targetX = tx * 24 + 12;
            n.targetY = ty * 24 + 12;
          }
        }
      }
      if (n.targetX !== undefined) {
        const dx = n.targetX - n.x;
        const dy = (n.targetY ?? n.y) - n.y;
        const d = Math.hypot(dx, dy);
        if (d < 3) {
          n.targetX = undefined;
          n.moving = false;
        } else {
          const sp = 34 * dt;
          n.x += (dx / d) * sp;
          n.y += (dy / d) * sp;
          n.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0;
          n.moving = true;
          n.walkT += dt * 7;
        }
      } else {
        n.moving = false;
        n.walkT += dt * 2;
      }
      n.frame = n.moving ? (Math.floor(n.walkT) % 3) + 1 : 0;
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      e.hitFlash = Math.max(0, e.hitFlash - dt);
      e.stateT += dt;
      e.attackCd = Math.max(0, e.attackCd - dt);
      const d = dist(e.x, e.y, p.x, p.y);
      if (e.state === 'idle') {
        if (d < 260) {
          e.state = 'chase';
          this.audio.sfx('alert');
        }
      } else if (e.state === 'chase') {
        if (d > 420) {
          e.state = 'idle';
        } else if (d < e.range + 6 && e.attackCd <= 0) {
          e.state = 'windup';
          e.stateT = 0;
        } else {
          const sp = e.speed * dt;
          const dx = (p.x - e.x) / d;
          const dy = (p.y - e.y) / d;
          const nx = e.x + dx * sp;
          const ny = e.y + dy * sp;
          if (!this.solidAtPixel(nx, e.y)) e.x = nx;
          if (!this.solidAtPixel(e.x, ny)) e.y = ny;
          e.dir = Math.abs(p.x - e.x) > Math.abs(p.y - e.y) ? (p.x < e.x ? 1 : 2) : p.y < e.y ? 3 : 0;
          e.moving = true;
          e.walkT += dt * 7;
        }
      } else if (e.state === 'windup') {
        if (e.stateT > 0.45) {
          e.state = 'attack';
          e.stateT = 0;
          e.attackCd = 1.4;
          if (dist(e.x, e.y, p.x, p.y) < e.range + 16) {
            this.damagePlayer(e.dmg, e);
          }
        }
      } else if (e.state === 'attack') {
        if (e.stateT > 0.2) {
          e.state = 'chase';
          e.stateT = 0;
        }
      } else if (e.state === 'hurt') {
        if (e.stateT > 0.25) {
          e.state = 'chase';
          e.stateT = 0;
        }
      }
      e.frame = e.moving ? (Math.floor(e.walkT) % 3) + 1 : 0;
    }
    this.enemies = this.enemies.filter((e) => e.state !== 'dead' || e.stateT < 1.2);
    // ambient spawns
    const danger = this.map.danger ?? this.district.danger;
    if ((this.map.outdoor || this.map.ambient === 'sewer') && danger > 0.2 && (this.isNight || this.map.ambient === 'sewer') && this.enemies.length < 2) {
      this.spawnT += dt;
      if (this.spawnT > 14) {
        this.spawnT = 0;
        this.spawnAmbientEnemy();
      }
    }
  }

  private solidAtPixel(x: number, y: number): boolean {
    const map = this.map;
    const tx = Math.floor(x / 24);
    const ty = Math.floor(y / 24);
    return isSolid(map, tx, ty);
  }

  private spawnAmbientEnemy(): void {
    const p = this.player;
    const map = this.map;
    const kinds = ['thug', 'ghoul'];
    const kind = this.rng.pick(kinds);
    for (let i = 0; i < 12; i++) {
      const angle = this.rng.next() * Math.PI * 2;
      const r = 180 + this.rng.next() * 120;
      const x = p.x + Math.cos(angle) * r;
      const y = p.y + Math.sin(angle) * r;
      if (x < 30 || y < 30 || x > map.w * 24 - 30 || y > map.h * 24 - 30) continue;
      if (this.solidAtPixel(x, y)) continue;
      this.spawnEnemy(kind, x, y);
      return;
    }
  }

  spawnEnemy(kind: string, x: number, y: number): EnemyEntity {
    const def = ENEMY_TYPES[kind] || ENEMY_TYPES.ghoul;
    const e: EnemyEntity = {
      id: 'e' + Math.random().toString(36).slice(2),
      kind,
      name: def.name,
      x,
      y,
      dir: 0,
      frame: 0,
      walkT: 0,
      moving: false,
      hp: def.hp,
      maxHp: def.hp,
      dmg: def.dmg,
      speed: def.speed,
      range: def.range,
      state: 'idle',
      stateT: 0,
      attackCd: 0,
      boss: !!def.boss,
      look: def.look,
      color: def.color,
      hitFlash: 0,
      vx: 0,
      vy: 0,
      mapId: this.player.mapId,
      loot: def.boss ? ['rc_cell', 'rc_cell', 'charm'] : this.rng.chance(0.3) ? ['rc_cell'] : [],
      xp: def.xp,
    };
    this.enemies.push(e);
    return e;
  }

  private doAttack(): void {
    const p = this.player;
    const gh = isGhoul(this.state);
    this.attackCd = gh ? 0.42 : 0.5;
    this.attackAnim = 0.22;
    this.attacking = 1;
    if (gh && this.map.outdoor) {
      this.state.ghoul.exposed = clamp(this.state.ghoul.exposed + (this.state.equipment.mask ? 0.6 : 2.2), 0, 100);
      if (this.state.ghoul.exposed > 45 && this.rng.chance(0.02) && this.enemies.length < 3) {
        this.spawnEnemy('investigator', this.player.x + (this.rng.next() - 0.5) * 300, this.player.y + (this.rng.next() - 0.5) * 300);
        this.ui?.toast('Тебя заметили. Следователь идёт по следу.');
      }
    }
    p.stamina = clamp(p.stamina - (gh ? 10 : 7), 0, p.maxStamina);
    this.audio.sfx(gh ? 'kagune' : 'hit');
    const reach = gh ? 46 : 30;
    const dmgBase = gh ? 8 + this.state.stats.ghoulPower * 2.4 + this.state.ghoul.level * 2 : this.weaponDmg + this.state.stats.strength * 1.6 + this.state.stats.combat * 0.8;
    const dirAngle = [Math.PI / 2, Math.PI, 0, -Math.PI / 2][p.dir];
    let hitAny = false;
    for (const e of this.enemies) {
      if (e.state === 'dead') continue;
      const d = dist(p.x, p.y, e.x, e.y);
      if (d > reach + (e.boss ? 20 : 0)) continue;
      const ang = Math.atan2(e.y - p.y, e.x - p.x);
      let diff = Math.abs(ang - dirAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > 1.15 && d > 20) continue;
      this.damageEnemy(e, dmgBase * (this.rng.next() * 0.3 + 0.85), dirAngle);
      hitAny = true;
    }
    if (hitAny) {
      this.hitstop = 0.05;
      this.shake = 4;
    }
    // particles along attack
    const sx = p.x + Math.cos(dirAngle) * reach * 0.7;
    const sy = p.y + Math.sin(dirAngle) * reach * 0.7 - 14;
    this.spawnParticles(sx, sy, gh ? 12 : 6, gh ? '#ff3a5a' : '#e8e0d0', gh ? 'spark' : 'smoke');
  }

  private useSkill(idx: number): void {
    if (!isGhoul(this.state) || !this.state.ghoul.type) return;
    const skills = GHoul_SKILLS[this.state.ghoul.type] || [];
    const sk = skills[idx];
    if (!sk) return;
    const level = this.state.ghoul.skills[idx] || 0;
    if (level <= 0) {
      this.ui?.toast('Навык ещё не открыт. Откройте дерево способностей.');
      return;
    }
    if (this.attackCd > 0) return;
    const cost = sk.cost;
    if (this.state.ghoul.points < 0) return;
    this.attackCd = 1.2;
    this.attackAnim = 0.35;
    this.attacking = 2;
    this.player.stamina = clamp(this.player.stamina - 18, 0, this.player.maxStamina);
    this.audio.sfx('kagune');
    const p = this.player;
    const dirAngle = [Math.PI / 2, Math.PI, 0, -Math.PI / 2][p.dir];
    const type = this.state.ghoul.type;
    if (idx === 0) {
      // main skill
      if (type === 'ukaku') {
        this.projectiles.push({ x: p.x, y: p.y - 14, vx: Math.cos(dirAngle) * 300, vy: Math.sin(dirAngle) * 300, life: 1.2, dmg: 14 + this.state.stats.ghoulPower * 2, color: '#ff4a6a', r: 5 });
        for (let i = -1; i <= 1; i++) {
          const a = dirAngle + i * 0.18;
          this.projectiles.push({ x: p.x, y: p.y - 14, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300, life: 1.2, dmg: 10 + this.state.stats.ghoulPower * 1.5, color: '#ff6a8a', r: 4 });
        }
        this.audio.sfx('shoot');
      } else {
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          if (dist(p.x, p.y, e.x, e.y) < 90) this.damageEnemy(e, 20 + this.state.stats.ghoulPower * 2.5, Math.atan2(e.y - p.y, e.x - p.x));
        }
        this.spawnParticles(p.x, p.y - 16, 18, type === 'koukaku' ? '#d8d8e8' : '#ff3a4a', 'spark');
        this.shake = 6;
      }
    } else if (idx === 1) {
      if (type === 'koukaku') {
        this.shieldT = 3;
        this.ui?.toast('Щит активен: 3 секунды.');
      } else if (type === 'ukaku') {
        this.speedBoostT = 5;
      } else if (type === 'rinkaku') {
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          if (dist(p.x, p.y, e.x, e.y) < 110) this.damageEnemy(e, 24, Math.atan2(e.y - p.y, e.x - p.x));
        }
      } else {
        const nx = p.x + Math.cos(dirAngle) * 70;
        const ny = p.y + Math.sin(dirAngle) * 70;
        if (!this.solidAtPixel(nx, ny)) {
          p.x = nx;
          p.y = ny;
        }
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          if (dist(p.x, p.y, e.x, e.y) < 70) this.damageEnemy(e, 18, dirAngle);
        }
        this.spawnParticles(p.x, p.y, 12, '#ff8a5a', 'spark');
      }
    } else if (idx === 2) {
      if (type === 'rinkaku') {
        this.regenT = 10;
      } else if (type === 'bikaku') {
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          if (dist(p.x, p.y, e.x, e.y) < 120) this.damageEnemy(e, 30, Math.atan2(e.y - p.y, e.x - p.x));
        }
      } else if (type === 'ukaku') {
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          this.projectiles.push({ x: p.x, y: p.y - 14, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, life: 1.1, dmg: 12 + this.state.stats.ghoulPower, color: '#ff5a7a', r: 4 });
        }
      } else {
        this.spawnParticles(p.x, p.y - 16, 24, '#e8e8f0', 'spark');
        for (const e of this.enemies) {
          if (e.state === 'dead') continue;
          if (dist(p.x, p.y, e.x, e.y) < 100) this.damageEnemy(e, 34, Math.atan2(e.y - p.y, e.x - p.x));
        }
      }
    }
  }

  shieldT = 0;
  speedBoostT = 0;
  regenT = 0;
  projectiles: { x: number; y: number; vx: number; vy: number; life: number; dmg: number; color: string; r: number }[] = [];

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.kind === 'smoke' ? -10 : 220) * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floats) {
      f.y += f.vy * dt;
      f.life -= dt;
    }
    this.floats = this.floats.filter((f) => f.life > 0);
    for (const pr of this.projectiles) {
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.life -= dt;
      for (const e of this.enemies) {
        if (e.state === 'dead') continue;
        if (dist(pr.x, pr.y, e.x, e.y - 12) < 20) {
          this.damageEnemy(e, pr.dmg, Math.atan2(pr.vy, pr.vx));
          pr.life = 0;
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life > 0);
    if (this.shieldT > 0) this.shieldT -= dt;
    if (this.speedBoostT > 0) this.speedBoostT -= dt;
    if (this.regenT > 0) {
      this.regenT -= dt;
      this.player.hp = clamp(this.player.hp + 1.6 * dt, 0, this.player.maxHp);
    }
    if (this.state.ghoul.mask && isGhoul(this.state)) {
      // mask slows exposure
    }
  }

  private damageEnemy(e: EnemyEntity, dmg: number, angle: number): void {
    e.hp -= dmg;
    e.hitFlash = 0.18;
    e.state = 'hurt';
    e.stateT = 0;
    e.x += Math.cos(angle) * 10;
    e.y += Math.sin(angle) * 10;
    this.spawnParticles(e.x, e.y - 16, 8, '#ff3a4a', 'blood');
    this.floats.push({ x: e.x, y: e.y - 34, text: '-' + Math.round(dmg), color: '#ff6a7a', life: 0.9, vy: -34, size: 11 });
    this.audio.sfx('hit');
    if (e.hp <= 0) {
      e.state = 'dead';
      e.stateT = 0;
      this.state.kills++;
      this.spawnParticles(e.x, e.y - 12, 20, '#c81a2a', 'blood');
      for (const it of e.loot) this.addItem(it, 1);
      this.state.stats.combat += e.boss ? 3 : 0.4;
      if (isGhoul(this.state)) {
        this.state.stats.ghoulPower += e.boss ? 2 : 0.25;
        this.state.stats.repGhoul = Math.min(999, this.state.stats.repGhoul + (e.boss ? 10 : 2));
        this.state.stats.repHuman = Math.max(-999, this.state.stats.repHuman - 1);
        this.state.ghoul.hunger = clamp(this.state.ghoul.hunger + 12, 0, 100);
      }
      this.ui?.toast(`${e.name} повержен. +${e.xp} опыта.`);
      if (e.boss) {
        this.state.flags['bossDefeated'] = true;
        if (this.state.quests['q_ghoul_3']) {
          this.state.quests['q_ghoul_3'].status = 'done';
          this.state.quests['q_ghoul_3'].stage = 2;
        }
        this.ui?.toast('Пожиратель пал. Город вздохнул свободнее.');
        this.checkStory();
      }
      if (this.state.quests['q_ghoul_2']?.status === 'active' && this.state.kills >= 3) {
        this.applyEffects([{ kind: 'quest', id: 'q_ghoul_2', status: 'done', stage: 2 }, { kind: 'quest', id: 'q_ghoul_3', status: 'active', stage: 1 }]);
        this.ui?.toast('Мира будет довольна. Пора к собору.');
      }
    }
  }

  private damagePlayer(dmg: number, e?: EnemyEntity): void {
    if (this.invulnT > 0) return;
    let d = dmg;
    if (this.shieldT > 0) d *= 0.3;
    if (this.state.ghoul.skills && this.state.ghoul.skills[2] && this.state.ghoul.type === 'koukaku') d *= 0.8;
    this.player.hp = clamp(this.player.hp - d, 0, this.player.maxHp);
    this.invulnT = 0.5;
    this.shake = 7;
    this.audio.sfx('hurt');
    this.spawnParticles(this.player.x, this.player.y - 18, 10, '#ff3a4a', 'blood');
    this.floats.push({ x: this.player.x, y: this.player.y - 40, text: '-' + Math.round(d), color: '#ff8a8a', life: 1, vy: -40, size: 12 });
    if (this.player.hp <= 0) this.onDeath();
  }

  private onDeath(): void {
    if (this.player.hp > 0) return;
    this.state.deaths++;
    const lost = Math.round(this.player.money * 0.08);
    this.player.money = Math.max(0, this.player.money - lost);
    this.player.hp = this.player.maxHp * 0.5;
    this.player.energy = 40;
    this.state.stats.stress = clamp(this.state.stats.stress + 18, 0, 100);
    this.player.mapId = 'home';
    this.player.x = 8 * 24 + 12;
    this.player.y = 8 * 24 + 12;
    this.enemies = [];
    this.projectiles = [];
    this.syncNpcs(true);
    this.updateCamera(true);
    this.ui?.toast(`Ты очнулся дома. Потеряно ${lost}¥.`);
    this.addLog('Ты потерял сознание и очнулся дома.');
  }

  private spawnParticles(x: number, y: number, n: number, color: string, kind: Particle['kind']): void {
    for (let i = 0; i < n; i++) {
      const a = this.rng.next() * Math.PI * 2;
      const sp = 30 + this.rng.next() * 120;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life: 0.3 + this.rng.next() * 0.5,
        maxLife: 0.8,
        color,
        size: 1 + this.rng.next() * 2,
        kind,
      });
    }
  }

  private updateWeather(dt: number): void {
    this.weatherT += dt;
    if (this.weatherT > 25) {
      this.weatherT = 0;
      if (this.rng.chance(0.35)) this.rainTarget = this.rng.next() * 0.9;
    }
    this.rain += (this.rainTarget - this.rain) * dt * 0.15;
    if (this.rain > 0.5 && this.rng.chance(0.002)) {
      this.lightning = 0.25;
      this.audio.sfx('thunder');
    }
    if (this.lightning > 0) this.lightning -= dt;
    if (this.audio.rainOn !== this.rain > 0.25 && this.map.outdoor) {
      this.audio.setRain(this.rain > 0.25 && !!this.map.outdoor);
    }
    const mode = this.map.ambient === 'indoor' || this.map.ambient === 'hideout' ? 'indoor' : this.isNight ? (this.enemies.length ? 'combat' : 'night') : 'day';
    this.audio.setMode(this.pendingEnding ? 'sad' : mode);
  }

  private updateCamera(snap = false): void {
    const p = this.player;
    const mw = this.map.w * 24;
    const mh = this.map.h * 24;
    const tx = mw <= 960 ? (mw - 960) / 2 : clamp(p.x - 480, 0, mw - 960);
    const ty = mh <= 540 ? (mh - 540) / 2 : clamp(p.y - 300, 0, mh - 540);
    if (snap) {
      this.cam.x = tx;
      this.cam.y = ty;
    } else {
      this.cam.x += (tx - this.cam.x) * Math.min(1, 0.12);
      this.cam.y += (ty - this.cam.y) * Math.min(1, 0.12);
    }
  }

  // ---------- INTERACTION ----------
  private updatePrompt(): void {
    this.promptAction = null;
    this.promptLabel = '';
    if (this.dialogue || this.paused) return;
    const p = this.player;
    // npc
    let best: NpcEntity | null = null;
    let bd = 44;
    for (const n of this.npcs) {
      const d = dist(p.x, p.y, n.x, n.y);
      if (d < bd) {
        bd = d;
        best = n;
      }
    }
    if (best) {
      this.promptLabel = `E — поговорить (${best.name})`;
      const npc = best;
      this.promptAction = () => this.talkTo(npc);
      return;
    }
    // door
    const tx = Math.floor(p.x / 24);
    const ty = Math.floor(p.y / 24);
    for (const d of this.map.doors) {
      if (d.x === tx && d.y === ty) {
        this.promptLabel = `E — ${d.label || 'Войти'}`;
        const door = d;
        this.promptAction = () => this.useDoor(door);
        return;
      }
    }
    // bed
    if (this.mapBase === 'home' || this.mapBase === 'apartment2') {
      const bed = this.map.props.find((pr) => pr.kind === 'bed');
      if (bed) {
        const bx = bed.x * 24 + 12;
        const by = bed.y * 24 + 12;
        if (dist(p.x, p.y, bx, by) < 46) {
          this.promptLabel = 'E — спать до утра';
          this.promptAction = () => this.sleep();
          return;
        }
      }
    }
    // metro
    if (this.mapBase === 'station') {
      const gate = this.map.props.find((pr) => pr.kind === 'metroGate');
      if (gate && dist(p.x, p.y, gate.x * 24 + 12, gate.y * 24 + 12) < 60) {
        this.promptLabel = 'E — метро (выбрать станцию)';
        this.promptAction = () => this.ui?.openMetro();
        return;
      }
    }
    // shop counters direct
    if (this.mapBase === 'clothing') {
      this.promptLabel = 'E — магазин одежды';
      this.promptAction = () => this.ui?.openShop('clothing');
      return;
    }
    if (this.mapBase === 'store') {
      this.promptLabel = 'E — купить товары';
      this.promptAction = () => this.ui?.openShop('store');
      return;
    }
    if (this.mapBase === 'cafe' || this.mapBase === 'ramen') {
      this.promptLabel = 'E — меню кафе';
      this.promptAction = () => this.ui?.openShop('cafe');
      return;
    }
    if (this.mapBase === 'mall') {
      this.promptLabel = 'E — торговый центр';
      this.promptAction = () => this.ui?.openShop('mall');
      return;
    }
    if (this.player.mapId === 'sewer') {
      const bm = this.map.props.find((pr) => pr.kind === 'sign' && pr.text === 'ВЫХОД');
      if (bm && dist(p.x, p.y, bm.x * 24 + 12, bm.y * 24 + 12) < 60) {
        this.promptLabel = 'E — тайный продавец';
        this.promptAction = () => this.ui?.openShop('blackmarket');
        return;
      }
    }
    // apartment purchase
    if (this.player.mapId === 'apartment2') {
      this.promptLabel = 'E — купить квартиру (45 000¥)';
      this.promptAction = () => this.buyApartment();
      return;
    }
  }

  private talkTo(npc: NpcEntity): void {
    if (npc.id.startsWith('loc:')) {
      const base = this.mapBase;
      const shop: Record<string, string> = { cafe: 'cafe', ramen: 'cafe', store: 'store', clothing: 'clothing', mall: 'mall', arcade: 'arcade', bar: 'cafe', club: 'cafe' };
      const lines: DlgNode[] = [
        { id: 'l1', speaker: npc.name, text: 'Здравствуйте! Чем могу помочь?', next: 'l2' },
        shop[base]
          ? { id: 'l2', speaker: npc.name, text: 'Посмотрите, что у нас есть.', next: 'l3', effects: [{ kind: 'openShop', shop: shop[base] }] }
          : { id: 'l2', speaker: npc.name, text: 'Пока всё спокойно. Если что-то нужно — обращайтесь.', next: 'l3' },
        { id: 'l3', speaker: npc.name, text: 'Хорошего дня.' },
      ];
      this.startDialogue(lines, npc.name);
      return;
    }
    if (npc.id.startsWith('amb')) {
      const line = AMBIENT_LINES[Math.floor(this.rng.next() * AMBIENT_LINES.length)];
      const extra = this.state.day >= 5 && this.rng.chance(0.4) ? ' Говорят, в старом соборе видели свет. Только туда лучше не ходить.' : '';
      this.startDialogue(
        [
          { id: 'amb1', speaker: npc.name, text: line + extra },
          { id: 'amb2', speaker: npc.name, text: 'Ладно, не задерживай меня. Хорошего дня.' },
        ],
        npc.name,
      );
      return;
    }
    const d = npcDialogue(npc.id, this.state);
    if (!d || d.length === 0) {
      this.startDialogue([{ id: 'x', speaker: npc.name, text: '...' }], npc.name);
      return;
    }
    this.startDialogue(d, npc.name);
    const rel = this.state.relations[npc.id];
    if (rel) rel.met = true;
  }

  useDoor(d: Door): void {
    if (!this.maps[d.to]) return;
    this.audio.sfx('door');
    this.player.mapId = d.to;
    this.player.x = d.tx * 24 + 12;
    this.player.y = d.ty * 24 + 12;
    this.enemies = [];
    this.projectiles = [];
    this.syncNpcs(true);
    this.updateCamera(true);
    this.addLog(`Переход: ${this.map.name}`);
    if (d.to === 'city') {
      this.state.flags['visited_' + d.label] = true;
    }
    this.checkStory();
  }

  travelTo(x: number, y: number, cost = 150): void {
    if (this.player.money < cost) {
      this.ui?.toast('Недостаточно денег на проезд.');
      return;
    }
    this.player.money -= cost;
    this.player.mapId = 'city';
    this.player.x = x * 24 + 12;
    this.player.y = y * 24 + 12;
    this.state.time += 20;
    this.enemies = [];
    this.syncNpcs(true);
    this.updateCamera(true);
    this.ui?.toast('Метро доставило тебя за 20 минут.');
    this.checkStory();
  }

  sleep(): void {
    const s = this.state;
    const cur = s.time;
    const dayStart = Math.floor(cur / 1440) * 1440;
    let target = dayStart + 7 * 60;
    if (cur >= target) target += 1440;
    s.time = target;
    s.day = Math.floor(s.time / 1440) + 1;
    s.player.energy = 100;
    s.player.hp = clamp(s.player.hp + 35, 0, s.player.maxHp);
    s.player.hunger = clamp(s.player.hunger - 18, 0, 100);
    s.player.mood = clamp(s.player.mood + 8, 0, 100);
    s.stats.stress = clamp(s.stats.stress - 22, 0, 100);
    s.ghoul.hunger = clamp(s.ghoul.hunger - 10, 0, 100);
    saveGame(s);
    this.addLog(`Сон до утра. День ${s.day}.`);
    this.ui?.toast(`Утро дня ${s.day}. Выспался.`);
    this.syncNpcs(true);
    this.checkStory();
  }

  buyApartment(): void {
    if (this.state.home !== 'dorm') {
      this.ui?.toast('У тебя уже есть квартира.');
      return;
    }
    if (this.player.money < 45000) {
      this.ui?.toast('Не хватает денег. Нужно 45 000¥.');
      return;
    }
    this.player.money -= 45000;
    this.state.home = 'apartment';
    this.ui?.toast('Поздравляем! Квартира в «Асахи» теперь твоя. Аренда больше не списывается.');
    this.addLog('Купил квартиру в доме «Асахи».');
    this.ui?.refresh();
  }

  // ---------- DIALOGUE ----------
  startDialogue(nodes: Dialogue, npcName = ''): void {
    this.dialogue = nodes;
    this.dialogueIndex = 0;
    this.dialogueNpc = npcName;
    this.paused = false;
    const node = nodes[0];
    if (node?.effects) this.applyEffects(node.effects);
    this.ui?.openDialogue(nodes[0], npcName, nodes);
  }

  advanceDialogue(nextId?: string): void {
    if (!this.dialogue) return;
    let idx = -1;
    if (nextId) {
      idx = this.dialogue.findIndex((n) => n.id === nextId);
      if (idx < 0) idx = this.dialogueIndex + 1;
    } else {
      idx = this.dialogueIndex + 1;
    }
    if (idx < 0 || idx >= this.dialogue.length) {
      this.endDialogue();
      return;
    }
    this.dialogueIndex = idx;
    const node = this.dialogue[idx];
    if (node.effects) this.applyEffects(node.effects);
    this.ui?.openDialogue(node, this.dialogueNpc, this.dialogue);
  }

  chooseDialogue(i: number): void {
    if (!this.dialogue) return;
    const node = this.dialogue[this.dialogueIndex];
    if (!node?.choices) return;
    const ch = node.choices[i];
    if (!ch) return;
    if (ch.cond && !ch.cond(this.state)) return;
    if (ch.effects) this.applyEffects(ch.effects);
    if (ch.next) this.advanceDialogue(ch.next);
    else this.endDialogue();
  }

  endDialogue(): void {
    this.dialogue = null;
    this.ui?.closeDialogue();
    this.checkStory();
  }

  // ---------- EFFECTS ----------
  applyEffects(effects: Effect[]): void {
    for (const e of effects) {
      switch (e.kind) {
        case 'flag':
          this.state.flags[e.key] = e.value;
          break;
        case 'affinity': {
          const r = this.state.relations[e.npc];
          if (r) {
            r.affinity = clamp(r.affinity + e.amount, -100, 100);
            if (e.amount > 0 && r.affinity > 60) r.notes.push('Дружба');
          }
          break;
        }
        case 'trust': {
          const r = this.state.relations[e.npc];
          if (r) r.trust = clamp(r.trust + e.amount, 0, 100);
          break;
        }
        case 'money':
          this.player.money = Math.max(0, this.player.money + e.amount);
          break;
        case 'item':
          this.addItem(e.id, e.count ?? 1);
          break;
        case 'stat': {
          const key = e.key as keyof typeof this.state.stats;
          if (key in this.state.stats) {
            (this.state.stats[key] as number) = clamp((this.state.stats[key] as number) + e.amount, key === 'stress' ? 0 : 0, key === 'stress' ? 100 : 999);
          }
          break;
        }
        case 'quest': {
          const q = this.state.quests[e.id];
          if (!q) this.state.quests[e.id] = { status: e.status, stage: e.stage ?? 0 };
          else {
            q.status = e.status;
            if (e.stage !== undefined) q.stage = e.stage;
          }
          if (e.status === 'active') {
            this.ui?.toast(`Новое задание: ${QUESTS[e.id]?.title || e.id}`);
          } else if (e.status === 'done') {
            this.ui?.toast(`Задание выполнено: ${QUESTS[e.id]?.title || e.id}`);
          }
          break;
        }
        case 'heal':
          this.player.hp = clamp(this.player.hp + (e.amount ?? 30), 0, this.player.maxHp);
          break;
        case 'message':
          this.state.messages.push({ from: e.from, text: e.text, time: this.state.time, read: false });
          break;
        case 'openShop':
          this.ui?.openShop(e.shop);
          break;
        case 'openWork':
          this.ui?.openWork(e.job);
          break;
        case 'learnKagune':
          this.learnKagune(e.type);
          break;
        case 'teleport':
          this.player.mapId = e.map;
          this.player.x = e.x * 24 + 12;
          this.player.y = e.y * 24 + 12;
          this.enemies = [];
          this.syncNpcs(true);
          this.updateCamera(true);
          break;
        case 'ending':
          this.pendingEnding = e.id;
          this.endingT = 0;
          break;
        case 'chapter':
          this.state.chapter = Math.max(this.state.chapter, e.n);
          break;
        case 'boss':
          this.spawnEnemy('boss', e.x * 24 + 12, e.y * 24 + 12);
          this.ui?.toast('Пожиратель вышел из тени.');
          break;
        case 'healAll':
          this.player.hp = this.player.maxHp;
          this.player.energy = this.player.maxEnergy;
          break;
        case 'kaguneLevel':
          this.state.ghoul.level++;
          this.state.ghoul.points += 2;
          this.state.stats.ghoulPower += 1;
          break;
        case 'giveQuinque':
          this.addItem('quinque', 1);
          this.state.equipment.weapon = 'quinque';
          break;
      }
    }
    this.ui?.refresh();
  }

  addItem(id: string, count = 1): void {
    if (!ITEMS[id]) return;
    this.state.inventory[id] = (this.state.inventory[id] || 0) + count;
    this.ui?.toast(`Получено: ${ITEMS[id].name}${count > 1 ? ' ×' + count : ''}`);
    this.audio.sfx('pickup');
  }

  learnKagune(type: string): void {
    this.state.ghoul.type = type as KaguneState['type'];
    this.state.ghoul.awakened = true;
    this.state.ghoul.level = Math.max(1, this.state.ghoul.level);
    this.state.ghoul.points += 2;
    this.state.stats.ghoulPower += 2;
    this.state.flags['ghoulPath'] = true;
    this.ui?.toast(`Кагуне пробуждён: ${KAGUNE_TYPES.find((k) => k.id === type)?.name}`);
    this.addLog(`Пробуждение кагуне: ${type}.`);
  }

  // ---------- STORY ----------
  checkStory(): void {
    const s = this.state;
    const h = this.hour;
    // chapter cards
    for (const c of CHAPTERS) {
      if (s.day >= c.day && !s.flags['chapterCard' + c.n]) {
        if (c.n <= s.chapter + 1) {
          s.flags['chapterCard' + c.n] = true;
          if (c.n > s.chapter) {
            s.chapter = c.n;
            this.ui?.chapterCard(c.title, c.text);
          }
        }
      }
    }
    // quest activations
    if (s.day >= 3 && !s.quests['q_shadows']) {
      s.quests['q_shadows'] = { status: 'active', stage: 0 };
      this.state.messages.push({ from: 'Рен', text: 'Привет. Нужно поговорить. Вечером в парке, у фонтана.', time: s.time, read: false });
    }
    if (s.day >= 5 && !s.quests['q_missing']) {
      s.quests['q_missing'] = { status: 'active', stage: 0 };
      this.state.messages.push({ from: 'Каэдэ', text: 'Мне нужен человек с глазами. Приходи в полицейский участок.', time: s.time, read: false });
    }
    // alley event
    if (s.quests['q_shadows']?.status === 'active' && s.quests['q_shadows'].stage >= 1 && !s.flags['sawAlley'] && this.player.mapId === 'city' && (h >= 19 || h < 2)) {
      const d = this.districtOf(this.player.x, this.player.y);
      if (d.id === 'night' || d.id === 'abandoned') {
        this.startStory('ev_alley');
      }
    }
    // warehouse search event
    if (this.mapBase === 'warehouse' && s.quests['q_missing']?.status === 'active' && s.quests['q_missing'].stage >= 1 && !s.flags['sawWarehouse'] && !this.dialogue) {
      this.startStory('ev_warehouse');
    }
    // warehouse truth
    if (s.flags['sawWarehouse'] && !s.flags['warehouseReportMsg']) {
      s.flags['warehouseReportMsg'] = true;
      this.state.messages.push({ from: 'Каэдэ', text: 'Ты что-то нашёл на складе? Приходи в участок.', time: s.time, read: false });
    }
    if (s.quests['q_truth']?.status === 'active' && s.quests['q_truth'].stage >= 1 && !s.flags['pathChosen'] && h >= 20 && !this.dialogue) {
      this.startStory('ev_truth');
    }
    // ghoul path
    if (s.flags['ghoulPath'] && !s.ghoul.type && s.quests['q_ghoul_1']?.status === 'active' && this.player.mapId === 'hideout' && !s.flags['kagunePrompt']) {
      s.flags['kagunePrompt'] = true;
      this.ui?.toast('Мира ждёт тебя в убежище. Поговори с ней.');
    }
    // human path
    if (s.flags['ccgPath'] && s.quests['q_human_1']?.status === 'done' && !s.quests['q_human_2']) {
      s.quests['q_human_2'] = { status: 'active', stage: 0 };
      this.state.messages.push({ from: 'Каэдэ', text: 'Есть след. Канализация за складом №9. Проверь.', time: s.time, read: false });
    }
    if (s.quests['q_human_2']?.status === 'active' && this.player.mapId === 'sewer' && !s.flags['sewerSearched']) {
      s.flags['sewerSearched'] = true;
      s.quests['q_human_2'].status = 'done';
      s.quests['q_human_2'].stage = 2;
      s.quests['q_human_3'] = { status: 'active', stage: 0 };
      this.ui?.toast('Убежище найдено. Каэдэ ждёт отчёта.');
      this.state.messages.push({ from: 'Каэдэ', text: 'Отлично. Собирайся. Штурм сегодня ночью.', time: s.time, read: false });
    }
    if (s.quests['q_human_3']?.status === 'active' && this.player.mapId === 'hideout' && !s.flags['raidStarted']) {
      s.flags['raidStarted'] = true;
      this.startStory('ev_raid');
    }
    // ghoul boss
    if (s.quests['q_ghoul_3']?.status === 'active' && this.player.mapId === 'ruins' && !s.flags['bossMet']) {
      this.startStory('ev_boss_intro');
    }
    // peace quest completion
    if (s.flags['peacePath'] && s.quests['q_peace']?.status === 'active') {
      const tY = s.relations.yuki?.trust ?? 0;
      const tR = s.relations.ren?.trust ?? 0;
      const tH = s.relations.hideo?.trust ?? 0;
      if (tY > 55 && tR > 55 && tH > 40) {
        s.quests['q_peace'].status = 'done';
        s.quests['q_peace'].stage = 2;
        this.ui?.toast('Третий путь открыт. Обе стороны услышали друг друга.');
      }
    }
    // secret
    if (s.flags['peacePath'] && this.mapBase === 'ruins' && s.day >= 12 && !s.flags['secretFound'] && !this.dialogue) {
      this.startStory('ev_secret');
    }
    // finale
    if (!s.flags['finaleDone']) {
      const finalDone =
        (s.quests['q_ghoul_3']?.status === 'done') ||
        (s.quests['q_human_3']?.status === 'done') ||
        (s.quests['q_peace']?.status === 'done');
      if (finalDone && s.day >= 16 && h >= 8 && !this.dialogue) {
        this.startStory('ev_finale');
      }
    }
    if (s.flags['finaleDone'] && !s.ending && !this.pendingEnding) {
      this.pendingEnding = this.pickEnding();
      this.endingT = 0;
    }
  }

  private districtOf(px: number, py: number) {
    const tx = Math.floor(px / 24);
    const ty = Math.floor(py / 24);
    for (const d of DISTRICTS) if (tx >= d.x && tx < d.x + d.w && ty >= d.y && ty < d.y + d.h) return d;
    return DISTRICTS[0];
  }

  private startStory(id: string): void {
    if (this.dialogue) return;
    const d = storyDialogue(id, this.state);
    if (!d) return;
    this.dialogue = d;
    this.dialogueIndex = 0;
    this.dialogueNpc = '';
    const node = d[0];
    if (node.effects) this.applyEffects(node.effects);
    this.ui?.openDialogue(node, '', d);
  }

  private pickEnding(): string {
    const s = this.state;
    const gh = isGhoul(s);
    const trustY = s.relations.yuki?.trust ?? 0;
    const trustR = s.relations.ren?.trust ?? 0;
    const trustH = s.relations.hideo?.trust ?? 0;
    if (s.flags['peacePath'] && trustY > 55 && trustR > 55 && trustH > 40) return 'ending_secret';
    if (gh) {
      if (s.flags['sparedGhouls'] || s.flags['ghoulAlliance'] || s.flags['negotiatedGhouls']) return 'ending_ghoul_peace';
      if ((s.stats.repGhoul ?? 0) >= 40 || s.flags['bossDefeated']) return 'ending_ghoul_boss';
      if ((s.stats.repHuman ?? 0) < 0) return 'ending_exile';
      return 'ending_normal';
    }
    if (s.flags['killedGhouls'] || s.flags['massacre']) return 'ending_hero';
    if ((s.stats.repCCG ?? 0) >= 40) return 'ending_hero';
    if (s.stats.intellect >= 12 && (s.job?.level ?? 0) >= 3) return 'ending_career';
    if ((s.stats.repHuman ?? 0) < 0 && (s.stats.repCCG ?? 0) < 0) return 'ending_exile';
    return 'ending_normal';
  }

  // ---------- RANDOM EVENTS ----------
  private randomEvent(): void {
    const s = this.state;
    const h = this.hour;
    const roll = this.rng.next();
    if (this.isNight && this.map.outdoor && roll < 0.18) {
      const lines = ['Кто-то идёт за тобой. Оглянуться?', 'В переулке слышен тихий шёпот.', 'Вдалеке хлопнула дверь.'];
      this.ui?.toast(lines[Math.floor(this.rng.next() * lines.length)]);
      return;
    }
    if (roll < 0.16) {
      const npcIds = Object.keys(NPCS).filter((id) => NPCS[id].phone && s.relations[id]?.met);
      if (npcIds.length) {
        const id = npcIds[Math.floor(this.rng.next() * npcIds.length)];
        const msgs = [
          'Как дела? Давай встретимся в «Акари».',
          'Слышал(а) новости? В «Акарэн» опять шумно.',
          'Не задерживайся сегодня допоздна.',
          'У меня есть кое-что для тебя. Загляни.',
        ];
        s.messages.push({ from: NPCS[id].name, text: msgs[Math.floor(this.rng.next() * msgs.length)], time: s.time, read: false });
        this.ui?.toast(`Новое сообщение от ${NPCS[id].name}`);
        this.audio.sfx('pickup2');
      }
      return;
    }
    if (roll < 0.26) {
      s.player.money += 200 + Math.floor(this.rng.next() * 500);
      this.ui?.toast('Ты нашёл кошелёк с деньгами. Совесть промолчала.');
      return;
    }
    if (roll < 0.34) {
      this.spawnParticles(this.player.x, this.player.y - 20, 10, '#ffd24a', 'spark');
      this.ui?.toast('Странная удача: ты нашёл оберег в дренажной решётке.');
      this.addItem('charm', 1);
      return;
    }
    if (h >= 22 && this.map.outdoor && roll < 0.5 && this.enemies.length < 2) {
      this.spawnAmbientEnemy();
      this.ui?.toast('Кто-то вышел из тени...');
    }
  }

  // ---------- WORK / ITEMS ----------
  work(jobId: string): void {
    const job = JOBS[jobId];
    if (!job) return;
    const s = this.state;
    if (!s.job || s.job.id !== jobId) {
      s.job = { id: jobId, level: 1, shifts: 0 };
    }
    const lvl = s.job.level;
    const pay = Math.round(job.pay * (1 + (lvl - 1) * 0.3));
    s.player.money += pay;
    s.job.shifts++;
    if (s.job.shifts % 5 === 0 && s.job.level < job.titles.length) {
      s.job.level++;
      this.ui?.toast(`Повышение! Теперь ты — ${job.titles[s.job.level - 1]}.`);
    }
    const key = job.skill as keyof typeof s.stats;
    if (key in s.stats) s.stats[key] = Math.min(999, (s.stats[key] as number) + job.skillGain);
    s.player.energy = clamp(s.player.energy - 24, 0, 100);
    s.player.hunger = clamp(s.player.hunger - 16, 0, 100);
    s.stats.stress = clamp(s.stats.stress + 6, 0, 100);
    s.player.mood = clamp(s.player.mood + 3, 0, 100);
    s.time += job.hours * 60;
    s.day = Math.floor(s.time / 1440) + 1;
    if (s.quests['q_intro']?.status === 'active' && s.quests['q_intro'].stage < 2) {
      s.quests['q_intro'].stage = 2;
    }
    this.addLog(`Работа: ${job.name}. +${pay}¥`);
    this.ui?.toast(`Смена окончена. +${pay}¥`);
    this.syncNpcs(true);
    this.checkStory();
    this.ui?.refresh();
  }

  notePurchase(): void {
    const q = this.state.quests['q_intro'];
    if (q && q.status === 'active') {
      q.stage = 3;
      q.status = 'done';
      this.player.money += 1500;
      this.state.stats.charisma += 1;
      this.ui?.toast('Задание «Первые дни в Карасу-Сити» выполнено. +1500¥');
      this.addLog('Первые дни в городе позади.');
    }
  }

  dateNpc(id: string): void {
    const rel = this.state.relations[id];
    const npc = NPCS[id];
    if (!rel || !npc) return;
    if (this.player.money < 1200) {
      this.ui?.toast('На свидание нужно хотя бы 1200¥.');
      return;
    }
    if (rel.affinity < 25) {
      this.ui?.toast(`${npc.name} пока не готов(а) к свиданию. Нужно больше симпатии.`);
      return;
    }
    this.player.money -= 1200;
    rel.affinity = Math.min(100, rel.affinity + 12);
    rel.trust = Math.min(100, rel.trust + 8);
    this.state.time += 120;
    this.state.player.mood = clamp(this.state.player.mood + 12, 0, 100);
    this.state.stats.stress = clamp(this.state.stats.stress - 8, 0, 100);
    this.addLog(`Свидание с ${npc.name}: вечер в «Акари».`);
    this.ui?.toast(`Свидание с ${npc.name}. Симпатия +12, доверие +8.`);
    this.audio.sfx('levelup');
    this.syncNpcs(true);
    this.ui?.refresh();
  }

  reconcileNpc(id: string): void {
    const rel = this.state.relations[id];
    const npc = NPCS[id];
    if (!rel || !npc) return;
    if (rel.affinity >= 0) {
      this.ui?.toast(`${npc.name} не держит на тебя зла.`);
      return;
    }
    rel.affinity = Math.min(0, rel.affinity + 10);
    rel.trust = Math.min(100, rel.trust + 4);
    this.state.time += 40;
    this.addLog(`Помирился(ась) с ${npc.name}.`);
    this.ui?.toast(`${npc.name} принимает извинения. Симпатия +10.`);
    this.audio.sfx('pickup');
    this.ui?.refresh();
  }

  useItem(id: string): void {
    const it = ITEMS[id];
    if (!it || !this.state.inventory[id]) return;
    if (it.kind === 'weapon') {
      this.state.equipment.weapon = this.state.equipment.weapon === id ? null : id;
      this.ui?.toast(this.state.equipment.weapon ? `Экипировано: ${it.name}` : 'Оружие убрано.');
      return;
    }
    if (it.kind === 'clothing' && it.outfit !== undefined) {
      if (it.outfit >= 0) {
        this.player.look.outfit = it.outfit;
        this.player.look.outfitColor = it.outfitColor || this.player.look.outfitColor;
        this.ui?.toast(`Надето: ${it.name}`);
      } else {
        this.state.equipment.mask = !this.state.equipment.mask;
        this.ui?.toast(this.state.equipment.mask ? 'Маска надета.' : 'Маска снята.');
      }
      return;
    }
    if (it.effects) {
      const p = this.player;
      if (it.effects.health) p.hp = clamp(p.hp + it.effects.health, 0, p.maxHp);
      if (it.effects.energy) p.energy = clamp(p.energy + it.effects.energy, 0, p.maxEnergy);
      if (it.effects.hunger) p.hunger = clamp(p.hunger + it.effects.hunger, 0, 100);
      if (it.effects.mood) p.mood = clamp(p.mood + it.effects.mood, 0, 100);
      if (it.effects.stress) this.state.stats.stress = clamp(this.state.stats.stress + it.effects.stress, 0, 100);
      if (id === 'rc_cell' && isGhoul(this.state)) {
        this.state.ghoul.hunger = clamp(this.state.ghoul.hunger + 45, 0, 100);
      }
      this.state.inventory[id]--;
      if (this.state.inventory[id] <= 0) delete this.state.inventory[id];
      this.audio.sfx('pickup');
      this.ui?.toast(`Использовано: ${it.name}`);
      this.ui?.refresh();
    }
  }

  // ---------- SAVE ----------
  save(): void {
    saveGame(this.state);
    this.ui?.toast('Игра сохранена.');
  }

  applyLoaded(s: GameState): void {
    this.state = s;
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.floats = [];
    this.dialogue = null;
    this.paused = false;
    this.pendingEnding = null;
    if (!this.maps[s.player.mapId]) s.player.mapId = 'home';
    this.syncNpcs(true);
    this.updateCamera(true);
    this.ui?.refresh();
  }

  addLog(t: string): void {
    this.state.log.push(`[${gameTimeString(this.state.time).label}] ${t}`);
    if (this.state.log.length > 120) this.state.log.shift();
  }

  // ---------- RENDER DATA ----------
  get district() {
    return this.districtOf(this.player.x, this.player.y);
  }

  get timeLabel(): string {
    const t = gameTimeString(this.state.time);
    return t.label;
  }

  get dayLabel(): string {
    const t = gameTimeString(this.state.time);
    return `${['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'][t.weekday]}, день ${t.day}`;
  }

  get combatActive(): boolean {
    return this.enemies.some((e) => e.state !== 'dead');
  }

  hasSaveFile(): boolean {
    return hasSave();
  }
}
