// ─── Симуляция: единая временная шкала, автономная жизнь NPC, расы ──────────
import { clamp, fmtMoney, makeRng, type Rng } from './core';
import { ARTIFACT_CATALOG, BUSINESS_BY_ID, CALLINGS, CRESTS, ERAS, JOBS, MOTTOES, PETS, SCHOOLS, TRAITS, eraOfYear, ARTIFACT_EFFECTS, PROPERTY_BY_ID, ILLNESSES, illnessById, PROPERTY_CATALOG, type BusinessDef } from './data';
import { RACES, SECRET_FORMS, type RaceDef } from './races';
import {
  addRel, ageOf, ensureRel, lifespanOf, personAlive,
  spawnChild, worldRng, type World,
} from './model';
import type { Artifact, GameEvent, Person, World as W, Faction } from './types';
import { RACE_STORIES } from './events';

export { ageOf, addRel, ensureRel, getRel, personAlive } from './model';
export type { World } from './model';

// ─── Запись в историю ───────────────────────────────────────────────────────
export function recordHistory(w: W, type: string, title: string, text: string, people: number[]): void {
  w.history.push({ year: w.year, type, title, text, people });
  if (w.history.length > 4000) w.history.splice(0, 1500);
}

export function logLine(w: W, text: string): void {
  w.log.push(`${w.year}|${text}`);
  if (w.log.length > 1200) w.log.splice(0, 500);
}

export function bioLine(w: W, p: Person, text: string): void {
  p.bio.push({ year: w.year, text });
  if (p.bio.length > 120) p.bio.splice(0, 40);
  if (p.isPlayer) w.playerChronicle.push(`${w.year}: ${text}`);
}

/** Выход на работе по уровню энергии: вымотан платит меньше и растёт медленнее, бодрый — шанс повышения выше. */
export function workOutput(p: Person): { payMult: number; xp: number; promoBonus: number } {
  if (p.needs.energy < 15) return { payMult: 0.85, xp: 8, promoBonus: -0.04 };
  if (p.needs.energy >= 80) return { payMult: 1, xp: 15, promoBonus: 0.07 };
  return { payMult: 1, xp: 15, promoBonus: 0 };
}

// ─── Потребности ────────────────────────────────────────────────────────────
function tickNeeds(w: W, rng: Rng, p: Person): void {
  const age = ageOf(w, p);
  const growth = age < 18 ? 1.6 : 1.1;
  p.needs.hunger = clamp(p.needs.hunger + 22 * growth);
  p.needs.energy = clamp(p.needs.energy - rng.range(6, 16));
  if (p.needs.hunger > 70) p.stats.health = clamp(p.stats.health - rng.range(3, 9));
  if (p.needs.hunger > 85) p.stats.selfControl = clamp(p.stats.selfControl - rng.range(2, 6));
  if (p.needs.hunger < 30 && p.needs.energy > 50) p.stats.health = clamp(p.stats.health + rng.range(1, 3));
  if (p.needs.mood > 60 && p.needs.hunger < 50) p.stats.stability = clamp(p.stats.stability + 1);
  if (p.pets.length) {
    p.needs.mood = clamp(p.needs.mood + Math.min(6, p.pets.length * 2));
    // возраст питомцев: смерть по сроку, феникс — возрождение каждые 30 лет
    const kept: typeof p.pets = [];
    for (const pet of p.pets) {
      const def = PETS.find((x) => x.id === pet.id);
      if (!def) continue;
      const age = w.year - pet.born;
      if (def.id === 'phoenix' && pet.born > 0 && age > 30) {
        pet.born = w.year;
        p.needs.mood = clamp(p.needs.mood + 15);
        bioLine(w, p, 'Феникс возродился из пепла.');
        if (p.isPlayer) logLine(w, 'Феникс возродился — и снова с тобой.');
        kept.push(pet);
        continue;
      }
      if (def.life > 0 && pet.born > 0 && age > def.life) {
        p.needs.mood = clamp(p.needs.mood - 15);
        bioLine(w, p, `Питомец ушёл из жизни: ${def.name}.`);
        if (p.isPlayer) logLine(w, `Питомец ${def.name} умер(${def.name.endsWith('а') ? 'ла' : ''}) после ${age} лет.`);
        continue;
      }
      kept.push(pet);
    }
    p.pets = kept;
  }
  const season = w.year % 4;
  if (season === 0) p.needs.energy = clamp(p.needs.energy - 3);   // зима
  if (season === 2) p.needs.mood = clamp(p.needs.mood + 2);      // лето
  if (season === 3) p.needs.mood = clamp(p.needs.mood - 1);      // осень
  // автоматические мелкие траты на еду
  const food = Math.min(p.money, 40 + age * 2);
  if (food > 0) {
    p.money -= food;
    p.needs.hunger = clamp(p.needs.hunger - rng.range(35, 60));
    p.needs.mood = clamp(p.needs.mood + 2);
  } else {
    p.needs.mood = clamp(p.needs.mood - 5);
  }
  // сон: годовой восстановительный фон (без RNG — не сдвигает последовательность)
  p.needs.energy = clamp(p.needs.energy + 14);
  // итоги года: вымотан или высыпался
  if (p.needs.energy < 15) {
    p.stats.health = clamp(p.stats.health - 4, 1, 100);
    p.needs.mood = clamp(p.needs.mood - 6);
    if (p.isPlayer) logLine(w, 'Ты вымотан(а): здоровье −4, настроение −6 (нужен отдых).');
  } else if (p.needs.energy >= 85) {
    p.stats.health = clamp(p.stats.health + 3, 1, 100);
    p.needs.mood = clamp(p.needs.mood + 3);
    if (p.isPlayer) logLine(w, 'Высыпался(ась): бодрость года (здоровье +3, настроение +3).');
  }
  familyReact(w, p);
}

// ─── Культ Немой Звезды ────────────────────────────────────────────────────
export function cultPower(w: W): number {
  return (w.flags.cult_power as number) ?? 40;
}
export function cultFavor(w: W): number {
  return (w.flags.cult_favor as number) ?? 50;
}
function setCult(w: W, key: 'cult_power' | 'cult_favor', v: number): void {
  w.flags[key] = clamp(v, 0, 100);
}

/** Действия культа: пожертвование и ночной обряд. */
export function cultAction(w: W, p: Person, kind: 'donate' | 'ritual'): string {
  if (kind === 'donate') {
    if (p.money < 500) return 'Нужно хотя бы $500 для пожертвования.';
    p.money -= 500;
    setCult(w, 'cult_power', cultPower(w) + 3);
    setCult(w, 'cult_favor', cultFavor(w) + 8);
    p.stats.reputation = clamp(p.stats.reputation + 2);
    return `🕯 Пожертвование: −$500 · власть культа ${cultPower(w)}, благосклонность ${cultFavor(w)}.`;
  }
  if (p.needs.energy < 15) return 'Нужно 15 энергии для обряда — ты вымотан(а).';
  p.needs.energy = clamp(p.needs.energy - 15);
  setCult(w, 'cult_favor', cultFavor(w) + 12);
  setCult(w, 'cult_power', cultPower(w) + 5);
  p.stats.suspicion = clamp(p.stats.suspicion + 8);
  p.needs.mood = clamp(p.needs.mood + 4);
  return `🗡 Обряд совершён: благосклонность ${cultFavor(w)}, власть ${cultPower(w)}, подозрение +8.`;
}

/** Годовая жизнь культа: дрейф, благословение своих, гонения на чужих. */
export function cultWorldTick(w: W): void {
  const year = w.year;
  const pw = cultPower(w);
  w.flags.cult_power = clamp(pw + (pw > 40 ? -2 : pw < 40 ? 2 : 0), 0, 100);
  const fv = cultFavor(w);
  w.flags.cult_favor = clamp(fv + (fv > 50 ? -1 : fv < 50 ? 1 : 0), 0, 100); // культ забывает

  const p = w.playerId != null ? w.people.get(w.playerId) : null;
  if (!p || p.died != null) return;
  if (fv >= 80 && pw >= 60) {
    p.needs.mood = clamp(p.needs.mood + 5);
    p.stats.health = clamp(p.stats.health + 2, 1, 100);
    if (p.isPlayer) logLine(w, '✨ Культ благословил тебя: +5 настроения, +2 здоровья.');
  }
  if (pw >= 70 && fv <= 25) {
    const crng = makeRng((w.seed + year * 449 + 97) >>> 0);
    if (crng.chance(0.15)) {
      p.needs.mood = clamp(p.needs.mood - 8);
      p.stats.suspicion = clamp(p.stats.suspicion + 6);
      if (p.isPlayer) logLine(w, '🕯 Фанатики культа вышли на тебя: настроение −8, подозрение +6.');
      recordHistory(w, 'Культ', 'Нападение фанатиков', 'Культ показал силу.', [p.id]);
    }
  }
}

// ─── Караваны и торговые пути ──────────────────────────────────────────────
// ─── Прогресс эпохи: мир ускоряет или тормозит время ───────────────────────
export function worldProgress(w: W): number {
  return (w.flags.world_progress as number) ?? 0;
}

/** Множитель экономики эпохи с поправкой на прогресс мира (0..100 → ×1..1.5). */
export function techOf(w: W): number {
  return eraOfYear(w.year).tech * (1 + worldProgress(w) / 200);
}

/** Годовой прогресс: процветание ускоряет, войны и бедствия тормозят. */
export function progressWorldTick(w: W): void {
  const avgWealth = w.regions.reduce((s, r) => s + r.wealth, 0) / Math.max(1, w.regions.length);
  const avgDanger = w.regions.reduce((s, r) => s + r.danger, 0) / Math.max(1, w.regions.length);
  const wars = [...w.factions.values()].filter((f) => f.atWarWith.length > 0).length;
  let gain = 1;
  const monuments = w.history.filter((h) => h.type === 'Памятник').length;
  if (monuments >= 5) gain += 1; // наследие вдохновляет
  if (avgWealth >= 60) gain += 1;
  else if (avgWealth <= 30) gain -= 1;
  if (wars >= 2) gain -= 1;
  if (avgDanger >= 70) gain -= 1;
  gain = clamp(gain, -1, 3);
  const before = worldProgress(w);
  const after = clamp(before + gain, 0, 100);
  w.flags.world_progress = after;
  if (before < 80 && after >= 80 && w.flags.prog80 !== true) {
    w.flags.prog80 = true;
    logLine(w, '⏳ Прогресс эпохи достиг80: знания и ремёсла расцветают (доходы выше).');
  }
}

// ─── Эпидемии: региональные вспышки заражают жителей ───────────────────────
function epiRng(w: W, salt: string): Rng {
  let h = (w.seed ^ 0x9e3779b9) >>> 0;
  for (let i = 0; i < salt.length; i++) h = (Math.imul(h, 31) + salt.charCodeAt(i)) >>> 0;
  return makeRng((h ^ w.year) >>> 0);
}

/** Заражение от эпидемии (отдельный поток). Вакцина даёт полный иммунитет. */
export function infectFromEpidemic(w: W, p: Person, rng: Rng): boolean {
  if (((w.flags[`vax_${p.id}`] as number) ?? -99999) >= w.year) return false; // вакцина
  if (p.illnesses.length >= 3) return false;
  if (!rng.chance(0.15)) return false;
  const age = ageOf(w, p);
  const pool = ILLNESSES.filter((x) => !x.magical && (x.minAge == null || age >= x.minAge));
  if (!pool.length) return false;
  const total = pool.reduce((sum, x) => sum + x.freq, 0);
  let roll = rng.range(1, total);
  let picked = pool[0];
  for (const x of pool) {
    roll -= x.freq;
    if (roll <= 0) { picked = x; break; }
  }
  p.illnesses.push({ id: picked.id, sev: picked.sev });
  if (p.isPlayer) {
    w.flags[`sick_${p.id}`] = w.year;
    logLine(w, `🦠 Заразился(ась) (${picked.name}) во время эпидемии.`);
  } else bioLine(w, p, `Эпидемия: ${picked.name}.`);
  return true;
}

/** Годовая жизнь эпидемий: вспышка в3 года, ущерб региону и жителям. */
export function epidemicWorldTick(w: W): void {
  for (const r of w.regions) {
    const key = `epi_${r.id}`;
    const end = (w.flags[key] as number) ?? -1;
    const active = end >= w.year;
    if (!active) {
      const erg = epiRng(w, `start_${r.id}`);
      let chance = 0.05 + (r.danger >= 60 ? 0.04 : 0) - (r.wealth >= 70 ? 0.03 : 0);
      chance = clamp(chance, 0.01, 0.12);
      if (erg.chance(chance)) {
        w.flags[key] = w.year + 2;
        r.history.push(`${w.year}: эпидемия свирепствовала.`);
        logLine(w, `🦠 В регионе ${r.name} свирепствует эпидемия (3 года).`);
      }
      continue;
    }
    // активна: регион беднеет и пустеет
    r.wealth = clamp(r.wealth - 1);
    r.population = Math.max(20, r.population - 2);
    if (end === w.year) logLine(w, `🌱 Эпидемия в ${r.name} закончилась.`);
    // жители заражаются
    for (const p of w.people.values()) {
      if (p.died != null || p.location !== r.id) continue;
      const prng = epiRng(w, `infect_${r.id}_${p.id}`);
      infectFromEpidemic(w, p, prng);
    }
  }
}

// ─── Недвижимость: цена, доход и ветшание от состояния региона ─────────────
/** Цена недвижимости: цена региона со скидкой за опасность края. */
export function propertyPrice(w: W, regionId: string, base: number): number {
  const r = w.regions.find((x) => x.id === regionId);
  const dangerDisc = r ? clamp(1 - r.danger / 400, 0.6, 1) : 1;
  return Math.round(priceInRegion(w, regionId, base) * dangerDisc);
}

/** Годовой доход имущества и обслуживание в опасных краях. Возвращает изменение денег. */
export function propertyYear(w: W, p: Person): number {
  if (!p.properties.length) return 0;
  let delta = 0;
  const era = eraOfYear(w.year);
  for (const propId of p.properties) {
    const def = PROPERTY_BY_ID.get(propId);
    if (!def) continue;
    const reg = def.region === '__global__' ? null : w.regions.find((x) => x.id === def.region);
    if (def.income > 0) {
      const regFactor = reg ? clamp(0.6 + reg.wealth / 125 - reg.danger / 250, 0.4, 1.5) : 1;
      const inc = Math.round(def.income * techOf(w) * regFactor);
      p.money += inc;
      delta += inc;
    }
    if (def.effect) {
      const key = def.effect.stat as keyof typeof p.stats;
      p.stats[key] = clamp(p.stats[key] + def.effect.per, 0, 100);
    }
    // ветшание в опасных краях: содержание стоит1% цены в год
    if (reg && reg.danger >= 55 && ['house', 'estate', 'lair', 'tower', 'lab', 'shrine'].includes(def.kind)) {
      const upkeep = Math.round(def.price * 0.01);
      p.money = Math.max(0, p.money - upkeep);
      delta -= upkeep;
      if (p.isPlayer) {
        const uk = `upkeep_${propId}`;
        if (((w.flags[uk] as number) ?? -99999) <= w.year - 5) {
          w.flags[uk] = w.year;
          logLine(w, `🔧 Обслуживание «${def.name}» в опасном краю: −${fmtMoney(upkeep)}/год.`);
        }
      }
    }
  }
  return delta;
}

// ─── Живые реликвии: использование и годовая жизнь артефактов ──────────────
const RELIC_USE: Record<string, (p: Person) => string> = {
  weapon: (p) => {
    p.stats.strength = clamp(p.stats.strength + 3);
    p.stats.reputation = clamp(p.stats.reputation + 2);
    p.stats.suspicion = clamp(p.stats.suspicion + 4);
    return 'сила +3, слава +2, подозрение +4';
  },
  amulet: (p) => {
    p.needs.mood = clamp(p.needs.mood + 6);
    p.stats.health = clamp(p.stats.health + 3, 1, 100);
    p.stats.suspicion = clamp(p.stats.suspicion - 3);
    return 'настроение +6, здоровье +3, подозрение −3';
  },
  book: (p) => {
    p.stats.intelligence = clamp(p.stats.intelligence + 4);
    p.stats.magic = clamp(p.stats.magic + 3);
    return 'интеллект +4, магия +3';
  },
  crown: (p) => {
    p.stats.influence = clamp(p.stats.influence + 4);
    p.stats.reputation = clamp(p.stats.reputation + 2);
    return 'влияние +4, репутация +2';
  },
  ring: (p) => {
    p.needs.mood = clamp(p.needs.mood + 4);
    p.stats.agility = clamp(p.stats.agility + 2);
    return 'настроение +4, ловкость +2';
  },
  mask: (p) => {
    p.stats.reputation = clamp(p.stats.reputation + 3);
    p.stats.suspicion = clamp(p.stats.suspicion + 5);
    p.needs.mood = clamp(p.needs.mood + 3);
    return 'репутация +3, подозрение +5, настроение +3';
  },
};

