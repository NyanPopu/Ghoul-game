// ─── Открытие рас и достижения ──────────────────────────────────────────────
import { clamp } from './core';
import { RACES, RACE_LOCKS, RACE_LIST } from './races';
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

export function restoreUnlocks(w:W){
  const list=new Set(loadUnlocked());
  for(const id of RACE_LIST)if(w.flags['opened_'+id]===true)list.add(id);
  for(const id of list)if(RACE_LIST.includes(id))w.flags['opened_'+id]=true;
  saveUnlocked([...list]);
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
        w.flags['opened_'+race]=true;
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
  {id:'craft_relay',name:'Эстафета мастерства',desc:'Унаследовать дело своего наставника и обучить в нём другого родственника',check:(w,p)=>p.businessLessonYear===w.year&&w.history.some(e=>e.year===w.year&&e.people[0]===p.id&&!!e.lesson?.origin)},
  {id:'employer',name:'Работодатель',desc:'Нанять трёх жителей в свои предприятия',check:(_,p)=>(p.ventures??[]).reduce((n,v)=>n+(v.detail?.staff.length??0),0)>=3},
  {id:'quality_master',name:'Мастерская совершенства',desc:'Достичь качества 100 в предприятии',check:(_,p)=>p.ventures?.some(v=>v.detail?.quality===100)??false},
  {id:'contractor',name:'Надёжный поставщик',desc:'Выполнить заказ без недопоставки',check:(_,p)=>p.ventures?.some(v=>(v.detail?.last?.contracted??0)>0&&v.detail?.last?.missed===0)??false},
  {id:'companion',name:'Верный друг',desc:'Привязанность питомца 80+ и обучение 60+',check:(_,p)=>p.companions?.some(c=>c.status==='home'&&c.bond>=80&&c.training>=60)??false},
  {id:'phoenix_friend',name:'Спутник пламени',desc:'Принять феникса',secret:true,check:(_,p)=>p.companions?.some(c=>c.kind==='phoenix')??false},
  {id:'public_voice',name:'Голос эпохи',desc:'Известность 80+',check:(_,p)=>(p.publicity?.fame??0)>=80},
  {id:'cleared_case',name:'Восстановленное имя',desc:'Получить оправдание в суде',check:(_,p)=>p.justice?.some(c=>c.outcome==='cleared')??false},

  ...RACE_LIST.filter(r=>r!=='human').map(r=>({
    id:'apex_'+r,name:RACES[r].stages.slice(-1)[0],desc:'Дойти до высшей формы · '+RACES[r].name,
    check:(_w:W,p:Person)=>p.race===r && p.rank===RACES[r].stages.length-1
  })),
  {id:'mutation',name:'Третья искра',desc:'Унаследовать три природы',secret:true,check:(_w,p)=>p.nature?.origins.length===3},
  {id:'memory',name:'Через поколение',desc:'Пробудить дар далёкого предка',secret:true,check:(_w,p)=>!!p.nature?.latent&&!!p.nature?.awake},
  { id: 'relic_hoarder', name: 'Реликварий', desc: 'Найди 3 артефакта мира', secret: true, check: (_w, p) => p.artifacts.length >= 3 },
  {id:'all_towns',name:'Восемь дорог',desc:'Выполнить поручения во всех восьми регионах',check:w=>w.regions.length===8&&w.regions.every(r=>!!w.flags['served_'+r.id])},
  {id:'merchant',name:'Торговый дом',desc:'Владеть предприятиями в трёх регионах',check:(_,p)=>new Set(p.ventures?.map(v=>v.region)).size>=3},
  {id:'treaty',name:'Посол',desc:'Возглавить союз двух фракций',check:(w,p)=>[...w.factions.values()].some(f=>f.leaderId===p.id&&!!f.allies?.length)},
  {id:'diploma',name:'Магистр',desc:'Получить диплом Эвермора',check:(_,p)=>!!p.certificates?.includes('evermore')},
  {id:'first_bite',name:'Первый укус',desc:'Воспользоваться силой крови',check:w=>!!w.flags.first_bite},
  { id: 'first_power', name: 'Первая сила', desc: 'Принять дар своей природы', check: (w) => w.flags['awakened'] === true },
  { id: 'legend', name: 'Легенда', desc: 'Репутация 90+', check: (w, p) => p.stats.reputation >= 90 },
  { id: 'wealth', name: 'Богач', desc: 'Накопить $100 000', check: (w, p) => p.money >= 100000 },
  { id: 'founder', name: 'Основатель', desc: 'Возглавить фракцию', check: (w, p) => p.factionId != null && w.factions.get(p.factionId)?.leaderId === p.id },
  { id: 'dynasty', name: 'Династия', desc: '3 и более детей', check: (w, p) => p.children.length >= 3 },
  { id: 'longlived', name: 'Долгожитель', desc: 'Дожить до 100 лет', check: (w, p) => (p.died ?? w.year) - p.born >= 100 },
  { id: 'invisible', name: 'Невидимка', desc: 'Дожить до 60 с подозрением < 20 (не человек)', check: (w, p) => p.race !== 'human' && (p.died ?? w.year) - p.born >= 60 && p.stats.suspicion < 20 },
  { id: 'collector', name: 'Коллекционер', desc: '5 артефактов', check: (w, p) => p.artifacts.length >= 5 },
  { id: 'climber', name: 'Восхождение', desc: 'Ранг фракции 3+', check: (w, p) => p.factionRank >= 3 },
  { id: 'ancient_blood', name: 'Древняя кровь', desc: 'Достичь предпоследней стадии расы', check: (w, p) => p.race!=='human' && p.rank >= RACES[p.race].stages.length - 2 },
  { id: 'two_natures', name: 'Две природы', desc: 'Стать гибридом', secret: true, check: (w, p) => p.race === 'hybrid' || p.secondRace != null },
  { id: 'tree', name: 'Семейное древо', desc: '10 поколений по прямой линии', check: (w, p) => generations(w,p)>=10 },
  { id: 'undying', name: 'Бессмертная династия', desc: 'Мир пережил 500 лет', secret: true, check: (w) => w.year-Number(w.flags.worldStart??1200)>=500 },
  { id: 'first_death', name: 'Последний из рода', desc: 'Пережить первую смерть персонажа', check: (w) => w.flags['player_ever_died'] === true },
  { id: 'secret_form', name: 'Секретная форма', desc: 'Открыть скрытую форму своей расы', secret: true, check: (w, p) => !!w.flags[`secret_${p.race}`] },
  { id: 'jailbird', name: 'Птенец клетки', desc: 'Побывать в тюрьме', check: (w) => w.flags['ever_jailed'] === true },
  { id: 'reborn', name: 'Круговорот', desc: 'Переродиться после смерти', secret: true, check: (w) => (w.flags['reborn'] as number) > 0 },
  { id: 'story', name: 'Хронист рода', desc: 'Пройти расовую сюжетную цепочку', secret: true, check: (w,p) => !!p.nature?.ending || Object.keys(w.flags).some((k) => k.startsWith('story_')) },
  { id: 'retiree', name: 'Заслуженный отдых', desc: 'Выйти на пенсию', check: (w, p) => w.flags[`retired_${p.id}`] === true },
  { id: 'grandparent', name: 'Пра-род', desc: 'Дожить до внуков', check: (w, p) => p.children.some((id) => (w.people.get(id)?.children.length ?? 0) > 0) },
  { id: 'vocation', name: 'Вершина призвания', desc: 'Дойти до 45 прогресса в призвании', secret: true, check: (w, p) => Object.keys(CALLINGS).some((d) => ((w.flags[`callp_${p.id}_${d}`] as number) ?? 0) >= 45) },
];

function generations(w:W,p:Person){
  function depth(key:'parents'|'children'){
    let layer=new Set([p.id]),i=0;
    while(layer.size&&i<10){
      layer=new Set([...layer].flatMap(id=>w.people.get(id)?.[key]??[]));
      i++;
    }
    return i;
  }
  return depth('parents')+depth('children')-1;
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
