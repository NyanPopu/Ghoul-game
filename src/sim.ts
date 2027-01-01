import {loseLine} from './lostLine';
import {tickPledges} from './packPledge';
import {tickCircles} from './moonCircle';
import {tickBenches} from './benches';
import {tickKeys} from './landingKey';
import {tickLandings} from './landing';
import {tickEquinox} from './equinox';
import {tickSupper} from './refrain';
import {tickFlames} from './wings';
import {tickDawns} from './dawn';
import {tickLanterns} from './shrineLantern';
import {tickBells} from './bell';
import {tickVeins} from './skyLegacy';
import {tickMountains} from './mountain';
import {tickBookmarks} from './bookmark';
import {tickFolios} from './witchBook';
import {tickMargins,tickGateDays} from './inkMargin';
import {armistice,tickInk} from './inkCourt';
import {tickColonies} from './colony';
import {tickShoal} from './shoal';
import {tickChart} from './tideChart';
import {tickFire} from './returnFire';
import {tickFrost,winterReflex} from './frostTrail';
import {tickSecond} from './secondVoice';
import {tickVisions} from './bansheeVision';
import {tickEchoes} from './echo';
import {closeForDeath,tickHearings} from './vampireHearing';
import {latestRecord} from './identityRecords';
import {tickWitnesses} from './witness';
import {tickSigns} from './thresholdStory';
import {proposeHome} from './familyRepair';
import {syncContract} from './team';
import {careerYear,manualOnly} from './careers';
import {civilian,appeal} from './portrait';
import {tickMedicine} from './medicine';
import {tickMind} from './mind';
import {openAnnualFinance,closeAnnualFinance,recordFamilyExpense} from './annualFinance';
import {spendGlass} from './glassMemory';
import {expireWarning,relocateWithWarning,spendWarning} from './bansheeWarning';
import { tickResidentFestivals } from './festivals';
import { tickFamilyEvents } from './familyEvents';
import {cancelMarketForDeath,tickAssetMarket} from './assetMarket';
import {canBuyNew,purchaseAsset,hasHome,tickAssets} from './assets';
import {leaveEnterprise} from './enterprise';
import {tickCompanions,migrateCompanions} from './companions';
import {registerSentence,tickJustice} from './justice';
import {tickPublicity} from './publicity';
import {tickWork,tickStudy,tickLoan,workInfo} from './life';
import {pursuit} from './pursuit';
import {business,payslip,rent,runVentures,graduate,jobGate} from './markets';
import {territories,endWar,join} from './territories';
import {nature,threshold,yearlyNature,syncPowers} from './lineage';
import {unlockForms} from './forms';
import {journeyEvent} from './journeys';
import { distribute, related, relatives } from './family';
// ─── Симуляция: единая временная шкала, автономная жизнь NPC, расы ──────────
import { clamp, fmtMoney, makeRng, type Rng } from './core';
import { CALLINGS, CRESTS, ERAS, JOBS, jobInYear, MOTTOES, SCHOOLS, TRAITS, eraOfYear, ARTIFACT_EFFECTS, PROPERTY_BY_ID, ILLNESSES, illnessById, PROPERTY_CATALOG } from './data';
import { RACES, SECRET_FORMS, type RaceDef } from './races';
import {
  addRel, ageOf, makePerson, relationLabel, ensureRel, lifespanOf, personAlive,
  spawnChild, worldRng, type World,
} from './model';
import type { GameEvent, Person, World as W, Faction } from './types';
import { crossroads } from './crossroads';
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

// ─── Потребности ────────────────────────────────────────────────────────────
function tickNeeds(w: W, rng: Rng, p: Person): void {
  const age = ageOf(w, p);
  const growth = age < 18 ? 1.6 : 1.1;
  p.needs.hunger = clamp(p.needs.hunger + 22 * growth);
  p.needs.energy = clamp(p.needs.energy + (p.needs.energy < 30 ? 25 : 0) - rng.range(6, 16));
  if (p.needs.hunger > 70) p.stats.health = clamp(p.stats.health - rng.range(3, 9));
  if (p.needs.hunger > 85) p.stats.selfControl = clamp(p.stats.selfControl - rng.range(2, 6));
  if (p.needs.hunger < 30 && p.needs.energy > 50) p.stats.health = clamp(p.stats.health + rng.range(1, 3));
  if (p.needs.mood > 60 && p.needs.hunger < 50) p.stats.stability = clamp(p.stats.stability + 1);
  const happyPets=p.companions?p.companions.filter(c=>c.status==='home'&&c.health>=40&&c.hunger<=65).length:p.pets.length;
  if (happyPets) p.needs.mood = clamp(p.needs.mood + Math.min(6, happyPets * 2));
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
}

