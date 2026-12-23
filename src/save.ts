// ─── Сохранения: слоты, экспорт/импорт, миграции ────────────────────────────
import { emptyStats, WORLD_VERSION, type World } from './model';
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
  raceMatrix: Record<string, number>;
  dynasties: W['dynasties'];
  legends: W['legends'];
}

/** Мёртвые: только ID, родство, имя и эпилог биографии. */
function compactDead(p: Person): Person {
  const minimal = {
    ...p,
    stats: undefined,
    gauges: {},
    needs: { hunger: 0, energy: 0, mood: 0 },
    traits: [],
    abilities: [],
    bio: p.bio.slice(-1),
    memories: [],
    goals: [],
    secrets: [],
    rels: [],
    artifacts: [],
    properties: [],
    pets: [],
    money: 0,
    bank: 0,
    job: null,
    rep: { people: 20, creatures: 15, politics: 10, family: 25, criminal: 5, academic: 15 },
    fears: [],
    desires: [],
    school: null,
    careerLevel: 0,
  };
  return minimal as unknown as Person;
}

function trimRels(p: Person, limit: number, keepFamOnly: boolean): Person['rels'] {
  const keepFam = new Set<number>([...p.parents, ...p.children, ...p.spouseIds, ...p.exIds]);
  return [...p.rels]
    .filter((r) => !keepFamOnly || keepFam.has(r.with))
    .sort((a, b) => ((keepFam.has(b.with) ? 1000 : 0) + (b.met ? 400 : 0) + b.affection) - ((keepFam.has(a.with) ? 1000 : 0) + (a.met ? 400 : 0) + a.affection))
    .slice(0, limit)
    .map((r) => ({
      ...r,
      respect: r.respect || undefined,
      jealousy: r.jealousy || undefined,
      grudge: r.grudge || undefined,
      fear: r.fear || undefined,
      loyalty: r.loyalty || undefined,
      since: r.since || undefined,
    })) as Person['rels'];
}

/** Близкое окружение игрока (2 поколения родни) — полная детализация. */
function closeSetOf(w: W, people: Person[]): Set<number> {
  const player = w.playerId != null ? w.people.get(w.playerId) : null;
  const keep = new Set<number>();
  if (!player) return keep;
  keep.add(player.id);
  let frontier = [player.id];
  for (let hop = 0; hop < 2; hop++) {
    const next: number[] = [];
    for (const id of frontier) {
      const per = people.find((x) => x.id === id);
      if (!per) continue;
      for (const rid of [...per.parents, ...per.children, ...per.spouseIds]) {
        if (!keep.has(rid)) { keep.add(rid); next.push(rid); }
      }
    }
    frontier = next;
  }
  return keep;
}

function compactAlive(p: Person, full: boolean): Person {
  const rels = trimRels(p, full ? 30 : 12, !full);
  return {
    ...p,
    bio: p.bio.slice(full ? 20 : 6),
    memories: p.memories.slice(full ? 8 : 3),
    rels,
  };
}

/** Живут все, кто связан с живыми родственными ветвями; отсечённые ветви целиком мертвы. */
function connectedToLiving(people: Person[]): Set<number> {
  const byId = new Map(people.map((p) => [p.id, p]));
  const keep = new Set<number>();
  const queue: number[] = [];
  for (const p of people) {
    if (p.died == null) { keep.add(p.id); queue.push(p.id); }
  }
  while (queue.length) {
    const id = queue.pop()!;
    const per = byId.get(id);
    if (!per) continue;
    for (const rid of [...per.parents, ...per.children, ...per.spouseIds]) {
      if (!keep.has(rid) && byId.has(rid)) {
        keep.add(rid);
        queue.push(rid);
      }
    }
  }
  return keep;
}

export function serializeWorld(w: W): string {
  const dto: WorldDTO = {
    version: WORLD_VERSION,
    year: w.year,
    people: (() => {
      const all = [...w.people.values()];
      const aliveIds = new Set(all.filter((p) => p.died == null).map((p) => p.id));
      const keep = connectedToLiving(all);
      const close = closeSetOf(w, all);
      return all
        .filter((p) => aliveIds.has(p.id) || keep.has(p.id))
        .map((p) => (p.died != null ? compactDead(p) : compactAlive(p, close.has(p.id))));
    })(),
    playerId: w.playerId,
    playerDead: w.playerDead,
    factions: [...w.factions.values()],
    artifacts: [...w.artifacts.values()],
    regions: w.regions,
    history: w.history.slice(-1200),
    log: w.log.slice(-800),
    flags: w.flags,
    achievements: w.achievements,
    nextId: w.nextId,
    seed: w.seed,
    wills: w.wills,
    marriages: w.marriages,
    playerChronicle: w.playerChronicle.slice(-400),
    raceMatrix: w.raceMatrix ?? {},
    dynasties: w.dynasties ?? {},
    legends: (w.legends ?? []).slice(-60),
  };
  return JSON.stringify(dto);
}

