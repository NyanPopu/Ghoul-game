import {validateDial} from './sundial';
import {validateFire} from './returnFire';
import {validateSecond} from './secondVoice';
import {validatePledges} from './packPledge';
import {validateCircles} from './moonCircle';
import {validateBenches} from './benches';
import {validateKeys} from './landingKey';
import {validateLandings} from './landing';
import {validateSongs} from './refrain';
import {validateWings} from './wings';
import {validateCourtBook} from './fairyCourt';
import {validateDawns} from './dawn';
import {validateSilk} from './silk';
import {validateLanterns} from './shrineLantern';
import {validateBells} from './bell';
import {validateMountains} from './mountain';
import {validateSign} from './thresholdStory';
import {validateAid,validateOffer} from './familyRepair';
import {checkProject} from './projects';
import {validateTeam} from './team';
import {JOBS} from './data';
import {validateMedicine} from './medicine';
import {validateMind} from './mind';
import {validateAnnualFinance} from './annualFinance';
import {validateLines} from './lostLine';
import {validateVolumes} from './lichArchive';
import {validateEveryday} from './everyday';
import {recoverExpiredOffers} from './assetMarket';
import {validateAssets,migrateAssets} from './assets';
import {validatePair,validateMove} from './familyEvents';
import {validateEnterprises} from './enterprise';
import {validateCompanions,migrateCompanions} from './companions';
import {validateJustice,migrateJustice} from './justice';
import {validatePublicity} from './publicity';
import {validateLife} from './life';
import {validateFolio} from './witchBook';
import {validateMargins} from './inkMargin';
import {validateInk} from './inkCourt';
import {validateDecoys} from './decoy';
import {validateVeins} from './skyLegacy';
import {validateCrossings} from './skyPass';
import {validateColonies} from './colony';
import {validateShoal} from './shoal';
import {validateChart} from './tideChart';
import {restoreDistricts} from './territories';
import {validateSeals} from './nightWatch';
import {validateWitnesses} from './witness';
import {restoreNature} from './lineage';
import { repairKin } from './family';
// ─── Сохранения: слоты, экспорт/импорт, миграции ────────────────────────────
import { emptyStats, WORLD_VERSION, type World } from './model';
import {validateFace} from './portrait';
import { RACES } from './races';
import type { Person, World as W } from './types';

const SLOT_KEY = 'otherlife_slots_v1';
export const MAX_SLOTS = 8;

interface WorldDTO {
  version: number;
  year: number;
  people: Person[];
  playerId: number | null;
  playerDead: boolean;
  pending?: W['pending'];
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
    stats: p.stats,
    gauges: {},
    needs: { hunger: 0, energy: 0, mood: 0 },
    traits: [],
    abilities: [],
    bio: p.bio.slice(-12),
    memories: p.memories.slice(-4),
    goals: [],
    secrets: [],
    rels: [],
    artifacts: p.artifacts,
    properties: p.properties,
    pets: [],
    money: p.money,
    bank: p.bank,
    job: null,
    rep: { people: 20, creatures: 15, politics: 10, family: 25, criminal: 5, academic: 15 },
    fears: [],
    desires: [],
    school: null,
    careerLevel: 0,
  };
  return minimal as unknown as Person;
}