/** Активное использование артефакта: раз в год, тратит силу реликвии. */
export function useArtifact(w: W, p: Person, id: number): string {
  const a = w.artifacts.get(id);
  if (!a) return 'Артефакт не найден.';
  if (a.ownerId !== p.id || !p.artifacts.includes(id)) return 'Артефакт не твой.';
  const key = `artuse_${id}`;
  if (w.flags[key] === w.year) return 'В этом году артефакт уже пробуждался.';
  if (a.power <= 0) return 'Артефакт исчерпан — сила ушла.';
  const fx = RELIC_USE[a.kind];
  if (!fx) return 'Этот артефакт нельзя пробудить.';
  const desc = fx(p);
  a.power = Math.max(0, a.power - 6);
  w.flags[key] = w.year;
  a.history.push({ year: w.year, text: `Пробуждён: ${desc}. Сила ${a.power}.` });
  bioLine(w, p, `Пробудил(а) «${a.name}»: ${desc}.`);
  return `✨ «${a.name}»: ${desc} · сила ${a.power}/10.`;
}

/** Годовая жизнь реликвий: власть и тьма питают свои, бедствия — чужие в местах силы. */
export function relicWorldTick(w: W): void {
  const p = w.playerId != null ? w.people.get(w.playerId) : null;
  const rulesRuler = w.regions.some((r) => w.flags[`gov_${r.id}`] === w.playerId);
  for (const a of w.artifacts.values()) {
    if (a.ownerId != null && p && a.ownerId === p.id && p.died == null) {
      if (rulesRuler) a.power = Math.min(10, a.power + 1);
      else if ((p.rep.criminal ?? 0) >= 60) a.power = Math.min(10, a.power + 1);
      else a.power = Math.max(0, a.power - 1); // без питания — тает
    } else if (a.ownerId == null && a.region) {
      const r = w.regions.find((x) => x.id === a.region);
      if (r && r.danger >= 70) a.power = Math.min(10, a.power + 1); // бедствия кормят место силы
    }
  }
}

/** Легенды у дома: искажённые небылицы региона вдохновляют или пугают. */
export function legendWorldTick(w: W): void {
  const p = w.playerId != null ? w.people.get(w.playerId) : null;
  if (!p || p.died != null) return;
  const near = w.legends.filter((l) => !l.used && l.region === p.location && l.distortion >= 50);
  if (!near.length) return;
  p.needs.mood = clamp(p.needs.mood + 1);
  const key = `legendspeak_${p.location}`;
  if (((w.flags[key] as number) ?? -99999) <= w.year - 5) {
    w.flags[key] = w.year;
    const lg = near[near.length - 1];
    logLine(w, `📖 В твоём краю гласят: «${lg.title}» (искажение ${lg.distortion}%).`);
  }
}

/** Шанс успешного каравана: богатство региона помогает, опасность — вредит. */
export function caravanOdds(w: W, p: Person): number {
  const region = w.regions.find((r) => r.id === p.location);
  return clamp(0.65 + (region?.wealth ?? 40) / 500 - (region?.danger ?? 40) / 300, 0.15, 0.95);
}

/** Рейд каравана: ставка $800, прибыль от богатства, потеря от опасности. */
export function runCaravan(w: W, rng: Rng, p: Person): string {
  if (ageOf(w, p) < 16) return 'Нужно 16 лет для каравана.';
  if (p.money < 800) return 'Нужно $800 на обоз.';
  if (p.needs.energy < 15) return 'Нужно 15 энергии — ты вымотан(а).';
  const region = w.regions.find((r) => r.id === p.location);
  const wealth = region?.wealth ?? 40;
  const danger = region?.danger ?? 40;
  p.money -= 800;
  p.needs.energy = clamp(p.needs.energy - 15);
  if (rng.chance(caravanOdds(w, p))) {
    const profit = Math.round(800 * rng.range(2, 4) * (0.5 + wealth / 100));
    p.money += profit;
    p.rep.people = clamp(p.rep.people + 2);
    p.stats.xp += 12;
    bioLine(w, p, `Караван: +${fmtMoney(profit)}.`);
    return `🐫 Караван дошёл: +${fmtMoney(profit)} (шанс ${Math.round(caravanOdds(w, p) * 100)}%).`;
  }
  const loss = Math.round(rng.range(200, 900) * (0.5 + danger / 100));
  p.money = Math.max(0, p.money - loss);
  p.needs.mood = clamp(p.needs.mood - 3);
  if (danger >= 60 && rng.chance(0.3)) {
    p.stats.health = clamp(p.stats.health - rng.range(3, 8), 1, 100);
  }
  bioLine(w, p, 'Караван разграблен бандитами.');
  return `🐫 Обоз перехвачен: −${fmtMoney(loss)} (опасность региона ${danger}).`;
}

/** Годовая жизнь торговых путей: богатые и безопасные кормятся, опасные беднеют. */
export function tradeWorldTick(w: W): void {
  for (const r of w.regions) {
    const score = r.wealth - r.danger;
    if (score >= 50) r.wealth = clamp(r.wealth + 1);
    else if (score <= -40) {
      r.wealth = clamp(r.wealth - 1);
      const p = w.playerId != null ? w.people.get(w.playerId) : null;
      if (p && p.location === r.id && ((w.flags[`trade_${r.id}`] as number) ?? -99999) <= w.year - 5) {
        w.flags[`trade_${r.id}`] = w.year;
        logLine(w, `⚠️ Разбой на торговых путях: ${r.name} беднеет, караваны рискованнее.`);
      }
    }
  }
}

/** Годовая реакция близких на твои поступки: криминал пугает, слава и власть радуют, долг тревожит. */
export function familyReact(w: W, p: Person): void {
  if (!p.isPlayer) return;
  // близкие: родители, супруги, дети и братья/сёстры (дети родителей)
  const kinIds = new Set<number>([...p.parents, ...p.spouseIds, ...p.children]);
  for (const par of p.parents) {
    const P = w.people.get(par);
    if (P) for (const c of P.children) kinIds.add(c);
  }
  kinIds.delete(p.id);
  const close = [...kinIds].map((id) => w.people.get(id)).filter((x): x is Person => !!x && x.died == null);
  if (!close.length) return;
  const crime = p.rep.criminal ?? 0;
  const fame = p.rep.people ?? 0;
  const inDebt = (p.debt ?? 0) >= 30000;
  const ruler = w.regions.some((r) => w.flags[`gov_${r.id}`] === p.id);
  for (const rel of close) {
    const key = `famreact_${rel.id}`;
    if (((w.flags[key] as number) ?? -99999) > w.year - 3) continue; // кулдаун 3 года
    const rr = rel.rels.find((x) => x.with === p.id);
    const bond = rr ? (rr.affection + rr.trust) / 2 : 30;
    if (bond < 30) continue; // отчуждённые — не реагируют
    let line = '';
    let phrase = '';
    if (crime >= 60) {
      rel.needs.mood = clamp(rel.needs.mood - 3);
      if (rr) rr.affection = clamp(rr.affection - 4);
      line = 'Тревожится за тебя: криминал слышно в доме';
      phrase = 'Слышали, что творишь — береги себя…';
    } else if (fame >= 70) {
      rel.needs.mood = clamp(rel.needs.mood + 3);
      if (rr) rr.affection = clamp(rr.affection + 2);
      line = 'Гордится тобой: твоя слава гремит';
      phrase = 'Мы так гордимся тобой!';
    } else if (inDebt) {
      rel.needs.mood = clamp(rel.needs.mood - 2);
      line = 'Тревожится из-за твоего долга';
      phrase = 'Все ли в порядке с деньгами?';
    } else if (ruler) {
      rel.needs.mood = clamp(rel.needs.mood + 2);
      if (rr) rr.affection = clamp(rr.affection + 1);
      line = 'Гордится: в семье правитель региона';
      phrase = 'Правитель в нашей семье!';
    } else continue;
    w.flags[key] = w.year;
    bioLine(w, rel, `${line}.`);
    logLine(w, `${rel.name}: «${phrase}»`);
  }
}

// ─── Расовые механики ───────────────────────────────────────────────────────
function tickRace(w: W, rng: Rng, p: Person): void {
  const def: RaceDef = RACES[p.race];
  if (p.race === 'human') return;
  const age = ageOf(w, p);

  for (const g of def.gauges) {
    const growth = def.growth[g.id];
    if (growth != null) p.gauges[g.id] = clamp((p.gauges[g.id] ?? 0) + growth + rng.range(-2, 2));
  }

  switch (p.race) {
    case 'vampire': {
      // жажда тянет самоконтроль
      const thirst = p.gauges.thirst ?? 0;
      if (thirst > 75) {
        p.stats.selfControl = clamp(p.stats.selfControl - rng.range(2, 7));
        p.needs.mood = clamp(p.needs.mood - 4);
      }
      if (thirst > 92 && rng.chance(0.25)) {
        recordHistory(w, 'Тьма', `${p.name} ${p.surname} потерял(а) контроль`, 'Жажда взяла верх — ночью были слышны крики.', [p.id]);
        bioLine(w, p, 'Потерял(а) контроль над жаждой.');
        p.stats.reputation = clamp(p.stats.reputation - 6);
        p.stats.suspicion = clamp(p.stats.suspicion + 10);
        p.gauges.thirst = 40;
      }
      if (age > 120 && (p.gauges.sunResist ?? 0) < 40 && rng.chance(0.05)) {
        // редкое событие: солнце настигло
      }
      break;
    }
    case 'werewolf': {
      p.gauges.moon = clamp((p.gauges.moon ?? 0) + 8);
      const ctrl = p.gauges.control ?? 50;
      if (ctrl < 30 && rng.chance(0.2)) {
        recordHistory(w, 'Зверь', `${p.name} ${p.surname} не удержал(а) облик`, 'Во время стресса зверь вырвался на свободу.', [p.id]);
        bioLine(w, p, 'Зверь вырвался на волю.');
        p.stats.reputation = clamp(p.stats.reputation - 5);
        p.stats.suspicion = clamp(p.stats.suspicion + 8);
        p.gauges.control = clamp(ctrl + 20);
      }
      break;
    }
    case 'wendigo': {
      const hunger = p.gauges.hunger ?? 0;
      if (hunger > 80) {
        p.stats.selfControl = clamp(p.stats.selfControl - rng.range(3, 8));
        p.stats.humanity = clamp(p.stats.humanity - rng.range(1, 4));
        p.gauges.humanityG = clamp((p.gauges.humanityG ?? 60) - rng.range(1, 3));
      }
      if ((p.gauges.humanityG ?? 60) < 15 && rng.chance(0.15)) {
        recordHistory(w, 'Проклятие', `${p.name} ${p.surname} почти утратил(а) человечность`, 'Голод почти стёр личность.', [p.id]);
        bioLine(w, p, 'Боролся(лась) за сохранение личности.');
        p.stats.humanity = clamp(p.stats.humanity - 5);
      }
      break;
    }
    case 'lich': {
      p.gauges.anchor = clamp((p.gauges.anchor ?? 80) - 1);
      p.gauges.mind = clamp((p.gauges.mind ?? 75) - rng.range(0, 2));
      if ((p.gauges.mind ?? 75) < 25 && rng.chance(0.12)) {
        p.memories.push('забыл(а) важное воспоминание');
        bioLine(w, p, 'Память начала подводить: воспоминания тают.');
        p.stats.intelligence = clamp(p.stats.intelligence - 3);
      }
      if ((p.gauges.anchor ?? 80) <= 5) {
        killPerson(w, rng, p, 'Якорь жизни разрушен');
      }
      break;
    }
    case 'kitsune': {
      if ((p.gauges.spirit ?? 60) < 20) p.stats.stability = clamp(p.stats.stability - 2);
      break;
    }
    case 'fallen': {
      const bal = p.gauges.balance ?? 55;
      if (bal < 30) p.stats.stability = clamp(p.stats.stability - 3);
      if (bal > 70) p.stats.humanity = clamp(p.stats.humanity + 1);
      break;
    }
    case 'ghost': {
      p.gauges.ether = clamp((p.gauges.ether ?? 60) - 1);
      if ((p.gauges.ether ?? 60) <= 5) {
        killPerson(w, rng, p, 'Дух растворился: привязанность иссякла');
      }
      break;
    }
    default:
      break;
  }

  // эволюция рангов
  const stageCount = def.stages.length;
  const neededXp = 80 + p.rank * 120;
  if (p.rank < stageCount - 1 && p.stats.xp >= neededXp && age > 16 + p.rank * 12) {
    p.rank++;
    p.stats.xp = 0;
    p.stats.level++;
    recordHistory(w, 'Сила', `${p.name} ${p.surname}: новый ранг — ${def.stages[p.rank]}`, 'Сила расы открыла новый уровень.', [p.id]);
    bioLine(w, p, `Достигнут ранг «${def.stages[p.rank]}».`);
    if (p.isPlayer) w.flags['rank_up'] = w.year;
    // открываются способности нового ранга
    for (const ab of def.abilities) {
      if (ab.unlockLevel === p.rank && !p.abilities.includes(ab.id)) p.abilities.push(ab.id);
    }
  }
  // стартовые способности
  for (const ab of def.abilities) {
    if (ab.unlockLevel === 0 && !p.abilities.includes(ab.id) && (age >= 10 || p.race !== 'hybrid')) p.abilities.push(ab.id);
  }
}

// ─── Работа, учёба, деньги ──────────────────────────────────────────────────
/** Годовой доход пенсионера: зависит от карьерного роста. */
export function pensionOf(p: Person): number {
  return 1200 + (p.careerLevel ?? 0) * 900;
}

function tickJob(w: W, rng: Rng, p: Person): void {
  if (p.jailedUntil != null && p.jailedUntil > w.year) return; // в тюрьме
  const age = ageOf(w, p);
  // пенсия: кто вышел на пенсию — получает годовой доход без работы
  if (w.flags[`retired_${p.id}`] === true) {
    if (age >= 65) {
      p.money += pensionOf(p);
      p.stats.xp += 5;
      return;
    }
    w.flags[`retired_${p.id}`] = false; // моложе 65 (новая жизнь) — отмена
  }
  if (p.school) {
    const sch = SCHOOLS.find((s) => s.id === p.school);
    if (sch) {
      if (age >= 6 + (sch.id === 'university' ? 12 : 0) && rng.chance(0.9)) {
        // учится — учится
        p.stats.intelligence = clamp(p.stats.intelligence + rng.range(1, 4));
        p.stats.xp += 20;
        p.money = Math.max(0, p.money - sch.cost / 10);
      }
      const yearsIn = w.year - (w.flags[`school_${p.id}`] as number ?? w.year);
      const startAge = (w.flags[`schoolAge_${p.id}`] as number) ?? 6;
      if (age >= startAge + sch.years) {
        p.school = null;
        p.education = sch.name;
        bioLine(w, p, `Окончил(а) ${sch.name}.`);
        if (p.isPlayer) logLine(w, `Ты окончил(а) ${sch.name}!`);
        void yearsIn;
      }
    }
    return;
  }
  if (p.job) {
    // NPC уходят на пенсию в 65+
    if (!p.isPlayer && age >= 65 && rng.chance(0.3)) {
      p.job = null;
      w.flags[`retired_${p.id}`] = true;
      bioLine(w, p, 'Вышел(ла) на пенсию.');
      return;
    }
    // NPC увольняют: экономика не жалеет (авто-поиск найдёт новое место)
    if (!p.isPlayer && age < 65 && rng.chance(0.04)) {
      p.job = null;
      bioLine(w, p, 'Уволен(а) с работы.');
      return;
    }
    const job = JOBS.find((j) => j.id === p.job);
    if (job) {
      const statVal = (p.stats as unknown as Record<string, number>)[job.stat] ?? 30;
      const out = workOutput(p);
      const mult = (1 + p.careerLevel * 0.4 + statVal / 200) * techOf(w);
      p.money += Math.round(job.pay * mult * out.payMult);
      p.stats.xp += out.xp;
      // один rng.chance — та же последовательность, но вероятность зависит от бодрости
      if (p.careerLevel < 5 && rng.chance(0.08 + statVal / 800 + out.promoBonus)) {
        p.careerLevel++;
        bioLine(w, p, `Повышение на работе: ${job.name}.`);
        if (p.isPlayer) logLine(w, `Повышение! Теперь ты ${job.name} (ур.${p.careerLevel}).`);
      }
    }
  } else if (age >= 18 && age < 75 && p.education !== null && w.flags[`retired_${p.id}`] !== true) {
    // ищет работу сам
    const avail = JOBS.filter((j) => (!j.races || j.races.includes(p.race)) && j.minLevel <= Math.max(1, Math.floor(p.stats.level + (p.stats as unknown as Record<string, number>)[j.stat] / 40)));
    if (avail.length && rng.chance(0.5)) {
      const job = rng.pick(avail);
      p.job = job.id;
      bioLine(w, p, `Устроился(лась) на работу: ${job.name}.`);
      if (p.isPlayer) logLine(w, `Новая работа: ${job.name}.`);
    }
  } else if (age >= 18 && age < 75 && p.education === null && w.flags[`retired_${p.id}`] !== true && rng.chance(0.3)) {
    const avail = JOBS.filter((j) => (!j.races || j.races.includes(p.race)) && j.minLevel <= 1);
    if (avail.length) {
      p.job = rng.pick(avail).id;
      bioLine(w, p, `Нашёл(ла) работу без образования: ${JOBS.find((j) => j.id === p.job)?.name}.`);
    }
  }
}

// ─── Отношения и семьи NPC ──────────────────────────────────────────────────
const REL_ORDER: Record<string, number> = { crush: 1.5, ex: 0.5,
  stranger: 0, acquaintance: 1, friend: 2, bestfriend: 3, rival: 2, enemy: 3,
  lover: 4, partner: 4, spouse: 5, relative: 4, mentor: 3, student: 3, ally: 3, faction: 3,
};