// ─── Расовые механики ───────────────────────────────────────────────────────
export function tickRace(w: W, rng: Rng, p: Person): void {
  const def: RaceDef = RACES[p.race];
  if (p.race === 'human') {if(p.nature)yearlyNature(w,p);return;}
  const age = ageOf(w, p);

  for (const g of def.gauges) {
    const growth = def.growth[g.id];
    if (growth != null) p.gauges[g.id] = clamp((p.gauges[g.id] ?? 0) + growth + rng.range(-2, 2));
  }

  yearlyNature(w,p);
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
        p.stats.health=clamp(p.stats.health-12);
        p.gauges.sunResist=clamp(p.gauges.sunResist+2);
        bioLine(w,p,'Рассвет застал меня на дороге. Здоровье −12, сопротивление солнцу +2.');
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
      winterReflex(w,p);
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
        const prior=p.stats.intelligence;
        p.stats.intelligence=clamp(prior-3);
        loseLine(w,p,prior-p.stats.intelligence);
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
  if(p.died!=null)return;
  const n=nature(p),goal=threshold(p);
  if (p.rank < stageCount - 1 && n.mastery >= goal.points && age >= goal.age &&
      (p.race!=='kitsune'||p.gauges.tails>=[1,1,3,5,7,9,9][p.rank+1])) {
    p.rank++;
    n.mastery-=goal.points;
    p.stats.level++;
    recordHistory(w, 'Сила', `${p.name} ${p.surname}: новый ранг — ${def.stages[p.rank]}`, 'Сила расы открыла новый уровень.', [p.id]);
    bioLine(w, p, `Достигнут ранг «${def.stages[p.rank]}».`);
    if (p.isPlayer) w.flags['rank_up'] = w.year;
  }
  syncPowers(p);
}

// ─── Работа, учёба, деньги ──────────────────────────────────────────────────
/** Годовой доход пенсионера: зависит от карьерного роста. */
export function pensionOf(p: Person): number {
  return 1200 + (p.careerLevel ?? 0) * 900 + Math.floor((p.life?.pensionFund??0)/20);
}

