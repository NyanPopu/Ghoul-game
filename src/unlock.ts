// ─── Открытие рас и достижения ──────────────────────────────────────────────
import { clamp } from './core';
import { RACES, RACE_LOCKS } from './races';
import { CALLINGS } from './data';
import type { RaceId, World as W } from './types';
import type { Person } from './types';

const UNLOCK_KEY = 'otherlife_unlocked_v1';

export function loadUnlocked(): RaceId[] {
  try {
    const raw = localStorage.getItem(UNLOCK_KEY);
    if (raw) {
      const arr = JSON.parse(raw) as RaceId[];
      if (Array.isArray(arr)) return arr;
    }
  } catch { /* ignore */ }
  return [];
}

export function saveUnlocked(list: RaceId[]): void {
  try {
    localStorage.setItem(UNLOCK_KEY, JSON.stringify([...new Set(list)]));
  } catch { /* ignore */ }
}

/** Условия открытия закрытых рас — проверяются каждый год. */
const CONDITIONS: Partial<Record<RaceId, (w: W, p: Person) => boolean>> = {
  demon: (w, p) => p.money >= 50000 || p.secrets.some((s) => s.includes('договор')),
  witch: (w, p) => (p.education ?? '').includes('Эвермор') || p.stats.magic >= 60,
  ghost: (w) => w.flags['player_ever_died'] === true,
  hybrid: (w, p) => p.children.some((id) => w.people.get(id)?.race === 'hybrid') || p.secondRace != null,
  siren: (w, p) => p.location === 'silvercoast' && p.stats.beauty >= 70,
  dragon: (w, p) => p.rank >= 3,
  lich: (w, p) => p.artifacts.length >= 3 || p.stats.intelligence >= 85,
  kitsune: (w, p) => p.stats.intelligence >= 75 && p.stats.selfControl >= 70,
  arachne: (w, p) => p.stats.agility >= 80 && p.stats.strength >= 55,
  fallen: (w, p) => p.stats.humanity >= 85 && p.stats.magic >= 55,
  fairy: (w, p) => p.stats.magic >= 65 && p.stats.beauty >= 75,
};

export function checkUnlocks(w: W, p: Person): RaceId[] {
  const unlocked = loadUnlocked();
  const fresh: RaceId[] = [];
  for (const [race, cond] of Object.entries(CONDITIONS) as [RaceId, (w: W, p: Person) => boolean][]) {
    if (unlocked.includes(race)) continue;
    try {
      if (cond(w, p)) {
        unlocked.push(race);
        fresh.push(race);
      }
    } catch { /* условие не должно ломать игру */ }
  }
  if (fresh.length) saveUnlocked(unlocked);
  return fresh;
}

export function isUnlocked(race: RaceId): boolean {
  if (race === 'human' || race === 'vampire' || race === 'werewolf' || race === 'banshee' || race === 'wendigo') return true;
  return loadUnlocked().includes(race);
}

export function lockHint(race: RaceId): string {
  return RACE_LOCKS[race] ?? 'Открывается в игре.';
}

// ─── Достижения ─────────────────────────────────────────────────────────────
export interface AchDef {
  id: string;
  name: string;
  desc: string;
  secret?: boolean;
  check: (w: W, p: Person) => boolean;
}