function upgradeRel(a: Person, b: Person, year: number): void {
  const { a: ra } = ensureRel(a, b, year);
  const score = ra.trust * 0.4 + ra.affection * 0.4 + ra.respect * 0.2;
  const cur = REL_ORDER[ra.type] ?? 0;
  if (ra.grudge > 70 && cur < 4) {
    ra.type = 'enemy';
  } else if (ra.attraction > 65 && ra.affection > 40 && cur < 3 && ra.met && ageOfSafe(a, b)) {
    ra.type = 'crush';
  } else if (ra.met && ra.affection >= 65 && ra.trust >= 40 && cur < 3) {
    // крепкая привязанность и доверие — дружба даже без «скорости» score
    ra.type = 'friend';
  } else if (score > 75 && cur < 4 && ra.met && ra.type !== 'crush') {
    ra.type = 'friend';
    if (score > 90 && cur < 3) ra.type = 'bestfriend';
  } else if (score > 85 && cur < 5 && ra.affection > 70 && ra.attraction > 50 && ageOfSafe(a, b) && cur >= 3) {
    ra.type = ra.type === 'spouse' ? 'spouse' : 'partner';
  }
}

function ageOfSafe(a: Person, b: Person): boolean {
  const ya = a.born;
  const yb = b.born;
  return Math.abs(ya - yb) < 120 || Math.max(ya, yb) - Math.min(ya, yb) < 120;
}

function tickRelationships(w: W, rng: Rng, p: Person, aliveList: Person[]): void {
  const age = ageOf(w, p);
  // знакомства: случайная выборка вместо полного скана мира
  if (age >= 6 && rng.chance(0.35)) {
    const candidates: Person[] = [];
    for (let i = 0; i < 12 && aliveList.length > 0; i++) {
      const o = aliveList[rng.range(0, aliveList.length - 1)];
      if (o.id !== p.id && canMeetSimple(p, o) && Math.abs(o.born - p.born) < 90) candidates.push(o);
    }
    if (candidates.length) {
      const other = rng.pick(candidates);
      const { a, b } = ensureRel(p, other, w.year);
      if (!a.met && rng.chance(0.7)) {
        a.met = true;
        b.met = true;
        a.knowledge = 'personal';
        b.knowledge = 'personal';
        a.affection = clamp(a.affection + rng.range(5, 25));
        b.affection = clamp(b.affection + rng.range(5, 25));
        if (p.isPlayer || other.isPlayer) logLine(w, `Знакомство: ${p.name} ${p.surname} ↔ ${other.name} ${other.surname}`);
      }
    }
  }
  // деградация и рост отношений
  for (const r of p.rels) {
    const other = w.people.get(r.with);
    if (!other) continue;
    if (r.met && r.affection > 0 && rng.chance(0.4)) r.affection = clamp(r.affection + rng.range(-3, 3));
    if (r.met && r.affection >= 55 && age >= 16 && rng.chance(0.3)) r.attraction = clamp(r.attraction + rng.range(1, 5));
    // доверие растёт к тем, кого любишь: без этого дружба не случается никогда
    if (r.met && r.affection >= 60 && r.trust < 95 && rng.chance(0.25)) r.trust = clamp(r.trust + rng.range(1, 4));
    if (r.type === 'student' && other.died == null && ageOf(w, other) < 70) {
      other.stats.xp += 12;
      other.stats.intelligence = clamp(other.stats.intelligence + 0.4);
      p.rep.academic = clamp(p.rep.academic + 0.3);
      if (p.isPlayer && rng.chance(0.25)) logLine(w, `Ученик ${other.name} ${other.surname} подрос в знаниях.`);
    }
    if (r.met && r.affection < 25 && rng.chance(0.2)) r.attraction = clamp(r.attraction - 2);
    if (r.trust > 0 && rng.chance(0.2)) r.trust = clamp(r.trust - 1);
    if (other.died != null) r.fear = clamp(r.fear - 1);
    upgradeRel(p, other, w.year);
  }
  // брак и дети у NPC (игрок женится только по своему решению)
  if (!p.isPlayer && age >= 18 && age < 70 && p.spouseIds.length === 0 && p.children.length < 6 && rng.chance(0.12)) {
    const candidates: Person[] = [];
    for (let i = 0; i < 15 && aliveList.length > 0; i++) {
      const o = aliveList[rng.range(0, aliveList.length - 1)];
      if (o.id !== p.id && !o.isPlayer && o.spouseIds.length === 0 && canMeetSimple(p, o) && Math.abs(o.born - p.born) < 25 &&
          orientationOk(p, o)) candidates.push(o);
    }
    if (candidates.length) {
      const partner = rng.pick(candidates);
      marry(w, rng, p, partner);
    }
  }
  const spouse = p.spouseIds.map((id) => personAlive(w, id)).find((s): s is Person => !!s);
  if (spouse && !p.isPlayer && !spouse.isPlayer && (w.flags['_alive'] as number) < POP_CAP && rng.chance(0.12)) {
    if (ageOf(w, p) >= 18 && ageOf(w, spouse) >= 18 && p.children.length < 5 && spouse.children.length < 5 && rng.chance(0.4)) {
      spawnChild(w, rng, p, spouse);
      bioLine(w, p, `Родился ребёнок в семье ${p.surname}.`);
      if (p.isPlayer) logLine(w, `Родился ребёнок: ${p.children.length}-й по счёту!`);
      w.flags['_alive'] = (w.flags['_alive'] as number) + 1;
    }
  }
  // разводы
  if (spouse && !p.isPlayer && !spouse.isPlayer && rng.chance(0.04)) {
    divorce(w, rng, p, spouse);
  }
  // ограничение числа связей: семья и знакомства важнее случайных
  if (p.rels.length > 90) {
    const keep = new Set<number>([...p.parents, ...p.children, ...p.spouseIds, ...p.exIds]);
    p.rels.sort((a, b) => {
      const pa = (keep.has(a.with) ? 1000 : 0) + (a.met ? 500 : 0) + a.affection + a.trust;
      const pb = (keep.has(b.with) ? 1000 : 0) + (b.met ? 500 : 0) + b.affection + b.trust;
      return pb - pa;
    });
    p.rels = p.rels.slice(0, 90);
  }
}

/** Совпадают ли ориентации: нравится ли b персоне a и наоборот. */
export function orientationOk(a: Person, b: Person): boolean {
  const likes = (self: Person, other: Person): boolean => {
    if (self.orientation === 'bi') return true;
    if (self.orientation === 'homo') return self.gender === other.gender;
    return self.gender !== other.gender;
  };
  return likes(a, b) && likes(b, a);
}

function canMeetSimple(a: Person, b: Person): boolean {
  if (a.died != null && b.born > a.died) return false;
  if (b.died != null && a.born > b.died) return false;
  return true;
}

export function marry(w: W, rng: Rng, a: Person, b: Person): void {
  if (a.spouseIds.includes(b.id) || b.spouseIds.includes(a.id)) return;
  a.spouseIds.push(b.id);
  b.spouseIds.push(a.id);
  w.marriages++;
  const { a: ra } = ensureRel(a, b, w.year);
  ra.type = 'spouse';
  ra.trust = clamp(ra.trust + 30);
  ra.affection = clamp(ra.affection + 40);
  ra.loyalty = clamp(ra.loyalty + 40);
  recordHistory(w, 'Семья', `Брак: ${a.name} ${a.surname} и ${b.name} ${b.surname}`, 'Свадьба объединила две судьбы.', [a.id, b.id]);
  bioLine(w, a, `Вступил(а) в брак с ${b.name} ${b.surname}.`);
  bioLine(w, b, `Вступил(а) в брак с ${a.name} ${a.surname}.`);
}

export function divorce(w: W, rng: Rng, a: Person, b: Person): void {
  a.spouseIds = a.spouseIds.filter((id) => id !== b.id);
  b.spouseIds = b.spouseIds.filter((id) => id !== a.id);
  if (!a.exIds.includes(b.id)) a.exIds.push(b.id);
  if (!b.exIds.includes(a.id)) b.exIds.push(a.id);
  const { a: ra, b: rb } = ensureRel(a, b, w.year);
  ra.type = 'ex';
  rb.type = 'ex';
  ra.affection = clamp(ra.affection - 50);
  rb.affection = clamp(rb.affection - 50);
  ra.grudge = clamp(ra.grudge + 25);
  rb.grudge = clamp(rb.grudge + 15);
  recordHistory(w, 'Семья', `Развод: ${a.name} ${a.surname} и ${b.name} ${b.surname}`, 'Путь разошёлся.', [a.id, b.id]);
  bioLine(w, a, `Развод с ${b.name} ${b.surname}.`);
}

// ─── Смерть и наследование ──────────────────────────────────────────────────
export function killPerson(w: W, rng: Rng, p: Person, cause: string): void {
  if (p.died != null) return;
  p.died = w.year;
  p.deathCause = cause;
  p.isPlayer = false;
  if (w.playerId === p.id) w.playerDead = true;
  // утрата супруга игроком — годовая скорбь (событие вне очереди)
  const alivePl = w.playerId != null ? w.people.get(w.playerId) : null;
  if (alivePl && alivePl.died == null && alivePl.spouseIds.includes(p.id)) {
    w.flags[`lost_${alivePl.id}`] = w.year;
  }

  recordHistory(w, 'Смерть', `${p.name} ${p.surname} умер(ла)`, `${cause}. Возраст: ${ageOf(w, p)}.`, [p.id]);
  bioLine(w, p, `Смерть: ${cause}.`);

  // власть: смерть правителя освобождает пост
  let wasGov: string | null = null;
  for (const rg of w.regions) {
    if (w.flags[`gov_${rg.id}`] === p.id) {
      wasGov = rg.id;
      delete w.flags[`gov_${rg.id}`];
      recordHistory(w, 'Власть', `Правитель ${rg.name} умер`, 'Пост свободен — нужны выборы.', [p.id]);
      logLine(w, `⚰️ Правитель региона ${rg.name} умер — пост свободен.`);
      break;
    }
  }

  // наследие: памятник заметной личности
  const notable = p.stats.influence >= 50 || (p.rep.people ?? 0) >= 70 || wasGov != null || ageOf(w, p) >= 75;
  if (notable) {
    const reg = w.regions.find((r) => r.id === p.location);
    const role = wasGov ? 'Правитель региона' : p.stats.influence >= 50 ? 'Влиятельная фигура' : ageOf(w, p) >= 75 ? 'Долгожитель' : 'Гордость народа';
    recordHistory(w, 'Памятник', `Памятник: ${p.name} ${p.surname}`, `${role} · ${reg?.name ?? p.location}.`, [p.id]);
    if (reg) reg.history.push(`${w.year}: памятник ${p.name} ${p.surname}.`);
  }

  // великий умерший может стать легендой (отдельный поток RNG)
  if (p.stats.influence >= 85) {
    const lrng = makeRng((w.seed ^ Math.imul(w.year + 1, 2654435761) ^ Math.imul(p.id + 1, 40503)) >>> 0);
    if (lrng.chance(0.35)) {
      const reg = w.regions.find((r) => r.id === p.location);
      w.legends.push({
        id: w.nextId++, year: w.year, title: `Легенда: ${p.name} ${p.surname}`,
        text: `${cause}. Говорят, дух ${p.name} всё ещё блуждает у ${reg?.name ?? 'родных мест'}.`,
        distortion: 0, region: p.location, used: false,
      });
      recordHistory(w, 'Секрет', `Легенда о ${p.name} ${p.surname}`, 'Смерть великого стала легендой.', [p.id]);
    }
  }

  // фракция: лидерство
  if (p.factionId != null) {
    const f = w.factions.get(p.factionId);
    if (f && f.leaderId === p.id) {
      const heir = f.members.map((id) => w.people.get(id)).find((m) => m && m.died == null && m.id !== p.id);
      f.leaderId = heir?.id ?? null;
      f.history.push(`${w.year}: ${p.name} ${p.surname} покинул(а) фракцию — новым лидером ${heir ? `${heir.name} ${heir.surname}` : 'никто'}.`);
      recordHistory(w, 'Фракции', `Смена власти: ${f.name}`, heir ? `Новый лидер: ${heir.name} ${heir.surname}.` : 'Фракция осталась без лидера.', [p.id]);
    }
    if (f) f.members = f.members.filter((id) => id !== p.id);
  }

  // наследование
  const heirs = p.children.map((id) => w.people.get(id)).filter((c): c is Person => !!c && c.died == null);
  if (heirs.length) {
    const willId = w.wills[String(p.id)];
    const chosen = willId ? heirs.find((h) => h.id === willId) : null;
    if (chosen) {
      // спор наследников: половина решается в суде
      const contested = heirs.length > 1 && rng.chance(0.5);
      const shareMain = contested ? 0.5 : 0.7;
      if (contested) {
        recordHistory(w, 'Наследство', `Спор о наследстве ${p.surname}`, `${heirs.length} наследника оспорили волю. Суд поделил имущество поровну.`, heirs.map((h) => h.id));
        for (const h of heirs) {
          if (h.id === chosen.id) continue;
          const rel = h.rels.find((x) => x.with === chosen.id);
          if (rel) rel.grudge = clamp(rel.grudge + 35);
          else h.rels.push({ with: chosen.id, type: 'rival', trust: 5, affection: 0, respect: 0, jealousy: 20, grudge: 35, fear: 0, loyalty: 0, attraction: 0, since: w.year, knowledge: 'personal', met: true });
        }
      }
      // завещание: основная доля наследнику
      const main = Math.round(p.money * shareMain);
      chosen.money += main;
      const others = heirs.filter((h) => h.id !== chosen.id);
      const share = others.length ? Math.round((p.money - main) / others.length) : 0;
      others.forEach((h) => { h.money += share; });
    } else {
      const share = Math.round(p.money / heirs.length);
      heirs.forEach((h) => { h.money += share; });
    }
    const primary = chosen ?? heirs[0];
    primary.artifacts.push(...p.artifacts);
    p.artifacts = [];
    primary.properties.push(...p.properties);
    p.properties = [];
    // дело, питомцы и долг — тоже часть наследства
    if (p.biz) {
      const bd = BUSINESS_BY_ID[p.biz.id];
      if (!primary.biz) {
        primary.biz = p.biz;
        recordHistory(w, 'Наследство', `Дело «${bd?.name ?? p.biz.id}» → ${primary.name}`, 'Наследник продолжил дело.', [p.id, primary.id]);
      } else {
        const sell = Math.round((bd?.cost ?? 10000) * 0.7);
        primary.money += sell;
        recordHistory(w, 'Наследство', `Дело «${bd?.name ?? p.biz.id}» продано`, `У наследника уже своё дело — компенсация ${fmtMoney(sell)}.`, [p.id, primary.id]);
      }
      p.biz = undefined;
    }
    if (p.pets.length) {
      const n = p.pets.length;
      primary.pets.push(...p.pets);
      p.pets = [];
      recordHistory(w, 'Наследство', `Питомцы → ${primary.name}`, `${n} питомец(ов) теперь у наследника.`, [p.id, primary.id]);
    }
    if ((p.debt ?? 0) > 0) {
      const d = p.debt!;
      primary.debt = (primary.debt ?? 0) + d;
      p.debt = 0;
      recordHistory(w, 'Наследство', `Долг → ${primary.name}`, `${fmtMoney(d)} — наследник продолжает платить.`, [p.id, primary.id]);
    }
    recordHistory(w, 'Наследство', `${p.name} ${p.surname} оставил(а) наследство`, `Наследник: ${primary.name} ${primary.surname}.`, [p.id, primary.id]);
  } else {
    // наследников нет — банк прощает долг, остальное исчезает с умершим
    if ((p.debt ?? 0) > 0) {
      recordHistory(w, 'Наследство', `Долг ${p.surname} списан`, 'Наследников нет — банк простил.', [p.id]);
      p.debt = 0;
    }
    p.biz = undefined;
    p.pets = [];
  }
  // привязанность призрака: игрок всегда получает шанс существовать дальше
  const wasPlayer = w.playerId === p.id;
  if (p.race !== 'ghost' && (wasPlayer || (w.people.size < 800 && rng.chance(0.05)))) {
    const ghost = spawnChild(w, rng, p, null, { forceRace: 'ghost' });
    ghost.ghostOf = p.id;
    ghost.name = p.name;
    ghost.origin = 'привязанность';
    bioLine(w, ghost, `${p.name} ${p.surname} не смог(ла) уйти: дух остался.`);
    recordHistory(w, 'Тьма', `Призрак: ${p.name} ${p.surname}`, 'Дух остался рядом с миром живых.', [ghost.id]);
  }
}

const POP_CAP = 650;

// ─── Годовой цикл ───────────────────────────────────────────────────────────
export interface YearResult {
  playerEvent: GameEvent | null;
  lines: string[];
}

// ─── Желания: исполнение или фрустрация ────────────────────────────────────
export function desireMet(w: W, p: Person, desire: string): boolean {
  const age = ageOf(w, p);
  switch (desire) {
    case 'признание рода': return p.stats.reputation >= 70;
    case 'богатство': return p.money >= 100000;
    case 'знание': return p.stats.intelligence >= 85;
    case 'спокойствие': return p.needs.mood >= 75 && p.stats.suspicion <= 25;
    case 'власть': return p.factionRank >= 3 || p.stats.influence >= 75;
    case 'любовь': return p.spouseIds.length > 0;
    case 'бессмертие': return p.rank >= 4 || age >= 120;
    case 'месть': return p.rels.some((r) => r.grudge >= 70 && (w.people.get(r.with)?.died ?? null) != null);
    case 'семья': return p.children.length >= 2;
    case 'приключения': return p.visited.length >= 3;
    case 'искупление': return p.stats.cruelty <= 20 && p.stats.reputation >= 50;
    case 'свобода': return p.factionId == null && p.stats.suspicion <= 20;
    default: return false;
  }
}