/** Близкое окружение игрока (2 поколения родни) — полная детализация. */
function closeSetOf(w: W): Set<number> {
  const player = w.playerId != null ? w.people.get(w.playerId) : null;
  const keep = new Set<number>();
  if (!player) return keep;
  keep.add(player.id);
  let frontier = [player.id];
  for (let hop = 0; hop < 2; hop++) {
    const next: number[] = [];
    for (const id of frontier) {
      const per = w.people.get(id);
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
  const rels = p.rels;
  return {
    ...p,
    bio: p.bio.slice(full ? -20 : -6),
    memories: p.memories.slice(full ? -8 : -3),
    rels,
  };
}

export function serializeWorld(w: W): string {
  for(const p of w.people.values())migrateAssets(w,p);
  const dto: WorldDTO = {
    version: WORLD_VERSION,
    year: w.year,
    people: (() => {
      const all = [...w.people.values()];
      const close = closeSetOf(w);
      const player = w.playerId == null ? null : w.people.get(w.playerId);
      for (const r of player?.rels ?? []) if (r.met) close.add(r.with);
      return all.map(p => p.id === w.playerId || (close.has(p.id) && p.died == null) || (w.pending && p.died==null)
        ? p : p.died != null ? compactDead(p) : compactAlive(p, close.has(p.id)));
    })(),
    playerId: w.playerId,
    playerDead: w.playerDead,
    pending: w.pending,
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
  if (d.version > WORLD_VERSION || !Number.isSafeInteger(d.year)) throw new Error('Несовместимый формат мира');
  const ids = new Set<number>();
  let next = 1;
  for (const p of d.people) {
    if (!Number.isSafeInteger(p.id) || p.id < 1 || ids.has(p.id)) throw new Error('Повтор или ошибка ID');
    if (!Object.prototype.hasOwnProperty.call(RACES,p.race) || !Number.isInteger(p.born) || p.born > d.year) throw new Error('Ошибка данных персонажа');
    validateFace(p.face);
    if(p.baseStrength!==undefined&&!Number.isFinite(p.baseStrength)||p.rels?.some(r=>r.confided!==undefined&&typeof r.confided!=='boolean'))throw Error('Повреждены сведения о персонаже');
    validateLife(p,d.year);checkProject(p,d.year);
    if(p.job?.startsWith('job_')){
      const profile=JOBS.find(j=>j.id===p.job)?.profile;
      if(!profile||d.year-p.born<profile.age)throw Error('Недопустимая профессия или возраст');
    }
    validateMind(p,d.year);
    validateMedicine(p,d.year);
    validateAnnualFinance(p,d.year);
    validateEveryday(p,d.year);
    ids.add(p.id);
    next = Math.max(next, p.id + 1);
  }
  const w: W = {
    version: d.version ?? 1,
    year: d.year,
    people: new Map(d.people.map((p) => [p.id, normalizePerson(p)])),
    playerId: d.playerId,
    playerDead: !!d.playerDead,
    pending: d.pending ?? null,
    factions: new Map((d.factions ?? []).map((f) => [f.id, { ...f, atWarWith: f.atWarWith ?? [] }])),
    artifacts: new Map((d.artifacts ?? []).map((a) => [a.id, a])),
    regions: (d.regions ?? []).map((r) => ({ ...r, knownSecrets: r.knownSecrets ?? [] })),
    history: d.history ?? [],
    log: d.log ?? [],
    flags: d.flags ?? {},
    achievements: d.achievements ?? {},
    nextId: Number.isSafeInteger(d.nextId) ? Math.max(next, d.nextId) : next,
    seed: d.seed ?? 1,
    wills: d.wills ?? {},
    marriages: d.marriages ?? 0,
    playerChronicle: d.playerChronicle ?? [],
    raceMatrix: d.raceMatrix ?? {},
    dynasties: d.dynasties ?? {},
    legends: d.legends ?? [],
  };
  // проверка целостности ссылок
  validateAid(w);
  for (const p of w.people.values()) {
    validateTeam(w,p);validateOffer(w,p);
    p.rels = p.rels.filter((r) => w.people.has(r.with));
    for (const r of p.rels) {
      r.attraction ??= 0; r.respect ??= 0; r.jealousy ??= 0; r.grudge ??= 0;
      r.fear ??= 0; r.loyalty ??= 0; r.since ??= w.year;
    }
    if (p.ghostOf != null) {
      const previous=w.people.get(p.ghostOf);
      if (previous) previous.children=previous.children.filter(id=>id!==p.id);
      p.parents=p.parents.filter(id=>id!==p.ghostOf);
    }
    p.parents = p.parents.filter((id) => w.people.has(id));
    p.children = p.children.filter((id) => w.people.has(id));
    p.spouseIds = p.spouseIds.filter((id) => w.people.has(id));
    p.artifacts = p.artifacts.filter((id) => w.artifacts.has(id));
  }
  for(const p of w.people.values()){
    if(p.companions!==undefined)validateCompanions(w,p,ids);
    if(p.justice!==undefined)validateJustice(w,p,ids);
    validatePublicity(w,p);
    validateMove(w,p);validatePair(w,p);validateSign(w,p);
  }
  validateAssets(w,ids);
  validateEnterprises(w,ids);
  validateLessonHistory(w,ids);
  validateVolumes(w,ids);
  validateLines(w);
  recoverExpiredOffers(w);
  for(const p of w.people.values()){migrateCompanions(w,p);migrateJustice(w,p);migrateAssets(w,p);}
  restoreDistricts(w,(d.factions??[]).length);
  repairKin(w);
  restoreNature(w,d.version??1);
  for(const p of w.people.values())validateDial(w,p);
  validateChart(w);
  validateShoal(w);
  validateColonies(w);
  validateCrossings(w);
  validateVeins(w);
  validateDecoys(w);
  validateInk(w);
  validateMargins(w);
  validateMountains(w);
  validateBells(w);
  validateLanterns(w);
  validateSilk(w);
  validateDawns(w);
  validateCourtBook(w);
  validateWings(w);
  validateSongs(w);
  validateLandings(w);
  validateKeys(w);
  validateBenches(w);
  validateCircles(w);
  validatePledges(w);
  validateSecond(w);
  validateFire(w);
  for(const person of w.people.values())validateFolio(w,person);
  for(const person of w.people.values())validateWitnesses(w,person);
  validateSeals(w,(d.artifacts??[]).length);
  w.version=WORLD_VERSION;
  w.flags.worldStart ??= w.flags.settlement ?? w.history[0]?.year ?? w.year;
  if (w.playerId != null && !w.people.has(w.playerId)) w.playerId = null;
  return w;
}

function normalizePerson(p: Person): Person {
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
    pets: p.pets ?? [],
    illnesses: p.illnesses ?? [],
    visited: p.visited ?? [],
    jailedUntil: p.jailedUntil ?? null,
    bio: p.bio ?? [],
    memories: p.memories ?? [],
    goals: p.goals ?? [],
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
  if (Object.keys(slots).length > MAX_SLOTS) return false;
  try {
    localStorage.setItem(SLOT_KEY, JSON.stringify(slots));
    return true;
  } catch {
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
  try { return deserializeWorld(s.data); } catch { return null; }
}

export function deleteSlot(key: string): boolean {
  const slots = readSlots();
  delete slots[key];
  return writeSlots(slots);
}

const AUTOSAVE_KEY = 'otherlife_autosave_v1';

const BACKUP_KEY='otherlife_backup_v1';
export function loadBackup():W|null{
  try {
    const data=localStorage.getItem(BACKUP_KEY);
    return data?deserializeWorld(data):null;
  }catch{return null;}
}

export function autosave(w: W): boolean {
  try {
    const data=serializeWorld(w);
    const prev=localStorage.getItem(AUTOSAVE_KEY);
    if(prev===data)return true;
    try{localStorage.setItem(AUTOSAVE_KEY,data);}
    catch{
      // При нехватке места оставляем приоритет основному снимку.
      localStorage.removeItem(BACKUP_KEY);
      localStorage.setItem(AUTOSAVE_KEY,data);
    }
    if(prev){
      try{
        JSON.parse(prev);
        localStorage.setItem(BACKUP_KEY,prev);
      }catch{ /* Последняя успешная запись остаётся доступной. */ }
    }
    return true;
  } catch {
    return false;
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
  const w = deserializeWorld(json);
  if (!w.regions.length) throw new Error('Нет героя или регионов');
  return w;
}

// Closed businesses need not have an active record. Old history may lack a lesson tag.
function validateLessonHistory(w:W,ids:Set<number>){
 const shops=new Map<number,import('./enterprise').Enterprise>();
 for(const person of w.people.values())for(const v of person.ventures??[]){
  if(v.detail)shops.set(v.detail.id,v.detail);
 }
 const seen=new Set<string>();
 for(const event of w.history){
  const m=event.lesson;
  if(m===undefined)continue;
  const [a,b]=event.people??[],teacher=w.people.get(a),pupil=w.people.get(b);
  const shop=m&&shops.get(m.shop),owners=shop?.owners;
  if(!m||!Number.isSafeInteger(m.shop)||m.shop<1||m.shop>=w.nextId||
    (owners?!owners.includes(a):ids.has(m.shop))||!teacher||!pupil||a===b||event.people.length!==2||
    !Number.isSafeInteger(m.year)||m.year<Math.max(teacher.born,pupil.born)+18||
    m.year>(teacher.died??w.year)||event.year>(pupil.died??w.year)||event.year>w.year||
    !['lesson','team','left','inherited','memory'].includes(m.phase)||event.year!==m.year+(m.phase==='lesson'?0:1))
   throw Error('Некорректная запись наставничества');
  if(m.origin!==undefined){
   const o=m.origin,mentor=o&&w.people.get(o.id);
   if(!mentor||o.id===a||o.id===b||m.phase!=='lesson'||!Number.isSafeInteger(o.year)||
    !Number.isSafeInteger(o.transfer)||o.year>o.transfer||o.transfer>m.year||
    o.year<Math.max(mentor.born,teacher.born)+18||o.year>(mentor.died??w.year)||
    (shop&&!shop.handovers?.some(h=>h.from===o.id&&h.to===a&&h.year===o.transfer)))
    throw Error('Некорректная преемственность наставников');
  }
  const key=[a,m.year,m.phase==='lesson'].join('/');
  if(seen.has(key))throw Error('Повтор записи наставничества');
  seen.add(key);
 }
}