export const ACHIEVEMENTS: AchDef[] = [
  { id: 'relic_hoarder', name: 'Реликварий', desc: 'Найди 3 артефакта мира', secret: true, check: (_w, p) => p.artifacts.length >= 3 },
  { id: 'first_power', name: 'Первая сила', desc: 'Принять дар своей природы', check: (w) => w.flags['awakened'] === true },
  { id: 'legend', name: 'Легенда', desc: 'Репутация 90+', check: (w, p) => p.stats.reputation >= 90 },
  { id: 'wealth', name: 'Богач', desc: 'Накопить $100 000', check: (w, p) => p.money >= 100000 },
  { id: 'founder', name: 'Основатель', desc: 'Возглавить фракцию', check: (w, p) => p.factionId != null && w.factions.get(p.factionId)?.leaderId === p.id },
  { id: 'dynasty', name: 'Династия', desc: '3 и более детей', check: (w, p) => p.children.length >= 3 },
  { id: 'longlived', name: 'Долгожитель', desc: 'Дожить до 100 лет', check: (w, p) => (p.died ?? w.year) - p.born >= 100 },
  { id: 'invisible', name: 'Невидимка', desc: 'Дожить до 60 с подозрением < 20 (не человек)', check: (w, p) => p.race !== 'human' && (p.died ?? w.year) - p.born >= 60 && p.stats.suspicion < 20 },
  { id: 'collector', name: 'Коллекционер', desc: '5 артефактов', check: (w, p) => p.artifacts.length >= 5 },
  { id: 'climber', name: 'Восхождение', desc: 'Ранг фракции 3+', check: (w, p) => p.factionRank >= 3 },
  { id: 'ancient_blood', name: 'Древняя кровь', desc: 'Достичь предпоследней стадии расы', check: (w, p) => p.rank >= RACES[p.race].stages.length - 2 },
  { id: 'two_natures', name: 'Две природы', desc: 'Стать гибридом', secret: true, check: (w, p) => p.race === 'hybrid' || p.secondRace != null },
  { id: 'tree', name: 'Семейное древо', desc: '10 родственников в живом дереве', check: (w, p) => countRelatives(w, p) >= 10 },
  { id: 'undying', name: 'Бессмертная династия', desc: 'Мир пережил 500 лет', secret: true, check: (w) => w.year >= 1700 },
  { id: 'first_death', name: 'Последний из рода', desc: 'Пережить первую смерть персонажа', check: (w) => w.flags['player_ever_died'] === true },
  { id: 'secret_form', name: 'Секретная форма', desc: 'Открыть скрытую форму своей расы', secret: true, check: (w, p) => !!w.flags[`secret_${p.race}`] },
  { id: 'jailbird', name: 'Птенец клетки', desc: 'Побывать в тюрьме', check: (w) => w.flags['ever_jailed'] === true },
  { id: 'reborn', name: 'Круговорот', desc: 'Переродиться после смерти', secret: true, check: (w) => (w.flags['reborn'] as number) > 0 },
  { id: 'story', name: 'Хронист рода', desc: 'Пройти расовую сюжетную цепочку', secret: true, check: (w) => Object.keys(w.flags).some((k) => k.startsWith('story_')) },
  { id: 'retiree', name: 'Заслуженный отдых', desc: 'Выйти на пенсию', check: (w, p) => w.flags[`retired_${p.id}`] === true },
  { id: 'grandparent', name: 'Пра-род', desc: 'Дожить до внуков', check: (w, p) => p.children.some((id) => (w.people.get(id)?.children.length ?? 0) > 0) },
  { id: 'pet_friend', name: 'Верный друг', desc: 'Прожить с питомцем 10 лет', check: (w, p) => p.pets.some((x) => x.born > 0 && w.year - x.born >= 10) },
  { id: 'debt_free', name: 'Чисто перед банком', desc: 'Взять кредит и полностью его погасить', secret: true, check: (w, p) => w.flags[`credit_${p.id}`] === 'taken' && w.flags[`creditrepaid_${p.id}`] === true && (p.debt ?? 0) === 0 },
  { id: 'artificer', name: 'Рукотворный', desc: 'Создать артефакт своими руками', secret: true, check: (w, p) => ((w.flags[`crafted_${p.id}`] as number) ?? 0) >= 1 },
  { id: 'governor', name: 'Первый среди равных', desc: 'Стать правителем региона', check: (w, p) => w.regions.some((r) => w.flags[`gov_${r.id}`] === p.id) },
  { id: 'mogul', name: 'Магнат', desc: 'Развить своё дело до 5 уровня', secret: true, check: (w, p) => (p.biz?.level ?? 0) >= 5 },
  { id: 'vocation', name: 'Вершина призвания', desc: 'Дойти до 45 прогресса в призвании', secret: true, check: (w, p) => Object.keys(CALLINGS).some((d) => ((w.flags[`callp_${p.id}_${d}`] as number) ?? 0) >= 45) },
];

function countRelatives(w: W, p: Person): number {
  const seen = new Set<number>();
  const queue = [p.id];
  while (queue.length) {
    const id = queue.shift()!;
    const per = w.people.get(id);
    if (!per || per.died != null) continue;
    for (const rel of [...per.parents, ...per.children, ...per.spouseIds]) {
      if (!seen.has(rel)) {
        seen.add(rel);
        queue.push(rel);
      }
    }
  }
  return seen.size;
}

export function checkAchievements(w: W, p: Person): string[] {
  const earned: string[] = [];
  for (const a of ACHIEVEMENTS) {
    if (w.achievements[a.id]) continue;
    try {
      if (a.check(w, p)) {
        w.achievements[a.id] = (w.achievements[a.id] ?? 0) + 1;
        earned.push(a.name);
      }
    } catch { /* ignore */ }
  }
  return earned;
}

export { clamp };