function tickAspirations(w: W, rng: Rng, p: Person): void {
  if (ageOf(w, p) < 12 || p.desires.length === 0 || !rng.chance(0.12)) return;
  const desire = rng.pick(p.desires);
  if (desireMet(w, p, desire)) {
    p.needs.mood = clamp(p.needs.mood + 10);
    p.stats.xp += 20;
    if (p.isPlayer) logLine(w, `Желание исполнено: ${desire}!`);
    bioLine(w, p, `Исполнилось желание: ${desire}.`);
  } else {
    p.needs.mood = clamp(p.needs.mood - 3);
    if (p.isPlayer && rng.chance(0.4)) logLine(w, `Мечта пока не сбылась: ${desire}.`);
  }
}

// ─── Болезни ────────────────────────────────────────────────────────────────
export function cureIllness(p: Person, rng: Rng, bonus = 0): { cured: string | null; failed: boolean } {
  if (!p.illnesses.length) return { cured: null, failed: false };
  const worst = [...p.illnesses].sort((a, b) => b.sev - a.sev)[0];
  const def = illnessById(worst.id);
  const chance = Math.min(0.95, (def?.cure ?? 0.5) + bonus);
  if (rng.chance(chance)) {
    p.illnesses = p.illnesses.filter((x) => !(x.id === worst.id && x.sev === worst.sev));
    p.stats.health = clamp(p.stats.health + 4, 1, 100);
    return { cured: def?.name ?? worst.id, failed: false };
  }
  worst.sev = Math.max(4, worst.sev - 3);
  return { cured: null, failed: true };
}

function tickIllnesses(w: W, rng: Rng, p: Person): void {
  const age = ageOf(w, p);
  if (age < 5) return;
  const region = w.regions.find((r) => r.id === p.location);
  // заражение
  if (p.illnesses.length < 3 && rng.chance(0.05 + (age > 55 ? 0.02 : 0) + (region?.danger ?? 30) / 1500 + (p.stats.health < 40 ? 0.03 : 0))) {
    const pool = ILLNESSES.filter((d) => (d.minAge ?? 0) <= age);
    if (pool.length) {
      const total = pool.reduce((s, d) => s + d.freq, 0);
      let roll = rng.range(1, total);
      let picked = pool[pool.length - 1];
      for (const d of pool) { roll -= d.freq; if (roll <= 0) { picked = d; break; } }
      p.illnesses.push({ id: picked.id, sev: picked.sev });
      bioLine(w, p, `Заболел(а): ${picked.name}.`);
      if (p.isPlayer) {
        logLine(w, `Ты заболел: ${picked.name} (тяжесть ${picked.sev}).`);
        w.flags[`sick_${p.id}`] = w.year;
      }
    }
  }
  // течение болезни
  for (const ill of p.illnesses) {
    const def = illnessById(ill.id);
    p.stats.health = clamp(p.stats.health - (def?.drain ?? 2) * (ill.sev / (def?.sev ?? 20)), 1, 100);
    p.needs.mood = clamp(p.needs.mood - ill.sev * 0.04);
    if (def?.magical && p.race !== 'human') p.stats.suspicion = clamp(p.stats.suspicion + 0.3);
  }
  // игрок получает предложение лечения каждый год болезни
  if (p.isPlayer && p.illnesses.length) w.flags[`sick_${p.id}`] = w.year;

  // лёгкие болезни проходят сами
  if (p.illnesses.length && rng.chance(0.12)) {
    const mild = p.illnesses.find((x) => x.sev < 20);
    if (mild) {
      p.illnesses = p.illnesses.filter((x) => x !== mild);
      bioLine(w, p, `Оправился(ась) от болезни ${illnessById(mild.id)?.name ?? ''}.`);
    }
  }
}

/** Последствие для NPC: арест, потеря работы, чистка подозрения. */
export function arrestNpc(w: W, rng: Rng, p: Person): void {
  p.job = null;
  p.jailedUntil = w.year + rng.range(1, 3);
  p.stats.suspicion = clamp(p.stats.suspicion - 45);
  p.needs.mood = clamp(p.needs.mood - 20);
  p.bio.push({ year: w.year, text: `Арестован(а) на ${p.jailedUntil - w.year} г.` });
  recordHistory(w, 'Правосудие', `Арест: ${p.name} ${p.surname}`, `Тюрьма до ${p.jailedUntil} г. — работа потеряна.`, [p.id]);
}

// ─── Артефакты: пассивный эффект владельца ─────────────────────────────────
function applyArtifacts(w: W, p: Person): void {
  if (!p.artifacts.length) return;
  for (const id of p.artifacts) {
    const a = w.artifacts.get(id);
    if (!a) continue;
    const fx = ARTIFACT_EFFECTS[a.kind];
    if (!fx) continue;
    for (const e of fx) {
      const key = e.stat as keyof typeof p.stats;
      p.stats[key] = clamp(p.stats[key] + e.per * a.power, 0, 100);
    }
  }
  p.stats.suspicion = clamp(p.stats.suspicion, 0, 100);
}

// ─── Война и мир фракций ───────────────────────────────────────────────────
function tickFactionWars(w: W, rng: Rng, lines: string[]): void {
  const facs = [...w.factions.values()];
  const aliveIn = (f: Faction): Person[] =>
    f.members.map((id) => w.people.get(id)).filter((x): x is Person => !!x && x.died == null);

  // мир: переговоры
  for (const f of facs) {
    if (!f.atWarWith.length) continue;
    for (const otherId of [...f.atWarWith]) {
      const other = w.factions.get(otherId);
      if (!other) { f.atWarWith = f.atWarWith.filter((x) => x !== otherId); continue; }
      if (rng.chance(0.16)) {
        f.atWarWith = f.atWarWith.filter((x) => x !== otherId);
        other.atWarWith = other.atWarWith.filter((x) => x !== f.id);
        f.history.push(`${w.year}: мир с «${other.name}».`);
        other.history.push(`${w.year}: мир с «${f.name}».`);
        recordHistory(w, 'Фракции', `Мир: ${f.name} ↔ ${other.name}`, 'Переговоры завершились мирным договором.', []);
        lines.push(`«${f.name}» и «${other.name}» заключили мир.`);
      }
    }
  }

  // война: объявление
  for (let i = 0; i < facs.length; i++) {
    for (let j = i + 1; j < facs.length; j++) {
      const a = facs[i]; const b = facs[j];
      if (a.atWarWith.includes(b.id)) continue;
      if (rng.chance(0.03) && aliveIn(a).length >= 2 && aliveIn(b).length >= 2) {
        a.atWarWith.push(b.id);
        b.atWarWith.push(a.id);
        a.history.push(`${w.year}: война с «${b.name}».`);
        b.history.push(`${w.year}: война с «${a.name}».`);
        recordHistory(w, 'Война', `Война фракций: ${a.name} ↔ ${b.name}`, 'Столкновение интересов перешло в открытую.', []);
        lines.push(`⚔️ Война: «${a.name}» против «${b.name}»!`);
      }
    }
  }

  // последствия войны: убийства и диверсии
  for (const f of facs) {
    for (const otherId of f.atWarWith) {
      const other = w.factions.get(otherId);
      if (!other) continue;
      if (!rng.chance(0.08)) continue;
      const victims = aliveIn(other).filter((x) => !x.isPlayer && ageOf(w, x) >= 16);
      if (!victims.length) continue;
      const victim = rng.pick(victims);
      if (rng.chance(0.45)) {
        killPerson(w, rng, victim, 'Убит во время войны фракций');
        recordHistory(w, 'Война', `Убийство: ${victim.name} ${victim.surname}`, `Жертва конфликта «${f.name}» ↔ «${other.name}».`, [victim.id]);
        lines.push(`Война фракций унесла жизнь: ${victim.name} ${victim.surname}.`);
      } else {
        victim.stats.health = clamp(victim.stats.health - rng.range(10, 25), 1, 100);
        victim.stats.suspicion = clamp(victim.stats.suspicion + 8);
        if (victim.isPlayer) w.flags['war_injury'] = w.year;
        recordHistory(w, 'Война', `Диверсия: ${victim.name} ${victim.surname}`, `Покушение в рамках конфликта «${f.name}» ↔ «${other.name}».`, [victim.id]);
      }
      break; // одно событие на фракцию за год
    }
  }
}

export function yearTick(w: W): YearResult {
  const rng = worldRng(w);
  w.year++;
  const lines: string[] = [];

  // смерти старых и слабых
  for (const p of [...w.people.values()]) {
    if (p.died != null) continue;
    const age = ageOf(w, p);
    const race = RACES[p.race];
    const isImmortal = p.race !== 'human' && p.race !== 'hybrid';
    const maxAge = isImmortal ? 400 + p.rank * 80 : lifespanOf(rng, p.race, p.rank * 5);

    if (age > maxAge && rng.chance(0.3 + (age - maxAge) * 0.05)) {
      killPerson(w, rng, p, 'Старость');
      continue;
    }
    // перенаселение ускоряет уход старших
    if (w.people.size > 750 && age > 45 && rng.chance(0.03)) {
      killPerson(w, rng, p, 'Старость');
      continue;
    }
    if (p.stats.health <= 5 && rng.chance(0.5)) {
      const worstIll = p.illnesses.length ? [...p.illnesses].sort((a, b) => b.sev - a.sev)[0] : null;
      killPerson(w, rng, p, worstIll ? `Болезнь: ${illnessById(worstIll.id)?.name ?? worstIll.id}` : 'Болезнь и слабость');
      continue;
    }
    if (p.race === 'hybrid' && (p.gauges.stabilityG ?? 45) < 10 && rng.chance(0.2)) {
      killPerson(w, rng, p, 'Конфликт природ');
      continue;
    }
    void race;
  }

  // обновление всех
  const aliveList = [...w.people.values()].filter((p) => p.died != null ? false : true);
  w.flags['_alive'] = aliveList.length;
  for (const p of aliveList) {
    tickNeeds(w, rng, p);
    tickRace(w, rng, p);
    tickJob(w, rng, p);
    tickRelationships(w, rng, p, aliveList);
    p.lastActiveYear = w.year;
    // опыт и уровень
    p.stats.xp += rng.range(2, 8);
    const need = p.stats.level * 100;
    if (p.stats.xp >= need && p.stats.level < 50) {
      p.stats.xp -= need;
      p.stats.level++;
      p.stats.health = clamp(p.stats.health + 2);
    }
    // отношение эпохи к сверхъестественному
    const era = eraOfYear(w.year);
    if (p.race !== 'human' && p.race !== 'hybrid') {
      const diff = era.suspicionBase - p.stats.suspicion;
      if (Math.abs(diff) > 1) p.stats.suspicion = clamp(p.stats.suspicion + Math.sign(diff) * 0.6, 0, 100);
    }
    // старение статов
    const age = ageOf(w, p);
    if (age > 35) p.stats.endurance = clamp(p.stats.endurance - rng.range(0, 2));
    if (age > 55) p.stats.strength = clamp(p.stats.strength - rng.range(0, 2));
    if (age > 30 && rng.chance(0.3)) p.stats.beauty = clamp(p.stats.beauty - 1);

    // NPC идут в школу
    if (age === 6 && !p.school && !p.education && rng.chance(0.85)) {
      p.school = 'town_school';
      w.flags[`schoolAge_${p.id}`] = 6;
    }
    if (age === 10 && !p.school && !p.education && p.stats.magic >= 50 && rng.chance(0.6)) {
      p.school = 'evermore';
      w.flags[`schoolAge_${p.id}`] = 10;
    }

    // дрейф характера со временем и от выборов
    if (rng.chance(0.07)) driftTrait(w, rng, p);

    // артефакты под влиянием владельца
    applyArtifacts(w, p);

    // болезни и мечты
    tickIllnesses(w, rng, p);
    tickAspirations(w, rng, p);

    // освобождение
    if (p.jailedUntil != null && w.year >= p.jailedUntil) {
      p.jailedUntil = null;
      p.stats.suspicion = clamp(p.stats.suspicion - 20);
      p.needs.mood = clamp(p.needs.mood + 10);
      bioLine(w, p, 'Освобождён(а).');
      if (p.isPlayer) logLine(w, 'Ты вышел(ла) на свободу.');
      recordHistory(w, 'Правосудие', `Освобождение: ${p.name} ${p.surname}`, 'Срок окончен.', [p.id]);
    }

    // богатые NPC покупают имущество
    if (!p.isPlayer && age >= 25 && p.properties.length < 3 && rng.chance(0.05)) {
      const region = w.regions.find((r) => r.id === p.location);
      const offers = (PROPERTY_CATALOG[region?.id ?? ''] ?? []).filter((x) => x.price <= p.money * 0.6);
      if (offers.length && p.money > 50000) {
        const buy = rng.pick(offers);
        p.money -= buy.price;
        p.properties.push(buy.id);
        bioLine(w, p, `Купил(а) «${buy.name}».`);
      }
    }

    // расходы на жизнь (взрослые)
    if (age >= 18) {
      const region = w.regions.find((r) => r.id === p.location);
      const hasHome = p.properties.some((id) => {
        const d = PROPERTY_BY_ID.get(id);
        return !!d && d.region === p.location && d.kind !== 'vehicle' && d.kind !== 'collection';
      });
      const luxury = w.flags[`life_${p.id}`] === 'luxury';
      const lifeCost = Math.round((200 + (region?.wealth ?? 50) * 3) * techOf(w) * (hasHome ? 0.6 : 1) * (luxury ? 2 : 1));
      if (luxury && p.isPlayer) {
        p.needs.mood = clamp(p.needs.mood + 2);
        p.stats.reputation = clamp(p.stats.reputation + 0.4);
      }
      const before = p.money;
      p.money = Math.max(0, p.money - lifeCost);
      if (before < lifeCost) {
        if (p.isPlayer) {
          p.needs.mood = clamp(p.needs.mood - 8);
          p.stats.health = clamp(p.stats.health - 3, 1, 100);
          logLine(w, `Дефицит бюджета: на жизнь не хватило $${lifeCost - before}.`);
          w.flags['broke'] = w.year;
        } else if (rng.chance(0.3)) {
          p.needs.mood = clamp(p.needs.mood - 4);
        }
      }
      // правосудие для NPC с высоким подозрением
      if (!p.isPlayer && p.stats.suspicion >= 85 && rng.chance(0.08)) arrestNpc(w, rng, p);
    }

    // банк: проценты по вкладу
    if (p.bank > 0) {
      const rate = eraOfYear(w.year).bankRate;
      p.bank += Math.round(p.bank * rate);
      if (p.bank >= 1000 && rng.chance(0.012)) {
        const lost = Math.round(p.bank * 0.35);
        p.bank -= lost;
        if (p.isPlayer) {
          logLine(w, `Банковский кризис: потеряно $${lost}!`);
          w.flags['bank_crisis'] = w.year;
        }
        recordHistory(w, 'Экономика', 'Банковский кризис', `Вклады подешевели: −35% у вкладчиков.`, [p.id]);
      }
    }

    // доход и эффекты имущества
    propertyYear(w, p);
    // рост долга по кредиту (~10% в год)
    if (p.debt != null && p.debt > 0) {
      p.debt = Math.round(p.debt * 1.1);
      if (p.isPlayer) logLine(w, `Кредит: долг вырос до ${fmtMoney(p.debt)}`);
    }
    // жалованье правителя
    if (p.isPlayer) {
      const eraIdx0 = ERAS.indexOf(eraOfYear(w.year));
      for (const rg of w.regions) {
        if (governorOf(w, rg.id) === p.id) {
          const sal = Math.round(4000 * (1 + eraIdx0 * 0.75));
          p.money += sal;
          logLine(w, `Жалованье правителя (${rg.name}): +${fmtMoney(sal)}`);
        }
      }
    }
    // доход и события своего дела
    if (p.biz) {
      const bd = BUSINESS_BY_ID[p.biz.id];
      if (bd) {
        const inc = bizIncome(w, p, bd);
        p.money += inc;
        if (p.isPlayer) logLine(w, `Дело «${bd.name}»: +${fmtMoney(inc)}`);
        // события дела — отдельный поток RNG, чтобы не сдвигать основную последовательность
        const brng = makeRng((w.seed + w.year * 131 + p.id * 7) >>> 0);
        if (brng.chance(0.15)) {
          const roll = brng.next();
          if (roll < 0.4) {
            const bonus = Math.round(inc * 1.5);
            p.money += bonus;
            if (p.isPlayer) logLine(w, `У «${bd.name}» встал спрос: +${fmtMoney(bonus)}`);
          } else if (roll < 0.75) {
            const loss = Math.min(p.money, Math.round(inc * 2));
            p.money -= loss;
            if (p.isPlayer) logLine(w, `Расходы/ограбление «${bd.name}»: −${fmtMoney(loss)}`);
          } else if (p.biz.level > 0) {
            p.biz.level -= 1;
            if (p.isPlayer) logLine(w, `Конкуренция: «${bd.name}» потеснили (ур. ${p.biz.level})`);
          }
        }
      } else {
        p.biz = undefined;
      }
    }
  }

  // рождаемость в мире — общий потолок населения
  const aliveNow = w.flags['_alive'] as number;
  if (aliveNow < POP_CAP) {
    const density = Math.min(1, 500 / Math.max(1, aliveNow));
    for (const p of aliveList) {
      const age = ageOf(w, p);
      const chance = p.isPlayer ? 0.06 : 0.05 * density;
      if (age >= 16 && age <= 45 && p.children.length < (p.isPlayer ? 6 : 4) && rng.chance(chance)) {
        const spouse = p.spouseIds.map((id) => personAlive(w, id)).find((s): s is Person => !!s);
        if (spouse && ageOf(w, spouse) >= 16 && ageOf(w, spouse) <= 45) {
          const baby = spawnChild(w, rng, p, spouse);
          w.flags['_alive'] = (w.flags['_alive'] as number) + 1;
          if (p.isPlayer) {
            bioLine(w, p, `Родился(ась) ребёнок: ${baby.name} ${baby.surname}.`);
            recordHistory(w, 'Семья', `Рождение: ${baby.name} ${baby.surname}`, `${p.name} ${p.surname} и ${spouse.name} стали родителями.`, [baby.id, p.id, spouse.id]);
          }
        }
      }
    }
  } else if (aliveNow > 750) {
    // перенаселение: естественный отбор среди взрослых
    for (const p of aliveList) {
      if (p.isPlayer) continue;
      const age = ageOf(w, p);
      if (age > 35 && rng.chance(0.04)) killPerson(w, rng, p, 'Естественный отбор');
    }
  }

  // династии и легенды
  updateDynasties(w);
  growLegends(w, rng);

  // война и мир фракций
  tickFactionWars(w, rng, lines);

  // мировые события
  worldEvent(w, rng, lines);

  // стихийные бедствия — отдельный поток RNG, чтобы не сдвигать основную последовательность
  disasterTick(w, makeRng((w.seed + w.year * 613 + 17) >>> 0), lines);

  // рост населения регионов
  for (const r of w.regions) {
    r.population = Math.max(20, r.population + rng.range(-4, 9));
  }

  // правители: регионы под их властью процветают; отставка игрока за скандал
  for (const rg of w.regions) {
    const gid = governorOf(w, rg.id);
    if (gid == null) continue;
    rg.wealth = clamp(rg.wealth + 2);
    rg.danger = clamp(rg.danger - 1);
    const gov = w.people.get(gid);
    if (gov) {
      applyApproval(w, rg, gov);
      if (gov.isPlayer) tryUnrest(w, makeRng((w.seed + w.year * 311 + rg.id.length * 17) >>> 0), rg, gov);
    }
    if (gov && gov.isPlayer) {
      const grng = makeRng((w.seed + w.year * 977 + rg.id.length * 31) >>> 0);
      if (grng.chance(0.04)) {
        delete w.flags[govKey(rg.id)];
        logLine(w, `Отставка: тебя вынудили уйти с поста правителя ${rg.name}.`);
        recordHistory(w, 'Власть', `Отставка: ${rg.name}`, 'Скандал на посту правителя.', [gov.id]);
        bioLine(w, gov, `Ушёл(ла) с поста правителя ${rg.name}.`);
      }
    }
  }

  // миграция: народ едет из бедных и опасных регионов в благополучные
  migratePopulation(w);
  // фракции: ранги, мощь, войны
  factionWorldTick(w);
  // культ: дрейф, благословение, гонения
  cultWorldTick(w);
  // торговые пути: богатство от богатства и безопасности
  tradeWorldTick(w);
  // реликвии и легенды
  relicWorldTick(w);
  legendWorldTick(w);
  // эпидемии
  epidemicWorldTick(w);
  // прогресс эпохи
  progressWorldTick(w);

  const player = w.playerId != null ? w.people.get(w.playerId) : null;
  if (player && player.died == null) checkSecretForm(w, player);
  const playerEvent = player && player.died == null ? pickPlayerEvent(w, rng, player) : null;

  return { playerEvent, lines };
}

