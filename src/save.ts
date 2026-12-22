// ─── Сохранения: слоты, экспорт/импорт, миграции ────────────────────────────
import { WORLD_VERSION, type World } from './model';
import type { Person, World as W } from './types';

const SLOT_KEY = 'otherlife_slots_v1';
const MAX_SLOTS = 8;

interface WorldDTO {
  version: number;
  year: number;
  people: Person[];
  playerId: number | null;
  playerDead: boolean;
  factions: W['factions'] extends Map<number, infer F> ? F[] : never;
  artifacts: W['artifacts'] extends Map<number, infer A> ? A[] : never;
  regions: W['regions'];
  history: W['history'];
  log: string[];
  flags: W['flags'];
  achievements: W['achievements'];
  nextId: number;
  seed: number;
  wills: Record<string, number>;
  marriages: number;
  playerChronicle: string[];
}

export function serializeWorld(w: W): string {
  const dto: WorldDTO = {
    version: WORLD_VERSION,
    year: w.year,
    people: [...w.people.values()],
    playerId: w.playerId,
    playerDead: w.playerDead,
    factions: [...w.factions.values()],
    artifacts: [...w.artifacts.values()],
    regions: w.regions,
    history: w.history.slice(-2500),
    log: w.log.slice(-800),
    flags: w.flags,
    achievements: w.achievements,
    nextId: w.nextId,
    seed: w.seed,
    wills: w.wills,
    marriages: w.marriages,
    playerChronicle: w.playerChronicle.slice(-400),
  };
  return JSON.stringify(dto);
}

export function deserializeWorld(json: string): W {
  const d = JSON.parse(json) as WorldDTO;
  if (!d || typeof d.year !== 'number' || !Array.isArray(d.people)) throw new Error('Неверный формат сохранения');
  const w: W = {
    version: d.version ?? 1,
    year: d.year,
    people: new Map(d.people.map((p) => [p.id, normalizePerson(p)])),
    playerId: d.playerId,
    playerDead: !!d.playerDead,
    pending: null,
    factions: new Map((d.factions ?? []).map((f) => [f.id, f])),
    artifacts: new Map((d.artifacts ?? []).map((a) => [a.id, a])),
    regions: d.regions ?? [],
    history: d.history ?? [],
    log: d.log ?? [],
    flags: d.flags ?? {},
    achievements: d.achievements ?? {},
    nextId: d.nextId ?? 1,
    seed: d.seed ?? 1,
    wills: d.wills ?? {},
    marriages: d.marriages ?? 0,
    playerChronicle: d.playerChronicle ?? [],
  };
  // проверка целостности ссылок
  for (const p of w.people.values()) {
    p.rels = p.rels.filter((r) => w.people.has(r.with));
    p.parents = p.parents.filter((id) => w.people.has(id));
    p.children = p.children.filter((id) => w.people.has(id));
    p.spouseIds = p.spouseIds.filter((id) => w.people.has(id));
    p.artifacts = p.artifacts.filter((id) => w.artifacts.has(id));
  }
  if (w.playerId != null && !w.people.has(w.playerId)) w.playerId = null;
  return w;
}

function normalizePerson(p: Person): Person {
  return {
    ...p,
    stats: { ...p.stats },
    gauges: { ...(p.gauges ?? {}) },
    needs: { ...p.needs },
    traits: p.traits ?? [],
    abilities: p.abilities ?? [],
    parents: p.parents ?? [],
    children: p.children ?? [],
    spouseIds: p.spouseIds ?? [],
    exIds: p.exIds ?? [],
    artifacts: p.artifacts ?? [],
    properties: p.properties ?? [],
    bio: p.bio ?? [],
    memories: p.memories ?? [],
    goals: p.goals ?? [],
    secrets: p.secrets ?? [],
    rels: p.rels ?? [],
  };
}

interface SlotMeta {
  key: string;
  name: string;
  year: number;
  savedAt: number;
  playerName: string;
  size: number;
}

function readSlots(): Record<string, SlotMeta & { data: string }> {
  try {
    return JSON.parse(localStorage.getItem(SLOT_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function writeSlots(slots: Record<string, SlotMeta & { data: string }>): void {
  const trimmed: typeof slots = {};
  const keys = Object.keys(slots).slice(-MAX_SLOTS);
  for (const k of keys) trimmed[k] = slots[k];
  localStorage.setItem(SLOT_KEY, JSON.stringify(trimmed));
}

export function listSlots(): (SlotMeta & { count: number })[] {
  const slots = readSlots();
  return Object.values(slots).map((s) => ({ key: s.key, name: s.name, year: s.year, savedAt: s.savedAt, playerName: s.playerName, size: s.data.length, count: Object.keys(slots).length }));
}

export function saveSlot(key: string, w: W): void {
  const slots = readSlots();
  const p = w.playerId != null ? w.people.get(w.playerId) : null;
  slots[key] = {
    key,
    name: p ? `${p.name} ${p.surname}` : 'Мир',
    year: w.year,
    savedAt: Date.now(),
    playerName: p ? `${p.name} ${p.surname}` : '—',
    data: serializeWorld(w),
    size: 0,
  };
  writeSlots(slots);
}

export function loadSlot(key: string): W | null {
  const slots = readSlots();
  const s = slots[key];
  if (!s) return null;
  return deserializeWorld(s.data);
}

export function deleteSlot(key: string): void {
  const slots = readSlots();
  delete slots[key];
  writeSlots(slots);
}

const AUTOSAVE_KEY = 'otherlife_autosave_v1';

export function autosave(w: W): void {
  try {
    localStorage.setItem(AUTOSAVE_KEY, serializeWorld(w));
  } catch {
    /* переполнение — не критично */
  }
}

export function loadAutosave(): W | null {
  try {
    const data = localStorage.getItem(AUTOSAVE_KEY);
    return data ? deserializeWorld(data) : null;
  } catch {
    return null;
  }
}

export function exportJson(w: W): string {
  return serializeWorld(w);
}

export function importJson(json: string): W {
  return deserializeWorld(json);
}
