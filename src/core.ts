import type { Dir, GameState } from './types';

// ---------- RNG (mulberry32) ----------
export class RNG {
  private s: number;
  constructor(seed: number) {
    this.s = seed >>> 0;
  }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  pick<T>(arr: T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function clamp(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}
export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
export function dist(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(ax - bx, ay - by);
}
export function pickOne<T>(r: RNG, arr: T[]): T {
  return arr[Math.floor(r.next() * arr.length)];
}

// ---------- OPTIONS ----------
export interface GameOptions {
  mouseAttack: boolean;
  autosave: boolean;
  arrows: boolean;
}
const OPT_KEY = 'bitghoul_opts_v1';
export function loadOptions(): GameOptions {
  const def: GameOptions = { mouseAttack: true, autosave: true, arrows: true };
  try {
    const raw = localStorage.getItem(OPT_KEY);
    if (!raw) return def;
    return { ...def, ...(JSON.parse(raw) as Partial<GameOptions>) };
  } catch {
    return def;
  }
}
export function saveOptions(o: GameOptions): void {
  try {
    localStorage.setItem(OPT_KEY, JSON.stringify(o));
  } catch {
    /* ignore */
  }
}

// ---------- Input ----------
const BINDS: Record<string, string[]> = {
  up: ['KeyW', 'ArrowUp'],
  down: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  interact: ['KeyE', 'Enter'],
  attack: ['Space', 'KeyJ'],
  dodge: ['ShiftLeft', 'ShiftRight', 'KeyK'],
  skill1: ['Digit1'],
  skill2: ['Digit2'],
  skill3: ['Digit3'],
  skill4: ['Digit4'],
  menu: ['Escape', 'Tab'],
  inventory: ['KeyI'],
  phone: ['KeyP'],
  journal: ['KeyL'],
  map: ['KeyM'],
  save: ['F5'],
  load: ['F9'],
  sprint: ['ShiftLeft', 'ShiftRight'],
};

export class Input {
  down = new Set<string>();
  pressed = new Set<string>();
  released = new Set<string>();
  mouse = { x: 0, y: 0, down: false, clicked: false };

  constructor(private el: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (
        ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'F5', 'F9'].includes(code)
      ) {
        e.preventDefault();
      }
      if (!this.down.has(code)) this.pressed.add(code);
      this.down.add(code);
    });
    window.addEventListener('keyup', (e) => {
      this.down.delete(e.code);
      this.released.add(e.code);
    });
    window.addEventListener('blur', () => {
      this.down.clear();
    });
    el.addEventListener('mousemove', (e) => {
      const r = el.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * 960;
      this.mouse.y = ((e.clientY - r.top) / r.height) * 540;
    });
    el.addEventListener('mousedown', () => {
      this.mouse.down = true;
      this.mouse.clicked = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });
  }

  is(action: string): boolean {
    const codes = BINDS[action] || [];
    for (const c of codes) if (this.down.has(c)) return true;
    return false;
  }
  hit(action: string): boolean {
    const codes = BINDS[action] || [];
    for (const c of codes) if (this.pressed.has(c)) return true;
    return false;
  }
  hitCode(code: string): boolean {
    return this.pressed.has(code);
  }
  endFrame(): void {
    this.pressed.clear();
    this.released.clear();
    this.mouse.clicked = false;
  }
  get moveVector(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.is('left')) x -= 1;
    if (this.is('right')) x += 1;
    if (this.is('up')) y -= 1;
    if (this.is('down')) y += 1;
    if (x !== 0 && y !== 0) {
      x *= 0.7071;
      y *= 0.7071;
    }
    return { x, y };
  }
}

// ---------- Audio ----------
type Wave = OscillatorType;