function addRelSafe(a: Person, b: Person, patch: Partial<{ trust: number; affection: number; respect: number; jealousy: number; grudge: number; fear: number; loyalty: number; attraction: number }>): void {
  const cur = a.rels.find((r) => r.with === b.id);
  if (!cur) {
    a.rels.push({ with: b.id, type: 'stranger', trust: 15, affection: 0, respect: 0, jealousy: 0, grudge: 0, fear: 0, loyalty: 0, attraction: 0, since: 0, knowledge: 'personal', met: true });
  }
  const r = a.rels.find((x) => x.with === b.id)!;
  r.attraction = clamp(r.attraction + (patch.attraction ?? 0));
  r.trust = clamp(r.trust + (patch.trust ?? 0));
  r.affection = clamp(r.affection + (patch.affection ?? 0));
  r.respect = clamp(r.respect + (patch.respect ?? 0));
  r.jealousy = clamp(r.jealousy + (patch.jealousy ?? 0));
  r.grudge = clamp(r.grudge + (patch.grudge ?? 0));
  r.fear = clamp(r.fear + (patch.fear ?? 0));
  r.loyalty = clamp(r.loyalty + (patch.loyalty ?? 0));
  r.met = true;
}

// ─── Психология: черты меняются со временем ─────────────────────────────────
const TRAIT_DRIFT: { gain?: string; lose?: string; when: (p: Person, w: W) => boolean }[] = [
  { gain: 'kind', when: (p) => p.stats.humanity >= 80 && p.stats.cruelty <= 20 },
  { gain: 'cruel', when: (p) => p.stats.cruelty >= 70 },
  { gain: 'paranoid', when: (p) => p.stats.suspicion >= 65 },
  { gain: 'brave', when: (p) => p.stats.selfControl >= 75 && p.stats.strength >= 65 },
  { gain: 'curious', when: (p) => p.stats.intelligence >= 75 },
  { gain: 'greedy', when: (p) => p.money >= 80000 },
  { gain: 'poetic', when: (p) => p.stats.beauty >= 80 && p.stats.intelligence >= 60 },
  { lose: 'lazy', when: (p) => p.stats.level >= 8 },
  { lose: 'coward', when: (p) => p.stats.strength >= 70 },
  { lose: 'cruel', when: (p) => p.stats.humanity >= 85 },
  { lose: 'greedy', when: (p) => p.stats.humanity >= 85 && p.money < 5000 },
];

function driftTrait(w: W, rng: Rng, p: Person): void {
  for (const rule of TRAIT_DRIFT) {
    try {
      if (!rule.when(p, w)) continue;
      if (rule.gain && !p.traits.includes(rule.gain)) {
        p.traits.push(rule.gain);
        if (p.isPlayer) w.log.push(`${w.year}|Характер изменился: появилась черта «${TRAITS[rule.gain]?.name ?? rule.gain}».`);
        return;
      }
      if (rule.lose && p.traits.includes(rule.lose)) {
        p.traits = p.traits.filter((t) => t !== rule.lose);
        if (p.isPlayer) w.log.push(`${w.year}|Характер изменился: черта «${TRAITS[rule.lose]?.name ?? rule.lose}» отступила.`);
        return;
      }
    } catch { /* ignore */ }
  }
}

// ─── Династии ───────────────────────────────────────────────────────────────
export function ensureDynasty(w: W, surname: string, year: number, rng: Rng): void {
  if (w.dynasties[surname]) return;
  w.dynasties[surname] = {
    name: surname, founded: year,
    crest: rng.pick(CRESTS), motto: rng.pick(MOTTOES),
    peakWealth: 0, members: 1, alive: 1, bestRank: 0,
  };
}

function updateDynasties(w: W): void {
  const counts = new Map<string, { total: number; alive: number }>();
  for (const p of w.people.values()) {
    const c = counts.get(p.surname) ?? { total: 0, alive: 0 };
    c.total++;
    if (p.died == null) c.alive++;
    counts.set(p.surname, c);
  }
  for (const [surname, d] of Object.entries(w.dynasties)) {
    const c = counts.get(surname);
    d.members = c?.total ?? 0;
    d.alive = c?.alive ?? 0;
    if (d.alive === 0 && d.members > 3) {
      // род угас — пометка в истории один раз
      if (!d.motto.startsWith('†')) d.motto = `† ${d.motto}`;
    }
  }
  const player = w.playerId != null ? w.people.get(w.playerId) : null;
  if (player) {
    const d = w.dynasties[player.surname];
    if (d) {
      d.peakWealth = Math.max(d.peakWealth, Math.round(player.money));
      d.bestRank = Math.max(d.bestRank, player.rank);
    }
  }
}

// ─── Легенды: мифы из реальных событий, искажаются со временем ───────────────
function growLegends(w: W, rng: Rng): void {
  // старение: искажение растёт ~3% за десятилетие
  for (const lg of w.legends) {
    if (rng.chance(0.1)) lg.distortion = clamp(lg.distortion + rng.range(1, 4), 0, 96);
  }
  // новая легенда из старого события
  if (w.legends.length < 40 && rng.chance(0.12) && w.history.length > 10) {
    const candidates = w.history.filter((h) => w.year - h.year > 30 && ['Война', 'Секрет', 'Артефакты', 'Смерть', 'Фракции', 'Тьма'].includes(h.type));
    if (candidates.length) {
      const src = rng.pick(candidates);
      const region = rng.pick(w.regions);
      const distort = clamp(Math.floor((w.year - src.year) / 10) * 3, 0, 60);
      w.legends.push({
        id: w.nextId++, year: src.year, title: `Легенда: ${src.title}`,
        text: `${src.text} Говорят, отголосок этого событий до сих пор в ${region.name}.`,
        distortion: distort, region: region.id, used: false,
      });
    }
  }
}

// ─── Секретная форма ────────────────────────────────────────────────────────
export function checkSecretForm(w: W, p: Person): boolean {
  const form = SECRET_FORMS[p.race];
  if (!form) return false;
  const key = `secret_${p.race}`;
  if (w.flags[key]) return false;
  const ok = form.check({
    rank: p.rank, money: p.money, age: ageOf(w, p), artifacts: p.artifacts.length,
    gauges: p.gauges, stats: p.stats as unknown as Record<string, number>,
    factionRank: p.factionRank, traits: p.traits, children: p.children.length,
  });
  if (!ok) return false;
  w.flags[key] = true;
  for (const [k, v] of Object.entries(form.effect)) {
    const stats = p.stats as unknown as Record<string, number>;
    if (k in stats) stats[k] = clamp((stats[k] ?? 0) + Number(v), 0, 100);
  }
  p.stats.level += 3;
  p.bio.push({ year: w.year, text: `Секретная форма: ${form.name}.` });
  recordHistory(w, 'Секрет', `Секретная форма: ${form.name}`, `${p.name} ${p.surname} — ${form.desc}`, [p.id]);
  w.log.push(`${w.year}|СЕКРЕТНАЯ ФОРМА: ${form.name}! ${form.desc}`);
  w.achievements['secret_form'] = (w.achievements['secret_form'] ?? 0) + 1;
  return true;
}

// ─── Мировые события ────────────────────────────────────────────────────────
function worldEvent(w: W, rng: Rng, lines: string[]): void {
  const roll = rng.next();
  const region = rng.pick(w.regions);
  const faction = rng.pick([...w.factions.values()]);

  if (roll < 0.12) {
    const names = [...w.people.values()].filter((p) => p.died == null && p.factionId === faction.id && p.id !== faction.leaderId);
    const challenger = names.length ? rng.pick(names) : null;
    if (challenger) {
      recordHistory(w, 'Фракции', `Переворот в «${faction.name}»`, `${challenger.name} ${challenger.surname} бросает вызов лидеру.`, [challenger.id]);
      if (rng.chance(0.4)) {
        faction.leaderId = challenger.id;
        faction.history.push(`${w.year}: ${challenger.name} ${challenger.surname} захватил(а) власть.`);
        recordHistory(w, 'Фракции', `Новый лидер: ${faction.name}`, `${challenger.name} ${challenger.surname} возглавляет фракцию.`, [challenger.id]);
        bioLine(w, challenger, `Захватил(а) власть во фракции «${faction.name}».`);
        if (challenger.isPlayer) w.flags['faction_coup'] = w.year;
      } else {
        recordHistory(w, 'Фракции', `Попытка переворота провалилась`, `${challenger.name} ${challenger.surname} проиграл(а).`, [challenger.id]);
      }
      lines.push(`Переворот в «${faction.name}»!`);
    }
  } else if (roll < 0.22) {
    region.history.push(`${w.year}: тревога в регионе ${region.name}.`);
    recordHistory(w, 'Мир', `Тревога: ${region.name}`, 'Охотники усилили нажим; жители насторожились.', []);
    // охота на существ
    const targets = [...w.people.values()].filter((p) => p.died == null && p.race !== 'human' && p.location === region.id);
    if (targets.length && rng.chance(0.5)) {
      const victim = rng.pick(targets);
      if (!victim.isPlayer && rng.chance(0.3)) killPerson(w, rng, victim, 'Пойман охотниками');
      else {
        victim.stats.suspicion = clamp(victim.stats.suspicion + 12);
        if (victim.isPlayer) w.flags['hunters_after'] = w.year;
      }
      recordHistory(w, 'Охота', `Охота в ${region.name}`, `${victim.name} ${victim.surname} под прицелом Ордена охотников.`, [victim.id]);
      lines.push(`Охотники вышли на тропу в ${region.name}.`);
    }
  } else if (roll < 0.3) {
    const free = [...w.artifacts.values()].filter((a) => a.ownerId == null);
    if (free.length) {
      const art = rng.pick(free);
      art.region = region.id;
      recordHistory(w, 'Артефакты', `Артефакт обретён: ${art.name}`, `Он появился в регионе ${region.name}.`, []);
      lines.push(`Где-то в ${region.name} пробудился артефакт «${art.name}».`);
    }
  } else if (roll < 0.34) {
    // межрасовые войны и союзы
    const races = ['vampire', 'werewolf', 'witch', 'demon', 'human', 'siren', 'dragon', 'fairy'];
    const ra = rng.pick(races);
    let rb = rng.pick(races);
    if (rb === ra) rb = races[(races.indexOf(ra) + 1) % races.length];
    const key = [ra, rb].sort().join('|');
    if (rng.chance(0.55)) {
      w.raceMatrix[key] = Math.max(-100, (w.raceMatrix[key] ?? 0) - rng.range(8, 20));
      recordHistory(w, 'Война', `Война рас: ${ra} ↔ ${rb}`, 'Столкновение интересов оставило кровь и обиды.', []);
      lines.push(`Война между расами: ${ra} и ${rb}!`);
    } else {
      w.raceMatrix[key] = Math.min(100, (w.raceMatrix[key] ?? 0) + rng.range(6, 15));
      recordHistory(w, 'Мир', `Союз рас: ${ra + ' и ' + rb}`, 'Дипломаты заключили мир.', []);
      lines.push(`Союз: ${ra} и ${rb} потянулись к рукопожатию.`);
    }
  } else if (roll < 0.42) {
    const leader = faction.leaderId != null ? w.people.get(faction.leaderId) : null;
    recordHistory(w, 'Фракции', `Дипломатия: ${faction.name}`, leader
      ? `${leader.name} ${leader.surname} заключает союз с соседями.`
      : 'Фракция ищет союзника.', leader ? [leader.id] : []);
    faction.power = clamp(faction.power + rng.range(3, 10));
    faction.rep = clamp(faction.rep + rng.range(-3, 6));
  } else if (roll < 0.45) {
    const victim = rng.pick([...w.people.values()].filter((p) => p.died == null && !p.isPlayer));
    if (victim) {
      victim.stats.health = clamp(victim.stats.health - rng.range(10, 30));
      victim.money = Math.max(0, victim.money - rng.range(0, 2000));
      recordHistory(w, 'Беды', `Беда: ${victim.name} ${victim.surname}`, 'Нападение или болезнь ударила по карману и здоровью.', [victim.id]);
      if (victim.isPlayer) lines.push('Тебя настигла беда!');
    }
  }
}

/** Прибытие в регион: опасность дороги (транспорт снижает шанс вдвое), достопримечательности, попутчики. */
export function travelArrival(w: W, rng: Rng, p: Person, dest: { name: string; danger: number }, hasVehicle: boolean): string[] {
  const lines: string[] = [];
  const u = rng.next();
  if (u < dest.danger / (hasVehicle ? 400 : 200)) {
    const dmg = rng.range(5, 15);
    p.stats.health = clamp(p.stats.health - dmg, 1, 100);
    const loss = rng.range(0, 500);
    p.money = Math.max(0, p.money - loss);
    lines.push(`Дорога через ${dest.name} опасна: −${dmg} здоровья${loss ? `, потеряно $${loss}` : ''}.`);
    return lines;
  }
  const roll = rng.next();
  if (roll < 0.3) {
    p.needs.mood = clamp(p.needs.mood + 6);
    p.stats.xp += 10;
    lines.push(`Достопримечательности ${dest.name}: настроение +6, +10 опыта.`);
  } else if (roll < 0.5) {
    if (p.money >= 500) {
      p.money -= 500;
      p.needs.mood = clamp(p.needs.mood + 10);
      lines.push(`Местная ярмарка в ${dest.name}: −$500, настроение +10.`);
    } else {
      p.needs.mood = clamp(p.needs.mood + 4);
      lines.push(`Прогулка по ${dest.name}: настроение +4.`);
    }
  } else if (roll < 0.65) {
    const kin = new Set<number>([...p.parents, ...p.children, ...p.spouseIds, ...p.exIds]);
    for (const par of p.parents) for (const sib of (w.people.get(par)?.children ?? [])) kin.add(sib);
    const cand = [...w.people.values()].filter((o) =>
      o.id !== p.id && o.died == null && !kin.has(o.id) && o.spouseIds.length === 0 &&
      ageOf(w, o) >= 16 && Math.abs(o.born - p.born) <= 30 && orientationOk(p, o));
    if (cand.length) {
      const other = rng.pick(cand);
      addRel(p, other, w.year, { affection: 25, attraction: 35, trust: 10 });
      addRel(other, p, w.year, { affection: 20, attraction: 30, trust: 8 });
      lines.push(`В дороге встретился ${other.name} ${other.surname} — знакомство с симпатией.`);
    } else {
      p.needs.mood = clamp(p.needs.mood + 4);
      lines.push('Спокойная дорога: настроение +4.');
    }
  } else {
    p.needs.mood = clamp(p.needs.mood + 3);
    lines.push(`Без приключений доехал(а) до ${dest.name}: настроение +3.`);
  }
  return lines;
}

