// ─── Утилиты ──────────────────────────────────────────────────────────────
export interface Rng {
  next(): number;
  int(n: number): number;
  range(a: number, b: number): number;
  pick<T>(a: readonly T[]): T;
  chance(p: number): boolean;
  shuffle<T>(a: T[]): T[];
}

export function mulberry32(seed: number): Rng {
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (n) => Math.floor(next() * n),
    range: (a, b) => a + Math.floor(next() * (b - a + 1)),
    pick: (a) => a[Math.floor(next() * a.length)],
    chance: (p) => next() < p,
    shuffle: (a) => {
      const r = a.slice();
      for (let i = r.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [r[i], r[j]] = [r[j], r[i]];
      }
      return r;
    },
  };
}

export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
export const avg = (...n: number[]) => n.reduce((a, b) => a + b, 0) / n.length;
export const round = (v: number) => Math.round(v);

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function fmtMoney(n: number): string {
  const sign = n < 0 ? '−' : '';
  const v = Math.abs(Math.round(n));
  if (v >= 1e9) return `${sign}${(v / 1e9).toFixed(1)} млрд`;
  if (v >= 1e6) return `${sign}${(v / 1e6).toFixed(1)} млн`;
  if (v >= 1e4) return `${sign}${(v / 1e3).toFixed(0)} тыс.`;
  return `${sign}${v.toLocaleString('ru-RU')}`;
}

export function fmtYear(y: number): string {
  if (y < 0) return `${-y} до н.э.`;
  return `${y} г.`;
}

export function decl(n: number, one: string, few: string, many: string): string {
  const a = Math.abs(n) % 100;
  const b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

export function roman(n: number): string {
  const m: [number, string][] = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  for (const [v, s] of m) while (n >= v) { out += s; n -= v; }
  return out;
}

export const pickWeighted = <T>(rng: Rng, items: T[], weight: (t: T) => number): T => {
  let total = 0;
  for (const it of items) total += weight(it);
  let r = rng.next() * total;
  for (const it of items) {
    r -= weight(it);
    if (r <= 0) return it;
  }
  return items[items.length - 1];
};

export const uid = (prefix: string) => `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
