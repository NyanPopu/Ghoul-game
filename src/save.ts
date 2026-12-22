// ─── Сохранения: несколько независимых миров ───────────────────────────────
import { Rng, mulberry32 } from './core';
import type { World } from './types';
import { pruneWorld } from './sim';

const PREFIX = 'bitghoul_world_';

interface WorldDTO {
  id: string; name: string; seed: number; year: number; tech: number; eraIndex: number;
  people: any[]; families: any[]; orgs: any[]; settlements: any[]; artifacts: any[];
  wars: any[]; cases: any[]; history: any[]; legends: any[]; playerId: number | null; nextId: number;
  log: string[]; flags: Record<string, boolean>; wills: Record<string, number>; colony: number; playerDead: boolean;
  ending: string | null; lastHeir: number | null; stats: any; savedAt: number;
}

export function serialize(w: World): string {
  const dto: WorldDTO = {
    id: w.id, name: w.name, seed: w.seed, year: w.year, tech: w.tech, eraIndex: w.eraIndex,
    people: [...w.people.values()].map(compactPerson), families: [...w.families.values()], orgs: [...w.orgs.values()],
    settlements: [...w.settlements.values()], artifacts: [...w.artifacts.values()],
    wars: w.wars, cases: w.cases, history: w.history, legends: w.legends, playerId: w.playerId, nextId: w.nextId,
    log: w.log.slice(-600), flags: w.flags, wills: w.wills, colony: w.colony, playerDead: w.playerDead,
    ending: w.ending, lastHeir: w.lastHeir, stats: w.stats, savedAt: Date.now(),
  };
  return JSON.stringify(dto);
}

/** Живые — целиком, мёртвые — только то, что нужно для древа и наследства. */
function compactPerson(p: any) {
  if (p.alive) return { ...p, memories: (p.memories || []).slice(-5), rels: p.rels || [] };
  return {
    id: p.id, name: p.name, surname: p.surname, gender: p.gender, born: p.born, died: p.died,
    causeOfDeath: p.causeOfDeath, species: p.species, hybridOf: p.hybridOf, mother: p.mother,
    father: p.father, children: p.children || [], familyId: p.familyId, alive: false,
    isPlayer: !!p.isPlayer, adopted: !!p.adopted, titles: p.titles || [], artifacts: p.artifacts || [],
  };
}

const PERSON_DEFAULTS = {
  stats: { health: 50, happiness: 50, intelligence: 50, charisma: 50, looks: 50, magic: 10, sanity: 70 },
  rep: { public: 0, human: 30, supernatural: 30, political: 0, family: 0, criminal: 0, academic: 0 },
  traits: [], gifts: [], fears: [], desires: [], values: [], temperament: 'Флегматик', ambition: 'жить',
  orientation: 'hetero', money: 0, orgs: [], ventures: [], education: null, job: null, careerLevel: 0, bank: 0, employer: null,
  location: 'karasu', memories: [], rels: [], titles: [], artifacts: [], children: [],
};

export function deserialize(json: string): World {
  const d = JSON.parse(json) as WorldDTO;
  const w: World = {
    id: d.id, name: d.name, seed: d.seed, year: d.year, tech: d.tech, eraIndex: d.eraIndex,
    people: new Map(d.people.map((p: any) => [p.id, { ...PERSON_DEFAULTS, ...p }])),
    families: new Map(d.families.map((f: any) => [f.id, f])),
    orgs: new Map(d.orgs.map((o: any) => [o.id, o])),
    settlements: new Map(d.settlements.map((s: any) => [s.id, s])),
    artifacts: new Map(d.artifacts.map((a: any) => [a.id, a])),
    wars: d.wars, cases: d.cases || [], history: d.history, legends: d.legends, playerId: d.playerId, nextId: d.nextId,
    log: d.log, flags: d.flags, wills: d.wills || {}, colony: d.colony, playerDead: d.playerDead, ending: d.ending,
    lastHeir: d.lastHeir, stats: d.stats,
  };
  return w;
}

export function saveWorld(w: World): void {
  try {
    pruneWorld(w);
    localStorage.setItem(PREFIX + w.id, serialize(w));
  } catch (e) {
    console.warn('save failed', e);
  }
}

export function loadWorld(id: string): World | null {
  try {
    const raw = localStorage.getItem(PREFIX + id);
    return raw ? deserialize(raw) : null;
  } catch {
    return null;
  }
}

export function listWorlds(): { id: string; name: string; year: number; savedAt: number; player: string }[] {
  const out: { id: string; name: string; year: number; savedAt: number; player: string }[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (!k || !k.startsWith(PREFIX)) continue;
    try {
      const d = JSON.parse(localStorage.getItem(k) || '{}') as WorldDTO;
      const pl = d.people.find((p: any) => p.id === d.playerId);
      out.push({ id: d.id, name: d.name, year: d.year, savedAt: d.savedAt || 0, player: pl ? `${pl.name} ${pl.surname}` : '—' });
    } catch { /* skip */ }
  }
  return out.sort((a, b) => b.savedAt - a.savedAt);
}

export function deleteWorld(id: string): void {
  localStorage.removeItem(PREFIX + id);
}

export function worldRng(w: World): Rng {
  return mulberry32((w.seed ^ (w.year * 2654435761)) >>> 0);
}