// ─── Призвание: годы работы → признание → вершина ───────────────────────────

/**
 * Год работы над призванием. +1 прогресс ( +2 при таланте: стат ≥70 ), −15 энергии, −3 настроения.
 * Пороги: 10 — начинающий, 25 — признание, 45 — выдающийся (+$20000).
 */
export function vocationWork(w: W, rng: Rng, p: Person): { msg: string; milestone: string | null } {
  const dir = w.flags[`call_${p.id}`] as string | undefined;
  const c = dir ? CALLINGS[dir] : undefined;
  if (!dir || !c) return { msg: '', milestone: null };
  const key = `callp_${p.id}_${dir}`;
  const prev = (w.flags[key] as number) ?? 0;
  const stats = p.stats as unknown as Record<string, number>;
  const talent = (stats[c.stat] ?? 40) >= 70;
  const gain = talent ? 2 : 1;
  const prog = prev + gain;
  w.flags[key] = prog;

  p.needs.energy = clamp(p.needs.energy - 15);
  p.needs.mood = clamp(p.needs.mood - 3);
  p.stats.xp += 15;
  stats[c.stat] = clamp((stats[c.stat] ?? 40) + 1);

  let msg = `${c.icon} ${c.name}: +${gain} прогресс (${prog}/45), −15 энергии`;
  let milestone: string | null = null;

  if (prev < 10 && prog >= 10) {
    p.stats.xp += 30;
    p.needs.mood = clamp(p.needs.mood + 5);
    bioLine(w, p, `Начинающий мастер: ${c.name}.`);
    milestone = '🏅 Начинающий мастер: +30 опыта!';
    msg += ` ${milestone}`;
  }
  if (prev < 25 && prog >= 25) {
    p.stats.reputation = clamp(p.stats.reputation + 10);
    p.stats.influence = clamp(p.stats.influence + 5);
    bioLine(w, p, `Признание: ${c.name}.`);
    recordHistory(w, 'Призвание', `Признание: ${c.name}`, `${p.name} ${p.surname} стал(а) известным(ой) в деле.`, [p.id]);
    milestone = '🎖️ Признание: репутация +10, влияние +5!';
    msg += ` ${milestone}`;
  }
  if (prev < 45 && prog >= 45) {
    p.stats.reputation = clamp(p.stats.reputation + 15);
    p.stats.influence = clamp(p.stats.influence + 10);
    p.money += 20000;
    bioLine(w, p, `${c.great.charAt(0).toUpperCase()}${c.great.slice(1)}: вершина пути.`);
    recordHistory(w, 'Призвание', `Вершина: ${c.great}`, `${p.name} ${p.surname}: гранты и признание, +$20000.`, [p.id]);
    milestone = `👑 ${c.great.charAt(0).toUpperCase()}${c.great.slice(1)}! +$20000`;
    msg += ` ${milestone}`;
  }
  void rng;
  return { msg, milestone };
}

// ─── Питомцы: прогулка с последствиями ──────────────────────────────────────

export function walkPet(w: W, rng: Rng, p: Person): string {
  if (!p.pets.length) return 'У тебя нет питомца.';
  if (p.needs.energy < 10) return 'Нужно 10 энергии на прогулку.';
  const pet = rng.pick(p.pets);
  const def = PETS.find((x) => x.id === pet.id);
  p.needs.energy = clamp(p.needs.energy - 10);
  p.needs.mood = clamp(p.needs.mood + 12);
  p.stats.xp += 8;
  const roll = rng.next();
  if (roll < 0.25) {
    const find = rng.range(20, 150);
    p.money += find;
    return `🐾 Прогулка с ${def?.name ?? 'питомцем'}: нашёл(ла) $${find}, настроение +12.`;
  }
  if (roll < 0.45) {
    p.needs.mood = clamp(p.needs.mood + 6);
    return `🐾 ${def?.name ?? 'Питомец'} привлёк(ла) внимание: знакомство ближе, настроение +18.`;
  }
  return `🐾 Прогулка с ${def?.name ?? 'питомцем'}: −10 энергии, настроение +12.`;
}

// ─── Кредиты: лимит, долг, переплата, погашение ──────────────────────────────

export function creditLimit(w: W, p: Person): number {
  const eraIdx = ERAS.indexOf(eraOfYear(w.year));
  return Math.round((10000 + p.stats.influence * 100 + p.careerLevel * 5000) * (1 + eraIdx * 0.5));
}

export function takeCredit(w: W, p: Person): string {
  const limit = creditLimit(w, p);
  const debt = p.debt ?? 0;
  const room = Math.floor((limit - debt) / 1000) * 1000;
  if (room < 1000) return `Лимит кредита исчерпан: ${fmtMoney(limit)}.`;
  p.money += room;
  p.debt = Math.round(debt + room * 1.15);
  w.flags[`credit_${p.id}`] = 'taken';
  bioLine(w, p, `Взял(а) кредит ${fmtMoney(room)} (долг ${fmtMoney(p.debt)}).`);
  recordHistory(w, 'Банк', `Кредит: ${fmtMoney(room)}`, `Долг ${fmtMoney(p.debt)} с переплатой 15%.`, [p.id]);
  return `💳 Кредит ${fmtMoney(room)} получен. Долг: ${fmtMoney(p.debt)} (переплата 15%).`;
}

export function repayCredit(w: W, p: Person): string {
  const debt = p.debt ?? 0;
  if (debt <= 0) return 'Кредита нет.';
  const pay = Math.min(p.money, debt);
  if (pay < 1) return 'Нечем платить — денег нет.';
  p.money -= pay;
  p.debt = Math.round(debt - pay);
  if (p.debt <= 0) {
    p.debt = 0;
    w.flags[`creditrepaid_${p.id}`] = true;
    bioLine(w, p, 'Полностью погасил(а) кредит.');
    return `💳 Долг погашен полностью — ${fmtMoney(pay)}. Чисто перед банком!`;
  }
  bioLine(w, p, `Внёс(ла) ${fmtMoney(pay)} по кредиту.`);
  return `💳 Внесено ${fmtMoney(pay)}. Остаток долга: ${fmtMoney(p.debt)}.`;
}

// ─── Забота о близких: лечение родных и визиты ──────────────────────────────

/** Оплатить лечение болезни близкого. */
export function careForRelative(w: W, rng: Rng, p: Person, targetId: number): string {
  const t = w.people.get(targetId);
  if (!t || t.died != null) return 'Этого человека больше нет.';
  if (!t.illnesses.length) return `${t.name} ${t.surname} не болеет.`;
  const worst = [...t.illnesses].sort((a, b) => b.sev - a.sev)[0];
  const def = illnessById(worst.id);
  const price = def?.price ?? 1500;
  if (p.money < price) return `Лечение «${def?.name ?? 'болезни'}» стоит ${fmtMoney(price)} — не хватает.`;
  p.money -= price;
  const res = cureIllness(t, rng, 0.15);
  if (res.cured) {
    bioLine(w, p, `Оплатил(а) лечение ${t.name} ${t.surname}: ${res.cured}.`);
    return `🩺 ${t.name} ${t.surname} вылечен(а) от «${res.cured}» — ${fmtMoney(price)}.`;
  }
  bioLine(w, p, `Оплатил(а) лечение ${t.name} ${t.surname}, но лучше не стало.`);
  return `🩺 Лечение ${t.name} не помогло (тяжесть спала) — ${fmtMoney(price)}.`;
}

/** Навестить близких раз в год: всем живым родным +8 настроения, тебе +4. */
export function visitFamily(w: W, p: Person): string {
  if (((w.flags[`visit_${p.id}`] as number) ?? -1) > w.year) return 'В этом году ты уже навещал(а) близких.';
  const kinIds = new Set([...p.parents, ...p.children, ...p.spouseIds]);
  for (const par of p.parents) {
    const parent = w.people.get(par);
    if (parent) for (const s of parent.children) kinIds.add(s);
  }
  const alive = [...kinIds].map((id) => w.people.get(id)).filter((x): x is Person => !!x && x.died == null && x.id !== p.id);
  if (!alive.length) return 'Близкие не найдены.';
  if (p.money < 100) return 'Нужно $100 на угощение.';
  if (p.needs.energy < 10) return 'Нужно 10 энергии.';
  p.money -= 100;
  p.needs.energy = clamp(p.needs.energy - 10);
  p.needs.mood = clamp(p.needs.mood + 4);
  p.stats.xp += 5;
  for (const x of alive) x.needs.mood = clamp(x.needs.mood + 8);
  w.flags[`visit_${p.id}`] = w.year + 1;
  bioLine(w, p, `Навестил(а) близких (${alive.length} чел.).`);
  return `🏠 Навестил(а) ${alive.length} близких: их настроение +8, твоё +4.`;
}

// ─── Кузница чудес: рукотворные артефакты ───────────────────────────────────

const CRAFT_TIERS = {
  simple: { magic: 30, cost: 2000, power: 2, base: 0.55, label: 'Простой оберег' },
  art: { magic: 50, cost: 10000, power: 4, base: 0.45, label: 'Мастерский артефакт' },
  grand: { magic: 70, cost: 40000, power: 7, base: 0.35, label: 'Великое творение' },
} as const;
export type CraftTier = keyof typeof CRAFT_TIERS;

export function craftArtifact(w: W, rng: Rng, p: Person, tier: CraftTier): string {
  const t = CRAFT_TIERS[tier];
  if (ageOf(w, p) < 16) return 'Кузница — с 16 лет.';
  if (p.stats.magic < t.magic) return `Нужна магия ${t.magic} (сейчас ${Math.round(p.stats.magic)}).`;
  if (p.money < t.cost) return `Материалы стоят ${fmtMoney(t.cost)} — не хватает.`;
  p.money -= t.cost;
  p.needs.energy = clamp(p.needs.energy - 20);
  const chance = clamp(t.base + (p.stats.magic - t.magic) / 200 + p.stats.intelligence / 500, 0.15, 0.9);
  if (!rng.chance(chance)) {
    p.stats.xp += 5;
    bioLine(w, p, 'Кузница: работа пошла в брак.');
    return `🛠️ Работа пошла в брак (шанс был ${Math.round(chance * 100)}%) — −${fmtMoney(t.cost)}, −20 энергии.`;
  }
  const kind = rng.pick(Object.keys(ARTIFACT_EFFECTS));
  const pool = ARTIFACT_CATALOG.filter((x) => x.kind === kind);
  const tpl = pool.length ? rng.pick(pool) : null;
  const id = (w.flags['crafted_seq'] as number) ?? 500000;
  w.flags['crafted_seq'] = id + 1;
  const art: Artifact = {
    id,
    name: tpl ? `${tpl.name} Мастера` : 'Изделие кузницы',
    kind,
    power: t.power,
    origin: `Создано руками ${p.name} ${p.surname} (${w.year})`,
    ownerId: p.id,
    region: null,
    history: [{ year: w.year, text: `Создано в кузнице: ${t.label}.` }],
  };
  w.artifacts.set(id, art);
  p.artifacts.push(id);
  w.flags[`crafted_${p.id}`] = ((w.flags[`crafted_${p.id}`] as number) ?? 0) + 1;
  p.stats.xp += 30;
  recordHistory(w, 'Кузница', `Создан артефакт: ${art.name}`, `${p.name} ${p.surname} — ${t.label}.`, [p.id]);
  bioLine(w, p, `Создал(а) артефакт «${art.name}».`);
  return `✨ ${t.label} удался: «${art.name}» (сила ${t.power}). +30 опыта.`;
}

/** Цена имущества зависит от богатства региона: бедно — дёшево, богато — дорого. */
export function priceInRegion(w: W, regionId: string, base: number): number {
  const r = w.regions.find((x) => x.id === regionId);
  const wealth = r?.wealth ?? 50;
  return Math.round(base * (0.7 + wealth / 150));
}

// ─── Стихийные бедствия: голод, пожары, эпидемии, бури ──────────────────────

interface DisasterDef {
  kind: string;
  icon: string;
  name: string;
  applyRegion: (r: { wealth: number; danger: number; population: number }) => void;
}

const DISASTERS: DisasterDef[] = [
  { kind: 'famine', icon: '🌾', name: 'Голод', applyRegion: (r) => { r.wealth -= 12; r.danger += 4; } },
  { kind: 'fire', icon: '🔥', name: 'Пожар', applyRegion: (r) => { r.wealth -= 8; r.population = Math.max(20, r.population - 15); } },
  { kind: 'plague', icon: '☠️', name: 'Эпидемия', applyRegion: (r) => { r.wealth -= 6; r.danger += 8; r.population = Math.max(20, r.population - 20); } },
  { kind: 'storm', icon: '⛈️', name: 'Сильная буря', applyRegion: (r) => { r.wealth -= 5; r.danger += 5; } },
  { kind: 'bandits', icon: '🗡️', name: 'Налёт бандитов', applyRegion: (r) => { r.danger += 10; r.wealth -= 5; } },
  { kind: 'boom', icon: '💎', name: 'Жила руды', applyRegion: (r) => { r.wealth += 10; } },
];

/** Применить конкретное бедствие к региону (и игроку, если он там). */
export function applyDisaster(w: W, rng: Rng, lines: string[], kind: string, regionId: string): void {
  const d = DISASTERS.find((x) => x.kind === kind);
  const r = w.regions.find((x) => x.id === regionId);
  if (!d || !r) return;
  d.applyRegion(r);
  r.wealth = clamp(r.wealth, 0, 100);
  r.danger = clamp(r.danger, 0, 100);
  r.history.push(`${w.year}: ${d.icon} ${d.name}.`);
  const player = w.playerId != null ? w.people.get(w.playerId) : null;
  const here = player && player.died == null && player.location === regionId;
  let tail = '';
  if (here) {
    switch (d.kind) {
      case 'famine':
        player.needs.mood = clamp(player.needs.mood - 12);
        player.money = Math.max(0, player.money - Math.min(player.money, 1000));
        tail = ' Ты пострадал(а): настроение −12, −$1000.';
        break;
      case 'fire':
        player.money = Math.max(0, player.money - Math.min(player.money, 2000));
        player.stats.health = clamp(player.stats.health - 5, 1, 100);
        tail = ' Ты пострадал(а): −$2000, здоровье −5.';
        break;
      case 'plague':
        player.stats.health = clamp(player.stats.health - 12, 1, 100);
        player.needs.mood = clamp(player.needs.mood - 8);
        tail = ' Ты заболел(а): здоровье −12, настроение −8.';
        break;
      case 'storm':
        player.stats.health = clamp(player.stats.health - 6, 1, 100);
        player.money = Math.max(0, player.money - Math.min(player.money, 800));
        tail = ' Ты пострадал(а): здоровье −6, −$800.';
        break;
      case 'bandits':
        player.money = Math.max(0, player.money - Math.min(player.money, 1500));
        player.stats.health = clamp(player.stats.health - 6, 1, 100);
        tail = ' Ты ограблен(а): −$1500, здоровье −6.';
        break;
      case 'boom':
        player.money += 1500;
        tail = ' Ты подобрал(а) кусок руды: +$1500.';
        break;
    }
    bioLine(w, player, `Пережил(а) бедствие: ${d.name} в ${r.name}.`);
  }
  // эпидемия забирает жителей региона
  if (d.kind === 'plague') {
    const victims = [...w.people.values()].filter((x) => x.died == null && !x.isPlayer && x.location === regionId).slice(0, 2);
    for (const v of victims) killPerson(w, rng, v, `Эпидемия: ${r.name}`);
  }
  const msg = `${d.icon} Бедствие: ${d.name} в ${r.name}.${tail}`;
  r.history.push(`${w.year}: ${msg}`);
  lines.push(msg);
  logLine(w, msg);
}

/** Шанс бедствия в этом году (отдельный поток RNG). Возвращает, было ли бедствие. */
export function disasterTick(w: W, rng: Rng, lines: string[]): boolean {
  if (!rng.chance(0.18)) return false;
  const total = DISASTERS.reduce((s, d) => s + (d.kind === 'boom' ? 1 : 2), 0);
  let roll = rng.range(1, total);
  let picked = DISASTERS[0];
  for (const d of DISASTERS) {
    roll -= d.kind === 'boom' ? 1 : 2;
    if (roll <= 0) { picked = d; break; }
  }
  const r = w.regions[rng.range(0, w.regions.length - 1)];
  applyDisaster(w, rng, lines, picked.kind, r.id);
  return true;
}

// ─── Власть: выборы и управление регионом ───────────────────────────────────

function govKey(regionId: string): string {
  return `gov_${regionId}`;
}