export class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode;
  musicGain!: GainNode;
  sfxGain!: GainNode;
  started = false;
  mode: 'menu' | 'day' | 'night' | 'danger' | 'combat' | 'indoor' | 'sad' = 'menu';
  private step = 0;
  private timer: number | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private rainNode: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  volMaster = 0.7;
  volMusic = 0.55;
  volSfx = 0.8;
  rainOn = false;

  ensure(): boolean {
    if (this.started) return true;
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.master);
      this.sfxGain.connect(this.master);
      this.master.connect(this.ctx.destination);
      this.applyVolumes();
      this.noiseBuf = this.makeNoise();
      this.started = true;
      this.schedule();
      return true;
    } catch {
      return false;
    }
  }

  applyVolumes(): void {
    if (!this.ctx) return;
    this.master.gain.value = this.volMaster;
    this.musicGain.gain.value = this.volMusic * 0.5;
    this.sfxGain.gain.value = this.volSfx * 0.6;
  }

  private makeNoise(): AudioBuffer {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  setMode(mode: typeof this.mode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    this.step = 0;
  }

  setRain(on: boolean): void {
    if (this.rainOn === on) return;
    this.rainOn = on;
    if (!this.ctx) return;
    if (on && !this.rainNode && this.noiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      const g = this.ctx.createGain();
      g.gain.value = 0;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 1600;
      src.connect(f);
      f.connect(g);
      g.connect(this.sfxGain);
      src.start();
      g.gain.linearRampToValueAtTime(0.09, this.ctx.currentTime + 1.5);
      this.rainNode = src;
      this.rainGain = g;
    } else if (!on && this.rainNode) {
      try {
        this.rainGain?.gain.linearRampToValueAtTime(0.0001, this.ctx.currentTime + 1.2);
        const n = this.rainNode;
        setTimeout(() => {
          try {
            n.stop();
          } catch {
            /* noop */
          }
        }, 1400);
      } catch {
        /* noop */
      }
      this.rainNode = null;
      this.rainGain = null;
    }
  }

  private schedule(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = window.setInterval(() => this.tick(), 120);
  }

  private tick(): void {
    if (!this.ctx || this.ctx.state === 'suspended') return;
    const m = this.mode;
    const isNight = m === 'night' || m === 'danger' || m === 'combat';
    const roots: Record<string, number[]> = {
      menu: [55, 62, 58, 60],
      day: [60, 65, 67, 62],
      indoor: [64, 60, 65, 62],
      night: [57, 60, 55, 58],
      danger: [50, 51, 53, 50],
      combat: [52, 55, 58, 52],
      sad: [57, 60, 62, 55],
    };
    const root = (roots[m] || roots.day)[this.step % 4];
    const beat = 0.62;
    const t = this.ctx.currentTime + 0.02;
    if (this.step % 2 === 0) {
      this.note(this.midi(root - 12), t, beat * 2.2, 'triangle', 0.09, this.musicGain);
      this.note(this.midi(root), t, beat * 2.2, 'sine', 0.05, this.musicGain);
    }
    const arpNotes = [0, 7, 12, 15, 12, 7, 3, 10];
    if (this.step % 1 === 0) {
      const n = root + arpNotes[(this.step + (isNight ? 3 : 0)) % arpNotes.length];
      this.note(this.midi(n), t, beat * 0.9, isNight ? 'sine' : 'triangle', isNight ? 0.035 : 0.028, this.musicGain);
    }
    if (isNight && this.step % 4 === 0) {
      this.note(this.midi(root - 24), t, beat * 3, 'sawtooth', 0.03, this.musicGain);
    }
    this.step++;
  }

  private midi(n: number): number {
    return 440 * Math.pow(2, (n - 69) / 12);
  }

  private note(freq: number, t: number, dur: number, type: Wave, vol: number, dest: AudioNode): void {
    try {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = type;
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g);
      g.connect(dest);
      o.start(t);
      o.stop(t + dur + 0.05);
    } catch {
      /* noop */
    }
  }

  sfx(kind: string): void {
    if (!this.ctx || !this.started) return;
    const t = this.ctx.currentTime;
    const play = (f: number, d: number, type: Wave, v: number, slide = 0) => {
      const o = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f + slide), t + d);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(v, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g);
      g.connect(this.sfxGain);
      o.start(t);
      o.stop(t + d + 0.02);
    };
    switch (kind) {
      case 'click':
        play(660, 0.05, 'square', 0.06);
        break;
      case 'hover':
        play(880, 0.03, 'sine', 0.025);
        break;
      case 'step':
        play(140 + Math.random() * 40, 0.045, 'triangle', 0.03);
        break;
      case 'hit':
        play(180, 0.09, 'square', 0.12, -80);
        play(90, 0.14, 'sawtooth', 0.08, -30);
        break;
      case 'hurt':
        play(120, 0.2, 'sawtooth', 0.12, -60);
        break;
      case 'kagune':
        play(520, 0.18, 'sawtooth', 0.07, 300);
        play(260, 0.22, 'triangle', 0.06, 120);
        break;
      case 'shoot':
        play(900, 0.08, 'square', 0.06, -500);
        break;
      case 'pickup':
        play(720, 0.07, 'sine', 0.07);
        setTimeout(() => this.sfx('pickup2'), 60);
        break;
      case 'pickup2':
        play(1080, 0.09, 'sine', 0.06);
        break;
      case 'door':
        play(220, 0.1, 'triangle', 0.06, -80);
        break;
      case 'alert':
        play(440, 0.12, 'square', 0.07);
        setTimeout(() => this.sfx('alert2'), 140);
        break;
      case 'alert2':
        play(330, 0.16, 'square', 0.07);
        break;
      case 'levelup':
        [523, 659, 784, 1046].forEach((f, i) =>
          setTimeout(() => {
            const tt = this.ctx!.currentTime;
            const o = this.ctx!.createOscillator();
            const g = this.ctx!.createGain();
            o.type = 'triangle';
            o.frequency.value = f;
            g.gain.setValueAtTime(0.0001, tt);
            g.gain.exponentialRampToValueAtTime(0.09, tt + 0.02);
            g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.25);
            o.connect(g);
            g.connect(this.sfxGain);
            o.start(tt);
            o.stop(tt + 0.3);
          }, i * 90),
        );
        break;
      case 'thunder':
        play(60, 1.2, 'sawtooth', 0.1, -20);
        break;
      default:
        play(440, 0.06, 'sine', 0.04);
    }
  }
}