function tickJob(w: W, rng: Rng, p: Person): void {
  if (p.jailedUntil != null && p.jailedUntil > w.year) return; // в тюрьме
  if(p.employment)return; // зарплата рассчитывается в общем цикле предприятий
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
      tickStudy(w,p);
      if (age >= 6 + (sch.id === 'university' ? 12 : 0) && rng.chance(0.9)) {
        // учится — учится
        p.stats.intelligence = clamp(p.stats.intelligence + rng.range(1, 4));
        p.stats.xp += 20;
        if(sch.id==='evermore')p.stats.magic=clamp(p.stats.magic+3);
        if(sch.id==='university')p.stats.intelligence=clamp(p.stats.intelligence+3);
      }
      const yearsIn = w.year - (w.flags[`school_${p.id}`] as number ?? w.year);
      const startAge = (w.flags[`schoolAge_${p.id}`] as number) ?? 6;
      if (age >= startAge + sch.years) {
        if(!graduate(w,p,sch.id)){
          if(p.isPlayer)logLine(w,'Экзамен не сдан. Подготовься с наставником до следующего года.');
          return;
        }
        bioLine(w, p, `Окончил(а) ${sch.name}.`);
        if (p.isPlayer) logLine(w, `Ты окончил(а) ${sch.name}!`);
        void yearsIn;
      }
    }
    return;
  }
  const currentJob = JOBS.find(job => job.id === p.job);
  if (currentJob && !jobInYear(currentJob, w.year)) {
    const successor = JOBS.find(job => job.id === currentJob.successor);
    const previousWork = workInfo(p);
    const retainedRank = Math.floor(p.careerLevel / 2);
    p.job = null;
    p.careerLevel = 0;
    if (p.life) delete p.life.work;
    if (w.year > (currentJob.lastYear ?? Infinity) && successor && !jobGate(w, p, successor)) {
      p.job = successor.id;
      p.careerLevel = retainedRank;
      if (previousWork) (p.life ??= {}).work = {
        job: successor.id,
        performance: previousWork.performance,
        schedule: previousWork.schedule,
        raises: 0,
      };
    }
    const news = 'Историческая смена профессии · ' + currentJob.name +
      (p.job && successor ? ' → ' + successor.name + '.' : ' · подходящей должности нет.');
    bioLine(w, p, news);
    if (p.isPlayer) logLine(w, news);
    recordHistory(w, 'Карьера', currentJob.name, news, [p.id]);
    // Новый оклад начисляется в следующем рабочем году.
    return;
  }
  if (p.job) {
    if(currentJob?.profile?.key==='adult'&&['evermore','forgotten'].includes(p.location)){
      p.job=null;p.careerLevel=0;if(p.life)delete p.life.work;
      bioLine(w,p,'Контракт расторгнут по местным правилам после переезда.');return;
    }
    // NPC уходят на пенсию в 65+
    if (!p.isPlayer && age >= 65 && rng.chance(0.3)) {
      p.job = null;
      if(p.life)delete p.life.work;
      w.flags[`retired_${p.id}`] = true;
      bioLine(w, p, 'Вышел(ла) на пенсию.');
      return;
    }
    // NPC увольняют: экономика не жалеет (авто-поиск найдёт новое место)
    if (!p.isPlayer && age < 65 && rng.chance(0.04)) {
      p.job = null;
      if(p.life)delete p.life.work;
      p.careerLevel=0;
      bioLine(w, p, 'Уволен(а) с работы.');
      return;
    }
    const job = JOBS.find((j) => j.id === p.job);
    if (job) {
      const statVal = (p.stats as unknown as Record<string, number>)[job.stat] ?? 30;
      if(!tickWork(w,p,statVal))return;
      const {net:wages,saving}=payslip(w,p,job);
      if(saving)(p.life??={}).pensionFund=(p.life?.pensionFund??0)+saving;
      p.money+=wages;
      const shift=workInfo(p);
      if(shift)careerYear(w,p,job,shift);
      w.flags['income_'+p.id]=wages;
      p.stats.xp += 15;
      if (p.careerLevel < 5 && shift?.promotion!==w.year-1 && rng.chance((0.08 + statVal / 800)*((workInfo(p)?.performance??55)/55))) {
        p.careerLevel++;
        bioLine(w, p, `Повышение на работе: ${job.name}.`);
        if (p.isPlayer) logLine(w, `Повышение! Теперь ты ${job.name} (ур.${p.careerLevel}).`);
      }
    }
  } else if ((p.life?.quitYear==null||!p.isPlayer&&p.life.quitYear!==w.year) && age >= 18 && age < 75 && p.education !== null && w.flags[`retired_${p.id}`] !== true) {
    // ищет работу сам
    const avail = JOBS.filter((j) => !manualOnly(j) && !jobGate(w,p,j) && (!j.races || j.races.includes(p.race)) && j.minLevel <= Math.max(1, Math.floor(p.stats.level + (p.stats as unknown as Record<string, number>)[j.stat] / 40)));
    if (avail.length && rng.chance(0.5)) {
      const job = rng.pick(avail);
      p.job = job.id;
      bioLine(w, p, `Устроился(лась) на работу: ${job.name}.`);
      if (p.isPlayer) logLine(w, `Новая работа: ${job.name}.`);
    }
  } else if ((p.life?.quitYear==null||!p.isPlayer&&p.life.quitYear!==w.year) && age >= 18 && age < 75 && p.education === null && w.flags[`retired_${p.id}`] !== true && rng.chance(0.3)) {
    const avail = JOBS.filter((j) => !manualOnly(j) && !jobGate(w,p,j) && (!j.races || j.races.includes(p.race)) && j.minLevel <= 1);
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

function upgradeRel(a: Person, b: Person, year: number, canDate:boolean): void {
  const { a: ra } = ensureRel(a, b, year);
  const score = ra.trust * 0.4 + ra.affection * 0.4 + ra.respect * 0.2;
  const cur = REL_ORDER[ra.type] ?? 0;
  if (ra.grudge > 70 && cur < 4) {
    ra.type = 'enemy';
  } else if (ra.attraction > 65 && ra.affection > 40 && cur < 3 && ra.met && canDate) {
    ra.type = 'crush';
  } else if (ra.met && ra.affection >= 65 && ra.trust >= 40 && cur < 3) {
    // крепкая привязанность и доверие — дружба даже без «скорости» score
    ra.type = 'friend';
  } else if (score > 75 && cur < 4 && ra.met && ra.type !== 'crush') {
    ra.type = 'friend';
    if (score > 90 && cur < 3) ra.type = 'bestfriend';
  } else if (score > 85 && cur < 5 && ra.affection > 70 && ra.attraction > 50 && canDate && cur >= 3) {
    ra.type = ra.type === 'spouse' ? 'spouse' : 'partner';
  }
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
    const canDate=other.died==null && age>=16 && ageOf(w,other)>=16 &&
      (Math.min(age,ageOf(w,other))>=18 || Math.abs(p.born-other.born)<=1) &&
      (r.affection>=40 || r.attraction>0) && orientationOk(p,other) && !related(w,p,other);
    if (r.met && r.affection >= 55 && canDate && rng.chance(0.3)) r.attraction = clamp(r.attraction + rng.range(1, 5));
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
    upgradeRel(p, other, w.year,canDate);
  }
  // брак и дети у NPC (игрок женится только по своему решению)
  if (!p.isPlayer && p.ghostOf==null && age >= 18 && age < 70 && p.spouseIds.length === 0 && p.children.length < 6 && rng.chance(0.12)) {
    const candidates: Person[] = [];
    for (let i = 0; i < 15 && aliveList.length > 0; i++) {
      const o = aliveList[rng.range(0, aliveList.length - 1)];
      if (o.id !== p.id && !o.isPlayer && o.ghostOf==null && o.died == null && ageOf(w,o)>=18 && !related(w,p,o) && o.spouseIds.length === 0 && canMeetSimple(p, o) && Math.abs(o.born - p.born) < 25 &&
          orientationOk(p, o)) candidates.push(o);
    }
    if (candidates.length) {
      const partner = rng.pick(candidates);
      marry(w, rng, p, partner);
    }
  }
  const spouse = p.spouseIds.map((id) => personAlive(w, id)).find((s): s is Person => !!s);
  // разводы
  if (spouse && p.id<spouse.id && !p.isPlayer && !spouse.isPlayer && rng.chance(0.04)) {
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
    const s=latestRecord(p)?.witness;
    const pending=s?.resolved==null?s:undefined;
    // Свидетели помнят признания и после очистки списка случайных встреч.
    p.rels = p.rels.filter((r,i)=>i<90 || r.confided || r.with===pending?.id);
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
  const { a: ra, b: rb } = ensureRel(a, b, w.year);
  rb.type = 'spouse';
  rb.trust = clamp(rb.trust+30);
  rb.affection = clamp(rb.affection+40);
  rb.loyalty = clamp(rb.loyalty+40);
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
  cancelMarketForDeath(w,p);
  migrateCompanions(w,p);
  if(p.employment)leaveEnterprise(w,p,true);
  p.died = w.year;syncContract(w,p);
  closeForDeath(w,p);
  expireWarning(w,p);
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

  // фракция: лидерство
  if (p.factionId != null) {
    const f = w.factions.get(p.factionId);
    if (f && f.leaderId === p.id) {
      const heir = f.members.map((id) => w.people.get(id)).find((m) => m && m.died == null && m.id !== p.id && ageOf(w,m)>=18);
      f.leaderId = heir?.id ?? null;
      f.history.push(`${w.year}: ${p.name} ${p.surname} покинул(а) фракцию — новым лидером ${heir ? `${heir.name} ${heir.surname}` : 'никто'}.`);
      recordHistory(w, 'Фракции', `Смена власти: ${f.name}`, heir ? `Новый лидер: ${heir.name} ${heir.surname}.` : 'Фракция осталась без лидера.', [p.id]);
    }
    if (f) f.members = f.members.filter((id) => id !== p.id);
  }

  const appointed=w.wills[String(p.id)];
  distribute(w,p,!!appointed && p.children.some(id=>id!==appointed && w.people.get(id)?.died==null) && rng.chance(.5));
  for(const spouseId of p.spouseIds){
    const widow=w.people.get(spouseId);
    if(widow && widow.died==null){
      widow.spouseIds=widow.spouseIds.filter(id=>id!==p.id);
      widow.widowed=[...new Set([...(widow.widowed??[]),p.id])];
      bioLine(w,widow,`Потеря супруга · ${p.name} ${p.surname}.`);
    }
  }
  // привязанность призрака: игрок всегда получает шанс существовать дальше
  const wasPlayer = w.playerId === p.id;
  if (p.race !== 'ghost' && (wasPlayer || (w.people.size < 800 && rng.chance(0.003)))) {
    const ghost = makePerson(w,rng,{race:'ghost',name:p.name,surname:p.surname,gender:p.gender,region:p.location,born:w.year});
    if(p.face)ghost.face={...p.face};
    ghost.memories=p.memories.slice(-8);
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
  if (p.illnesses.length < 3 && rng.chance((0.05 + (age > 55 ? 0.02 : 0) + (region?.danger ?? 30) / 1500 + (p.stats.health < 40 ? 0.03 : 0))*(p.life?.checkupYear===w.year-1?.45:1))) {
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
  if((p.jailedUntil??0)>w.year)return;
  p.job = null;
  p.careerLevel=0;if(p.life)delete p.life.work;
  const term=rng.range(1,3);p.jailedUntil = w.year + term;
  registerSentence(w,p,term);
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
export function tickFactionWars(w: W, rng: Rng, lines: string[]): void {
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
        endWar(w,f,other);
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
      if (a.atWarWith.includes(b.id)||a.allies?.includes(b.id)||armistice(w,a.id,b.id)) continue;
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
      const warning = spendWarning(w,victim,'faction',[f.id,other.id])??spendGlass(w,victim,'faction',[f.id,other.id]);
      if(warning){lines.push(warning);break;}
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
  const housed=new Set<number>();
  for(const owner of w.people.values())for(const v of owner.ventures??[])
   for(const e of v.detail?.staff??[])if(e.homeId)housed.add(e.personId);
  const reports=openAnnualFinance(w);
  const rng = worldRng(w);
  w.year++;
  const visions:string[]=[];
  tickVisions(w,visions);
  tickSecond(w,visions);
  for(const person of w.people.values()){expireWarning(w,person);delete person.homeOffer;}
  const lines: string[] = [...visions,...tickAssetMarket(w,worldRng(w))];
  for(const [id,r] of reports)r.market=w.people.get(id)!.money-r.openingCash;

  const population=[...w.people.values()].filter(x=>x.died==null).length;
  // смерти старых и слабых
  for (const p of [...w.people.values()]) {
    if (p.died != null) continue;
    const age = ageOf(w, p);
    const race = RACES[p.race];
    const isImmortal = p.race !== 'human' && p.race !== 'hybrid';
    const maxAge = isImmortal ? 400 + p.rank * 80 : lifespanOf(rng, p.race, p.rank * 5);

    const beforeMedicine=p.money;
    const complication=tickMedicine(w,p);
    const account=reports.get(p.id);
    if(account)account.estate-=p.money-beforeMedicine;
    if(complication){killPerson(w,rng,p,complication);continue;}
    if (age > maxAge && rng.chance(0.3 + (age - maxAge) * 0.05)) {
      killPerson(w, rng, p, 'Старость');
      continue;
    }
    // перенаселение ускоряет уход старших
    if (population > 750 && age > 45 && rng.chance(0.03)) {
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

  for(const [id,r] of reports)r.estate+=w.people.get(id)!.money-r.openingCash-r.market;

  // обновление всех
  // Новые соседи появляются постепенно в малонаселённых игровых мирах.
  if(w.flags.settlement && population<60 && (w.year-Number(w.flags.settlement)<=10 ||
     (w.year%3===0 && [...w.people.values()].filter(x=>x.died==null && ageOf(w,x)<35).length<14))){
    const hero=w.playerId!=null?w.people.get(w.playerId):null;
    if(hero)for(const gender of ['m','f'] as const){
      const newcomer=makePerson(w,rng,{gender,race:civilian(rng),
        born:w.year-rng.range(5,28),region:hero.location});
      bioLine(w,newcomer,'Переезд в новый регион.');
    }
  }
  const aliveList = [...w.people.values()].filter((p) => p.died != null ? false : true);
  w.flags['_alive'] = aliveList.length;
  for(const worker of aliveList)delete w.flags['income_'+worker.id];
  for(const owner of aliveList){
    const before=owner.money;
    runVentures(w,owner,(worker,wage)=>{
      const r=reports.get(worker.id);
      if(r)r.payroll+=wage;
    });
    const r=reports.get(owner.id);
    if(r)r.business=owner.money-before;
  }
  for (const p of aliveList) {
    const finance=reports.get(p.id);
    if(p.gift && !p.gift.active && ageOf(w,p)>=12){
      const gift=p.gift;
      const source=w.people.get(gift.from);
      gift.active=true;
      p.stats[gift.stat]=clamp(p.stats[gift.stat]+12);
      const talent={strength:'сила',magic:'магия',intelligence:'интеллект',agility:'ловкость'}[gift.stat];
      const message=`Открылся родовой дар «${talent}». Источник — ${source?source.name+' '+source.surname:'дальний предок'}.`;
      bioLine(w,p,message);
      recordHistory(w,'Род',`Дар рода · ${p.name} ${p.surname}`,message,[p.id,gift.from]);
      if(p.isPlayer)lines.push(message);
    }
    const preFood=p.money;
    tickNeeds(w, rng, p);
    if(finance)finance.living+=p.money-preFood;
    tickJustice(w,p,rng);
    tickRace(w, rng, p);
    if(p.died!=null)continue;
    if(!p.isPlayer && !p.employment && p.ghostOf==null && ageOf(w,p)>=18 && !p.spouseIds.length && p.money>900 && w.regions.length>1){
      const towns=w.regions.filter(r=>r.id!==p.location);
      if(towns.length && ((p.id*31+w.year*13+w.seed) % 42===0)){
        const dest=towns[(p.id+w.year)%towns.length];
        p.money-=400;relocateWithWarning(p,dest.id);
        if(!p.visited.includes(dest.id))p.visited.push(dest.id);
        bioLine(w,p,`Переезд · ${dest.name}.`);
        recordHistory(w,'Переезд',`${p.name} ${p.surname} · ${dest.name}`,'Новый дом и новые знакомства.',[p.id]);
      }
    }
    if(!p.isPlayer&&ageOf(w,p)>=20&&p.money>=45000&&!p.ventures?.length&&((w.year+p.id*37)%29===0))business(w,p,'open');
    const preJob=p.money;
    const retired=w.flags[`retired_${p.id}`]===true && ageOf(w,p)>=65;
    tickJob(w, rng, p);syncContract(w,p);
    if(finance)finance[retired?'pension':'wages']+=p.money-preJob;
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
    if (age === 10 && !p.isPlayer && !p.school && !p.education && p.stats.magic >= 50 && rng.chance(0.6)) {
      p.school = 'evermore';
      w.flags[`schoolAge_${p.id}`] = 10;
    }

    // дрейф характера со временем и от выборов
    if (rng.chance(0.07)) driftTrait(w, rng, p);

    // артефакты под влиянием владельца
    applyArtifacts(w, p);

    // болезни и мечты
    tickIllnesses(w, rng, p);
    tickMind(w,p);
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
      const offers = [...(PROPERTY_CATALOG[region?.id ?? ''] ?? []), ...(PROPERTY_CATALOG.__global__??[])].filter(x=>!x.eventOnly&&canBuyNew(w.year,x)&&!p.properties.includes(x.id)&&x.price<=p.money*.6);
      if (offers.length && p.money > 50000) purchaseAsset(w,p,rng.pick(offers).id);
    }

    // расходы на жизнь (взрослые)
    if (age >= 18) {
      const region = w.regions.find((r) => r.id === p.location);
      const owns=hasHome(w,p),homeOwned=housed.has(p.id)||owns;
      const luxury = w.flags[`life_${p.id}`] === 'luxury';
      const standard=(200+(region?.wealth??50)*3)*era.tech*(luxury?2:1);
      const lifeCost=Math.round(standard*(homeOwned?0.6:1));
      if(finance&&housed.has(p.id)){
        const cash=Math.max(0,p.money);
        finance.housingSaved=owns?0:Math.min(cash,Math.round(standard))-Math.min(cash,lifeCost);
      }
      if (luxury && p.isPlayer) {
        p.needs.mood = clamp(p.needs.mood + 2);
        p.stats.reputation = clamp(p.stats.reputation + 0.4);
      }
      const before = p.money;
      p.money = Math.max(0, p.money - lifeCost);
      if(finance)finance.living+=p.money-before;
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

    const preBank=p.bank;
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

    // Состояние, доход и эффекты отдельных экземпляров имущества.
    if(finance)finance.bankYield=p.bank-preBank;
    const assetFlow=tickAssets(w,p);
    if(finance){finance.assets=assetFlow.income;finance.upkeep=assetFlow.upkeep;if(assetFlow.waivedRent!==undefined)finance.waivedRent=assetFlow.waivedRent;}
    const prePublicity=p.money;
    tickPublicity(w,p);
    if(finance)finance.publicity=p.money-prePublicity;
    const prePet=p.money;
    tickCompanions(w,p);
    if(finance)finance.pets=p.money-prePet;
    const preLoan=p.money;
    tickLoan(w,p);
    if(finance)finance.loan=p.money-preLoan;
  }

  // рождаемость в мире — общий потолок населения
  const aliveNow = w.flags['_alive'] as number;
  if (aliveNow < POP_CAP) {
    const density = Math.min(1, 500 / Math.max(1, aliveNow));
    for (const p of aliveList) {
      const age = ageOf(w, p);
      if(p.died!=null || age<16 || age>45 || (w.flags['_alive'] as number)>=POP_CAP)continue;
      const spouse=p.spouseIds.map(id=>personAlive(w,id)).find((x):x is Person=>!!x);
      if(!spouse || p.id>spouse.id || ageOf(w,spouse)<16 || ageOf(w,spouse)>45)continue;
      const active=p.isPlayer||spouse.isPlayer;
      if(p.children.length>=(active?6:5)||spouse.children.length>=(active?6:5))continue;
      if(w.flags['act_'+p.id+'_trybaby']===w.year||w.flags['act_'+spouse.id+'_trybaby']===w.year)continue;
      if(!rng.chance(active ? .11 : .14*density))continue;
      const baby=spawnChild(w,rng,p,spouse);
      w.flags['_alive']=(w.flags['_alive'] as number)+1;
      const news=`В семье роди${baby.gender==='m'?'лся сын':'лась дочь'} · ${baby.name} ${baby.surname}.`;
      bioLine(w,p,news);bioLine(w,spouse,news);
      recordHistory(w,'Семья',news,`Родители — ${p.name} ${p.surname} и ${spouse.name} ${spouse.surname}.`,[baby.id,p.id,spouse.id]);
      if(active)lines.push(news);
    }
  } else if (aliveNow > 750) {
    // перенаселение: естественный отбор среди взрослых
    for (const p of aliveList) {
      if (p.isPlayer) continue;
      const age = ageOf(w, p);
      if (age > 35 && rng.chance(0.04)) killPerson(w, rng, p, 'Естественный отбор');
    }
  }

  tickSigns(w,lines);
  tickWitnesses(w,lines);
  tickHearings(w,lines);
  tickEchoes(w,lines);
  tickFrost(w,lines);
  tickFire(w,lines);
  lines.push(...tickFamilyEvents(w, aliveList,undefined,(id,amount,kind)=>recordFamilyExpense(reports.get(id),amount,kind)));

  // династии и легенды
  updateDynasties(w);
  growLegends(w, rng);

  // война и мир фракций
  tickInk(w,lines,endWar);
  tickMargins(w,lines);
  tickGateDays(w,lines);
  territories(w,lines);
  tickFactionWars(w, rng, lines);
  tickChart(w,lines);
  tickShoal(w,lines);
  tickColonies(w,lines);
  lines.push(...tickResidentFestivals(w, aliveList));

  // мировые события
  worldEvent(w, rng, lines);
  tickFolios(w,lines);
  tickBookmarks(w,lines);
  tickMountains(w,lines);
  tickVeins(w,lines);
  tickBells(w,lines);
  tickLanterns(w,lines);
  tickDawns(w,lines);
  tickFlames(w,lines);
  tickSupper(w,lines);
  tickEquinox(w,lines);
  tickLandings(w,lines);
  tickKeys(w,lines);
  tickBenches(w,lines);
  tickCircles(w,lines);
  tickPledges(w,lines);

  // рост населения регионов
  for (const r of w.regions) {
    r.population = Math.max(20, r.population + rng.range(-4, 9));
  }

  const player = w.playerId != null ? w.people.get(w.playerId) : null;
  if (player && player.died == null) {
    if(player.ventures?.length)lines.push('Прибыль предприятий · '+fmtMoney(player.ventures.reduce((sum,v)=>sum+v.profit,0)));
    for(const form of unlockForms(w,player))lines.push('Открыта форма · '+form);
    const family=relatives(w,player);
    const news=w.history.slice(-100).filter(h=>h.year===w.year && ['Семья','Смерть','Переезд','Наследство','Род'].includes(h.type)
      && !h.people.includes(player.id) && h.people.some(id=>family.has(id)));
    for(const entry of news.slice(-3)){
      const message='Семья · '+entry.title;
      lines.push(message);
      bioLine(w,player,message);
    }
  }
  const playerEvent = player && player.died == null ? pickPlayerEvent(w, rng, player) : null;

  if(housed.size)for(const owner of w.people.values())for(const v of owner.ventures??[])
   for(const e of v.detail?.staff??[])if(e.homeId)delete e.homeId;
  if(player&&player.died==null){
   const proposal=proposeHome(w,player);
   if(proposal)lines.push(proposal);
  }
  closeAnnualFinance(w,reports);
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
  return unlockForms(w,p).length>0;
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
    const warning = spendWarning(w,p,'road')??spendGlass(w,p,'road');
    if(warning)return [warning];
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
      ageOf(w,p)>=16&&ageOf(w,o)>=16&&
      (ageOf(w,p)>=18?ageOf(w,o)>=18:ageOf(w,o)<18)&&!related(w,p,o)&&
      Math.abs(o.born - p.born) <= 30 && orientationOk(p, o));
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
  const enemies = [...w.factions.values()].filter((x) => x.id !== f.id && !f.allies?.includes(x.id) && !x.atWarWith.includes(f.id) && !armistice(w,x.id,f.id));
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
      endWar(w,f,other);
      other.history.push(`${w.year}: мир с «${f.name}».`);
      ended++;
    } else f.atWarWith = f.atWarWith.filter((x) => x !== id);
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
  if(w.flags['tribute_'+f.id]===w.year||byId!==f.leaderId)return 0;
  const leader = w.people.get(byId);
  if(!leader||leader.died!=null)return 0;
  let take=0;
  for(const id of new Set(f.members)){
    const member=w.people.get(id);
    if(!member||member.died!=null||member.id===byId)continue;
    const contribution=Math.min(500,Math.max(0,member.money));
    member.money-=contribution;take+=contribution;
    if(contribution)bioLine(w,member,'Выплачена дань · '+fmtMoney(contribution));
  }
  if (!take) return 0;
  w.flags['tribute_'+f.id]=w.year;
  leader.money += take;
  f.power = clamp(f.power - 2);
  f.rep = clamp(f.rep - 3);
  f.history.push(`${w.year}: дань ${take} $ — члены ворчат.`);
  recordHistory(w, 'Фракции', `Дань: ${f.name}`, `${take} $ передано лидеру.`, [byId]);
  return take;
}

/** Вербовка: нанять до 3 новых членов. Возвращает число завербованных. */
export function factionRecruit(w: W, rng: Rng, f: Faction, byId: number): number {
  const pool = [...w.people.values()].filter((o) =>
    o.died == null && o.factionId==null && o.id !== byId && !f.members.includes(o.id) && ageOf(w, o) >= 16);
  const take = Math.min(3, pool.length);
  for (let i = 0; i < take; i++) {
    const o = rng.pick(pool);
    join(w,o,f);
    pool.splice(pool.indexOf(o), 1);
  }
  if (take) {
    f.power = clamp(f.power + take * 3);
    f.history.push(`${w.year}: вербовано ${take} чел.`);
  }
  return take;
}

// ─── События игрока ─────────────────────────────────────────────────────────
import { PLAYER_EVENTS } from './events';

export function pickPlayerEvent(w: W, rng: Rng, p: Person, resume?: string): GameEvent | null {
  if (resume) {
    const known = PLAYER_EVENTS.find(e => e.id === resume);
    if (known) return known;
    for (const story of RACE_STORIES.filter(st => st.race === p.race)) {
      const ev = story.build(w,p);
      if (ev.id === resume) return ev;
    }
  }
  const age = ageOf(w, p);

  // тяжёлая болезнь: лечение каждый год (вне очереди пула)
  if (!resume && ((w.flags[`sick_${p.id}`] as number) ?? -1) === w.year && p.illnesses.some((x) => x.sev >= 15)) {
    const sickEv = PLAYER_EVENTS.find((e) => e.id === 'sick_event');
    if (sickEv && (!sickEv.when || sickEv.when(w, p))) return sickEv;
  }

  // утрата супруга: скорбь не ждёт очереди в пуле
  if (!resume && w.flags[`lost_${p.id}`] === w.year) {
    const wid = PLAYER_EVENTS.find((e) => e.id === 'widow');
    if (wid && (!wid.when || wid.when(w, p))) return wid;
  }

  // свадьба: церемония в год после женитьбы
  if (!resume && w.flags[`wedding_${p.id}`] === w.year) {
    const wed = PLAYER_EVENTS.find((e) => e.id === 'wedding');
    if (wed && (!wed.when || wed.when(w, p))) return wed;
  }

  // тюрьма: каждый год — выбор
  if ((!resume || resume === 'jail_year') && p.jailedUntil != null && p.jailedUntil > w.year) {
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
              relocateWithWarning(pl,dest.id);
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

  const notice=pursuit(w,p,resume);
  if(notice)return notice;
  const journey=journeyEvent(w,p,resume);
  if(journey)return journey;
  const chapter = crossroads(w,p,resume);
  if (chapter) return chapter;

  // месть обиженного NPC
  if (age >= 16 && (resume ? resume === 'revenge_event' : rng.chance(0.08))) {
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
  if (age >= 16 && p.spouseIds.length === 0 && (resume ? resume === 'npc_confession' : rng.chance(0.3))) {
    const admirer = [...w.people.values()].find((o) => {
      if (o.id === p.id || o.died != null || o.spouseIds.length || ageOf(w,o) < 16 ||
          (age < 18 || ageOf(w,o) < 18) && Math.abs(o.born-p.born)>1 ||
          related(w,p,o)) return false;
      const r = o.rels.find((x) => x.with === p.id);
      return !!r && r.met && orientationOk(p,o) && r.affection+appeal(p,o,w.year)>=85 && r.type !== 'enemy';
    });
    if (admirer) {
      return {
        id: 'npc_confession', title: 'Признание',
        text: () => `${admirer.name} ${admirer.surname} признаётся: «Я долго молчал(а), но чувства сильнее».`,
        options: [
          { label: 'Ответить взаимностью', apply: (w2, rng2, pl) => {
              const rel = pl.rels.find((x) => x.with === admirer.id);
              if (rel) rel.type = 'lover';
              const back=admirer.rels.find(x=>x.with===pl.id);if(back)back.type='lover';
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
  if ((resume === 'fear_event' && p.fears.length) || (!resume && age >= 10 && ((w.flags[`fear_${p.id}`] as number) ?? -1) < w.year && p.fears.length && rng.chance(0.1))) {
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

  if (resume) return null;
  // расовые сюжетные цепочки
  const story = RACE_STORIES.find((st) => st.race === p.race && p.rank >= st.minRank && !w.flags[st.flag+'_'+p.id]);
  if (story && rng.chance(0.5)) {
    w.flags[story.flag] = true;
    w.flags[story.flag+'_'+p.id]=true;
    return story.build(w, p);
  }
  const pool = PLAYER_EVENTS.filter((e) => {
    if (w.flags['lastEvent_'+p.id]===e.id) return false;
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