/** ID живого правителя региона или null. */
export function governorOf(w: W, regionId: string): number | null {
  const id = w.flags[govKey(regionId)] as number | undefined;
  if (id == null) return null;
  const person = w.people.get(id);
  return person && person.died == null ? id : null;
}

/** Причина, по которой нельзя баллотироваться, или null — можно. */
export function canRunForOffice(w: W, p: Person, regionId: string): string | null {
  if (ageOf(w, p) < 18) return 'Нужно быть старше 18';
  if (governorOf(w, regionId) != null) return 'Место правителя уже занято';
  if (p.stats.influence < 30) return 'Нужно влияние 30';
  if (p.stats.reputation < 30) return 'Нужно репутацию 30';
  if (p.money < 15000) return 'Кампания стоит $15 000';
  return null;
}

export function runForOffice(w: W, rng: Rng, p: Person, regionId: string): { won: boolean; msg: string } {
  const blocked = canRunForOffice(w, p, regionId);
  if (blocked) return { won: false, msg: blocked };
  p.money -= 15000;
  const r = w.regions.find((x) => x.id === regionId);
  const name = r?.name ?? regionId;
  const chance = clamp(0.35 + p.stats.influence / 250 + p.stats.reputation / 400, 0.1, 1);
  if (rng.chance(chance)) {
    w.flags[govKey(regionId)] = p.id;
    p.stats.xp += 50;
    recordHistory(w, 'Власть', `Избран правителем: ${name}`, `${p.name} ${p.surname} выиграл(а) выборы.`, [p.id]);
    bioLine(w, p, `Избран(а) правителем региона ${name}.`);
    if (r) r.history.push(`${w.year}: ${p.name} ${p.surname} избран(а) правителем.`);
    return { won: true, msg: `👑 Ты избран(а) правителем ${name}! Жалованье ежегодно, +50 опыта.` };
  }
  p.stats.influence = clamp(p.stats.influence - 3);
  recordHistory(w, 'Власть', `Выборы проиграны: ${name}`, 'Кампания не удалась.', [p.id]);
  if (r) r.history.push(`${w.year}: ${p.name} ${p.surname} проиграл(а) выборы.`);
  return { won: false, msg: `Выборы проиграны: ${name}. Влияние −3.` };
}

/** Указы правителя: раз в год проверяется в интерфейсе. */
export type GovAction = 'tax' | 'guard' | 'fair' | 'charity';

type RegionObj = W['regions'][number];

/** Одобрение жителей региона (0..100, по умолчанию 50). */
export function approvalOf(w: W, regionId: string): number {
  return (w.flags[`appr_${regionId}`] as number) ?? 50;
}

function shiftApproval(w: W, regionId: string, delta: number): number {
  const next = clamp(approvalOf(w, regionId) + delta, 0, 100);
  w.flags[`appr_${regionId}`] = next;
  return next;
}

/** Годовые последствия одобрения: довольные кормят регион и правителя, недовольные бунтуют. */
export function applyApproval(w: W, rg: RegionObj, gov: Person): void {
  const appr = approvalOf(w, rg.id);
  if (appr >= 70) {
    rg.wealth = clamp(rg.wealth + 1);
    rg.population = Math.max(20, rg.population + Math.round((appr - 50) / 20));
    if (gov.isPlayer) {
      gov.stats.influence = clamp(gov.stats.influence + 1);
      logLine(w, `Жители ${rg.name} довольны: богатство +1, влияние +1, народ прибывает.`);
    }
  } else if (appr <= 25) {
    rg.wealth = clamp(rg.wealth - 1);
    rg.danger = clamp(rg.danger + 2);
    rg.population = Math.max(20, rg.population - 2);
    if (gov.isPlayer) logLine(w, `Жители ${rg.name} недовольны: богатство −1, опасность +2, народ уходит.`);
  } else {
    rg.population = Math.max(20, rg.population + Math.round((appr - 50) / 20));
  }
  // память толпы дрейфует к норме
  const drift = appr > 50 ? -2 : appr < 50 ? 2 : 0;
  w.flags[`appr_${rg.id}`] = clamp(appr + drift, 0, 100);
}

/** Годовая жизнь фракций: ранги игрока за заслуги/подозрения, мощь фракций, войны и мир. */
export function factionWorldTick(w: W): void {
  const year = w.year;
  const player = w.playerId != null ? w.people.get(w.playerId) : null;

  // — ранги игрока: исключение → понижение → повышение —
  if (player && player.died == null && player.factionId != null) {
    const f = w.factions.get(player.factionId);
    if (f) {
      const susp = player.stats.suspicion;
      if (susp >= 90) {
        f.members = f.members.filter((id) => id !== player.id);
        f.history.push(`${year}: исключили ${player.name} ${player.surname}.`);
        player.factionId = null;
        player.factionRank = 0;
        recordHistory(w, 'Фракция', `Исключён: ${f.name}`, 'Фракция отвергла тебя из-за подозрений.', [player.id]);
        bioLine(w, player, `Исключён(а) из фракции «${f.name}».`);
        logLine(w, `🚫 Фракция «${f.name}» исключила тебя (подозрение ${Math.round(susp)}).`);
      } else {
        const dKey = `fdemote_${f.id}`;
        const pKey = `fpromo_${f.id}`;
        const cd = (key: string) => ((w.flags[key] as number) ?? -99999) <= year - 3;
        if (susp >= 60 || (player.stats.influence < 10 && player.factionRank >= 2)) {
          if (player.factionRank > 0 && cd(dKey)) {
            player.factionRank -= 1;
            w.flags[dKey] = year;
            f.history.push(`${year}: ${player.name} понижен(а) в ранге.`);
            logLine(w, `⬇️ Фракция «${f.name}» понизила тебя: ${f.ranks[player.factionRank]}.`);
          }
        } else if (player.factionRank < 4 && player.stats.influence >= 30 + player.factionRank * 15 && cd(pKey)) {
          player.factionRank += 1;
          w.flags[pKey] = year;
          f.history.push(`${year}: ${player.name} произведён(а) в «${f.ranks[player.factionRank]}».`);
          bioLine(w, player, `Новый ранг во фракции «${f.name}»: ${f.ranks[player.factionRank]}.`);
          logLine(w, `⬆️ Фракция «${f.name}» повысила тебя: ${f.ranks[player.factionRank]}.`);
        }
      }
    }
  }

  // — жизнь фракций: мощь, репутация, войны —
  for (const f of w.factions.values()) {
    f.power = clamp(f.power + (f.members.length >= 8 ? 1 : f.members.length <= 2 ? -1 : 0));
    if (f.rep > 0) f.rep -= 1;
    else if (f.rep < 0) f.rep += 1;

    // мир через5 лет войны (флаг начала войны)
    for (const otherId of [...f.atWarWith]) {
      const a = Math.min(f.id, otherId);
      const b = Math.max(f.id, otherId);
      const started = (w.flags[`war_${a}_${b}`] as number) ?? year;
      if (year - started >= 5) {
        const other = w.factions.get(otherId);
        f.atWarWith = f.atWarWith.filter((x) => x !== otherId);
        if (other) other.atWarWith = other.atWarWith.filter((x) => x !== f.id);
        f.history.push(`${year}: мир с ${other?.name ?? '?'}.`);
        if (other) other.history.push(`${year}: мир с ${f.name}.`);
        delete w.flags[`war_${a}_${b}`];
        if (player && (player.factionId === f.id || player.factionId === otherId)) {
          logLine(w, `🕊 Мир: ${f.name} и ${other?.name} заключили мир.`);
        }
      }
    }

    // новая война — отдельный поток RNG (не двигает основную последовательность)
    if (f.atWarWith.length === 0) {
      const frng = makeRng((w.seed + year * 733 + f.id * 131) >>> 0);
      const targets = [...w.factions.values()].filter((o) => o.id !== f.id && o.atWarWith.length === 0);
      if (targets.length && frng.chance(0.06)) {
        const other = frng.pick(targets);
        f.atWarWith.push(other.id);
        other.atWarWith.push(f.id);
        w.flags[`war_${Math.min(f.id, other.id)}_${Math.max(f.id, other.id)}`] = year;
        f.history.push(`${year}: война с ${other.name}.`);
        other.history.push(`${year}: война с ${f.name}.`);
        if (player && (player.factionId === f.id || player.factionId === other.id)) {
          logLine(w, `⚔️ Война: ${f.name} против ${other.name}!`);
        }
      }
    }
  }
}

/** Миграция: народ уходит из бедных и опасных регионов в богатые и безопасные. */
export function migratePopulation(w: W): void {
  const scored = w.regions.map((r) => ({ r, score: r.wealth - r.danger * 2 }));
  if (scored.length < 2) return;
  scored.sort((a, b) => b.score - a.score);
  const best = scored[0];
  const worst = scored[scored.length - 1];
  if (!best || !worst || best.r === worst.r) return;
  const diff = best.score - worst.score;
  if (diff < 15) return; // региональные различия малы — никто не едет
  const flow = Math.min(4, Math.max(1, Math.round(diff / 10)));
  worst.r.population = Math.max(20, worst.r.population - flow);
  best.r.population = Math.min(300, best.r.population + flow);
  const govWorst = w.flags[`gov_${worst.r.id}`];
  const govBest = w.flags[`gov_${best.r.id}`];
  if (govWorst != null || govBest != null) {
    const playerGovHere = govWorst === w.playerId || govBest === w.playerId;
    if (playerGovHere) {
      logLine(w, `🚶 Миграция: ${flow} чел. переехало: ${worst.r.name} → ${best.r.name}.`);
    }
  }
}

/** Бунт при крайне низком одобрении (отдельный поток RNG). */
export function tryUnrest(w: W, rng: Rng, rg: RegionObj, gov: Person): boolean {
  if (approvalOf(w, rg.id) > 20) return false;
  if (!rng.chance(0.15)) return false;
  delete w.flags[`gov_${rg.id}`];
  w.flags[`appr_${rg.id}`] = 40;
  gov.stats.influence = clamp(gov.stats.influence - 5);
  gov.needs.mood = clamp(gov.needs.mood - 10);
  recordHistory(w, 'Власть', `Бунт: ${rg.name}`, `${gov.name} ${gov.surname} изгнан(а) жителями с поста.`, [gov.id]);
  bioLine(w, gov, `Изгнан(а) с поста правителя ${rg.name} (бунт).`);
  if (gov.isPlayer) logLine(w, `Бунт в ${rg.name}: тебя изгнали с поста!`);
  return true;
}

export function governorAction(w: W, p: Person, regionId: string, kind: GovAction): string {
  if (governorOf(w, regionId) !== p.id) return 'Ты не правитель этого региона.';
  const r = w.regions.find((x) => x.id === regionId);
  if (!r) return 'Регион не найден.';
  const spend = (cost: number): string | null => {
    if (p.money < cost) return `Не хватает ${fmtMoney(cost - p.money)}.`;
    p.money -= cost;
    return null;
  };
  if (kind === 'tax') {
    const gain = 10000;
    p.money += gain;
    r.danger = clamp(r.danger + 6);
    p.stats.reputation = clamp(p.stats.reputation - 5);
    p.stats.influence = clamp(p.stats.influence - 3);
    const appr = shiftApproval(w, regionId, -12);
    r.history.push(`${w.year}: правитель собрал(а) тяжёлую дань.`);
    return `💰 Дань: +${fmtMoney(gain)}, но народ недоволен (опасность +6, репутация −5, одобрение ${appr}/100).`;
  }
  if (kind === 'guard') {
    const err = spend(8000);
    if (err) return err;
    r.danger = clamp(r.danger - 10);
    p.stats.reputation = clamp(p.stats.reputation + 3);
    const appr = shiftApproval(w, regionId, 4);
    r.history.push(`${w.year}: стражу усилили.`);
    return `🛡️ Страж усилен: −$8000, опасность −10, репутация +3, одобрение ${appr}/100.`;
  }
  if (kind === 'fair') {
    const err = spend(6000);
    if (err) return err;
    r.wealth = clamp(r.wealth + 7);
    p.stats.reputation = clamp(p.stats.reputation + 4);
    const appr = shiftApproval(w, regionId, 7);
    r.history.push(`${w.year}: устроили ярмарку.`);
    return `🎡 Ярмарка: −$6000, богатство +7, репутация +4, одобрение ${appr}/100.`;
  }
  const err = spend(10000);
  if (err) return err;
  r.wealth = clamp(r.wealth + 4);
  p.stats.influence = clamp(p.stats.influence + 5);
  p.stats.reputation = clamp(p.stats.reputation + 6);
  const appr = shiftApproval(w, regionId, 12);
  r.history.push(`${w.year}: правитель помог бедным.`);
  return `❤️ Помощь бедным: −$10000, влияние +5, репутация +6, богатство +4, одобрение ${appr}/100.`;
}

// ─── Своё дело: пассивный доход с эпохами и вложениями ──────────────────────

/** Годовой доход от дела: база × (1 + 0.25·ур.) × эпоха × богатство региона. */
export function bizIncome(w: W, p: Person, bd: BusinessDef): number {
  const region = w.regions.find((r) => r.id === p.location);
  const wealthMult = 0.6 + (region?.wealth ?? 50) / 100;
  return Math.round(bd.income * (1 + (p.biz?.level ?? 0) * 0.25) * techOf(w) * wealthMult);
}

export function openBusiness(w: W, p: Person, id: string): string {
  const bd = BUSINESS_BY_ID[id];
  if (!bd) return 'Такого дела нет.';
  if (p.biz) return 'У тебя уже есть дело — сначала продай старое.';
  if (ageOf(w, p) < 18) return 'Дело можно открыть с 18 лет.';
  const eraIdx = ERAS.indexOf(eraOfYear(w.year));
  if (eraIdx < (bd.eraFrom ?? 0)) return 'Недоступно в эту эпоху.';
  if (p.money < bd.cost) return `Не хватает ${fmtMoney(bd.cost - p.money)}.`;
  p.money -= bd.cost;
  p.biz = { id, level: 0 };
  bioLine(w, p, `Открыл(а) дело «${bd.name}».`);
  recordHistory(w, 'Дело', `Открыто: ${bd.name}`, `Вложено ${fmtMoney(bd.cost)}.`, [p.id]);
  return `${bd.icon} Дело «${bd.name}» открыто! Доход ~${fmtMoney(bizIncome(w, p, bd))}/год.`;
}

export function upgradeBusiness(w: W, p: Person): string {
  if (!p.biz) return 'Нет дела для вложений.';
  const bd = BUSINESS_BY_ID[p.biz.id];
  if (!bd) return 'Такого дела нет.';
  if (p.biz.level >= 10) return 'Дело доведено до максимума (10 уровень).';
  const cost = 5000 + p.biz.level * 5000;
  if (p.money < cost) return `Вложение стоит ${fmtMoney(cost)} — не хватает.`;
  p.money -= cost;
  p.biz.level += 1;
  bioLine(w, p, `Вложился(ась) в «${bd.name}»: уровень ${p.biz.level}.`);
  return `${bd.icon} Вложение ${fmtMoney(cost)}: уровень ${p.biz.level}, доход ~${fmtMoney(bizIncome(w, p, bd))}/год.`;
}

export function sellBusiness(w: W, p: Person): string {
  if (!p.biz) return 'У тебя нет дела.';
  const bd = BUSINESS_BY_ID[p.biz.id];
  if (!bd) { p.biz = undefined; return 'Дело распущено.'; }
  const refund = Math.round(bd.cost * (1 + p.biz.level * 0.3));
  p.money += refund;
  p.biz = undefined;
  bioLine(w, p, `Продал(а) дело «${bd.name}» за ${fmtMoney(refund)}.`);
  return `${bd.icon} Продал(а) «${bd.name}» за ${fmtMoney(refund)}.`;
}

// ─── Цели жизни: необязательные вызовы с наградами ──────────────────────────

interface GoalKindDef {
  kind: string;
  icon: string;
  base: number;
  minAge?: number;
  text: (t: number) => string;
  prog: (w: W, p: Person) => number;
}

const GOAL_KINDS: GoalKindDef[] = [
  { kind: 'money', icon: '💵', base: 10000, text: (t) => `Накопить ${fmtMoney(t)}`, prog: (w, p) => Math.floor(p.money) },
  { kind: 'rep', icon: '⭐', base: 55, text: (t) => `Поднять репутацию до ${t}`, prog: (w, p) => Math.floor(p.stats.reputation) },
  { kind: 'influence', icon: '🎭', base: 35, text: (t) => `Набрать влияние ${t}`, prog: (w, p) => Math.floor(p.stats.influence) },
  { kind: 'level', icon: '📚', base: 8, text: (t) => `Достичь ${t} уровня жизни`, prog: (w, p) => p.stats.level },
  { kind: 'age', icon: '⏳', base: 45, text: (t) => `Дожить до ${t} лет`, prog: (w, p) => ageOf(w, p) },
  { kind: 'job', icon: '💼', base: 1, minAge: 14, text: () => `Устроиться на работу`, prog: (w, p) => (p.job != null ? 1 : 0) },
  { kind: 'spouse', icon: '💍', base: 1, minAge: 18, text: () => `Вступить в брак`, prog: (w, p) => Math.min(1, p.spouseIds.length) },
  { kind: 'children', icon: '👶', base: 2, minAge: 16, text: (t) => `Завести ${t} детей`, prog: (w, p) => p.children.length },
  { kind: 'friends', icon: '👥', base: 3, text: (t) => `Обрести ${t} верных друзей`, prog: (w, p) => p.rels.filter((r) => r.met && r.affection >= 60).length },
  { kind: 'travel', icon: '🧭', base: 4, minAge: 12, text: (t) => `Посетить ${t} регионов`, prog: (w, p) => p.visited.length },
  { kind: 'artifacts', icon: '🏺', base: 2, minAge: 16, text: (t) => `Собрать ${t} артефакта`, prog: (w, p) => p.artifacts.length },
  { kind: 'secrets', icon: '🔮', base: 3, minAge: 16, text: (t) => `Открыть ${t} тайны региона`, prog: (w, p) => w.regions.reduce((n, r) => n + r.knownSecrets.length, 0) },
  { kind: 'vocation', icon: '🌟', base: 25, minAge: 16, text: (t) => `Достичь ${t} прогресса в призвании`, prog: (w, p) => Math.max(0, ...Object.keys(CALLINGS).map((d) => (w.flags[`callp_${p.id}_${d}`] as number) ?? 0)) },
];