// ---------- Save ----------
const KEY = 'bitghoul_save_v1';

export function saveGame(s: GameState, slot = 0): boolean {
  try {
    s.saveCount = (s.saveCount || 0) + 1;
    s.playedMs = s.playedMs || 0;
    localStorage.setItem(slot === 0 ? KEY : KEY + '_' + slot, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

export function loadGame(slot = 0): GameState | null {
  try {
    const raw = localStorage.getItem(slot === 0 ? KEY : KEY + '_' + slot);
    if (!raw) return null;
    const s = JSON.parse(raw) as GameState;
    if (!s || s.version !== 1) return null;
    return s;
  } catch {
    return null;
  }
}

export function hasSave(slot = 0): boolean {
  try {
    return !!localStorage.getItem(slot === 0 ? KEY : KEY + '_' + slot);
  } catch {
    return false;
  }
}

export function clearSave(slot = 0): void {
  try {
    localStorage.removeItem(slot === 0 ? KEY : KEY + '_' + slot);
  } catch {
    /* noop */
  }
}

// ---------- Format helpers ----------
export const WEEK_DAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
export const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];

export function gameTimeString(totalMinutes: number): { h: number; m: number; day: number; weekday: number; label: string } {
  const day = Math.floor(totalMinutes / 1440) + 1;
  const hm = ((totalMinutes % 1440) + 1440) % 1440;
  const h = Math.floor(hm / 60);
  const m = Math.floor(hm % 60);
  return { h, m, day, weekday: (day - 1) % 7, label: `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}` };
}

export function dayName(totalMinutes: number): string {
  const t = gameTimeString(totalMinutes);
  return `${WEEK_DAYS[t.weekday]}, день ${t.day}`;
}

export function fmtMoney(n: number): string {
  return '¥' + Math.round(n).toLocaleString('ru-RU');
}

export function shade(hex: string, amt: number): string {
  const h = hex.replace('#', '');
  const num = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  let r = (num >> 16) + amt;
  let g = ((num >> 8) & 0xff) + amt;
  let b = (num & 0xff) + amt;
  r = clamp(r, 0, 255);
  g = clamp(g, 0, 255);
  b = clamp(b, 0, 255);
  return `rgb(${r},${g},${b})`;
}

export function oppositeDir(d: Dir): Dir {
  return ((d + 2) % 4) as Dir;
}