export function deserializeWorld(json: string): W {
  const d = JSON.parse(json) as WorldDTO;
  if (!d || typeof d.year !== 'number' || !Array.isArray(d.people)) throw new Error('Неверный формат сохранения');
  const w: W = {
    version: d.version ?? 1,
    year: d.year,
    people: new Map(d.people.map((p) => [p.id, normalizePerson(p, d.year)])),
    playerId: d.playerId,
    playerDead: !!d.playerDead,
    pending: null,
    factions: new Map((d.factions ?? []).map((f) => [f.id, { ...f, atWarWith: f.atWarWith ?? [] }])),
    artifacts: new Map((d.artifacts ?? []).map((a) => [a.id, a])),
    regions: (d.regions ?? []).map((r) => ({ ...r, knownSecrets: r.knownSecrets ?? [] })),
    history: d.history ?? [],
    log: d.log ?? [],
    flags: d.flags ?? {},
    achievements: d.achievements ?? {},
    nextId: d.nextId ?? 1,
    seed: d.seed ?? 1,
    wills: d.wills ?? {},
    marriages: d.marriages ?? 0,
    playerChronicle: d.playerChronicle ?? [],
    raceMatrix: d.raceMatrix ?? {},
    dynasties: d.dynasties ?? {},
    legends: d.legends ?? [],
  };
  // проверка целостности ссылок
  for (const p of w.people.values()) {
    p.rels = p.rels.filter((r) => w.people.has(r.with));
    for (const r of p.rels) if (r.attraction == null) r.attraction = 0;
    p.parents = p.parents.filter((id) => w.people.has(id));
    p.children = p.children.filter((id) => w.people.has(id));
    p.spouseIds = p.spouseIds.filter((id) => w.people.has(id));
    p.artifacts = p.artifacts.filter((id) => w.artifacts.has(id));
  }
  if (w.playerId != null && !w.people.has(w.playerId)) w.playerId = null;
  return w;
}

function normalizePerson(p: Person, worldYear: number): Person {
  const base = emptyStats();
  return {
    ...p,
    stats: { ...base, ...(p.stats ?? {}) },
    gauges: { ...(p.gauges ?? {}) },
    needs: p.needs ?? { hunger: 25, energy: 80, mood: 70 },
    traits: p.traits ?? [],
    abilities: p.abilities ?? [],
    parents: p.parents ?? [],
    children: p.children ?? [],
    spouseIds: p.spouseIds ?? [],
    exIds: p.exIds ?? [],
    artifacts: p.artifacts ?? [],
    properties: p.properties ?? [],
    pets: Array.isArray(p.pets)
      ? p.pets.map((x: unknown) => (typeof x === 'string' ? { id: x, born: worldYear } : x) as Person['pets'][number])
      : [],
    illnesses: p.illnesses ?? [],
    visited: p.visited ?? [],
    jailedUntil: p.jailedUntil ?? null,
    bio: p.bio ?? [],
    memories: p.memories ?? [],
    goals: p.goals ?? [],
    biz: (p.biz && typeof p.biz === 'object') ? p.biz : undefined,
    debt: typeof p.debt === 'number' && p.debt > 0 ? p.debt : undefined,
    secrets: p.secrets ?? [],
    rels: p.rels ?? [],
    careerLevel: p.careerLevel ?? 0,
    bank: p.bank ?? 0,
    factionRank: p.factionRank ?? 0,
    school: p.school ?? null,
    education: p.education ?? null,
    pregnantBy: p.pregnantBy ?? null,
    rep: p.rep ?? { people: 25, creatures: 20, politics: 15, family: 30, criminal: 10, academic: 20 },
    fears: p.fears ?? [],
    desires: p.desires ?? [],
    ghostOf: p.ghostOf ?? null,
    creator: p.creator ?? null,
    packId: p.packId ?? null,
    covenant: p.covenant ?? null,
    lastActiveYear: p.lastActiveYear ?? 0,
    orientation: p.orientation ?? 'hetero',
    isPlayer: !!p.isPlayer,
    deathCause: p.deathCause ?? null,
    secondRace: p.secondRace ?? null,
    origin: p.origin ?? 'неизвестно',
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

function writeSlots(slots: Record<string, SlotMeta & { data: string }>): boolean {
  const trimmed: typeof slots = {};
  const keys = Object.keys(slots).slice(-MAX_SLOTS);
  for (const k of keys) trimmed[k] = slots[k];
  try {
    localStorage.setItem(SLOT_KEY, JSON.stringify(trimmed));
    return true;
  } catch {
    // хранилище переполнено — удаляем самый старый слот и пробуем снова
    const oldest = keys[0];
    if (oldest && keys.length > 1) {
      delete slots[oldest];
      return writeSlots(slots);
    }
    return false;
  }
}

export function listSlots(): (SlotMeta & { count: number })[] {
  const slots = readSlots();
  return Object.values(slots).map((s) => ({ key: s.key, name: s.name, year: s.year, savedAt: s.savedAt, playerName: s.playerName, size: s.data.length, count: Object.keys(slots).length }));
}

export function saveSlot(key: string, w: W): boolean {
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
  return writeSlots(slots);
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