/** Свежий набор из трёх целей (когда старые выполнены или их нет). */
export function rollGoals(w: W, rng: Rng, p: Person): void {
  const era = Math.max(0, ERAS.findIndex((e) => e === eraOfYear(w.year)));
  const age = ageOf(w, p);
  const pool = GOAL_KINDS.filter((k) => (k.minAge ?? 0) <= age);
  const picked: GoalKindDef[] = [];
  while (picked.length < 3 && pool.length) {
    const i = rng.range(0, pool.length - 1);
    picked.push(pool[i]);
    pool.splice(i, 1);
  }
  p.goals = picked.map((k, i) => {
    const target = k.kind === 'money' ? k.base * (era + 1) : k.base;
    const reward = k.kind === 'money' ? Math.round(target / 4) : 1500 + era * 1500;
    return { id: `${k.kind}_${w.year}_${i}`, kind: k.kind, icon: k.icon, text: k.text(target), target, prog: 0, done: false, reward };
  });
}

/** Обновить прогресс целей; выполненные — отметить и выдать награду. Возвращает сообщения. */
export function updateGoals(w: W, p: Person, msgs?: string[]): void {
  if (p.goals.length === 0 || p.goals.every((g) => g.done)) {
    rollGoals(w, makeRng((w.seed + p.id * 97 + w.year * 31 + p.goals.length * 7) >>> 0), p);
  }
  for (const g of p.goals) {
    if (g.done) continue;
    const def = GOAL_KINDS.find((k) => k.kind === g.kind);
    if (!def) continue;
    g.prog = def.prog(w, p);
    if (g.prog >= g.target) {
      g.done = true;
      p.money += g.reward;
      p.stats.xp += 50;
      recordHistory(w, 'Цели', `Цель: ${g.text}`, `Выполнено! Награда ${fmtMoney(g.reward)} и +50 опыта.`, [p.id]);
      bioLine(w, p, `Цель достигнута: ${g.text}.`);
      msgs?.push(`🎯 ${g.text}! +${fmtMoney(g.reward)}`);
    }
  }
}

// ─── Политика фракции: лидер принимает решения ──────────────────────────────

/** Объявить войну случайному врагу. Возвращает имя врага или null (нет цели/кулдаун). */
export function factionDeclareWar(w: W, rng: Rng, f: Faction, byId: number): string | null {
  if (f.atWarWith.length) return null;
  const cd = (w.flags[`war_${f.id}`] as number) ?? 0;
  if (w.year < cd) return null;
  const enemies = [...w.factions.values()].filter((x) => x.id !== f.id && !x.atWarWith.includes(f.id));
  if (!enemies.length) return null;
  const enemy = rng.pick(enemies);
  f.atWarWith.push(enemy.id);
  enemy.atWarWith.push(f.id);
  f.power = clamp(f.power - 3);
  w.flags[`war_${f.id}`] = w.year + 3;
  f.history.push(`${w.year}: война с «${enemy.name}».`);
  enemy.history.push(`${w.year}: «${f.name}» объявила войну.`);
  const leader = w.people.get(byId);
  recordHistory(w, 'Фракции', `Война: ${f.name} ↔ ${enemy.name}`, `${leader ? `${leader.name} ${leader.surname}: ` : ''}объявление войны.`, [byId]);
  return enemy.name;
}

/** Заключить мир по всем текущим войнам. Возвращает число завершённых войн. */
export function factionMakePeace(w: W, f: Faction, byId: number): number {
  let ended = 0;
  for (const id of [...f.atWarWith]) {
    const other = w.factions.get(id);
    if (other) {
      other.atWarWith = other.atWarWith.filter((x) => x !== f.id);
      other.history.push(`${w.year}: мир с «${f.name}».`);
      ended++;
    }
    f.atWarWith = f.atWarWith.filter((x) => x !== id);
  }
  if (ended) {
    f.power = clamp(f.power - 3);
    f.rep = clamp(f.rep + 5);
    f.history.push(`${w.year}: заключён мир (${ended} войн).`);
    const leader = w.people.get(byId);
    recordHistory(w, 'Фракции', `Мир: ${f.name}`, `${leader ? `${leader.name} ${leader.surname} ` : ''}заключил(а) мир.`, [byId]);
  }
  return ended;
}

/** Дань с членов (кроме лидера): доход лидеру, недовольство фракции. */
export function factionTax(w: W, f: Faction, byId: number): number {
  const others = Math.max(0, f.members.length - 1);
  const take = others * 500;
  if (!take) return 0;
  const leader = w.people.get(byId);
  if (leader) leader.money += take;
  f.power = clamp(f.power - 2);
  f.rep = clamp(f.rep - 3);
  f.history.push(`${w.year}: дань ${take} $ — члены ворчат.`);
  recordHistory(w, 'Фракции', `Дань: ${f.name}`, `${take} $ в казну.`, [byId]);
  return take;
}

/** Вербовка: нанять до 3 новых членов. Возвращает число завербованных. */
export function factionRecruit(w: W, rng: Rng, f: Faction, byId: number): number {
  const pool = [...w.people.values()].filter((o) =>
    o.died == null && o.id !== byId && !f.members.includes(o.id) && ageOf(w, o) >= 16);
  const take = Math.min(3, pool.length);
  for (let i = 0; i < take; i++) {
    const o = rng.pick(pool);
    f.members.push(o.id);
    pool.splice(pool.indexOf(o), 1);
    o.factionId = f.id;
  }
  if (take) {
    f.power = clamp(f.power + take * 3);
    f.history.push(`${w.year}: вербовано ${take} чел.`);
  }
  return take;
}

// ─── События игрока ─────────────────────────────────────────────────────────
import { PLAYER_EVENTS } from './events';

export function pickPlayerEvent(w: W, rng: Rng, p: Person): GameEvent | null {
  const age = ageOf(w, p);

  // тяжёлая болезнь: лечение каждый год (вне очереди пула)
  if (((w.flags[`sick_${p.id}`] as number) ?? -1) === w.year && p.illnesses.some((x) => x.sev >= 15)) {
    const sickEv = PLAYER_EVENTS.find((e) => e.id === 'sick_event');
    if (sickEv && (!sickEv.when || sickEv.when(w, p))) return sickEv;
  }

  // утрата супруга: скорбь не ждёт очереди в пуле
  if (w.flags[`lost_${p.id}`] === w.year) {
    const wid = PLAYER_EVENTS.find((e) => e.id === 'widow');
    if (wid && (!wid.when || wid.when(w, p))) return wid;
  }

  // свадьба: церемония в год после женитьбы
  if (w.flags[`wedding_${p.id}`] === w.year) {
    const wed = PLAYER_EVENTS.find((e) => e.id === 'wedding');
    if (wed && (!wed.when || wed.when(w, p))) return wed;
  }

  // тюрьма: каждый год — выбор
  if (p.jailedUntil != null && p.jailedUntil > w.year) {
    const remain = p.jailedUntil - w.year;
    return {
      id: 'jail_year', title: 'Тюрьма',
      text: () => `Камера. До конца срока — ${remain} г. Что делать?`,
      options: [
        { label: 'Работать на фабрике', apply: (w2, rng2, pl) => {
            pl.money += 600;
            pl.needs.mood = clamp(pl.needs.mood - 4);
            pl.needs.energy = clamp(pl.needs.energy - 10);
            bioLine(w2, pl, 'Работал(а) в тюрьме.');
            return ['Тюремная работа: +$600, но настроение ниже.'];
          } },
        { label: 'Готовить побег', needs: { stat: 'agility', min: 55 }, apply: (w2, rng2, pl) => {
            if (rng2.chance(0.5 + pl.stats.agility / 400)) {
              pl.jailedUntil = null;
              pl.stats.suspicion = clamp(pl.stats.suspicion + 12);
              const dest = rng2.pick(w2.regions);
              pl.location = dest.id;
              if (!pl.visited.includes(dest.id)) pl.visited.push(dest.id);
              bioLine(w2, pl, 'Сбежал(а) из тюрьмы.');
              recordHistory(w2, 'Правосудие', `Побег: ${pl.name} ${pl.surname}`, `Свобода — ценой розыска, новый дом: ${dest.name}.`, [pl.id]);
              return [`Побег удался! Ты в ${dest.name}, но теперь ты в розыске (+подозрение).`];
            }
            pl.jailedUntil = (pl.jailedUntil ?? w2.year) + 1;
            pl.stats.health = clamp(pl.stats.health - 8, 1, 100);
            bioLine(w2, pl, 'Побег провалился — срок вырос.');
            return ['Побег провалился: +1 год срока и побои.'];
          } },
        { label: 'Просить помилование', needs: { stat: 'influence', min: 50 }, apply: (w2, rng2, pl) => {
            if (rng2.chance(0.5 + pl.stats.influence / 400)) {
              pl.jailedUntil = null;
              pl.stats.suspicion = clamp(pl.stats.suspicion - 15);
              pl.needs.mood = clamp(pl.needs.mood + 15);
              bioLine(w2, pl, 'Помилован(а) благодаря влиянию.');
              recordHistory(w2, 'Правосудие', `Помилование: ${pl.name} ${pl.surname}`, 'Влияние открыло двери.', [pl.id]);
              return ['Помилование одобрено — ты на свободе!'];
            }
            pl.needs.mood = clamp(pl.needs.mood - 5);
            return ['Прошение отклонено. Срок продолжается.'];
          } },
        { label: 'Тянуть срок', apply: (w2, rng2, pl) => {
            pl.needs.mood = clamp(pl.needs.mood - 3);
            return [`Осталось отсидеть ${remain} г. Время идёт медленно.`];
          } },
      ],
    };
  }

  // месть обиженного NPC
  if (age >= 16 && rng.chance(0.08)) {
    const vengeful = [...w.people.values()].find((o) => {
      if (o.id === p.id || o.died != null || ageOf(w, o) < 16) return false;
      const r = o.rels.find((x) => x.with === p.id);
      return !!r && r.met && r.grudge >= 75;
    });
    if (vengeful) {
      return {
        id: 'revenge_event', title: 'Месть',
        text: () => `${vengeful.name} ${vengeful.surname} не забыл(а) обиды. За тобой идут.`,
        options: [
          { label: 'Откупиться', apply: (w2, rng2, pl) => {
              const price = 3000;
              if (pl.money < price) {
                pl.stats.health = clamp(pl.stats.health - 10, 1, 100);
                bioLine(w2, pl, 'Откуп не удался — избили.');
                return ['Денег нет — тебя избили. Здоровье −10.'];
              }
              pl.money -= price;
              const rel = vengeful.rels.find((x) => x.with === pl.id);
              if (rel) rel.grudge = clamp(rel.grudge - 45);
              addRelSafe(vengeful, pl, { grudge: -45, affection: 5 });
              bioLine(w2, pl, `Откупился(лась) от мести ${vengeful.name}.`);
              return [`Откуп $${price} смягчил обиду.`];
            } },
          { label: 'Дать отпор', needs: { stat: 'strength', min: 60 }, apply: (w2, rng2, pl) => {
              if (rng2.chance(0.6 + pl.stats.strength / 400)) {
                vengeful.stats.health = clamp(vengeful.stats.health - 20, 1, 100);
                const rel = vengeful.rels.find((x) => x.with === pl.id);
                if (rel) rel.grudge = clamp(rel.grudge - 20);
                bioLine(w2, pl, `Дал(а) отпор: ${vengeful.name} отступил(ся).`);
                return [`Ты оказался(лась) сильнее. ${vengeful.name} отступил(ся).`];
              }
              pl.stats.health = clamp(pl.stats.health - 15, 1, 100);
              pl.stats.suspicion = clamp(pl.stats.suspicion + 5);
              return ['Драка закончилась плохо: ты ранен(а), внимание стражи.'];
            } },
          { label: 'Терпеть', apply: (w2, rng2, pl) => {
              if (rng2.chance(0.35)) {
                pl.stats.health = clamp(pl.stats.health - 15, 1, 100);
                bioLine(w2, pl, 'На тебя напали из-за старой обиды.');
                return ['Нападение: здоровье −15.'];
              }
              pl.needs.mood = clamp(pl.needs.mood - 6);
              return ['Тебя преследовали, но отделался(лась). Настроение ниже.'];
            } },
        ],
      };
    }
  }

  // инициатива NPC: кто-то с симпатией ≥85 признаётся первым
  if (age >= 16 && p.spouseIds.length === 0 && rng.chance(0.3)) {
    const admirer = [...w.people.values()].find((o) => {
      if (o.id === p.id || o.died != null || o.spouseIds.length) return false;
      const r = o.rels.find((x) => x.with === p.id);
      return !!r && r.met && r.affection >= 85 && r.type !== 'enemy';
    });
    if (admirer) {
      return {
        id: 'npc_confession', title: 'Признание',
        text: () => `${admirer.name} ${admirer.surname} признаётся: «Я долго молчал(а), но чувства сильнее».`,
        options: [
          { label: 'Ответить взаимностью', apply: (w2, rng2, pl) => {
              const rel = pl.rels.find((x) => x.with === admirer.id);
              if (rel) rel.type = 'lover';
              addRelSafe(pl, admirer, { affection: 25, trust: 15 });
              addRelSafe(admirer, pl, { affection: 25, trust: 15 });
              return [`Ты и ${admirer.name} ${admirer.surname} теперь вместе.`];
            } },
          { label: 'Отказать бережно', apply: (w2, rng2, pl) => {
              addRelSafe(pl, admirer, { affection: -20 });
              addRelSafe(admirer, pl, { affection: -15, grudge: 10 });
              return ['Отказ принят, но между вами повисла тишина.'];
            } },
          { label: 'Сменить тему', apply: (w2, rng2, pl) => {
              addRelSafe(pl, admirer, { affection: -5 });
              return ['Разговор ушёл в сторону. Признание повисло.'];
            } },
        ],
      };
    }
  }

  // страх: встреча со своим страхом
  if (age >= 10 && ((w.flags[`fear_${p.id}`] as number) ?? -1) < w.year && p.fears.length && rng.chance(0.1)) {
    w.flags[`fear_${p.id}`] = w.year;
    const fear = p.fears[0];
    const brave = p.traits.includes('brave');
    return {
      id: 'fear_event', title: 'Страх',
      text: () => `Он вернулся: страх «${fear}». Ночью ты просыпаешься в поту и не можешь уснуть.`,
      options: [
        { label: 'Встретиться лицом к лицу', needs: { stat: 'selfControl', min: 45 }, apply: (w2, rng2, pl) => {
            if (rng2.chance(0.55 + (brave ? 0.15 : 0) + pl.stats.selfControl / 500)) {
              pl.stats.selfControl = clamp(pl.stats.selfControl + 5);
              pl.stats.stability = clamp(pl.stats.stability + 5);
              pl.needs.mood = clamp(pl.needs.mood + 8);
              pl.stats.xp += 30;
              bioLine(w2, pl, `Переступил(а) через страх «${fear}».`);
              return [`Ты встретился(лась) со страхом «${fear}» лицом к лицу — и победил(а).`];
            }
            pl.needs.mood = clamp(pl.needs.mood - 12);
            pl.stats.health = clamp(pl.stats.health - 5, 1, 100);
            return [`Страх оказался сильнее: бессонные ночи, настроение вниз.`];
          } },
        { label: 'Избежать', apply: (w2, rng2, pl) => {
            pl.needs.mood = clamp(pl.needs.mood - 5);
            pl.stats.stability = clamp(pl.stats.stability - 3);
            return [`Ты ушёл(ла) от встречи. Страх «${fear}» ждёт в темноте.`];
          } },
      ],
    };
  }

  // расовые сюжетные цепочки
  const story = RACE_STORIES.find((st) => st.race === p.race && p.rank >= st.minRank && !w.flags[st.flag]);
  if (story && rng.chance(0.5)) {
    w.flags[story.flag] = true;
    return story.build(w, p);
  }
  const pool = PLAYER_EVENTS.filter((e) => {
    if (e.minAge != null && age < e.minAge) return false;
    if (e.maxAge != null && age > e.maxAge) return false;
    if (e.race && e.race !== p.race) return false;
    if (e.when && !e.when(w, p)) return false;
    return true;
  });
  if (!pool.length) return null;
  if (rng.chance(0.55)) return null;
  return rng.pick(pool);
}

export function resolveEvent(w: W, rng: Rng, p: Person, ev: GameEvent, optIndex: number): string[] {
  const opt = ev.options[optIndex];
  if (!opt) return [];
  const lines = opt.apply(w, rng, p);
  lines.forEach((l) => logLine(w, l));
  return lines;
}

export { TRAITS };
