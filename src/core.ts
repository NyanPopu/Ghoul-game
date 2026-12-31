// ─── Ядро: детерминированный ГПСЧ и утилиты ────────────────────────────────
export interface Rng {
  next(): number;
  chance(p: number): boolean;
  range(a: number, b: number): number;
  pick<T>(arr: readonly T[]): T;
  int(a: number, b: number): number;
}

export function makeRng(seed: number): Rng {
  let s = seed >>> 0;
  const next = (): number => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    chance: (p) => next() < p,
    range: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
  };
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const clamp = (v: number, a = 0, b = 100): number => Math.max(a, Math.min(b, v));

export function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function fmtMoney(n: number): string {
  const sign = n < 0 ? '−' : '';
  const v = Math.abs(Math.round(n));
  return `${sign}$${v.toLocaleString('ru-RU')}`;
}

export function fmtNum(n: number): string {
  return Math.round(n).toLocaleString('ru-RU');
}

/** Возраст по датам: единая временная шкала. */
export function ageOf(born: number, atYear: number, died: number | null): number {
  return Math.max(0, (died ?? atYear) - born);
}

export function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

export function wingBalance(g:Record<string,number>){
  return clamp(100-Math.abs(g.holy-g.dark));
}
