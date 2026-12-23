// ─── Интерфейс в стиле BitLife-скриншотов: синяя шапка, серые секции, карточки
import { clamp, fmtMoney, type Rng } from './core';
import { BUSINESSES, BUSINESS_BY_ID, CALLINGS, DATE_METHODS, ERAS, JOBS, PETS, PROPERTY_CATALOG, REGIONS, SCHOOLS, TRAITS, eraOfYear, artifactEffectText, PROPERTY_BY_ID, propertyEffectText, ILLNESSES, illnessById, type DateMethod } from './data';
import { makeRng } from './core';
import { RACES, RACE_LIST, RACE_START, SECRET_FORMS } from './races';
import {
  addRel, ageOf, bioLine, cureIllness, ensureRel, getRel, marry, orientationOk, personAlive, recordHistory, resolveEvent,
  factionDeclareWar, factionMakePeace, factionRecruit, factionTax,
  approvalOf, bizIncome, canRunForOffice, careForRelative, craftArtifact, cultAction, cultFavor, cultPower, creditLimit, propertyPrice, runCaravan, techOf, useArtifact, worldProgress, governorAction, governorOf, openBusiness, priceInRegion, repayCredit, runForOffice, sellBusiness, takeCredit, travelArrival, updateGoals, upgradeBusiness, visitFamily, walkPet, vocationWork, yearTick, type World,
} from './sim';
import { PLAYER_EVENTS } from './events';
import {
  autosave, deleteSlot, exportJson, importJson, listSlots, loadAutosave, loadSlot, saveSlot,
} from './save';
import { ACHIEVEMENTS, checkAchievements, checkUnlocks, isUnlocked, lockHint } from './unlock';
import {
  fameOf, lifeScore, makePerson, makeWorld, rebirth, spawnChild, worldRng, WORLD_VERSION,
} from './model';
import { ensureDynasty } from './sim';
import type { GameEvent, Gender, Person, RaceId, World as W } from './types';

const esc = (s: unknown): string => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const SEASONS = ['Зима', 'Весна', 'Лето', 'Осень'] as const;
const SEASON_FLAVOR = [
  'Метели заметают тропы, а нечеловеки становятся смелее.',
  'Талые воды открывают дороги — и следы.',
  'Длинные дни: ярмарки, праздники и лишние свидетели.',
  'Листопад и туманы — время тихих сделок.',
] as const;
const fmtYearSafe = (y: number): string => `${y} г.`;

const KNOWLEDGE_LABEL: Record<string, string> = {
  personal: 'лично знаком', stories: 'знает по рассказам', documents: 'знает по документам',
  legend: 'слышал легенды', none: 'не знает',
};

const TABS = [
  { id: 'life', name: 'Жизнь', icon: '📖' },
  { id: 'family', name: 'Семья', icon: '👨‍👩‍👧' },
  { id: 'job', name: 'Работа', icon: '💼' },
  { id: 'activities', name: 'Активности', icon: '⚡' },
  { id: 'relations', name: 'Связи', icon: '❤️' },
  { id: 'assets', name: 'Имущество', icon: '💎' },
  { id: 'world', name: 'Мир', icon: '🗺️' },
  { id: 'summary', name: 'Сводка', icon: '🏆' },
] as const;
type TabId = (typeof TABS)[number]['id'];

interface Creation {
  mode: 'random' | 'manual';
  name: string;
  gender: Gender;
  race: RaceId;
  region: string;
  origin: string;
}

export class Game {
  private root: HTMLElement;
  private w: W | null = null;
  private rng: Rng = makeRng(1);
  private tab: TabId = 'life';
  private screen: 'menu' | 'create' | 'game' | 'death' = 'menu';
  private sound = true;
  private create: Creation = { mode: 'random', name: '', gender: 'f', race: 'human', region: 'northwood', origin: 'family' };
  private modalOpen = false;
  private sameWorld = false;
  private showTree = false;

  constructor(root: HTMLElement) {
    this.root = root;
    try {
      this.sound = localStorage.getItem('otherlife_sound') !== 'off';
    } catch { /* ignore */ }
    this.renderMenu();
  }

  // ── утилиты ──
  private player(): Person | null {
    if (!this.w || this.w.playerId == null) return null;
    return this.w.people.get(this.w.playerId) ?? null;
  }

  private beep(kind: 'click' | 'year' | 'event' | 'death' = 'click'): void {
    if (!this.sound) return;
    try {
      const AC = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
        ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      const freqs = { click: [520], year: [220, 330], event: [660, 880], death: [180, 140] }[kind];
      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = f;
        g.gain.value = 0.03;
        osc.connect(g).connect(ctx.destination);
        osc.start(ctx.currentTime + i * 0.08);
        osc.stop(ctx.currentTime + i * 0.08 + 0.15);
      });
      setTimeout(() => ctx.close(), 600);
    } catch { /* звук не критичен */ }
  }

  private on(sel: string, ev: string, fn: (e: Event) => void): void {
    const el = this.root.querySelector(sel);
    if (el) el.addEventListener(ev, fn);
  }

  private toast(text: string): void {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = text;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 2200);
  }

  // ── главное меню ──
  private renderMenu(): void {
    this.screen = 'menu';
    const slots = listSlots();
    const hasAuto = !!loadAutosave();
    this.root.innerHTML = `
      <div class="menu-screen">
        <div class="menu-hero">
          <div class="menu-logo">◈ ИНАЯ ЖИЗНЬ</div>
          <div class="menu-sub">МИР ЧУДОВИЩ · СИМУЛЯТОР ЖИЗНИ СУПЕРСУЩЕСТВ</div>
          <div class="menu-tag">Одна жизнь. Один род. Пятнадцать природ.</div>
        </div>
        <div class="menu-btns">
          <button class="mbtn primary" id="m-new">Новая жизнь</button>
          <button class="mbtn" id="m-continue" ${hasAuto ? '' : 'disabled'}>Продолжить (${hasAuto ? 'авто' : 'нет'})</button>
          <button class="mbtn" id="m-slots">Миры (${slots.length})</button>
          <button class="mbtn" id="m-settings">Настройки</button>
        </div>
        <div class="menu-foot">Твой выбор меняет мир. Мир помнит каждого.</div>
      </div>`;
    this.on('#m-new', 'click', () => { this.beep(); this.sameWorld = false; this.renderCreate(); });
    this.on('#m-continue', 'click', () => {
      const w = loadAutosave();
      if (w) { this.startWorld(w); } else { this.toast('Нет автосохранения'); }
    });
    this.on('#m-slots', 'click', () => { this.beep(); this.renderSlots(); });
    this.on('#m-settings', 'click', () => { this.beep(); this.renderSettings(); });
  }

  private renderSettings(): void {
    this.root.innerHTML = `
      <div class="screen-card">
        <h2>Настройки</h2>
        <label class="row-toggle"><input type="checkbox" id="s-sound" ${this.sound ? 'checked' : ''}/> Звук</label>
        <div class="row-actions">
          <button class="mbtn primary" id="s-export">Экспорт мира (JSON)</button>
          <button class="mbtn" id="s-import">Импорт мира (JSON)</button>
          <button class="mbtn" id="s-back">Назад</button>
        </div>
        <textarea id="s-json" placeholder="Сюда вставь JSON для импорта"></textarea>
      </div>`;
    this.on('#s-sound', 'change', (e) => {
      this.sound = (e.target as HTMLInputElement).checked;
      try { localStorage.setItem('otherlife_sound', this.sound ? 'on' : 'off'); } catch { /* ignore */ }
    });
    this.on('#s-export', 'click', () => {
      const w = this.w ?? loadAutosave();
      if (!w) { this.toast('Нет мира'); return; }
      const ta = this.root.querySelector('#s-json') as HTMLTextAreaElement;
      ta.value = exportJson(w);
      ta.select();
      try { document.execCommand('copy'); this.toast('JSON скопирован'); } catch { /* ignore */ }
    });
    this.on('#s-import', 'click', () => {
      const ta = this.root.querySelector('#s-json') as HTMLTextAreaElement;
      try {
        const w = importJson(ta.value);
        this.startWorld(w);
        this.toast('Мир импортирован');
      } catch (err) {
        this.toast('Ошибка импорта: ' + (err as Error).message);
      }
    });
    this.on('#s-back', 'click', () => this.renderMenu());
  }

  private renderSlots(): void {
    const slots = listSlots();
    this.root.innerHTML = `
      <div class="screen-card">
        <h2>Миры</h2>
        <div class="slot-list">
          ${slots.map((s) => `
            <div class="slot-row">
              <div><b>${esc(s.playerName)}</b><span>${s.year} г. · ${(s.size / 1024).toFixed(0)} КБ</span></div>
              <div class="slot-btns">
                <button class="mbtn small" data-load="${esc(s.key)}">Загрузить</button>
                <button class="mbtn small danger" data-del="${esc(s.key)}">✕</button>
              </div>
            </div>`).join('') || '<div class="empty">Сохранённых миров нет.</div>'}
        </div>
        <div class="row-actions"><button class="mbtn" id="sl-back">Назад</button></div>
      </div>`;
    this.root.querySelectorAll('[data-load]').forEach((b) => b.addEventListener('click', () => {
      const w = loadSlot((b as HTMLElement).dataset.load!);
      if (w) this.startWorld(w);
    }));
    this.root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
      deleteSlot((b as HTMLElement).dataset.del!);
      this.renderSlots();
    }));
    this.on('#sl-back', 'click', () => this.renderMenu());
  }

  // ── создание персонажа ──
  private renderCreate(): void {
    this.screen = 'create';
    const c = this.create;
    const races = RACE_LIST;
    this.root.innerHTML = `
      <div class="create-screen">
        <div class="topbar">
          <button class="iconbtn" id="c-back">←</button>
          <div class="topbar-title">Новая жизнь</div>
          <div></div>
        </div>
        <div class="create-body">
          <div class="seg">
            <button class="segbtn ${c.mode === 'random' ? 'on' : ''}" data-mode="random">🎲 Случайная</button>
            <button class="segbtn ${c.mode === 'manual' ? 'on' : ''}" data-mode="manual">✏️ Ручная</button>
          </div>
          ${c.mode === 'manual' ? `
            <label class="field"><span>Имя</span><input id="c-name" value="${esc(c.name)}" placeholder="Имя"/></label>
            <label class="field"><span>Пол</span>
              <select id="c-gender">
                <option value="f" ${c.gender === 'f' ? 'selected' : ''}>Женский</option>
                <option value="m" ${c.gender === 'm' ? 'selected' : ''}>Мужской</option>
              </select>
            </label>` : ''}
          <div class="field-label">Раса</div>
          <div class="race-grid">
            ${races.map((r) => {
              const open = isUnlocked(r);
              return `
              <button class="race-card ${c.race === r ? 'on' : ''} ${open ? '' : 'locked'}" data-race="${r}" ${open ? '' : 'disabled'}>
                <div class="race-icon">${RACES[r].icon}</div>
                <div><b>${RACES[r].name} ${open ? '' : '🔒'}</b><span>${open ? esc(RACES[r].desc) : esc(lockHint(r))}</span></div>
              </button>`;
            }).join('')}
          </div>
          <label class="field"><span>Регион</span>
            <select id="c-region">
              ${REGIONS.map((r) => `<option value="${r.id}" ${c.region === r.id ? 'selected' : ''}>${r.name}</option>`).join('')}
            </select>
          </label>
          <label class="field"><span>Происхождение</span>
            <select id="c-origin">
              <option value="family" ${c.origin === 'family' ? 'selected' : ''}>Полная семья</option>
              <option value="lone" ${c.origin === 'lone' ? 'selected' : ''}>Сирота</option>
              <option value="ancient" ${c.origin === 'ancient' ? 'selected' : ''}>Древний род</option>
              <option value="adopted" ${c.origin === 'adopted' ? 'selected' : ''}>Приёмная семья</option>
              <option value="unknown" ${c.origin === 'unknown' ? 'selected' : ''}>Неизвестное происхождение</option>
            </select>
          </label>
          <button class="mbtn primary big" id="c-start">Начать жизнь</button>
        </div>
      </div>`;
    this.on('#c-back', 'click', () => this.renderMenu());
    this.root.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
      this.create.mode = (b as HTMLElement).dataset.mode as Creation['mode'];
      this.renderCreate();
    }));
    this.root.querySelectorAll('[data-race]').forEach((b) => b.addEventListener('click', () => {
      const race = (b as HTMLElement).dataset.race as RaceId;
      if (!isUnlocked(race)) { this.toast('Раса ещё не открыта'); return; }
      this.create.race = race;
      this.renderCreate();
      this.beep();
    }));
    this.on('#c-name', 'input', (e) => { this.create.name = (e.target as HTMLInputElement).value; });
    this.on('#c-gender', 'change', (e) => { this.create.gender = (e.target as HTMLSelectElement).value as Gender; });
    this.on('#c-region', 'change', (e) => { this.create.region = (e.target as HTMLSelectElement).value; });
    this.on('#c-origin', 'change', (e) => { this.create.origin = (e.target as HTMLSelectElement).value; });
    this.on('#c-start', 'click', () => this.startNewLife());
  }

  private startNewLife(): void {
    this.beep('year');
    const seed = (Date.now() ^ (Math.random() * 0xffffffff)) >>> 0;
    const w = this.sameWorld && this.w ? this.w : makeWorld(seed);
    if (this.sameWorld && this.w && this.w.playerId != null) {
      const old = this.w.people.get(this.w.playerId);
      if (old) old.isPlayer = false;
    }
    const rng = worldRng(w);
    const c = this.create;

    let name = c.name.trim();
    if (!name) name = c.mode === 'manual' ? 'Искатель' : rng.pick(['Мира', 'Эльза', 'Дарья', 'Аскольд', 'Ратмир', 'Лада', 'Северин', 'Яромир', 'Влада', 'Тарас'][0] ? ['Мира', 'Эльза', 'Дарья', 'Аскольд', 'Ратмир', 'Лада', 'Северин', 'Яромир', 'Влада', 'Тарас'] : ['Мира']);

    const player = makePerson(w, rng, {
      race: c.race, gender: c.gender, region: c.region, isPlayer: true,
      name, born: w.year, origin: c.origin,
    });

    // семья по происхождению
    if (c.origin === 'family' || c.origin === 'adopted' || c.origin === 'ancient') {
      const isAdopted = c.origin === 'adopted';
      const randomRace = (): RaceId => (rng.chance(0.55) ? 'human' : rng.pick(RACE_LIST));
      // приёмная семья: родители совершенно случайные (человек или любая другая раса)
      const parentRace: RaceId = isAdopted
        ? randomRace()
        : (c.race === 'hybrid' ? rng.pick(['human', 'witch'] as RaceId[]) : c.race);
      const motherRace: RaceId = isAdopted
        ? (rng.chance(0.7) ? parentRace : randomRace())
        : parentRace;
      // родители минимум на 16 лет старше игрока (у игрока на рождении 0 лет)
      const father = makePerson(w, rng, { race: parentRace, gender: 'm', region: c.region, born: w.year - rng.range(24, 40) });
      const mother = makePerson(w, rng, { race: motherRace, gender: 'f', region: c.region, born: w.year - Math.max(22, 16) - rng.range(0, 16) });
      if (!isAdopted) {
        // родная семья носит фамилию игрока
        father.surname = player.surname;
        mother.surname = player.surname;
      }
      w.people.set(father.id, father);
      w.people.set(mother.id, mother);
      player.parents = [father.id, mother.id];
      father.children.push(player.id);
      mother.children.push(player.id);
      addRel(player, father, w.year, { affection: 45, trust: 40, loyalty: 35 });
      addRel(player, mother, w.year, { affection: 45, trust: 40, loyalty: 35 });
      addRel(father, player, w.year, { affection: 55, loyalty: 45 });
      addRel(mother, player, w.year, { affection: 55, loyalty: 45 });
      // братья/сёстры: 1–3 штуки уже на момент рождения игрока (старше на 0–5 лет)
      const sibs = rng.range(1, 3);
      for (let i = 0; i < sibs; i++) {
        spawnChild(w, rng, father, mother, { region: c.region, born: w.year - rng.range(0, 5) });
      }
      if (c.origin === 'ancient') {
        player.secrets.push('род основателя');
        player.stats.influence = clamp(player.stats.influence + 10);
        player.money += 20000;
        recordHistory(w, 'Род', `Древний род: ${player.surname}`, 'Род основателя — в твоей крови.', [player.id]);
      }
      if (c.origin === 'adopted') {
        player.origin = 'приёмная семья';
        player.secrets.push('настоящие родители неизвестны');
        player.bio.push({ year: w.year, text: `Усыновлён(а) в семью ${father.name} ${father.surname} (${RACES[father.race].name}) и ${mother.name} (${RACES[mother.race].name}).` });
        recordHistory(w, 'Род', `Приёмная семья: ${player.name} ${player.surname}`, `Родители — ${father.name} (${RACES[father.race].name}) и ${mother.name} (${RACES[mother.race].name}).`, [player.id, father.id, mother.id]);
      }
    } else if (c.origin === 'lone') {
      player.origin = 'сирота';
      player.secrets.push('происхождение неизвестно');
      player.money = Math.max(500, player.money - 2000);
    } else {
      player.secrets.push('никто не знает, откуда ты');
    }

    w.playerId = player.id;
    w.playerDead = false;
    ensureDynasty(w, player.surname, w.year, rng);
    recordHistory(w, 'Рождение', `${player.name} ${player.surname} родился(ась)`, `${RACES[player.race].name}, регион ${c.region}.`, [player.id]);
    this.startWorld(w);
  }

  private startWorld(w: W): void {
    this.w = w;
    this.rng = worldRng(w);
    this.screen = 'game';
    this.tab = 'life';
    autosave(w);
    this.renderGame();
  }

  // ── основной экран ──
  private renderGame(): void {
    const w = this.w!;
    const p = this.player();
    if (!p || p.died != null) { this.renderDeath(); return; }
    const age = ageOf(w, p);
    const def = RACES[p.race];
    updateGoals(w, p); // выдать/обновить цели жизни
    // запоминаем позицию скролла, чтобы интерфейс не прыгал вверх
    const prevContent = this.root.querySelector('#g-content') as HTMLElement | null;
    const keepScroll = prevContent ? prevContent.scrollTop : 0;
    // горизонтальный скролл нижней навигации — тоже ДО пересоздания (иначе всегда 0)
    const prevNav = this.root.querySelector('.bottomnav') as HTMLElement | null;
    const keepNavLeft = prevNav ? prevNav.scrollLeft : 0;

    this.root.innerHTML = `
      <div class="game">
        <div class="topbar">
          <button class="avatar" id="g-avatar">${def.icon}</button>
          <div class="who">
            <div class="who-name">${esc(p.name)} ${esc(p.surname)}</div>
            <div class="who-sub">${def.name} · ${age} лет · ${def.stages[p.rank] ?? ''} · ${eraOfYear(w.year).name}</div>
          </div>
          <div class="money">
            <div class="money-val">${fmtMoney(p.money)}</div>
            <div class="money-sub">Банк: ${fmtMoney(p.bank)}</div>
          </div>
        </div>
        <div class="sectionbar" id="g-section">${TABS.find((t) => t.id === this.tab)?.name ?? ''}</div>
        <div class="content" id="g-content">${this.tabHtml(this.tab)}</div>
        <div class="yearbar">
          <button class="yearbtn" id="g-year">Прожить год · ${w.year + 1}</button>
        </div>
        <nav class="bottomnav">
          ${TABS.map((t) => `<button class="navbtn ${this.tab === t.id ? 'on' : ''}" data-tab="${t.id}"><span>${t.icon}</span>${t.name}</button>`).join('')}
        </nav>
      </div>`;

    // восстановление позиции скролла (сразу и после кадра — против авто-скролла браузера):
    // вертикально — контент, горизонтально — нижняя навигация (перерисовка её пересоздаёт)
    const docTop = document.scrollingElement?.scrollTop ?? 0;
    const restoreScroll = () => {
      const c = this.root.querySelector('#g-content') as HTMLElement | null;
      if (c) c.scrollTop = keepScroll;
      const n = this.root.querySelector('.bottomnav') as HTMLElement | null;
      if (n) n.scrollLeft = keepNavLeft;
      if (document.scrollingElement) document.scrollingElement.scrollTop = docTop;
    };
    restoreScroll();
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(restoreScroll);

    this.root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
      this.beep();
      this.tab = (b as HTMLElement).dataset.tab as TabId;
      this.renderGame();
      const c2 = this.root.querySelector('#g-content') as HTMLElement | null;
      if (c2) c2.scrollTop = 0; // смена вкладки — к началу
    }));
    this.on('#g-avatar', 'click', () => { this.beep(); this.renderProfile(); });
    this.on('#g-year', 'click', () => this.endYear());
    this.bindTabEvents();
    this.checkPending();
  }

  private tabHtml(tab: TabId): string {
    const w = this.w!;
    const p = this.player()!;
    switch (tab) {
      case 'life': return this.lifeHtml(w, p);
      case 'family': return this.familyHtml(w, p);
      case 'job': return this.jobHtml(w, p);
      case 'activities': return this.activitiesHtml(w, p);
      case 'relations': return this.relationsHtml(w, p);
      case 'assets': return this.assetsHtml(w, p);
      case 'world': return this.worldHtml(w, p);
      case 'summary': return this.summaryHtml(w, p);
    }
  }

  private statsBars(p: Person): string {
    const bar = (label: string, v: number, color: string) => `
      <div class="statrow"><span>${label}</span>
        <div class="statbar"><div class="statfill" style="width:${clamp(v)}%;background:${color}"></div></div>
        <b>${Math.round(v)}</b></div>`;
    return `
      <div class="stats">
        ${bar('Здоровье', p.stats.health, '#22a55b')}
        ${bar('Интеллект', p.stats.intelligence, '#2b7de9')}
        ${bar('Сила', p.stats.strength, '#d9822b')}
        ${bar('Ловкость', p.stats.agility, '#7a5ad9')}
        ${bar('Магия', p.stats.magic, '#a13bd9')}
        ${bar('Привлекательность', p.stats.beauty, '#e05a8a')}
        ${bar('Самоконтроль', p.stats.selfControl, '#1fa3a3')}
        ${bar('Репутация', p.stats.reputation, '#c9a227')}
      </div>`;
  }

  private gaugesHtml(p: Person): string {
    const def = RACES[p.race];
    if (!def.gauges.length) return '';
    return `
      <div class="box">
        <div class="boxtitle">${def.icon} Потребности и сила</div>
        ${def.gauges.map((g) => {
          const v = p.gauges[g.id] ?? 0;
          const color = v > 75 ? '#d94f4f' : v > 45 ? '#d9a441' : '#2b7de9';
          return `<div class="statrow"><span title="${esc(g.desc)}">${esc(g.name)}</span>
            <div class="statbar"><div class="statfill" style="width:${clamp(v)}%;background:${color}"></div></div>
            <b>${Math.round(v)}</b></div>`;
        }).join('')}
        <div class="statrow"><span>Сытость</span><div class="statbar"><div class="statfill" style="width:${clamp(100 - p.needs.hunger)}%;background:#22a55b"></div></div><b>${Math.round(100 - p.needs.hunger)}</b></div>
        <div class="statrow"><span>Настроение</span><div class="statbar"><div class="statfill" style="width:${clamp(p.needs.mood)}%;background:#e0a83a"></div></div><b>${Math.round(p.needs.mood)}</b></div>
        <div class="statrow"><span>Энергия</span><div class="statbar"><div class="statfill" style="width:${clamp(p.needs.energy)}%;background:#3aa0d9"></div></div><b>${Math.round(p.needs.energy)}</b></div>
      </div>`;
  }

  private lifeHtml(w: W, p: Person): string {
    const def = RACES[p.race];
    const jailed = p.jailedUntil != null && p.jailedUntil > w.year;
    const jailBanner = jailed ? `
      <div class="box dynasty" style="background:linear-gradient(135deg,#3a1414,#5a1f1f);border-color:#7a2e2e">
        <div class="boxtitle" style="color:#ff8a80">🔒 Тюрьма</div>
        <div class="mini" style="color:#f5c6c6">Под стражей до ${p.jailedUntil} г. Активности и переезды закрыты — каждый год тюрьмы даёт свой выбор.</div>
      </div>` : '';
    const log = w.log.slice(-40).reverse().map((l) => {
      const [y, t] = l.split('|');
      return `<div class="logline"><span>${y}</span>${esc(t)}</div>`;
    }).join('');
    const chronicle = w.playerChronicle.slice(-10).reverse().map((c) => `<div class="logline">${esc(c)}</div>`).join('');
    return `
      ${jailBanner}
      ${this.secretFormHtml(w, p)}
      ${this.dynastyHtml(w, p)}
      <div class="box">
        <div class="boxtitle">${def.icon} ${esc(p.name)} ${esc(p.surname)} · ${def.stages[p.rank]}</div>
        <div class="mini">Место: ${esc(p.location)} · Деньги: ${fmtMoney(p.money)} · Опыт: ${p.stats.level} ур.</div>
        <div class="traits">${p.traits.map((t) => `<span class="tag">${esc(TRAITS[t]?.name ?? t)}</span>`).join('')}</div>
      </div>
      ${this.statsBars(p)}
      ${p.needs.energy < 15 ? '<div class="mini" style="color:#d93025;margin:2px 12px 6px">😴 Вымотан: физические варианты в событиях заблокированы — поможет «Выспаться» в Занятиях.</div>' : ''}
      ${this.gaugesHtml(p)}
      <div class="box">
        <div class="boxtitle">Сезон · ${SEASONS[w.year % 4]}</div>
        <div class="mini">${SEASON_FLAVOR[w.year % 4]}</div>
      </div>
      <div class="box">
        <div class="boxtitle">Хроника</div>
        ${chronicle || '<div class="mini">Твоя история ещё коротка…</div>'}
      </div>
      <div class="box">
        <div class="boxtitle">Летопись мира</div>
        ${log || '<div class="mini">Мир молчит…</div>'}
      </div>`;
  }

  private relRow(w: W, p: Person, other: Person): string {
    const rel = getRel(p, other.id);
    const r = RACES[other.race];
    const label = other.died != null ? `† ${other.died - other.born} лет` : `${ageOf(w, other)} лет`;
    const type = rel?.type && rel.type !== 'stranger' ? rel.type : '';
    const aff = rel?.affection ?? 0;
    const typeNames: Record<string, string> = {
      friend: 'друг', bestfriend: 'лучший друг', lover: 'возлюбленный', partner: 'партнёр',
      spouse: 'супруг(а)', relative: 'родственник', mentor: 'наставник', student: 'ученик',
      ally: 'союзник', enemy: 'враг', rival: 'соперник', acquaintance: 'знакомый', faction: 'член фракции',
      crush: 'симпатия', ex: 'бывшие',
    };
    return `
      <div class="cardrow" data-person="${other.id}">
        <div class="cicon">${r.icon}</div>
        <div class="cbody">
          <div class="ctitle">${esc(other.name)} ${esc(other.surname)} ${type ? `<span class="reltag">${typeNames[type] ?? type}</span>` : ''}</div>
          <div class="csub">${r.name} · ${label}</div>
          ${rel && rel.met ? `<div class="relbar"><div style="width:${clamp(aff)}%"></div></div>` : ''}
        </div>
        <div class="chev">›</div>
      </div>`;
  }

  private familyHtml(w: W, p: Person): string {
    const kin = (ids: number[]) => ids.map((id) => w.people.get(id)).filter((x): x is Person => !!x);
    const parents = kin(p.parents);
    const children = kin(p.children);
    const spouses = p.spouseIds.map((id) => personAlive(w, id)).filter((x): x is Person => !!x);
    const exes = p.exIds.map((id) => w.people.get(id)).filter((x): x is Person => !!x);
    const siblings = parents.flatMap((par) => kin(par.children)).filter((s) => s.id !== p.id);
    const friends = p.rels.filter((r) => r.met && (r.type === 'friend' || r.type === 'bestfriend')).map((r) => w.people.get(r.with)).filter((x): x is Person => !!x && x.died == null);
    const dead = [...parents, ...children, ...spouses, ...siblings].filter((x) => x.died != null);
    const section = (title: string, list: Person[]) => list.length ? `
      <div class="sectionbar sub">${title}</div>
      ${list.map((x) => this.relRow(w, p, x)).join('')}` : '';

    if (this.showTree) {
      return `
        <div class="viewbtns"><button class="mbtn small" id="f-list">Список</button>
          <button class="mbtn small primary" id="f-tree">Древо</button></div>
        ${this.treeHtml(w, p)}
        ${this.willHtml(w, p)}`;
    }
    return `
      <div class="viewbtns"><button class="mbtn small primary" id="f-list">Список</button>
        <button class="mbtn small" id="f-tree">Древо</button></div>
      ${section('Родители', parents)}
      ${section('Супруг(а)', spouses)}
      ${spouses.length && ageOf(w, p) >= 16 && ageOf(w, p) <= 45 ? `<div class="row-actions"><button class="mbtn small" data-act="trybaby">👶 Попытаться зачать ребёнка (с 16 лет, шанс в год)</button></div>` : ''}
      ${section('Дети', children)}
      ${section('Братья и сёстры', siblings)}
      ${section('Друзья', friends)}
      ${(() => {
        if (ageOf(w, p) < 16) return '';
        const sick = [...parents, ...children, ...spouses, ...siblings, ...friends].filter((x) => x.died == null && x.illnesses.length > 0);
        const kinAlive = [...parents, ...children, ...spouses, ...siblings].some((x) => x.died == null);
        if (!sick.length && !kinAlive) return '';
        return `
      <div class="sectionbar sub">🩺 Забота</div>
      ${sick.map((x) => {
        const worst = [...x.illnesses].sort((a, b) => b.sev - a.sev)[0];
        const d = illnessById(worst.id);
        return `<div class="cardrow"><div class="cicon">🤒</div>
          <div class="cbody"><div class="ctitle">${esc(x.name)} ${esc(x.surname)}</div>
          <div class="csub">${esc(d?.name ?? 'болезнь')} · тяжесть ${worst.sev} · лечение ${fmtMoney(d?.price ?? 1500)}</div></div>
          <button class="mbtn small" data-cure="${x.id}">Лечить</button></div>`;
      }).join('')}
      ${kinAlive ? '<div class="row-actions"><button class="mbtn small" data-visit>🏠 Навестить близких (−$100, −10 энергии)</button></div>' : ''}`;
      })()}
      ${section('Бывшие', exes)}
      ${section('Покинувшие мир', dead)}
      ${this.willHtml(w, p)}
      ${!parents.length && !children.length && !spouses.length ? '<div class="empty">Семья ещё не создана.</div>' : ''}`;
  }

  private jobHtml(w: W, p: Person): string {
    const age = ageOf(w, p);
    const sch = SCHOOLS.find((s) => s.id === p.school);
    const job = JOBS.find((j) => j.id === p.job);
    const eduBlock = sch ? `
      <div class="box"><div class="boxtitle">Учёба</div>
        <div class="mini">${esc(sch.name)} · год ${age - 6 + 1}/${sch.years}</div></div>`
      : p.education ? `<div class="box"><div class="boxtitle">Образование</div><div class="mini">${esc(p.education)}</div></div>` : '';

    const schoolRows = SCHOOLS.filter((s) => !p.school && age >= 6 && age < 26 && !p.education).map((s) => `
      <div class="cardrow" data-school="${s.id}">
        <div class="cicon">🎓</div>
        <div class="cbody"><div class="ctitle">${esc(s.name)}</div>
          <div class="csub">${s.years} лет · ${s.cost ? fmtMoney(s.cost) : 'бесплатно'}</div></div>
        <div class="chev">›</div>
      </div>`).join('');

    const availJobs = JOBS.filter((j) => (!j.races || j.races.includes(p.race)) && j.minLevel <= Math.max(1, p.stats.level) && j.id !== p.job);
    const jobRows = age >= 16 ? availJobs.map((j) => {
      const gate = j.repReq && (p.rep[j.repReq.axis] ?? 0) < j.repReq.min ? j.repReq.label : null;
      return `
      <div class="cardrow ${gate ? 'off' : ''}" data-job="${j.id}">
        <div class="cicon">💼</div>
        <div class="cbody"><div class="ctitle">${esc(j.name)}</div>
          <div class="csub">${gate ? '🔒 ' + esc(gate) : `${esc(j.desc)} · ${fmtMoney(j.pay)}/год`}</div></div>
        <div class="chev">${gate ? '🔒' : '›'}</div>
      </div>`;
    }).join('') : '';

    return `
      <div class="box">
        <div class="boxtitle">Карьера</div>
        <div class="kv"><span>Должность</span><b>${job ? esc(job.name) + (p.careerLevel ? ` · ур.${p.careerLevel}` : '') : 'безработный'}</b></div>
        <div class="kv"><span>Доход</span><b>${job ? fmtMoney(Math.round(job.pay * (1 + p.careerLevel * 0.4))) : '—'}</b></div>
        <div class="kv"><span>Уровень</span><b>${p.stats.level}</b></div>
      </div>
      ${eduBlock}
      ${age >= 65 && p.job ? `<div class="sectionbar sub">Пенсия</div>
        <div class="cardrow" data-act="retire"><div class="cicon">🪑</div>
          <div class="cbody"><div class="ctitle">Выйти на пенсию</div>
          <div class="csub">Годовой доход $${fmtMoney(1200 + (p.careerLevel ?? 0) * 900)} без работы</div></div>
          <div class="chev">›</div></div>` : ''}
      ${w.flags[`retired_${p.id}`] === true ? `<div class="sectionbar sub">Пенсия</div>
        <div class="box"><div class="boxtitle">🪑 Заслуженный отдых</div>
        <div class="kv"><span>Годовой доход</span><b>$${fmtMoney(1200 + (p.careerLevel ?? 0) * 900)}</b></div>
        <div class="mini muted">Можно вернуться к работе — найм отменяет пенсию.</div></div>` : ''}
      ${schoolRows ? `<div class="sectionbar sub">Обучение</div>${schoolRows}` : ''}
      ${jobRows ? `<div class="sectionbar sub">Вакансии</div>${jobRows}` : ''}
      ${!schoolRows && !jobRows && !(age >= 65 && p.job) && w.flags[`retired_${p.id}`] !== true ? '<div class="empty">Свободных вакансий нет — прокачивай характеристики.</div>' : ''}`;
  }

  private activitiesHtml(w: W, p: Person): string {
    const def = RACES[p.race];
    const age = ageOf(w, p);
    const abilityRows = def.abilities.map((ab) => {
      const known = p.abilities.includes(ab.id);
      const locked = ab.unlockLevel > p.rank;
      const cd = (w.flags[`cd_${p.id}_${ab.id}`] as number) ?? 0;
      const onCd = w.year < cd;
      const costGauge = ab.cost.gauge ? def.gauges.find((g) => g.id === ab.cost.gauge) : null;
      const gval = ab.cost.gauge ? (p.gauges[ab.cost.gauge] ?? 0) : 0;
      const disabled = !known || locked || onCd || (costGauge && gval < ab.cost.amount);
      return `
        <div class="cardrow ${disabled ? 'off' : ''}" data-ability="${ab.id}">
          <div class="cicon">✨</div>
          <div class="cbody">
            <div class="ctitle">${esc(ab.name)}</div>
            <div class="csub">${esc(ab.desc)}${locked ? ` · ранг ${ab.unlockLevel}` : onCd ? ` · кулдаун ${cd - w.year} г.` : costGauge ? ` · −${ab.cost.amount} ${esc(costGauge.name)}` : ''}</div>
          </div>
          <div class="chev">${known && !locked ? '›' : '🔒'}</div>
        </div>`;
    }).join('');

    const selfImprove = `
      <div class="cardrow" data-act="train"><div class="cicon">🏃</div>
        <div class="cbody"><div class="ctitle">Тренировка</div><div class="csub">Сила, ловкость, выносливость</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="study"><div class="cicon">📚</div>
        <div class="cbody"><div class="ctitle">Самообразование</div><div class="csub">Интеллект и знания</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="meditate"><div class="cicon">🧘</div>
        <div class="cbody"><div class="ctitle">Медитация</div><div class="csub">Самоконтроль и стабильность</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="trade"><div class="cicon">📦</div>
        <div class="cbody"><div class="ctitle">Торговля</div><div class="csub">−$500 · прибыль зависит от богатства региона</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="caravan"><div class="cicon">🐫</div>
        <div class="cbody"><div class="ctitle">Караван</div><div class="csub">$800 ставка · прибыль от богатства, риск от опасности региона</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="duel"><div class="cicon">⚔️</div>
        <div class="cbody"><div class="ctitle">Поединки</div><div class="csub">Сила решает · деньги и репутация</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="hunt"><div class="cicon">🏹</div>
        <div class="cbody"><div class="ctitle">Охота</div><div class="csub">Лесные регионы · трофеи или раны</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="volunteer"><div class="cicon">🤝</div>
        <div class="cbody"><div class="ctitle">Волонтёрство</div><div class="csub">−$500 · репутация среди людей</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="nightlife"><div class="cicon">🌙</div>
        <div class="cbody"><div class="ctitle">Ночная жизнь</div><div class="csub">Настроение, знакомства, подозрение</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="steal"><div class="cicon">🕵️</div>
        <div class="cbody"><div class="ctitle">Кража</div><div class="csub">Ловкость против закона</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="gamble"><div class="cicon">🎲</div>
        <div class="cbody"><div class="ctitle">Казино</div><div class="csub">Риск и удача</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="heal"><div class="cicon">🩺</div>
        <div class="cbody"><div class="ctitle">Лечебница</div><div class="csub">Восстановить здоровье (−$1000)</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="travel"><div class="cicon">🧭</div>
        <div class="cbody"><div class="ctitle">Путешествие</div><div class="csub">Сменить регион (−$500, с транспортом −$100)</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="legend"><div class="cicon">🗺️</div>
        <div class="cbody"><div class="ctitle">Искать по легенде</div><div class="csub">−$1000 · шанс артефакта (риск искажений)</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="found"><div class="cicon">⚑</div>
        <div class="cbody"><div class="ctitle">Основать организацию</div><div class="csub">${p.factionId != null ? 'Ты уже в фракции' : '$20 000 · влияние 30+'}</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="pets"><div class="cicon">🐾</div>
        <div class="cbody"><div class="ctitle">Зоомагазин</div><div class="csub">${p.pets.length ? `Питомцы: ${p.pets.length}` : 'Возьми друга'}</div></div><div class="chev">›</div></div>
      ${age >= 16 ? `<div class="cardrow" data-act="walk"><div class="cicon">🚶</div>
        <div class="cbody"><div class="ctitle">Прогулка по городу</div><div class="csub">Бесплатно · знакомства, находки, риски</div></div><div class="chev">›</div></div>` : ''}
      ${p.pets.length && age >= 8 ? `<div class="cardrow" data-act="pet_walk"><div class="cicon">🐾</div>
        <div class="cbody"><div class="ctitle">Прогулка с питомцем</div><div class="csub">−10 энергии · настроение, находки, знакомства</div></div><div class="chev">›</div></div>` : ''}
      ${age >= 8 ? `<div class="cardrow" data-act="rest"><div class="cicon">😴</div>
        <div class="cbody"><div class="ctitle">Выспаться</div><div class="csub">+45 энергии · +настроение и здоровье · раз в год</div></div><div class="chev">›</div></div>` : ''}
      ${age >= 16 ? `<div class="cardrow" data-act="cult_donate"><div class="cicon">🕯</div>
        <div class="cbody"><div class="ctitle">Пожертвовать культу</div><div class="csub">$500 · власть +3, благосклонность +8</div></div><div class="chev">›</div></div>` : ''}
      ${age >= 16 ? `<div class="cardrow" data-act="cult_ritual"><div class="cicon">🗡</div>
        <div class="cbody"><div class="ctitle">Ночной обряд</div><div class="csub">−15 энергии · благосклонность +12, подозрение +8</div></div><div class="chev">›</div></div>` : ''}
      ${age >= 16 ? `<div class="cardrow" data-act="vax"><div class="cicon">💉</div>
        <div class="cbody"><div class="ctitle">Вакцинация</div><div class="csub">$800 · полный иммунитет от эпидемий на5 лет</div></div><div class="chev">›</div></div>` : ''}`;

    const kidActs = `
      ${age >= 1 ? '<div class="cardrow" data-act="cling"><div class="cicon">👶</div><div class="cbody"><div class="ctitle">Обнимать родителей</div><div class="csub">Настроение, семья, стабильность</div></div><div class="chev">›</div></div>' : ''}
      ${age >= 2 ? '<div class="cardrow" data-act="sandbox"><div class="cicon">🏖️</div><div class="cbody"><div class="ctitle">Играть в песочнице</div><div class="csub">Настроение и немного красоты</div></div><div class="chev">›</div></div>' : ''}
      ${age >= 2 ? '<div class="cardrow" data-act="stories"><div class="cicon">📖</div><div class="cbody"><div class="ctitle">Слушать сказки</div><div class="csub">Интеллект и настроение</div></div><div class="chev">›</div></div>' : ''}
      ${age < 1 ? '<div class="empty">Ты совсем маленький — пока только расти и слушать сердцебиение мамы.</div>' : ''}`;

    const callingDir = w.flags[`call_${p.id}`] as string | undefined;
    const calling = callingDir ? CALLINGS[callingDir] : undefined;
    const vocation = age >= 16 ? `
      <div class="sectionbar sub">🌟 Призвание</div>
      ${!calling ? Object.entries(CALLINGS).map(([k, c]) => `
        <div class="cardrow" data-act="call_${k}"><div class="cicon">${c.icon}</div>
          <div class="cbody"><div class="ctitle">Стать: ${c.name}</div>
          <div class="csub">Долгий путь — 45 лет работы до вершины</div></div><div class="chev">›</div></div>`).join('')
      : (() => {
          const prog = (w.flags[`callp_${p.id}_${callingDir}`] as number) ?? 0;
          const statVal = ((p.stats as unknown as Record<string, number>)[calling.stat] ?? 40);
          return `
        <div class="cardrow" data-act="call_work"><div class="cicon">${calling.icon}</div>
          <div class="cbody"><div class="ctitle">Год работы: ${calling.name}</div>
          <div class="csub">Прогресс ${prog}/45 · талант ${statVal} ${statVal >= 70 ? '(+2/год)' : '(+1/год)'} · −15 энергии · раз в год</div></div><div class="chev">›</div></div>`;
        })()}` : '';

    const forge = age >= 16 ? `
      <div class="sectionbar sub">✨ Кузница чудес</div>
      <div class="mini" style="margin:4px 12px">Магия ${Math.round(p.stats.magic)} · сжигает 20 энергии и материалы — шанс растёт с магией и интеллектом.</div>
      <div class="cardrow" data-act="craft_simple"><div class="cicon">🕯️</div>
        <div class="cbody"><div class="ctitle">Простой оберег</div>
        <div class="csub">Магия 30+ · $2000 · сила 2</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="craft_art"><div class="cicon">🔮</div>
        <div class="cbody"><div class="ctitle">Мастерский артефакт</div>
        <div class="csub">Магия 50+ · $10 000 · сила 4</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="craft_grand"><div class="cicon">🌟</div>
        <div class="cbody"><div class="ctitle">Великое творение</div>
        <div class="csub">Магия 70+ · $40 000 · сила 7</div></div><div class="chev">›</div></div>` : '';

    return `
      <div class="sectionbar sub">${def.icon} Способности (${def.name})</div>
      ${abilityRows || '<div class="empty">У твоей природы пока нет открытых способностей.</div>'}
      ${vocation}
      ${forge}
      <div class="sectionbar sub">Занятия</div>
      ${age < 6 ? kidActs : selfImprove}`;
  }

  /** Шанс успеха способа знакомства для персонажа. */
  private dateChance(p: Person, m: DateMethod): number {
    const statVal = m.stat ? (((p.stats as unknown as Record<string, number>)[m.stat] ?? 40)) : 40;
    const friends = p.rels.filter((r) => r.met && (r.type === 'friend' || r.type === 'bestfriend')).length;
    const friendBonus = m.id === 'friends' ? Math.min(0.3, friends * 0.05) : 0;
    return Math.min(0.9, m.base + statVal / 400 + friendBonus);
  }

  /** Начать отношения выбранным способом: познакомить с совпадающим по ориентации кандидатом. */
  private startDating(methodId: string): void {
    const w = this.w!;
    const p = this.player()!;
    const m = DATE_METHODS.find((x) => x.id === methodId);
    if (!m) return;
    if (p.jailedUntil != null && p.jailedUntil > w.year) { this.toast('Ты в тюрьме'); return; }
    if (ageOf(w, p) < 16) { this.toast('Отношения — с 16 лет'); return; }
    const eraIdx = ERAS.indexOf(eraOfYear(w.year));
    if (eraIdx < m.eraFrom || (m.eraTo != null && eraIdx > m.eraTo)) { this.toast('Способ недоступен в этой эпохе'); return; }
    if (p.spouseIds.length) { this.toast('Ты уже в браке — сначала развод'); return; }
    const cdKey = `act_${p.id}_date_${m.id}`;
    if (w.year < ((w.flags[cdKey] as number) ?? 0)) { this.toast('Уже пробовали в этом году'); return; }
    if (p.money < m.cost) { this.toast(`Нужно ${fmtMoney(m.cost)}`); return; }
    p.money -= m.cost;
    w.flags[cdKey] = w.year + 1;

    const chance = this.dateChance(p, m);
    if (this.rng.chance(chance)) {
      // родня исключена; кандидаты — незнакомые или слабо знакомые, ориентация совпадает
      const kin = new Set<number>([...p.parents, ...p.children, ...p.spouseIds, ...p.exIds]);
      for (const par of p.parents) for (const sib of (w.people.get(par)?.children ?? [])) kin.add(sib);
      const cand = [...w.people.values()].filter((o) =>
        o.id !== p.id && o.died == null && !kin.has(o.id) && o.spouseIds.length === 0 &&
        ageOf(w, o) >= 16 && Math.abs(o.born - p.born) <= 30 && orientationOk(p, o));
      const fresh = cand.filter((o) => { const r = getRel(p, o.id); return !r?.met || (r.affection < 55 && r.type !== 'lover' && r.type !== 'spouse'); });
      let other: Person | null = fresh.length ? this.rng.pick(fresh) : null;
      if (!other) {
        const gender: Gender = p.orientation === 'hetero' ? (p.gender === 'm' ? 'f' : 'm')
          : p.orientation === 'homo' ? p.gender
          : (this.rng.chance(0.5) ? 'm' : 'f');
        const o = makePerson(w, this.rng, {
          race: p.race === 'hybrid' ? 'human' : p.race,
          gender,
          born: Math.min(p.born + this.rng.range(-8, 8), w.year - 16),
          region: p.location,
        });
        o.orientation = p.orientation;
        w.people.set(o.id, o);
        other = o;
      }
      addRel(p, other, w.year, { affection: 35, attraction: 50, trust: 15 });
      addRel(other, p, w.year, { affection: 30, attraction: 45, trust: 10 });
      const ra = p.rels.find((r) => r.with === other!.id);
      const rb = other.rels.find((r) => r.with === p.id);
      if (ra && (ra.type === 'stranger' || ra.type === 'acquaintance')) ra.type = 'crush';
      if (rb && (rb.type === 'stranger' || rb.type === 'acquaintance')) rb.type = 'crush';
      bioLine(w, p, `Познакомился(ась): ${other.name} ${other.surname} (${m.name}).`);
      this.toast(`${m.icon} ${m.name}: ты познакомился(ась) с ${other.name} ${other.surname}! Открой карточку → «Признаться».`);
      this.beep('event');
    } else {
      p.needs.mood = clamp(p.needs.mood - 3);
      this.toast(`${m.icon} ${m.name}: не сложилось. Попробуй в следующем году.`);
      this.beep();
    }
    this.renderGame();
  }

  private relationsHtml(w: W, p: Person): string {
    const factions = [...w.factions.values()].sort((a, b) => b.power - a.power);
    const myF = p.factionId != null ? w.factions.get(p.factionId) : null;
    const known = p.rels.filter((r) => r.met).map((r) => w.people.get(r.with)).filter((x): x is Person => !!x && x.died == null)
      .sort((a, b) => (getRel(p, b.id)?.affection ?? 0) - (getRel(p, a.id)?.affection ?? 0)).slice(0, 20);

    // ── знакомства: способы зависят от эпохи ──
    const eraIdx = ERAS.indexOf(eraOfYear(w.year));
    const eraName = ERAS[eraIdx]?.name ?? '';
    const methods = DATE_METHODS.filter((m) => eraIdx >= m.eraFrom && (m.eraTo == null || eraIdx <= m.eraTo));
    const orLabel = p.orientation === 'hetero' ? 'Гетеро (противоположный пол)' : p.orientation === 'homo' ? 'Гомо (тот же пол)' : 'Би (оба пола)';
    const dateRows = methods.map((m) => {
      const chance = this.dateChance(p, m);
      const afford = p.money >= m.cost;
      return `
      <div class="cardrow ${afford ? '' : 'off'}" data-act="date_${m.id}">
        <div class="cicon">${m.icon}</div>
        <div class="cbody"><div class="ctitle">${esc(m.name)}</div>
          <div class="csub">${m.cost ? fmtMoney(m.cost) : 'бесплатно'} · шанс ~${Math.round(chance * 100)}%</div></div>
        <div class="chev">${afford ? '›' : '🔒'}</div></div>`;
    }).join('');

    return `
      <div class="sectionbar sub">💗 Начать отношения</div>
      <div class="box">
        <div class="kv"><span>Ориентация</span><b>${orLabel}</b></div>
        <div class="kv"><span>Эпоха</span><b>${esc(eraName)}</b></div>
        <div class="mini muted">Способы зависят от эпохи: в Средневековье — сватовство и песни, в новые времена — балы и объявления, в XX — клубы и сети. Есть и бесплатные.</div>
        <div class="row-actions"><button class="mbtn small" data-act="orient">Сменить ориентацию</button></div>
      </div>
      ${ageOf(w, p) >= 16 ? (dateRows || '<div class="empty">В этой эпохе способов пока нет.</div>') : '<div class="empty">Отношения начинаются с 16 лет.</div>'}
      ${myF ? `
      <div class="box"><div class="boxtitle">${myF.name}</div>
        <div class="mini">${esc(myF.ideology)}</div>
        <div class="kv"><span>Ранг</span><b>${esc(myF.ranks[p.factionRank] ?? '—')}</b></div>
        <div class="kv"><span>Мощь</span><b>${myF.power}</b></div>
        <div class="row-actions">
          <button class="mbtn small" data-fact="mission">Задание</button>
          <button class="mbtn small danger" data-fact="leave">Покинуть</button>
        </div>
        ${myF.leaderId === p.id ? `
        <div class="sectionbar sub">Политика лидера</div>
        <div class="row-actions">
          <button class="mbtn small" data-fact="war">⚔️ Война</button>
          <button class="mbtn small" data-fact="peace">🕊️ Мир</button>
          <button class="mbtn small" data-fact="tax">💰 Дань</button>
          <button class="mbtn small" data-fact="recruit">🤝 Вербовка</button>
        </div>` : ''}
      </div>` : ''}
      <div class="sectionbar sub">Фракции мира</div>
      ${factions.map((f) => `
        <div class="cardrow" data-faction="${f.id}">
          <div class="cicon">⚑</div>
          <div class="cbody"><div class="ctitle">${esc(f.name)}${f.id === p.factionId ? ' <span class="reltag">ты здесь</span>' : ''}</div>
            <div class="csub">${esc(f.type)} · ${f.members.length} чел. · мощь ${f.power}${f.atWarWith.length ? ' · ⚔️ война с ' + f.atWarWith.map((id) => w.factions.get(id)?.name).filter(Boolean).map(esc).join(', ') : ' · мир'}</div></div>
          <div class="chev">›</div>
        </div>`).join('')}
      <div class="sectionbar sub">Знакомые</div>
      ${known.map((x) => this.relRow(w, p, x)).join('') || '<div class="empty">Ты ещё никого не встретил(а).</div>'}`;
  }

  private assetsHtml(w: W, p: Person): string {
    const props = p.properties.map((id) => {
      for (const list of Object.values(PROPERTY_CATALOG)) {
        const found = list.find((x) => x.id === id);
        if (found) return found;
      }
      return null;
    }).filter((x): x is NonNullable<typeof x> => !!x);
    const arts = p.artifacts.map((id) => w.artifacts.get(id)).filter((a) => a != null);
    const income = props.reduce((s, x) => s + x.income, 0);
    const eraIdx = ERAS.indexOf(eraOfYear(w.year));
    const eraOk = (x: { eraFrom?: number; eraTo?: number }) =>
      eraIdx >= (x.eraFrom ?? 0) && (x.eraTo == null || eraIdx <= x.eraTo);
    const homeRegion = w.regions.find((r) => r.id === p.location);
    const hasHome = props.some((pr) => pr.region === p.location && pr.kind !== 'vehicle' && pr.kind !== 'collection');
    const lifeCost = Math.round((200 + (homeRegion?.wealth ?? 50) * 3) * techOf(w) * (hasHome ? 0.6 : 1));

    return `
      <div class="box">
        <div class="boxtitle">💰 Финансы</div>
        <div class="kv"><span>Наличные</span><b>${fmtMoney(p.money)}</b></div>
        <div class="kv"><span>Вклад</span><b>${fmtMoney(p.bank)}</b></div>
        <div class="kv"><span>Ставка банка</span><b>${(eraOfYear(w.year).bankRate * 100).toFixed(1)}% в год</b></div>
        <div class="kv"><span>Доход с имущества</span><b>${fmtMoney(income)}/год</b></div>
        ${(p.debt ?? 0) > 0 ? `<div class="kv"><span>💳 Долг по кредиту</span><b>${fmtMoney(p.debt!)} (≈10%/год)</b></div>` : ''}
        <div class="kv"><span>Расходы на жизнь</span><b>${fmtMoney(lifeCost)}/год${hasHome ? ' (свой кров)' : ''}</b></div>
        <div class="row-actions">
          <button class="mbtn small" data-act="deposit">Положить в банк</button>
          <button class="mbtn small" data-act="withdraw">Снять</button>
        </div>
        <div class="kv"><span>Образ жизни</span><b>${w.flags[`life_${p.id}`] === 'luxury' ? 'Роскошь (расходы ×2, +настроение/репутация)' : 'Скромный (базовые расходы)'}</b></div>
        <div class="row-actions">
          <button class="mbtn small" data-act="lifestyle">Переключить стиль жизни</button>
        </div>
      </div>
      <div class="sectionbar sub">🏢 Своё дело</div>
      ${p.biz && BUSINESS_BY_ID[p.biz.id] ? (() => {
        const bd = BUSINESS_BY_ID[p.biz!.id];
        return `
        <div class="cardrow"><div class="cicon">${bd.icon}</div>
          <div class="cbody"><div class="ctitle">${esc(bd.name)} · уровень ${p.biz!.level}</div>
          <div class="csub">Доход ~${fmtMoney(bizIncome(w, p, bd))}/год · ${esc(bd.desc)}</div></div>
          <div class="chev">📈</div></div>
        <div class="row-actions">
          <button class="mbtn small" data-act="biz_upgrade">Вложиться (${fmtMoney(5000 + p.biz!.level * 5000)})</button>
          <button class="mbtn small" data-act="biz_sell">Продать</button>
        </div>`;
      })() : `
        <div class="mini" style="margin:6px 12px 4px">Пассивный доход: эпоха × уровень вложений × богатство региона.</div>
        ${ageOf(w, p) >= 18 ? BUSINESSES.filter((b) => eraOk(b)).map((b) => `
          <div class="cardrow" data-act="bizopen_${b.id}"><div class="cicon">${b.icon}</div>
            <div class="cbody"><div class="ctitle">${esc(b.name)}</div>
            <div class="csub">${fmtMoney(b.cost)} · доход от ${fmtMoney(b.income)}/год · ${esc(b.desc)}</div></div>
            <div class="chev">›</div></div>`).join('') || '<div class="empty">Нет дел доступной эпохи.</div>'
          : '<div class="mini" style="margin:6px 12px">Дело можно открыть с 18 лет.</div>'}`}
      <div class="sectionbar sub">Имущество</div>
      ${props.map((pr) => `
        <div class="cardrow"><div class="cicon">${pr.icon ?? (pr.kind === 'vehicle' ? '🚗' : pr.kind === 'collection' ? '🖼️' : '🏠')}</div>
          <div class="cbody"><div class="ctitle">${esc(pr.name)}</div>
            <div class="csub">${pr.region === '__global__' ? 'коллекция/транспорт' : esc(w.regions.find((r) => r.id === pr.region)?.name ?? pr.region)}${pr.income ? ` · доход ${fmtMoney(pr.income)}/год` : ''}${propertyEffectText(pr) ? ' · ' + esc(propertyEffectText(pr)) : ''}</div></div>
          <div class="chev"></div>
        </div>`).join('') || '<div class="empty">Нет имущества.</div>'}
      <div class="sectionbar sub">Купить · ${esc(w.regions.find((r) => r.id === p.location)?.name ?? '')}</div>
      ${(PROPERTY_CATALOG[p.location] ?? []).filter((pr) => !p.properties.includes(pr.id) && eraOk(pr)).map((pr) => `
        <div class="cardrow" data-buy="${pr.id}">
          <div class="cicon">🏗️</div>
          <div class="cbody"><div class="ctitle">${esc(pr.name)}</div>
            <div class="csub">${fmtMoney(propertyPrice(w, p.location, pr.price))} · цена региона${pr.income ? ` · доход ${fmtMoney(pr.income)}/год` : ''}${propertyEffectText(pr) ? ' · ' + esc(propertyEffectText(pr)) : ''}</div></div>
          <div class="chev">›</div>
        </div>`).join('') || '<div class="empty">В этом регионе нет предложений.</div>'}
      <div class="sectionbar sub">Всегда в продаже</div>
      ${(PROPERTY_CATALOG.__global__ ?? []).filter((pr) => !p.properties.includes(pr.id) && eraOk(pr)).map((pr) => `
        <div class="cardrow" data-buy="${pr.id}">
          <div class="cicon">${pr.icon ?? (pr.kind === 'vehicle' ? '🚗' : '🖼️')}</div>
          <div class="cbody"><div class="ctitle">${esc(pr.name)}</div>
            <div class="csub">${fmtMoney(pr.price)} · ${esc(propertyEffectText(pr))}</div></div>
          <div class="chev">›</div>
        </div>`).join('') || '<div class="empty">Всё куплено.</div>'}
      <div class="sectionbar sub">Питомцы</div>
      ${p.pets.length ? p.pets.map((entry) => {
        const pet = PETS.find((x) => x.id === entry.id);
        const age = entry.born > 0 ? w.year - entry.born : null;
        const life = pet && pet.life > 0 ? ` · до ${pet.life} лет` : pet ? ' · бессмертен' : '';
        return `<div class="cardrow"><div class="cicon">🐾</div><div class="cbody"><div class="ctitle">${esc(pet?.name ?? entry.id)}${age != null ? ` · ${age} лет` : ''}</div><div class="csub">${esc(pet?.desc ?? '')}${life}</div></div><div class="chev"></div></div>`;
      }).join('') : '<div class="empty">Питомцев нет — загляни в зоомагазин.</div>'}
      <div class="sectionbar sub">Артефакты</div>
      ${arts.map((a) => `
        <div class="cardrow" data-artifact="${a.id}"><div class="cicon">🏺</div>
          <div class="cbody"><div class="ctitle">${esc(a.name)}</div>
            <div class="csub">${esc(artifactEffectText(a.kind, a.power))}</div></div>
          <div class="chev">›</div>
        </div>`).join('') || '<div class="empty">Артефактов нет.</div>'}`;
  }

  private worldHtml(w: W, p: Person): string {
    const hist = w.history.slice(-30).reverse();
    const era = eraOfYear(w.year);
    const eraIdx = ERAS.indexOf(era);
    const nextEra = ERAS[eraIdx + 1];
    const matrix = Object.entries(w.raceMatrix)
      .filter(([, v]) => Math.abs(v) >= 15)
      .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
      .slice(0, 8);
    const raceName = (id: string) => RACES[id as keyof typeof RACES]?.name ?? id;
    const memorials = w.history.filter((h) => h.type === 'Памятник').slice(-5).reverse();
    return `
      <div class="box"><div class="boxtitle">⏳ ${esc(era.name)}${nextEra ? ` · до ${nextEra.start}` : ''}</div>
        <div class="mini">${esc(era.desc)}</div>
        <div class="mini muted">${esc(era.flavor)}</div>
        <div class="mini">Экономика ×${era.tech} · подозрение к нечеловекам ${era.suspicionBase}/100</div>
        <div class="mini">⏳ Прогресс мира: ${worldProgress(w)}/100 · итоговая экономика ×${techOf(w).toFixed(2)}</div>
        <div class="mini muted">Процветание ускоряет эпоху, войны и бедствия — тормозят.</div>
      </div>
      ${memorials.length ? `<div class="box"><div class="boxtitle">🕯 Мемориал</div>
        ${memorials.map((m) => `<div class="mini">${m.year} · ${esc(m.title)}</div>`).join('')}
      </div>` : ''}
      <div class="box"><div class="boxtitle">🌙 Культ Немой Звезды</div>
        <div class="mini">Власть культа: ${cultPower(w)}/100 · твоя благосклонность: ${cultFavor(w)}/100</div>
        <div class="mini muted">${cultFavor(w) >= 80 && cultPower(w) >= 60 ? 'Культ благоволит тебе — жди благословения.' : cultPower(w) >= 70 && cultFavor(w) <= 25 ? 'Фанатики могут выйти на тебя…' : 'Культ наблюдает и запоминает.'}</div>
      </div>
      <div class="sectionbar sub">Межрасовые отношения</div>
      ${matrix.length ? matrix.map(([k, v]) => {
        const [a, b] = k.split('|');
        const label = v > 40 ? 'союз' : v > 0 ? 'дружба' : v < -40 ? 'вражда' : 'напряжение';
        const color = v > 0 ? '#1e9e4a' : '#d93025';
        return `<div class="histrow"><div style="flex:1"><b>${esc(raceName(a))} ↔ ${esc(raceName(b))}</b>
          <div class="mini" style="color:${color}">${label} (${v > 0 ? '+' : ''}${v})</div></div></div>`;
      }).join('') : '<div class="empty">Пока все расы равнодушны друг к другу.</div>'}
      <div class="sectionbar sub">Регионы</div>
      ${w.regions.map((r) => `
        <div class="cardrow" data-region="${r.id}">
          <div class="cicon">📍</div>
          <div class="cbody">
            <div class="ctitle">${esc(r.name)}${p.location === r.id ? ' <span class="reltag">ты здесь</span>' : ''}${governorOf(w, r.id) === p.id ? ' <span class="reltag">👑 правитель</span>' : ''}</div>
            <div class="csub">${esc(r.desc)}</div>
            <div class="mini">Население ${r.population} · опасность ${r.danger} · богатство ${r.wealth}</div>
          </div>
          <div class="chev">›</div>
        </div>`).join('')}
      <div class="sectionbar sub">Легенды (${w.legends.length})</div>
      ${w.legends.slice(-6).reverse().map((lg) => `
        <div class="histrow"><div style="flex:1">
          <b>${esc(lg.title)}</b>
          <div class="mini">${esc(lg.text)}</div>
          <div class="legendbar"><div style="width:${clamp(100 - lg.distortion)}%"></div></div>
          <div class="mini muted">${fmtYearSafe(lg.year)} · искажение ${lg.distortion}% · ${lg.distortion > 55 ? 'правду уже не узнать' : lg.distortion > 25 ? 'детали плывут' : 'близко к истине'}</div>
        </div></div>`).join('') || '<div class="empty">Легенды ещё не сложились.</div>'}
      <div class="sectionbar sub">История мира</div>
      ${hist.map((e) => `
        <div class="histrow"><span class="histyear">${e.year}</span>
          <div><b>${esc(e.title)}</b><div class="mini">${esc(e.text)}</div></div></div>`).join('') || '<div class="empty">История только начинается.</div>'}`;
  }

  private summaryHtml(w: W, p: Person): string {
    const def = RACES[p.race];
    const ach = Object.entries(w.achievements);
    const secrets = p.secrets.length ? p.secrets : ['нет открытых тайн'];
    const score = lifeScore(w, p);
    const alive = [...w.people.values()].filter((x) => x.died == null);
    const fame = alive.map((x) => ({ x, f: fameOf(x) })).sort((a, b) => b.f - a.f);
    const myPlace = fame.findIndex((e) => e.x.id === p.id) + 1;
    return `
      <div class="box">
        <div class="boxtitle">⭐ Оценка жизни</div>
        <div class="kv"><span>Текущая оценка</span><b>${score.score}/100 — ${esc(score.label)}</b></div>
        <div class="statrow"><span>Оценка</span><div class="statbar"><div class="statfill" style="width:${score.score}%;background:linear-gradient(90deg,#ffd54a,#ff8a65)"></div></div><b>${score.score}</b></div>
        <div class="kv"><span>Знаменитость в мире</span><b>${myPlace > 0 ? `#${myPlace} из ${alive.length}` : '—'}</b></div>
      </div>
      <div class="box">
        <div class="boxtitle">🌟 Знаменитости мира</div>
        ${fame.slice(0, 5).map((e, i) => `<div class="mini ${e.x.id === p.id ? 'achgot' : ''}">${i + 1}. ${e.x.isPlayer ? '⭐ ' : ''}${esc(e.x.name)} ${esc(e.x.surname)} — ${RACES[e.x.race].icon} известность ${e.f}</div>`).join('') || '<div class="mini">Пока никого.</div>'}
        ${myPlace > 5 ? `<div class="mini achgot">…</div><div class="mini achgot">${myPlace}. ⭐ ты — известность ${fameOf(p)}</div>` : ''}
      </div>
      <div class="box">
        <div class="boxtitle">🏆 Достижения (${ach.length}/${ACHIEVEMENTS.length})</div>
        ${ACHIEVEMENTS.map((a) => {
          const got = w.achievements[a.id];
          if ((a as { secret?: boolean }).secret && !got) {
            return `<div class="mini achlock">🔒 ??? — скрытое достижение</div>`;
          }
          return `<div class="mini ${got ? 'achgot' : 'achlock'}">${got ? '✓' : '🔒'} ${esc(a.name)} — ${esc(a.desc)}</div>`;
        }).join('')}
      </div>
      <div class="box">
        <div class="boxtitle">🎯 Цели жизни</div>
        ${p.goals.map((g) => `
          <div class="cardrow goalrow ${g.done ? 'done' : ''}"><div class="cicon">${g.icon}</div>
            <div class="cbody"><div class="ctitle">${esc(g.text)}</div>
            <div class="csub">${g.done ? '✔ Выполнено · награда получена' : `${Math.min(Math.floor(g.prog), g.target)}/${g.target} · награда ${fmtMoney(g.reward)}`}</div></div>
            ${g.done ? '<div class="chev">✔</div>' : ''}</div>`).join('') || '<div class="mini">Появятся после первого года.</div>'}
      </div>
      <div class="box">
        <div class="boxtitle">🧬 Открытые расы</div>
        <div class="mini">${RACE_LIST.map((r) => isUnlocked(r) ? RACES[r].icon : '🔒').join(' ')}</div>
      </div>
      <div class="box">
        <div class="boxtitle">🔐 Тайны</div>
        ${secrets.map((s) => `<div class="mini">◆ ${esc(s)}</div>`).join('')}
      </div>
      <div class="box">
        <div class="boxtitle">📜 Хроника жизни</div>
        ${w.playerChronicle.slice(-20).reverse().map((c) => `<div class="mini">${esc(c)}</div>`).join('') || '<div class="mini">Пусто.</div>'}
      </div>
      <div class="box">
        <div class="boxtitle">🩸 Наследники</div>
        ${p.children.map((id) => w.people.get(id)).filter((x): x is Person => !!x)
          .map((h) => `<div class="mini">${h.died != null ? '†' : '✓'} ${esc(h.name)} ${esc(h.surname)} — ${RACES[h.race].icon} ${RACES[h.race].name}, ${h.died != null ? `умер в ${h.died}` : `${ageOf(w, h)} лет`}${w.wills[String(p.id)] === h.id ? ' · наследник по завещанию' : ''}</div>`)
          .join('') || '<div class="mini">Пока нет детей.</div>'}
      </div>
      <div class="box">
        <div class="boxtitle">Мир</div>
        <div class="kv"><span>Год</span><b>${w.year}</b></div>
        <div class="kv"><span>Живых персонажей</span><b>${[...w.people.values()].filter((x) => x.died == null).length}</b></div>
        <div class="kv"><span>Всего персонажей</span><b>${w.people.size}</b></div>
        <div class="kv"><span>Браков</span><b>${w.marriages}</b></div>
        <div class="kv"><span>Событий истории</span><b>${w.history.length}</b></div>
        <div class="kv"><span>Фракций</span><b>${w.factions.size}</b></div>
        <div class="row-actions">
          <button class="mbtn small" id="sum-save">Сохранить мир</button>
          <button class="mbtn small" id="sum-export">Экспорт JSON</button>
          <button class="mbtn small" id="sum-download">Скачать файл</button>
        </div>
      </div>
      <div class="mini muted">${def.name} · ${def.stages[p.rank]} · версия мира v${w.version}</div>`;
  }

  private dynastyHtml(w: W, p: Person): string {
    const d = w.dynasties[p.surname];
    if (!d) return '';
    const status = d.alive === 0 ? 'род угас' : `${d.alive} живых из ${d.members}`;
    return `<div class="box dynasty">
      <div class="boxtitle">${d.crest} Род ${esc(d.name)}</div>
      <div class="motto">«${esc(d.motto)}»</div>
      <div class="mini">Основан ${d.founded} · ${status} · пик богатства ${fmtMoney(d.peakWealth)} · лучший ранг ${d.bestRank}</div>
    </div>`;
  }

  private secretFormHtml(w: W, p: Person): string {
    const form = SECRET_FORMS[p.race];
    if (!form) return '';
    const got = w.flags[`secret_${p.race}`];
    if (got) {
      return `<div class="box secret"><div class="boxtitle">🌑 Секретная форма: ${esc(form.name)}</div>
        <div class="mini">${esc(form.desc)}</div></div>`;
    }
    return `<div class="box secret lockedform"><div class="boxtitle">🔒 Секретная форма</div>
      <div class="mini">${esc(form.name)}: ${form.conditions.join(' · ')}</div></div>`;
  }

  /** Родословное древо: 3 поколения вверх и вниз. */
  private treeHtml(w: W, p: Person): string {
    const per = (id: number) => w.people.get(id) ?? null;
    const node = (x: Person | null, rel: string): string => {
      if (!x) return '';
      const def = RACES[x.race];
      return `<div class="treenode ${x.died != null ? 'dead' : ''}" data-person="${x.id}">
        <span class="tn-icon">${def.icon}</span>
        <div><b>${esc(x.name)} ${esc(x.surname)}</b><span>${rel} · ${x.died != null ? `† ${x.died}` : `${ageOf(w, x)} лет`}</span></div>
      </div>`;
    };
    const parents = p.parents.map(per).filter((x): x is Person => !!x);
    const grandparents = parents.flatMap((par) => par.parents.map(per)).filter((x): x is Person => !!x);
    const siblings = parents.flatMap((par) => par.children.map(per)).filter((x): x is Person => !!x && x.id !== p.id);
    const spouses = p.spouseIds.map((id) => per(id)).filter((x): x is Person => !!x);
    const children = p.children.map(per).filter((x): x is Person => !!x);
    const grandchildren = children.flatMap((c) => c.children.map(per)).filter((x): x is Person => !!x);
    const row = (title: string, list: Person[], rel: string) => list.length
      ? `<div class="treerow"><div class="treelabel">${title}</div><div class="treenodes">${list.map((x) => node(x, rel)).join('')}</div></div>` : '';
    return `
      <div class="tree">
        ${row('Прадеды/прабабки', grandparents, 'предок')}
        ${row('Родители', parents, 'родитель')}
        ${row('Братья и сёстры', siblings, 'сиблинг')}
        <div class="treerow self"><div class="treelabel">Ты</div><div class="treenodes">${node(p, 'центр рода')}${spouses.map((x) => node(x, 'супруг(а)')).join('')}</div></div>
        ${row('Дети', children, 'потомок')}
        ${row('Внуки', grandchildren, 'потомок')}
        ${!parents.length && !children.length ? '<div class="mini">Древо пока пусто — заведи семью.</div>' : ''}
      </div>`;
  }

  private willHtml(w: W, p: Person): string {
    const heirs = p.children.map((id) => w.people.get(id)).filter((x): x is Person => !!x && x.died == null);
    const chosenId = w.wills[String(p.id)];
    const chosen = chosenId != null ? w.people.get(chosenId) : null;
    if (!heirs.length) return '';
    return `<div class="box"><div class="boxtitle">📜 Завещание</div>
      <div class="mini">Наследник: ${chosen ? `<b>${esc(chosen.name)} ${esc(chosen.surname)}</b>` : 'не назначен (по умолчанию — первый ребёнок)'}</div>
      <div class="row-actions"><button class="mbtn small" data-act="will">Выбрать наследника</button></div>
    </div>`;
  }

  // ── привязка событий вкладок ──
  private bindTabEvents(): void {
    const w = this.w!;
    const p = this.player()!;

    this.root.querySelectorAll('[data-person]').forEach((el) => el.addEventListener('click', () => {
      const id = parseInt((el as HTMLElement).dataset.person!, 10);
      this.renderPersonCard(id);
    }));

    this.on('#f-tree', 'click', () => { this.showTree = true; this.beep(); this.renderGame(); });
    this.on('#f-list', 'click', () => { this.showTree = false; this.beep(); this.renderGame(); });

    // работа / учёба
    this.root.querySelectorAll('[data-school]').forEach((el) => el.addEventListener('click', () => {
      const id = (el as HTMLElement).dataset.school!;
      const s = SCHOOLS.find((x) => x.id === id);
      if (!s) return;
      if (p.money < s.cost) { this.toast('Не хватает денег'); return; }
      p.money -= s.cost;
      p.school = id;
      w.flags[`schoolAge_${p.id}`] = ageOf(w, p);
      w.flags[`retired_${p.id}`] = false; // учёба — не пенсия
      p.bio.push({ year: w.year, text: `Поступил(а) в ${s.name}.` });
      this.toast(`Поступление: ${s.name}`);
      this.beep();
      this.renderGame();
    }));
    this.root.querySelectorAll('[data-job]').forEach((el) => el.addEventListener('click', () => {
      const id = (el as HTMLElement).dataset.job!;
      const jobDef = JOBS.find((x) => x.id === id);
      if (jobDef?.repReq && (p.rep[jobDef.repReq.axis] ?? 0) < jobDef.repReq.min) {
        this.toast(`Требование: ${jobDef.repReq.label}`);
        return;
      }
      p.job = id;
      p.careerLevel = 0;
      p.bio.push({ year: w.year, text: `Устроился(лась): ${JOBS.find((j) => j.id === id)?.name}.` });
      this.toast('Ты принят(а) на работу!');
      this.beep();
      this.renderGame();
    }));

    // способности
    this.root.querySelectorAll('[data-ability]').forEach((el) => el.addEventListener('click', () => {
      this.useAbility((el as HTMLElement).dataset.ability!);
    }));

    // активности
    this.root.querySelectorAll('[data-act]').forEach((el) => el.addEventListener('click', () => {
      this.doActivity((el as HTMLElement).dataset.act!);
    }));

    // фракции
    this.root.querySelectorAll('[data-faction]').forEach((el) => el.addEventListener('click', () => {
      this.renderFactionCard(parseInt((el as HTMLElement).dataset.faction!, 10));
    }));
    this.root.querySelectorAll('[data-fact]').forEach((el) => el.addEventListener('click', (e) => {
      e.stopPropagation();
      const act = (el as HTMLElement).dataset.fact!;
      if (act === 'mission') { this.tab = 'activities'; this.doActivity('mission'); }
      if (act === 'war' || act === 'peace' || act === 'tax' || act === 'recruit') {
        const f = p.factionId != null ? w.factions.get(p.factionId) : null;
        if (!f || f.leaderId !== p.id) { this.toast('Решения принимает лидер'); return; }
        if (act === 'war') {
          const cd = (w.flags[`war_${f.id}`] as number) ?? 0;
          if (f.atWarWith.length) { this.toast('Сначала закончи текущие войны'); return; }
          if (w.year < cd) { this.toast(`Объявление войны — раз в 3 года (ещё ${cd - w.year} г.)`); return; }
          const enemy = factionDeclareWar(w, this.rng, f, p.id);
          if (!enemy) { this.toast('Нет кого объявить врагом'); return; }
          this.toast(`⚔️ Война объявлена: «${enemy}»!`);
          this.beep('event');
          this.renderGame();
          return;
        }
        if (act === 'peace') {
          const ended = factionMakePeace(w, f, p.id);
          this.toast(ended ? `🕊️ Мир заключён: ${ended} войн окончено.` : 'Войн сейчас нет.');
          if (ended) this.beep('event');
          this.renderGame();
          return;
        }
        if (act === 'tax') {
          const take = factionTax(w, f, p.id);
          this.toast(take ? `💰 Дань собрана: +$${take} (члены недовольны).` : 'Некого облагать — ты один в фракции.');
          this.renderGame();
          return;
        }
        if (act === 'recruit') {
          if (p.money < 1000) { this.toast('Нужно $1000 на вербовку'); return; }
          p.money -= 1000;
          const n = factionRecruit(w, this.rng, f, p.id);
          this.toast(n ? `🤝 Вербовано ${n} чел. (−$1000), мощь +${n * 3}.` : 'Некого вербовать.');
          this.renderGame();
          return;
        }
      }
      if (act === 'leave') {
        if (p.factionId != null) {
          const f = w.factions.get(p.factionId);
          if (f) f.members = f.members.filter((id) => id !== p.id);
          p.factionId = null;
          p.factionRank = 0;
          this.toast('Ты покинул(а) фракцию');
          this.renderGame();
        }
      }
    }));

    // забота о близких
    this.root.querySelectorAll('[data-cure]').forEach((el) => el.addEventListener('click', () => {
      const id = parseInt((el as HTMLElement).dataset.cure!, 10);
      const msg = careForRelative(w, this.rng, p, id);
      this.toast(msg);
      this.beep(msg.includes('вылечен') ? 'event' : 'click');
      this.renderGame();
    }));
    this.root.querySelectorAll('[data-visit]').forEach((el) => el.addEventListener('click', () => {
      const msg = visitFamily(w, p);
      this.toast(msg);
      this.beep();
      this.renderGame();
    }));

    // имущество
    this.root.querySelectorAll('[data-buy]').forEach((el) => el.addEventListener('click', () => {
      const id = (el as HTMLElement).dataset.buy!;
      const pr = PROPERTY_BY_ID.get(id);
      if (!pr) return;
      const eIdx = ERAS.indexOf(eraOfYear(w.year));
      if (eIdx < (pr.eraFrom ?? 0) || (pr.eraTo != null && eIdx > pr.eraTo)) { this.toast('Недоступно в эту эпоху'); return; }
      const price = pr.region === '__global__' ? pr.price : propertyPrice(w, p.location, pr.price);
      if (p.money < price) { this.toast(`Не хватает ${fmtMoney(price - p.money)}`); return; }
      p.money -= price;
      p.properties.push(pr.id);
      p.bio.push({ year: w.year, text: `Купил(а) «${pr.name}» за ${fmtMoney(price)}.` });
      this.toast(`Куплено: ${pr.name} — ${fmtMoney(price)}`);
      this.beep();
      this.renderGame();
    }));
    this.root.querySelectorAll('[data-artifact]').forEach((el) => el.addEventListener('click', () => {
      const a = w.artifacts.get(parseInt((el as HTMLElement).dataset.artifact!, 10));
      if (a) this.renderArtifactCard(a.id);
    }));
    this.root.querySelectorAll('[data-region]').forEach((el) => el.addEventListener('click', () => {
      this.renderRegionCard((el as HTMLElement).dataset.region!);
    }));

    this.on('#sum-save', 'click', () => {
      const okSave = saveSlot(`slot_${Date.now()}`, w);
      this.toast(okSave ? 'Мир сохранён в слот' : 'Нет места в хранилище — удали старый слот');
    });
    this.on('#sum-download', 'click', () => {
      try {
        const json = exportJson(w);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `otherlife_${w.year}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        this.toast('Файл сохранён');
      } catch {
        this.toast('Скачивание недоступно — используй экспорт в буфер');
      }
    });
    this.on('#sum-export', 'click', () => {
      const json = exportJson(w);
      try {
        navigator.clipboard.writeText(json);
        this.toast('JSON скопирован в буфер');
      } catch {
        this.toast('Скопируйте через настройки');
      }
    });
  }

  private willModal(): void {
    const w = this.w!;
    const p = this.player()!;
    const heirs = p.children.map((id) => w.people.get(id)).filter((x): x is Person => !!x && x.died == null);
    if (!heirs.length) { this.toast('Наследников нет'); return; }
    const root = this.modal();
    root.innerHTML = `
      <div class="modalcard">
        <div class="phead"><div class="picon">📜</div><div><b>Завещание</b><span>Кто получит наследство?</span></div></div>
        <div class="modal-opts">
          ${heirs.map((h) => `<button class="btn ${w.wills[String(p.id)] === h.id ? 'primary' : ''}" data-heir="${h.id}">${RACES[h.race].icon} ${esc(h.name)} ${esc(h.surname)} · ${ageOf(w, h)} лет</button>`).join('')}
          <button class="btn ghost" data-close>Отмена</button>
        </div>
      </div>`;
    root.querySelectorAll('[data-heir]').forEach((b) => b.addEventListener('click', () => {
      const id = parseInt((b as HTMLElement).dataset.heir!, 10);
      w.wills[String(p.id)] = id;
      const heir = w.people.get(id)!;
      p.bio.push({ year: w.year, text: `Завещание: наследник ${heir.name} ${heir.surname}.` });
      this.toast(`Наследник назначен: ${heir.name} ${heir.surname}`);
      this.closeModal();
      this.renderGame();
    }));
    root.querySelector('[data-close]')?.addEventListener('click', () => this.closeModal());
  }

  private foundModal(): void {
    const w = this.w!;
    const p = this.player()!;
    if (p.factionId != null) { this.toast('Ты уже состоишь в фракции'); return; }
    if (p.money < 20000) { this.toast('Нужно $20 000'); return; }
    if (p.stats.influence < 30) { this.toast('Нужно влияние 30+'); return; }
    const root = this.modal();
    const suggestions = [
      { key: 'order', name: 'Новый орден', type: 'орден', ideol: 'Идея, ради которой стоит жить.' },
      { key: 'syndicate', name: 'Синдикат', type: 'синдикат', ideol: 'Сила в единстве и прибыли.' },
      { key: 'circle', name: 'Тайный круг', type: 'тайное общество', ideol: 'Знание — настоящая власть.' },
    ];
    root.innerHTML = `
      <div class="modalcard">
        <div class="phead"><div class="picon">⚑</div><div><b>Основать организацию</b><span>Кто ты будешь для мира?</span></div></div>
        <div class="modal-opts">
          ${suggestions.map((x) => `<button class="btn" data-found="${x.key}" data-name="${esc(x.name)}" data-type="${esc(x.type)}" data-ideol="${esc(x.ideol)}">${esc(x.name)}<span class="hint">${esc(x.ideol)}</span></button>`).join('')}
          <button class="btn ghost" data-close>Отмена</button>
        </div>
      </div>`;
    root.querySelectorAll('[data-found]').forEach((b) => b.addEventListener('click', () => {
      const el = b as HTMLElement;
      p.money -= 20000;
      const id = w.nextId++;
      const f = {
        id, key: `player_${id}`, name: `${el.dataset.name} ${p.surname}`,
        type: el.dataset.type!, ideology: el.dataset.ideol!,
        leaderId: p.id, members: [p.id], power: 40, rep: 30, founded: w.year,
        history: [`${w.year}: основана ${p.name} ${p.surname}.`],
        ranks: ['Основатель', 'Соратник', 'Страж', 'Советник', 'Владыка'],
        atWarWith: [] as number[],
      };
      w.factions.set(id, f);
      p.factionId = id;
      p.factionRank = 0;
      p.stats.influence = clamp(p.stats.influence + 10);
      p.bio.push({ year: w.year, text: `Основал(а) организацию «${f.name}».` });
      recordHistory(w, 'Фракции', `Основана «${f.name}»`, `${p.name} ${p.surname} вложил(а) $20 000 в новую силу.`, [p.id]);
      this.toast(`«${f.name}» основана!`);
      this.beep('event');
      this.closeModal();
      this.renderGame();
    }));
    root.querySelector('[data-close]')?.addEventListener('click', () => this.closeModal());
  }

  private petsModal(): void {
    const w = this.w!;
    const p = this.player()!;
    const root = this.modal();
    root.innerHTML = `
      <div class="modalcard">
        <div class="phead"><div class="picon">🐾</div><div><b>Зоомагазин</b><span>Питомцы поднимают настроение каждый год</span></div></div>
        <div class="modal-opts">
          ${PETS.map((pet) => `<button class="btn" data-pet="${pet.id}" ${p.money < pet.price ? 'disabled' : ''}>${esc(pet.name)} — ${fmtMoney(pet.price)}<span class="hint">${esc(pet.desc)}</span></button>`).join('')}
          ${p.pets.length ? `<div class="boxtitle" style="margin-top:8px">Твои питомцы</div><div class="mini">${p.pets.map((pet) => {
            const def = PETS.find((x) => x.id === pet.id);
            const age = pet.born > 0 ? w.year - pet.born : null;
            return `${esc(def?.name ?? pet.id)}${age != null ? ` (${age} лет)` : ''}`;
          }).join(', ')}</div>` : ''}
          <button class="btn ghost" data-close>Закрыть</button>
        </div>
      </div>`;
    root.querySelectorAll('[data-pet]').forEach((b) => b.addEventListener('click', () => {
      const id = (b as HTMLElement).dataset.pet!;
      const pet = PETS.find((x) => x.id === id);
      if (!pet || p.money < pet.price) { this.toast('Не хватает денег'); return; }
      p.money -= pet.price;
      p.pets.push({ id, born: w.year });
      p.needs.mood = clamp(p.needs.mood + 10);
      p.bio.push({ year: w.year, text: `Завёл(а) питомца: ${pet.name}.` });
      this.toast(`${pet.name} теперь с тобой`);
      this.beep('event');
      this.closeModal();
      this.renderGame();
    }));
    root.querySelector('[data-close]')?.addEventListener('click', () => this.closeModal());
  }

  // ── карточки ──
  private renderPersonCard(id: number): void {
    const w = this.w!;
    const other = w.people.get(id);
    const p = this.player();
    if (!other || !p) return;
    const rel = getRel(p, other.id);
    const def = RACES[other.race];
    const age = ageOf(w, other);
    const root = this.modal();
    root.innerHTML = `
      <div class="modalcard person">
        <div class="phead ${other.died != null ? 'dead' : ''}">
          <div class="picon">${def.icon}</div>
          <div><b>${esc(other.name)} ${esc(other.surname)}</b><span>${def.name} · ${other.died != null ? `† ${other.died}` : `${age} лет`}</span></div>
        </div>
        <div class="kv"><span>Ранг</span><b>${def.stages[other.rank] ?? '—'}</b></div>
        <div class="kv"><span>Место</span><b>${esc(other.location)}</b></div>
        <div class="kv"><span>Работа</span><b>${other.job ? esc(JOBS.find((j) => j.id === other.job)?.name ?? other.job) : '—'}</b></div>
        <div class="kv"><span>Знаешь о нём(ней)</span><b>${esc(KNOWLEDGE_LABEL[rel?.knowledge ?? 'none'] ?? 'не знает')}</b></div>
        ${rel ? `
        <div class="statrow"><span>Доверие</span><div class="statbar"><div class="statfill" style="width:${clamp(rel.trust)}%"></div></div><b>${Math.round(rel.trust)}</b></div>
        <div class="statrow"><span>Симпатия</span><div class="statbar"><div class="statfill" style="width:${clamp(rel.affection)}%"></div></div><b>${Math.round(rel.affection)}</b></div>
        <div class="statrow"><span>Уважение</span><div class="statbar"><div class="statfill" style="width:${clamp(rel.respect)}%"></div></div><b>${Math.round(rel.respect)}</b></div>
        <div class="statrow"><span>Влечение</span><div class="statbar"><div class="statfill" style="width:${clamp(rel.attraction ?? 0)}%"></div></div><b>${Math.round(rel.attraction ?? 0)}</b></div>
        <div class="statrow"><span>Ревность</span><div class="statbar"><div class="statfill" style="width:${clamp(rel.jealousy)}%;background:#d9822b"></div></div><b>${Math.round(rel.jealousy)}</b></div>
        <div class="statrow"><span>Обида</span><div class="statbar"><div class="statfill" style="width:${clamp(rel.grudge)}%;background:#d93025"></div></div><b>${Math.round(rel.grudge)}</b></div>
        <div class="statrow"><span>Страх</span><div class="statbar"><div class="statfill" style="width:${clamp(rel.fear)}%;background:#7a5ad9"></div></div><b>${Math.round(rel.fear)}</b></div>
        <div class="statrow"><span>Преданность</span><div class="statbar"><div class="statfill" style="width:${clamp(rel.loyalty)}%;background:#22a55b"></div></div><b>${Math.round(rel.loyalty)}</b></div>` : '<div class="mini">Вы ещё не знакомы.</div>'}
        <div class="modal-opts">
          ${other.died == null && !other.isPlayer && this.isCloseRelative(p, other) ? '<button class="btn primary" data-switch>Управлять этим персонажем</button>' : ''}
          ${other.died == null && rel && rel.knowledge !== 'personal' ? '<button class="btn" data-talk="research">Разузнать (−$200)</button>' : ''}
          ${other.died == null && RACES[p.race] && this.racialTalkLabel(p.race) ? `<button class="btn" data-talk="racial">${esc(this.racialTalkLabel(p.race))}</button>` : ''}
          ${other.died == null ? `
          <button class="btn" data-talk="chat">Поговорить</button>
          <button class="btn" data-talk="gift">Подарок (−$500)</button>
          <button class="btn" data-talk="help">Помочь</button>
          <button class="btn" data-talk="confess">Признаться в симпатии</button>
          ${ageOf(w, p) >= 25 && ageOf(w, other) <= ageOf(w, p) - 5 && p.stats.influence >= 40 && rel?.type !== 'mentor' && rel?.type !== 'student' ? '<button class="btn" data-talk="mentor">Взять в ученики</button>' : ''}
          ${rel?.type === 'mentor' || rel?.type === 'student' ? `<button class="btn" data-talk="mentor">${rel.type === 'student' ? 'Мой ученик' : 'Мой наставник'}</button>` : ''}
          ${p.spouseIds.includes(other.id) ? '<button class="btn danger" data-talk="divorce">Развод</button>' : ''}
          ${!p.spouseIds.length && other.spouseIds.length === 0 && rel && rel.affection > 60 && ageOf(w, p) >= 18 && ageOf(w, other) >= 18 ? '<button class="btn primary" data-talk="marry">Предложить брак (с 18 лет)</button>' : ''}
          ` : `<div class="mini">Умер(ла) в ${other.died}. Причина: ${esc(other.deathCause ?? 'неизвестна')}.</div>`}
          <button class="btn ghost" data-close>Закрыть</button>
        </div>
        ${other.bio.length ? `<div class="boxtitle">Биография</div><div class="log">${other.bio.slice(-8).reverse().map((b) => `<div class="logline"><span>${b.year}</span>${esc(b.text)}</div>`).join('')}</div>` : ''}
      </div>`;
    root.querySelectorAll('[data-talk]').forEach((b) => b.addEventListener('click', () => {
      this.talkAction((b as HTMLElement).dataset.talk!, other.id);
    }));
    root.querySelector('[data-switch]')?.addEventListener('click', () => {
      const cur = this.player();
      if (cur) cur.isPlayer = false;
      other.isPlayer = true;
      w.playerId = other.id;
      w.playerDead = false;
      autosave(w);
      this.closeModal();
      this.toast(`Теперь ты: ${other.name} ${other.surname}`);
      this.beep('event');
      this.renderGame();
    });
    root.querySelector('[data-close]')?.addEventListener('click', () => this.closeModal());
  }

  /** null = можно; иначе текст требования. */
  private gateLabel(p: Person, needs?: { trait?: string; stat?: string; min?: number; rep?: keyof Person['rep']; repMin?: number; energy?: number }): string | null {
    if (!needs) return null;
    if (needs.energy != null && p.needs.energy < needs.energy) return `ты вымотан: нужно ${needs.energy} энергии (сейчас ${Math.round(p.needs.energy)})`;
    if (needs.trait && !p.traits.includes(needs.trait)) return `нужна черта: ${TRAITS[needs.trait]?.name ?? needs.trait}`;
    if (needs.stat && needs.min != null) {
      const v = (p.stats as unknown as Record<string, number>)[needs.stat] ?? 0;
      if (v < needs.min) return `нужно: ${needs.stat} ${needs.min}+ (сейчас ${Math.round(v)})`;
    }
    if (needs.rep && needs.repMin != null) {
      const v = p.rep[needs.rep] ?? 0;
      if (v < needs.repMin) return `нужна репутация: ${needs.repMin}+ (сейчас ${Math.round(v)})`;
    }
    return null;
  }

  private racialTalkLabel(race: RaceId): string {
    const map: Partial<Record<RaceId, string>> = {
      demon: 'Предложить договор',
      werewolf: 'Проверить носом',
      banshee: 'Предупредить о видении',
      witch: 'Подарить зелье',
      vampire: 'Кровная связь',
      kitsune: 'Иллюзия в подарок',
      siren: 'Спеть для него',
      dragon: 'Показать чешую',
      lich: 'Шёпот из архива',
      arachne: 'Сплести оберег',
      fallen: 'Благословение',
      ghost: 'Передать видение',
      fairy: 'Волшебная пыльца',
      wendigo: 'Делиться теплом',
      hybrid: 'Показать вторую природу',
    };
    return map[race] ?? '';
  }

  private isCloseRelative(p: Person, other: Person): boolean {
    const w = this.w!;
    if (p.parents.includes(other.id) || p.children.includes(other.id) || p.spouseIds.includes(other.id)) return true;
    // сиблинги и дедушки/бабушки
    for (const parId of p.parents) {
      const par = w.people.get(parId);
      if (par && (par.children.includes(other.id) || par.parents.includes(other.id))) return true;
    }
    for (const oParId of other.parents) {
      const oPar = w.people.get(oParId);
      if (oPar && (oPar.children.includes(p.id) || oPar.parents.includes(p.id))) return true;
    }
    return false;
  }

  private talkAction(kind: string, otherId: number): void {
    const w = this.w!;
    const p = this.player()!;
    const other = w.people.get(otherId);
    if (!other || other.died != null) return;
    const { a } = ensureRel(p, other, w.year);
    let msg = '';
    switch (kind) {
      case 'chat':
        addRel(p, other, w.year, { affection: 5, trust: 3 });
        msg = 'Вы поговорили. Симпатия чуть выросла.';
        break;
      case 'gift':
        if (p.money < 500) { this.toast('Не хватает денег'); return; }
        p.money -= 500;
        addRel(p, other, w.year, { affection: 15, trust: 8 });
        addRel(other, p, w.year, { affection: 12 });
        msg = `${other.name} принял(а) подарок. Симпатия выросла.`;
        break;
      case 'help':
        addRel(p, other, w.year, { loyalty: 12, affection: 8 });
        p.needs.energy = clamp(p.needs.energy - 10);
        msg = 'Ты помог(ла) близкому. Преданность растёт.';
        break;
      case 'mentor': {
        if (a && a.type === 'student') {
          // other — мой ученик
          msg = `Твой ученик ${other.name} учится: +12 опыта ему каждый год, тебе — академическая репутация.`;
          break;
        }
        if (a && a.type === 'mentor') {
          // other — мой наставник
          msg = `${other.name} — твой наставник. Бери пример и расти.`;
          break;
        }
        if (ageOf(w, p) < 25) { this.toast('Нужно 25+ лет'); return; }
        if (ageOf(w, other) > ageOf(w, p) - 5) { this.toast('Ученик должен быть младше на 5+ лет'); return; }
        if (p.stats.influence < 40) { this.toast('Нужно влияние 40+'); return; }
        a.type = 'student'; // другой — мой ученик
        const relOther = other.rels.find((x) => x.with === p.id);
        if (relOther) relOther.type = 'mentor'; // я — его наставник
        addRel(p, other, w.year, { respect: 10, loyalty: 8 });
        addRel(other, p, w.year, { respect: 15, loyalty: 12, trust: 10 });
        p.rep.academic = clamp(p.rep.academic + 3);
        msg = `${other.name} стал(а) твоим учеником: теперь он растёт каждый год (+опыт), тебе — академическая репутация.`;
        this.beep('event');
        break;
      }
      case 'confess':
        if (a.affection > 55) {
          a.type = a.type === 'spouse' ? 'spouse' : 'lover';
          a.attraction = Math.max(a.attraction, 60);
          addRel(other, p, w.year, { affection: 15, attraction: 20 });
          msg = `${other.name} ответил(а) взаимностью!`;
          this.beep('event');
        } else {
          addRel(other, p, w.year, { affection: -8 });
          msg = 'Тебя отвергли. Обида.';
        }
        break;
      case 'marry':
        if (ageOf(w, p) < 18 || ageOf(w, other) < 18) { this.toast('Брак доступен с 18 лет'); return; }
        if (p.money < 1000) { this.toast('Нужно $1000 на свадьбу'); return; }
        p.money -= 1000;
        marry(w, this.rng, p, other);
        w.flags[`wedding_${p.id}`] = w.year + 1; // церемония — событие следующего года
        msg = `Брак заключён! ${p.name} и ${other.name} теперь супруги — церемония в событии года.`;
        this.beep('event');
        break;
      case 'research': {
        if (p.money < 200) { this.toast('Нужно $200'); return; }
        p.money -= 200;
        const order = ['none', 'stories', 'documents', 'legend', 'personal'];
        const idx = order.indexOf(a.knowledge);
        if (idx >= 0 && idx < order.length - 1) a.knowledge = order[idx + 1] as typeof a.knowledge;
        p.stats.intelligence = clamp(p.stats.intelligence + 1);
        msg = `Теперь ты знаешь: ${KNOWLEDGE_LABEL[a.knowledge]}.`;
        break;
      }
      case 'racial': {
        const race = p.race;
        if (race === 'demon') {
          p.money += 5000;
          p.gauges.pact = clamp((p.gauges.pact ?? 0) + 1);
          addRel(other, p, w.year, { grudge: 12, fear: 8 });
          p.secrets.push('договор с ' + other.name);
          msg = 'Договор заключён: +$5000, но теперь вы связаны.';
        } else if (race === 'werewolf') {
          addRel(p, other, w.year, { trust: 8 });
          p.stats.intelligence = clamp(p.stats.intelligence + 2);
          msg = `Нос подсказывает: ${other.name} ${other.traits.length ? TRAITS[other.traits[0]]?.name : 'загадочный'} по характеру.`;
        } else if (race === 'banshee') {
          addRel(other, p, w.year, { affection: 10, trust: 6 });
          p.stats.xp += 30;
          msg = 'Ты предупредил(а) о видении. Доверие выросло.';
        } else if (race === 'witch') {
          if (p.money < 300) { this.toast('Нужно $300 на ингредиенты'); return; }
          p.money -= 300;
          other.stats.health = clamp(other.stats.health + 15);
          addRel(other, p, w.year, { affection: 14 });
          msg = `${other.name} принял(а) зелье: здоровье лучше, дружба крепче.`;
        } else if (race === 'vampire') {
          if ((p.gauges.blood ?? 0) < 20) { this.toast('Не хватает силы крови'); return; }
          p.gauges.blood = clamp((p.gauges.blood ?? 0) - 20);
          const rel2 = ensureRel(p, other, w.year).a;
          rel2.type = rel2.type === 'spouse' ? 'spouse' : 'ally';
          rel2.loyalty = clamp(rel2.loyalty + 30);
          addRel(other, p, w.year, { loyalty: 25, fear: 5 });
          msg = 'Кровная связь создана: преданность вечна.';
        } else if (race === 'kitsune') {
          other.needs.mood = clamp(other.needs.mood + 15);
          addRel(other, p, w.year, { affection: 12 });
          msg = 'Иллюзия порадовала — настроение поднялось.';
        } else if (race === 'siren') {
          addRel(other, p, w.year, { affection: 18 });
          p.gauges.song = clamp((p.gauges.song ?? 0) + 5);
          msg = 'Песня коснулась сердца.';
        } else if (race === 'dragon') {
          addRel(other, p, w.year, { respect: 15, fear: 6 });
          p.gauges.scale = clamp((p.gauges.scale ?? 0) + 3);
          msg = 'Чешуя блеснула — уважение выросло.';
        } else if (race === 'lich') {
          p.stats.intelligence = clamp(p.stats.intelligence + 3);
          addRel(p, other, w.year, { trust: 5 });
          msg = 'Шёпот из архива открыл тайну.';
        } else if (race === 'arachne') {
          other.stats.health = clamp(other.stats.health + 8);
          addRel(other, p, w.year, { affection: 10 });
          msg = 'Оберег из паутины защищает близкого.';
        } else if (race === 'fallen') {
          other.stats.health = clamp(other.stats.health + 12);
          p.gauges.holy = clamp((p.gauges.holy ?? 0) + 5);
          addRel(other, p, w.year, { affection: 12, trust: 8 });
          msg = 'Небесное благословение коснулось близкого.';
        } else if (race === 'ghost') {
          addRel(other, p, w.year, { affection: 8, fear: 4 });
          p.stats.xp += 40;
          msg = 'Ты передал(а) видение сквозь сон.';
        } else if (race === 'fairy') {
          other.needs.mood = clamp(other.needs.mood + 12);
          p.gauges.fairyDust = clamp((p.gauges.fairyDust ?? 0) + 5);
          addRel(other, p, w.year, { affection: 12 });
          msg = 'Пыльца озарила день волшебством.';
        } else if (race === 'wendigo') {
          p.gauges.hunger = clamp((p.gauges.hunger ?? 0) - 10);
          p.gauges.humanityG = clamp((p.gauges.humanityG ?? 0) + 5);
          addRel(other, p, w.year, { trust: 8 });
          msg = 'Ты поделился(ась) теплом — голод отступил, связь крепче.';
        } else if (race === 'hybrid') {
          p.gauges.stabilityG = clamp((p.gauges.stabilityG ?? 0) + 6);
          addRel(other, p, w.year, { affection: 10 });
          msg = 'Вторая природа показалась — близкий впечатлён.';
        } else {
          msg = 'Обычный разговор.';
        }
        p.bio.push({ year: w.year, text: `Особый контакт: ${other.name} (${race}).` });
        break;
      }
      case 'divorce':
        p.spouseIds = p.spouseIds.filter((id) => id !== other.id);
        other.spouseIds = other.spouseIds.filter((id) => id !== p.id);
        if (!p.exIds.includes(other.id)) p.exIds.push(other.id);
        a.type = 'stranger';
        a.affection = clamp(a.affection - 40);
        msg = 'Развод. Пути разошлись.';
        break;
      default:
        return;
    }
    p.bio.push({ year: w.year, text: `${kind === 'chat' ? 'Разговор' : kind}: ${other.name} ${other.surname}.` });
    this.toast(msg);
    this.closeModal();
    this.renderGame();
  }

  private renderFactionCard(id: number): void {
    const w = this.w!;
    const f = w.factions.get(id);
    const p = this.player()!;
    if (!f) return;
    const leader = f.leaderId != null ? w.people.get(f.leaderId) : null;
    const root = this.modal();
    root.innerHTML = `
      <div class="modalcard">
        <div class="phead"><div class="picon">⚑</div><div><b>${esc(f.name)}</b><span>${esc(f.type)}</span></div></div>
        <div class="kv"><span>Идеология</span><b>${esc(f.ideology)}</b></div>
        <div class="kv"><span>Основана</span><b>${f.founded} г.</b></div>
        <div class="kv"><span>Лидер</span><b>${leader ? `${esc(leader.name)} ${esc(leader.surname)}` : 'нет'}</b></div>
        <div class="kv"><span>Членов</span><b>${f.members.length}</b></div>
        <div class="kv"><span>Мощь / Репутация</span><b>${f.power} / ${f.rep}</b></div>
        <div class="kv"><span>Войны</span><b>${f.atWarWith.length ? '⚔️ ' + f.atWarWith.map((id) => w.factions.get(id)?.name).filter(Boolean).map(esc).join(', ') : 'нет — мир'}</b></div>
        <div class="boxtitle">Хроника</div>
        <div class="log">${f.history.slice(-6).reverse().map((h) => `<div class="logline">${esc(h)}</div>`).join('') || '<div class="mini">Пока тихо.</div>'}</div>
        <div class="modal-opts">
          ${p.factionId === f.id ? '' : `<button class="btn primary" data-join>Вступить</button>`}
          <button class="btn ghost" data-close>Закрыть</button>
        </div>
      </div>`;
    root.querySelector('[data-join]')?.addEventListener('click', () => {
      if (p.factionId != null) {
        const old = w.factions.get(p.factionId);
        if (old) old.members = old.members.filter((m) => m !== p.id);
      }
      f.members.push(p.id);
      p.factionId = f.id;
      p.factionRank = 0;
      f.history.push(`${w.year}: ${p.name} ${p.surname} вступил(а).`);
      recordHistory(w, 'Фракции', `${p.name} → ${f.name}`, 'Новый член.', [p.id]);
      this.toast(`Ты вступил(а) в «${f.name}»`);
      this.closeModal();
      this.renderGame();
    });
    root.querySelector('[data-close]')?.addEventListener('click', () => this.closeModal());
  }

  private renderRegionCard(regionId: string): void {
    const w = this.w!;
    const r = w.regions.find((x) => x.id === regionId);
    const p = this.player()!;
    if (!r) return;
    const root = this.modal();
    const canMove = p.location !== regionId && p.money >= 500;
    root.innerHTML = `
      <div class="modalcard">
        <div class="phead"><div class="picon">📍</div><div><b>${esc(r.name)}</b><span>${p.location === regionId ? 'ты здесь' : p.visited.includes(regionId) ? 'посещён' : 'регион'}</span></div></div>
        <p>${esc(r.desc)}</p>
        <div class="kv"><span>Население</span><b>${r.population}</b></div>
        <div class="kv"><span>Опасность</span><b>${r.danger}/100</b></div>
        <div class="kv"><span>Богатство</span><b>${r.wealth}/100</b></div>
        <div class="kv"><span>Фракция</span><b>${r.factionKey ? esc(w.factions.get([...w.factions.values()].find((f) => f.key === r.factionKey)?.id ?? 0)?.name ?? r.factionKey) : '—'}</b></div>
        <div class="boxtitle">Секреты</div>
        ${r.secrets.map((sec, i) => {
          const known = r.knownSecrets.includes(sec);
          return known
            ? `<div class="mini">◆ ${esc(sec)}</div>`
            : `<div class="mini muted">🔒 Тайна не изучена</div>`;
        }).filter((_, i) => true).join('')}
        ${r.history.length ? `<div class="boxtitle" style="margin-top:8px">Хроника региона</div>` + r.history.slice(-4).reverse().map((h) => `<div class="mini">${esc(h)}</div>`).join('') : ''}
        <div class="boxtitle" style="margin-top:8px">Власть</div>
        ${(() => {
          const gid = governorOf(w, regionId);
          const gov = gid != null ? w.people.get(gid) : null;
          const label = gid == null ? 'не избран' : gid === p.id ? `${esc(p.name)} ${esc(p.surname)} (ты)` : gov ? `${esc(gov.name)} ${esc(gov.surname)}` : 'не избран';
          const appr = approvalOf(w, regionId);
          const apprLabel = appr >= 70 ? 'довольны' : appr <= 25 ? 'недовольны' : 'спокойны';
          return `<div class="kv"><span>Правитель</span><b>${label}</b></div>
          <div class="kv"><span>Одобрение жителей</span><b>${appr}/100 · ${apprLabel}</b></div>`;
        })()}
        <div class="boxtitle" style="margin-top:8px">Фракция региона</div>
        ${(() => {
          const f = r.factionKey ? [...w.factions.values()].find((x) => x.key === r.factionKey) : null;
          if (!f) return '<div class="mini muted">Независимая территория</div>';
          const wars = f.atWarWith.map((id) => w.factions.get(id)?.name).filter(Boolean);
          return `<div class="kv"><span>${esc(f.name)}</span><b>${wars.length ? '⚔️ война: ' + wars.map(esc).join(', ') : 'мир'}</b></div>`;
        })()}
        <div class="modal-opts">
          ${governorOf(w, regionId) === p.id ? `
            <div class="mini" style="text-align:center;margin-bottom:4px">Указы — один в год</div>
            <button class="btn" data-gov="tax">💰 Собрать дань (+$10 000)</button>
            <button class="btn" data-gov="guard">🛡️ Усилить стражу (−$8 000)</button>
            <button class="btn" data-gov="fair">🎡 Ярмарка (−$6 000)</button>
            <button class="btn" data-gov="charity">❤️ Помощь бедным (−$10 000)</button>`
          : canRunForOffice(w, p, regionId) === null
            ? '<button class="btn primary" data-run>👑 Баллотироваться (−$15 000)</button>'
            : `<div class="mini muted" style="text-align:center">Выборы: ${esc(canRunForOffice(w, p, regionId) ?? '')}</div>`}
          ${r.knownSecrets.length < r.secrets.length ? '<button class="btn primary" data-study>Изучить тайны (−$300, −20 энергии)</button>' : ''}
          ${canMove ? '<button class="btn" data-move>Переехать (−$500)</button>' : ''}
          <button class="btn ghost" data-close>Закрыть</button>
        </div>
      </div>`;
    root.querySelector('[data-study]')?.addEventListener('click', () => {
      if (p.money < 300) { this.toast('Нужно $300'); return; }
      if (p.needs.energy < 20) { this.toast('Нужно 20 энергии'); return; }
      const unknown = r.secrets.filter((sec) => !r.knownSecrets.includes(sec));
      if (!unknown.length) return;
      p.money -= 300;
      p.needs.energy = clamp(p.needs.energy - 20);
      const chance = 0.55 + p.stats.intelligence / 300;
      if (this.rng.chance(chance)) {
        const sec = unknown[0];
        r.knownSecrets.push(sec);
        p.secrets.push(`(${r.name}) ${sec}`);
        r.history.push(`${w.year}: ${p.name} ${p.surname} изучил(а) тайну.`);
        if (r.knownSecrets.length === r.secrets.length) {
          p.stats.xp += 60;
          p.rep.academic = clamp(p.rep.academic + 6);
          this.toast(`Все тайны ${r.name} открыты! +60 опыта`);
          this.beep('event');
        } else {
          this.toast('Тайна открыта: ' + sec);
          this.beep();
        }
        p.bio.push({ year: w.year, text: `Изучил(а) тайну региона ${r.name}.` });
      } else {
        this.toast('Не удалось ничего разглядеть…');
      }
      this.closeModal();
      this.renderGame();
      this.renderRegionCard(regionId);
      return;
    });
    root.querySelector('[data-run]')?.addEventListener('click', () => {
      const res = runForOffice(w, this.rng, p, regionId);
      this.toast(res.msg);
      this.beep(res.won ? 'event' : 'click');
      this.closeModal();
      this.renderGame();
      if (res.won) this.renderRegionCard(regionId);
      return;
    });
    root.querySelectorAll('[data-gov]').forEach((b) => b.addEventListener('click', () => {
      const kind = (b as HTMLElement).dataset.gov as 'tax' | 'guard' | 'fair' | 'charity';
      const cdKey = `govact_${p.id}`;
      if (((w.flags[cdKey] as number) ?? -1) > w.year) { this.toast('В этом году указ уже был'); return; }
      const msg = governorAction(w, p, regionId, kind);
      if (msg.startsWith('Не хватает')) { this.toast(msg); return; }
      w.flags[cdKey] = w.year + 1;
      this.toast(msg);
      this.beep('event');
      this.closeModal();
      this.renderGame();
      this.renderRegionCard(regionId);
    }));
    root.querySelector('[data-move]')?.addEventListener('click', () => {
      if (p.jailedUntil != null && p.jailedUntil > w.year) { this.toast('Из тюрьмы не переезжают'); return; }
      p.money -= 500;
      p.location = regionId;
      if (!p.visited.includes(regionId)) p.visited.push(regionId);
      p.bio.push({ year: w.year, text: `Переезд в ${r.name}.` });
      this.toast(`Теперь ты в ${r.name}`);
      this.closeModal();
      this.renderGame();
    });
    root.querySelector('[data-close]')?.addEventListener('click', () => this.closeModal());
  }

  private renderArtifactCard(id: number): void {
    const w = this.w!;
    const a = w.artifacts.get(id);
    if (!a) return;
    const root = this.modal();
    root.innerHTML = `
      <div class="modalcard">
        <div class="phead"><div class="picon">🏺</div><div><b>${esc(a.name)}</b><span>${esc(a.kind)}</span></div></div>
        <div class="kv"><span>Сила</span><b>${a.power}</b></div>
        <div class="kv"><span>Эффект</span><b>${esc(artifactEffectText(a.kind, a.power))}</b></div>
        <div class="kv"><span>Состояние</span><b>${a.ownerId == null ? (a.region ? 'свободен · ' + esc(w.regions.find((r) => r.id === a.region)?.name ?? a.region) : 'спит') : (a.ownerId === this.player()?.id ? 'у тебя' : 'у другого владельца')}</b></div>
        <div class="kv"><span>Происхождение</span><b>${esc(a.origin)}</b></div>
        <div class="boxtitle">История владельцев</div>
        <div class="log">${a.history.slice(-8).reverse().map((h) => `<div class="logline"><span>${h.year}</span>${esc(h.text)}</div>`).join('')}</div>
        <div class="modal-opts">
          ${a.ownerId === this.player()?.id && a.power > 0 ? '<button class="btn primary" data-use>✨ Пробудить (раз в год)</button>' : ''}
          <button class="btn ghost" data-close>Закрыть</button>
        </div>
      </div>`;
    root.querySelector('[data-close]')?.addEventListener('click', () => this.closeModal());
    root.querySelector('[data-use]')?.addEventListener('click', () => {
      const msg = useArtifact(w, this.player()!, id);
      this.toast(msg);
      this.beep('event');
      this.renderArtifactCard(id);
    });
  }

  private renderProfile(): void {
    const w = this.w!;
    const p = this.player()!;
    const def = RACES[p.race];
    const age = ageOf(w, p);
    const root = this.modal();
    const bar = (label: string, v: number, color: string) => `
      <div class="statrow"><span>${label}</span>
        <div class="statbar"><div class="statfill" style="width:${clamp(v)}%;background:${color}"></div></div>
        <b>${Math.round(v)}</b></div>`;
    root.innerHTML = `
      <div class="modalcard profile">
        <div class="phead red">
          <div class="picon">${def.icon}</div>
          <div><b>${esc(p.name)} ${esc(p.surname)}</b></div>
          <span class="you">ТЫ</span>
        </div>
        <div class="plogo">🔍 Профиль</div>
        <div class="kv"><span>Пол</span><b>${p.gender === 'm' ? 'Мужской' : 'Женский'}</b></div>
        <div class="kv"><span>Возраст</span><b>${age}</b></div>
        <div class="kv"><span>Раса</span><b>${def.name} · ${def.stages[p.rank]}</b></div>
        <div class="kv"><span>Ориентация</span><b>${p.orientation === 'hetero' ? 'Гетеро' : p.orientation === 'homo' ? 'Гомо' : 'Би'}</b></div>
        <div class="kv"><span>Семейное положение</span><b>${p.spouseIds.length ? 'В браке' : p.rels.some((r) => r.type === 'lover') ? 'В отношениях' : 'Один(одна)'}</b></div>
        <div class="kv"><span>Дети</span><b>${p.children.length ? `${p.children.length} чел.` : 'нет'}</b></div>
        <div class="kv"><span>Образование</span><b>${esc(p.education ?? (p.school ? 'учится' : 'нет'))}</b></div>
        <div class="kv"><span>Работа</span><b>${p.job ? esc(JOBS.find((j) => j.id === p.job)?.name ?? p.job) : 'нет'}</b></div>
        <div class="kv"><span>Место</span><b>${esc(p.location)}</b></div>
        ${bar('Здоровье', p.stats.health, '#22a55b')}
        ${bar('Интеллект', p.stats.intelligence, '#2b7de9')}
        ${bar('Сила', p.stats.strength, '#d9822b')}
        ${bar('Магия', p.stats.magic, '#a13bd9')}
        <div class="boxtitle" style="margin-top:10px">Репутация</div>
        ${bar('Люди', p.rep.people, '#2b7de9')}
        ${bar('Существа', p.rep.creatures, '#a13bd9')}
        ${bar('Политика', p.rep.politics, '#d9822b')}
        ${bar('Семья', p.rep.family, '#22a55b')}
        ${bar('Криминал', p.rep.criminal, '#d93025')}
        ${bar('Академия', p.rep.academic, '#1fa3a3')}
        ${p.illnesses.length ? `<div class="boxtitle" style="margin-top:10px">Здоровье · болезни</div>` + p.illnesses.map((x) => {
          const def = ILLNESSES.find((d) => d.id === x.id);
          return `<div class="kv"><span>🦠 ${esc(def?.name ?? x.id)}</span><b>тяжесть ${x.sev}${def?.magical ? ' · магическая' : ''}</b></div>`;
        }).join('') : ''}
        <div class="boxtitle" style="margin-top:10px">Психология</div>
        <div class="kv"><span>Страхи</span><b>${p.fears.map(esc).join(', ') || '—'}</b></div>
        <div class="kv"><span>Желания</span><b>${p.desires.map(esc).join(', ') || '—'}</b></div>
        <div class="kv"><span>Черты</span><b>${p.traits.map((t) => TRAITS[t]?.name ?? t).join(', ') || '—'}</b></div>
        <div class="modal-opts"><button class="btn primary big" data-close>Закрыть</button></div>
      </div>`;
    root.querySelector('[data-close]')?.addEventListener('click', () => this.closeModal());
  }

  // ── модалка ──
  private modal(): HTMLElement {
    let m = this.root.querySelector('#modal') as HTMLElement | null;
    if (!m) {
      m = document.createElement('div');
      m.id = 'modal';
      m.className = 'modal';
      this.root.appendChild(m);
    }
    m.classList.add('show');
    this.modalOpen = true;
    return m;
  }

  private closeModal(): void {
    const m = this.root.querySelector('#modal');
    if (m) m.classList.remove('show');
    this.modalOpen = false;
  }

  // ── действия ──
  private useAbility(id: string): void {
    const w = this.w!;
    const p = this.player()!;
    const def = RACES[p.race];
    const ab = def.abilities.find((x) => x.id === id);
    if (!ab) return;
    if (!p.abilities.includes(id)) { this.toast('Способность закрыта'); return; }
    if (ab.unlockLevel > p.rank) { this.toast(`Нужен ранг: ${def.stages[ab.unlockLevel]}`); return; }
    const cdKey = `cd_${p.id}_${ab.id}`;
    const cd = (w.flags[cdKey] as number) ?? 0;
    if (w.year < cd) { this.toast(`Перезарядка: ${cd - w.year} г.`); return; }
    if (ab.cost.gauge) {
      const gval = p.gauges[ab.cost.gauge] ?? 0;
      if (gval < ab.cost.amount) { this.toast('Не хватает сил'); return; }
      p.gauges[ab.cost.gauge] = clamp(gval - ab.cost.amount);
    }
    w.flags[cdKey] = w.year + ab.cooldownYears;
    p.stats.xp += 25;

    let msg = '';
    switch (id) {
      case 'bloodPower':
        p.gauges.thirst = clamp((p.gauges.thirst ?? 0) - 50);
        p.gauges.blood = clamp((p.gauges.blood ?? 0) + 20);
        msg = 'Жажда утихла, кровь налилась силой.';
        break;
      case 'mindControl':
        p.stats.influence = clamp(p.stats.influence + 4);
        p.stats.suspicion = clamp(p.stats.suspicion + 3);
        msg = 'Разум податлив: влияние выросло.';
        break;
      case 'transform':
        p.gauges.moon = clamp((p.gauges.moon ?? 0) - 30);
        p.stats.strength = clamp(p.stats.strength + 4);
        msg = 'Зверь принял облик. Ты сильнее.';
        break;
      case 'packCall':
        p.gauges.pack = clamp((p.gauges.pack ?? 0) + 15);
        msg = 'Стая отозвалась. Связь крепнет.';
        break;
      case 'deathSense': {
        const kin = p.rels.filter((r) => r.met).map((r) => w.people.get(r.with)).find((x) => x && x.died == null);
        msg = kin ? `Видение: ${kin.name} ${kin.surname} в опасности. Предупреди.` : 'Видение пустое — никого рядом.';
        break;
      }
      case 'wail':
        p.stats.reputation = clamp(p.stats.reputation + 4);
        msg = 'Крик банши разнёсся по ночи. Все услышали.';
        break;
      case 'fear':
        p.stats.influence = clamp(p.stats.influence + 3);
        msg = 'Страх проник в сердца окружающих.';
        break;
      case 'contract':
        p.money += 8000;
        p.gauges.pact = clamp((p.gauges.pact ?? 0) + 1);
        p.secrets.push('договор с Бездной');
        msg = 'Договор заключён: +$8000 и вечное обязательство.';
        break;
      case 'spell':
        p.stats.magic = clamp(p.stats.magic + 3);
        msg = 'Заклинание сработало. Магия откликнулась.';
        break;
      case 'potion':
        p.money += 1500;
        msg = 'Зелье готово: +$1500 от продажи.';
        break;
      case 'songCharm': {
        const other = p.rels.filter((r) => r.met).map((r) => w.people.get(r.with)).find((x) => x && x.died == null);
        if (other) addRel(other, p, w.year, { affection: 20 });
        msg = other ? `Песня очаровала ${other.name} ${other.surname}.` : 'Песня растворилась в пустоте.';
        break;
      }
      case 'dragonForm':
        p.stats.strength = clamp(p.stats.strength + 6);
        msg = 'Драконий облик: чешуя и огонь.';
        break;
      case 'treasure': {
        const free = [...w.artifacts.values()].filter((a) => a.ownerId == null);
        if (free.length && this.rng.chance(0.5)) {
          const a = this.rng.pick(free);
          a.ownerId = p.id;
          p.artifacts.push(a.id);
          a.history.push({ year: w.year, text: 'Найден по чутью сокровищ.' });
          msg = `Найден артефакт: ${a.name}.`;
        } else msg = 'Чутьё повело вглубь — сокровище ещё далеко.';
        break;
      }
      case 'raise':
        msg = 'Духи откликнулись и прошептали тайну.';
        p.stats.intelligence = clamp(p.stats.intelligence + 2);
        break;
      case 'anchorRepair':
        p.gauges.anchor = clamp((p.gauges.anchor ?? 0) + 30);
        msg = 'Якорь укреплён. Ты чувствуешь опору.';
        break;
      case 'foxForm':
        p.stats.agility = clamp(p.stats.agility + 3);
        msg = 'Лисий облик: ловкость и тишина.';
        break;
      case 'illusionK':
        p.stats.suspicion = clamp(p.stats.suspicion - 5);
        msg = 'Иллюзия запутала следы.';
        break;
      case 'newTail':
        p.stats.magic = clamp(p.stats.magic + 8);
        p.stats.level++;
        msg = 'Новый хвост! Сила выросла навсегда.';
        break;
      case 'buildWeb':
        p.gauges.web = clamp((p.gauges.web ?? 0) + 10);
        msg = 'Паутина оплела укрытие.';
        break;
      case 'heal':
        p.stats.health = clamp(p.stats.health + 25);
        msg = 'Исцеление: здоровье восстановлено.';
        break;
      case 'wingForm':
        p.stats.agility = clamp(p.stats.agility + 4);
        msg = 'Крылья раскрыты — полёт свободен.';
        break;
      case 'invis':
        p.stats.suspicion = clamp(p.stats.suspicion - 6);
        msg = 'Ты растворился(ась) в воздухе.';
        break;
      case 'dream':
        p.stats.xp += 30;
        msg = 'Ты вошёл(ла) в чужой сон и оставил знак.';
        break;
      case 'fairyForm':
        p.stats.agility = clamp(p.stats.agility + 3);
        msg = 'Крылья феи несут тебя над землёй.';
        break;
      case 'plantGrow':
        p.needs.mood = clamp(p.needs.mood + 8);
        msg = 'Сад зацвёл: настроение поднялось.';
        break;
      case 'dualNature':
        p.stats.magic = clamp(p.stats.magic + 5);
        p.stats.strength = clamp(p.stats.strength + 3);
        msg = 'Обе природы зазвучали в унисон.';
        break;
      case 'awakenSecond':
        p.gauges.second = clamp((p.gauges.second ?? 0) + 25);
        p.stats.magic = clamp(p.stats.magic + 6);
        msg = 'Вторая природа пробудилась!';
        break;
      default:
        msg = `${ab.name}: сила проявлена.`;
    }
    p.bio.push({ year: w.year, text: `Способность: ${ab.name}.` });
    this.toast(msg);
    this.beep('event');
    this.renderGame();
  }

  private bankModal(): void {
    const w = this.w!;
    const p = this.player()!;
    const rate = (eraOfYear(w.year).bankRate * 100).toFixed(1);
    const root = this.modal();
    root.innerHTML = `
      <div class="modalcard">
        <div class="phead"><div class="picon">🏦</div><div><b>Банк</b><span>${esc(w.regions.find((r) => r.id === p.location)?.name ?? '')}</span></div></div>
        <div class="kv"><span>Наличные</span><b>${fmtMoney(p.money)}</b></div>
        <div class="kv"><span>Вклад</span><b>${fmtMoney(p.bank)}</b></div>
        <div class="kv"><span>Ставка банка</span><b>${(eraOfYear(w.year).bankRate * 100).toFixed(1)}% в год</b></div>
        <div class="kv"><span>Ставка</span><b>${rate}% в год (эпоха)</b></div>
        <div class="kv"><span>💳 Лимит кредита</span><b>${fmtMoney(creditLimit(w, p))}</b></div>
        ${(p.debt ?? 0) > 0 ? `<div class="kv"><span>💳 Долг</span><b>${fmtMoney(p.debt!)} (≈10%/год)</b></div>` : ''}
        <div class="mini muted">Раз в год банк начисляет проценты. Раз в ~80 лет возможен кризис: −35% вклада. Кредит: переплата 15%, долг растёт ~10% в год.</div>
        <div class="modal-opts">
          ${(() => {
            const room = Math.floor((creditLimit(w, p) - (p.debt ?? 0)) / 1000) * 1000;
            return room >= 1000 ? `<button class="btn" data-credit>💳 Взять кредит (${fmtMoney(room)})</button>` : '';
          })()}
          ${(p.debt ?? 0) > 0 ? `<button class="btn primary" data-repay>Погасить долг${p.money > 0 ? ` (внести ${fmtMoney(Math.min(p.money, p.debt!))})` : ''}</button>` : ''}
          <button class="btn primary" data-dep="0.25">Положить 25%</button>
          <button class="btn" data-dep="0.5">Положить 50%</button>
          <button class="btn" data-dep="1">Положить всё</button>
          <button class="btn" data-wd="0.5">Снять 50%</button>
          <button class="btn" data-wd="1">Снять всё</button>
          <button class="btn ghost" data-close>Закрыть</button>
        </div>
      </div>`;
    root.querySelector('[data-credit]')?.addEventListener('click', () => {
      const msg = takeCredit(w, p);
      this.toast(msg);
      this.beep(msg.includes('получен') ? 'event' : 'click');
      this.closeModal();
      this.renderGame();
      this.bankModal();
    });
    root.querySelector('[data-repay]')?.addEventListener('click', () => {
      const msg = repayCredit(w, p);
      this.toast(msg);
      this.beep();
      this.closeModal();
      this.renderGame();
      this.bankModal();
    });
    root.querySelectorAll('[data-dep]').forEach((b) => b.addEventListener('click', () => {
      const frac = parseFloat((b as HTMLElement).dataset.dep!);
      const amount = Math.floor(p.money * frac);
      if (amount < 1) { this.toast('Нечего класть'); return; }
      p.money -= amount;
      p.bank += amount;
      this.toast(`Внесено ${fmtMoney(amount)}`);
      this.beep();
      this.closeModal();
      this.renderGame();
      this.bankModal();
    }));
    root.querySelectorAll('[data-wd]').forEach((b) => b.addEventListener('click', () => {
      const frac = parseFloat((b as HTMLElement).dataset.wd!);
      const amount = Math.floor(p.bank * frac);
      if (amount < 1) { this.toast('Вклад пуст'); return; }
      p.bank -= amount;
      p.money += amount;
      this.toast(`Снято ${fmtMoney(amount)}`);
      this.beep();
      this.closeModal();
      this.renderGame();
      this.bankModal();
    }));
    root.querySelector('[data-close]')?.addEventListener('click', () => this.closeModal());
  }

  private doActivity(act: string): void {
    const w = this.w!;
    const p = this.player()!;
    if (act === 'deposit' || act === 'withdraw') { this.bankModal(); return; }
    if (act === 'will') { this.willModal(); return; }
    if (p.jailedUntil != null && p.jailedUntil > w.year) {
      this.toast('Ты в тюрьме — выбор делается в событии года');
      return;
    }
    if (act.startsWith('bizopen_')) {
      const id = act.slice(8);
      const msg = openBusiness(w, p, id);
      this.toast(msg);
      this.beep(p.biz?.id === id ? 'event' : 'click');
      this.renderGame();
      return;
    }
    if (act === 'biz_sell') {
      const msg = sellBusiness(w, p);
      this.toast(msg);
      this.beep();
      this.renderGame();
      return;
    }
    if (act.startsWith('call_') && act !== 'call_work') {
      const dir = act.slice(5);
      const c = CALLINGS[dir];
      if (!c) return;
      if (ageOf(w, p) < 16) { this.toast('Призвание — с 16 лет'); return; }
      w.flags[`call_${p.id}`] = dir;
      const prog = (w.flags[`callp_${p.id}_${dir}`] as number) ?? 0;
      this.toast(`${c.icon} Теперь твоё призвание: ${c.name}${prog ? ` (продолжаешь с прогрессом ${prog}/45)` : ''}.`);
      this.beep();
      this.renderGame();
      return;
    }
    if (act === 'orient') {
      p.orientation = p.orientation === 'hetero' ? 'bi' : p.orientation === 'bi' ? 'homo' : 'hetero';
      const lbl = p.orientation === 'hetero' ? 'Гетеро' : p.orientation === 'homo' ? 'Гомо' : 'Би';
      this.toast(`Ориентация: ${lbl}. Способы знакомства учитывают выбор.`);
      this.beep();
      this.renderGame();
      return;
    }
    if (act.startsWith('date_')) { this.startDating(act.slice(5)); return; }
    if (act === 'trybaby') {
      const used = (w.flags[`act_${p.id}_trybaby`] as number) ?? 0;
      if (w.year < used) { this.toast('Уже пробовали в этом году'); return; }
      const age = ageOf(w, p);
      if (age < 16 || age > 45) { this.toast('Зачатие доступно с 16 до 45 лет'); return; }
      const spouse = p.spouseIds.map((id) => personAlive(w, id)).find((x): x is Person => !!x);
      if (!spouse) { this.toast('Нужен супруг(а)'); return; }
      if (ageOf(w, spouse) < 16 || ageOf(w, spouse) > 45) { this.toast('Для супруга(и) слишком поздно — нужно 16–45 лет'); return; }
      if (this.rng.chance(0.5)) {
        const baby = spawnChild(w, this.rng, p, spouse);
        w.flags['_alive'] = ((w.flags['_alive'] as number) ?? 0) + 1;
        recordHistory(w, 'Семья', `Рождение: ${baby.name} ${baby.surname}`, `${p.name} ${p.surname} и ${spouse.name} стали родителями.`, [baby.id, p.id, spouse.id]);
        this.toast(p.gender === spouse.gender ? `Поздравляем — в семье пополнение (усыновление или дар судьбы): ${baby.name}!` : `Поздравляем — родился(ась) ${baby.name}!`);
        this.beep('event');
      } else {
        this.toast('В этот раз не получилось… Попробуй в следующем году.');
        this.beep();
      }
      w.flags[`act_${p.id}_trybaby`] = w.year + 1;
      this.renderGame();
      return;
    }
    if (act === 'lifestyle') {
      const cur = w.flags[`life_${p.id}`] === 'luxury' ? 'luxury' : 'modest';
      const next = cur === 'luxury' ? 'modest' : 'luxury';
      w.flags[`life_${p.id}`] = next;
      this.toast(next === 'luxury' ? 'Теперь ты живёшь на широкую ногу: расходы ×2, но настроение и репутация растут.' : 'Скромный образ жизни: расходы минимальны.');
      this.renderGame();
      return;
    }
    if (act === 'pets') { this.petsModal(); return; }
    if (act === 'found') { this.foundModal(); return; }
    const cost = (w.flags[`act_${p.id}_${act}`] as number) ?? 0;
    if (w.year < cost) { this.toast('Уже заняты этим в этом году'); return; }
    let msg = '';
    switch (act) {
      case 'retire': {
        const age = ageOf(w, p);
        if (age < 65) { this.toast('Пенсия с 65 лет'); return; }
        if (!p.job) { this.toast('Ты и так не работаешь'); return; }
        p.job = null;
        w.flags[`retired_${p.id}`] = true;
        const pens = 1200 + (p.careerLevel ?? 0) * 900;
        bioLine(w, p, 'Вышел(ла) на пенсию.');
        recordHistory(w, 'Карьера', `${p.name} ${p.surname}: пенсия`, `Годовой доход $${pens}.`, [p.id]);
        msg = `Выход на пенсию: теперь $${pens}/год без работы.`;
        this.beep('event');
        break;
      }
      case 'cling': {
        const age = ageOf(w, p);
        if (age < 1 || age > 5) { this.toast('Это для малышей (1–5 лет)'); return; }
        p.needs.mood = clamp(p.needs.mood + 5);
        p.rep.family = clamp(p.rep.family + 3);
        p.stats.stability = clamp(p.stats.stability + 2);
        msg = 'Мамины объятия: настроение +5, семья +3, стабильность +2.';
        break;
      }
      case 'sandbox': {
        const age = ageOf(w, p);
        if (age < 2 || age > 5) { this.toast('Песочница для детей 2–5 лет'); return; }
        p.needs.mood = clamp(p.needs.mood + 6);
        p.stats.beauty = clamp(p.stats.beauty + 1);
        p.needs.energy = clamp(p.needs.energy - 5);
        msg = 'Песочница и зелёный чай из трав: настроение +6, красота +1.';
        break;
      }
      case 'stories': {
        const age = ageOf(w, p);
        if (age < 2 || age > 5) { this.toast('Сказки слушают в 2–5 лет'); return; }
        p.stats.intelligence = clamp(p.stats.intelligence + 2);
        p.needs.mood = clamp(p.needs.mood + 3);
        msg = 'Сказки перед сном: интеллект +2, настроение +3.';
        break;
      }
      case 'rest':
        p.needs.energy = clamp(p.needs.energy + 45);
        p.needs.mood = clamp(p.needs.mood + 6);
        p.stats.health = clamp(p.stats.health + 2, 1, 100);
        msg = '😴 Выспался(ась): +45 энергии, +6 настроения, +2 здоровья.';
        break;
      case 'vax': {
        if (p.money < 800) { this.toast('Нужно $800'); return; }
        if (((w.flags[`vax_${p.id}`] as number) ?? -99999) >= w.year) { this.toast('Иммунитет ещё действует'); return; }
        p.money -= 800;
        w.flags[`vax_${p.id}`] = w.year + 5;
        msg = '💉 Вакцинация: полный иммунитет от эпидемий на5 лет.';
        break;
      }
      case 'cult_donate':
      case 'cult_ritual': {
        msg = cultAction(w, p, act === 'cult_donate' ? 'donate' : 'ritual');
        if (msg.startsWith('Нужно')) { this.toast(msg); return; }
        break;
      }
      case 'pet_walk': {
        msg = walkPet(w, this.rng, p);
        break;
      }
      case 'craft_simple':
      case 'craft_art':
      case 'craft_grand': {
        msg = craftArtifact(w, this.rng, p, act.slice(6) as 'simple' | 'art' | 'grand');
        break;
      }
      case 'biz_upgrade': {
        if (!p.biz) { this.toast('Нет дела для вложений'); return; }
        const res = upgradeBusiness(w, p);
        if (res.includes('Вложение')) w.flags[`act_${p.id}_biz_upgrade`] = w.year + 1;
        msg = res;
        break;
      }
      case 'call_work': {
        const dir = w.flags[`call_${p.id}`] as string | undefined;
        if (!dir || !CALLINGS[dir]) { this.toast('Сначала выбери призвание'); return; }
        const res = vocationWork(w, this.rng, p);
        if (!res.msg) { this.toast('Призвание не выбрано'); return; }
        msg = res.msg;
        break;
      }
      case 'train':
        p.stats.strength = clamp(p.stats.strength + this.rng.range(2, 6));
        p.stats.agility = clamp(p.stats.agility + this.rng.range(1, 4));
        p.stats.endurance = clamp(p.stats.endurance + this.rng.range(1, 4));
        p.needs.energy = clamp(p.needs.energy - 15);
        msg = 'Тренировка завершена: тело крепнет.';
        break;
      case 'study':
        p.stats.intelligence = clamp(p.stats.intelligence + this.rng.range(2, 6));
        p.stats.xp += 20;
        p.needs.energy = clamp(p.needs.energy - 10);
        msg = 'Самообразование: знания прибывают.';
        break;
      case 'caravan': {
        msg = runCaravan(w, this.rng, p);
        if (msg.startsWith('Нужно')) { this.toast(msg); return; }
        break;
      }
      case 'trade': {
        if (p.money < 500) { this.toast('Нужно $500'); return; }
        const region = w.regions.find((r) => r.id === p.location);
        p.money -= 500;
        p.needs.energy = clamp(p.needs.energy - 10);
        const tChance = 0.4 + (region?.wealth ?? 50) / 300 + p.stats.intelligence / 400;
        if (this.rng.chance(tChance)) {
          const profit = Math.round(500 * this.rng.range(2, 6) * ((region?.wealth ?? 50) / 70));
          p.money += profit;
          p.rep.people = clamp(p.rep.people + 2);
          msg = `Торговля удалась: +${fmtMoney(profit)}.`;
        } else {
          p.money += 150;
          p.needs.mood = clamp(p.needs.mood - 4);
          msg = 'Торговля: спрос упал, часть ставки потеряна.';
        }
        p.bio.push({ year: w.year, text: 'Торговал(а) на рынке.' });
        break;
      }
      case 'duel': {
        p.needs.energy = clamp(p.needs.energy - 15);
        const dChance = 0.35 + p.stats.strength / 250 + (p.traits.includes('brave') ? 0.06 : 0);
        if (this.rng.chance(dChance)) {
          const prize = Math.round(this.rng.range(1000, 3500));
          p.money += prize;
          p.rep.people = clamp(p.rep.people + 4);
          p.rep.criminal = clamp(p.rep.criminal + 2);
          p.stats.strength = clamp(p.stats.strength + 1);
          msg = `Поединка выиграна: +${fmtMoney(prize)} и уважение.`;
        } else {
          p.stats.health = clamp(p.stats.health - this.rng.range(5, 15), 1, 100);
          p.rep.people = clamp(p.rep.people - 2);
          p.needs.mood = clamp(p.needs.mood - 5);
          msg = 'Поединка проиграна: синяки и разбитая репутация.';
        }
        p.bio.push({ year: w.year, text: 'Участвовал(а) в поединке.' });
        break;
      }
      case 'hunt': {
        if (!['northwood', 'blackforest', 'forgotten'].includes(p.location)) {
          this.toast('Охота только в лесных регионах');
          return;
        }
        p.needs.energy = clamp(p.needs.energy - 15);
        const region = w.regions.find((r) => r.id === p.location);
        const hChance = 0.5 + p.stats.strength / 300 - (region?.danger ?? 30) / 300;
        if (this.rng.chance(hChance)) {
          const trophy = Math.round(this.rng.range(500, 2500));
          p.money += trophy;
          p.stats.strength = clamp(p.stats.strength + 1);
          p.rep.creatures = clamp(p.rep.creatures + 2);
          msg = `Охота удачна: трофей на ${fmtMoney(trophy)}.`;
        } else {
          p.stats.health = clamp(p.stats.health - this.rng.range(10, 25), 1, 100);
          msg = 'Тварь оказалась сильнее: ты ранен(а).';
        }
        p.bio.push({ year: w.year, text: `Охотился(ась) в ${region?.name ?? ''}.` });
        break;
      }
      case 'volunteer':
        if (p.money < 500) { this.toast('Нужно $500'); return; }
        p.money -= 500;
        p.rep.people = clamp(p.rep.people + 6);
        p.rep.family = clamp(p.rep.family + 2);
        p.needs.mood = clamp(p.needs.mood + 5);
        p.stats.xp += 15;
        msg = 'Волонтёрство: помог людям, душа легче.';
        p.bio.push({ year: w.year, text: 'Помогал(а) добровольно.' });
        break;
      case 'nightlife': {
        p.needs.energy = clamp(p.needs.energy - 15);
        p.needs.mood = clamp(p.needs.mood + 10);
        p.stats.beauty = clamp(p.stats.beauty + 1);
        if (p.race !== 'human' && p.race !== 'hybrid') {
          p.stats.suspicion = clamp(p.stats.suspicion + 4);
        }
        if (this.rng.chance(0.3)) {
          const cands = [...w.people.values()].filter((x) => x.died == null && x.id !== p.id && ageOf(w, x) >= 16 && ageOf(w, x) <= 65 && !x.spouseIds.includes(p.id));
          if (cands.length) {
            const other = this.rng.pick(cands);
            const { a: rel } = ensureRel(p, other, w.year);
            rel.affection = clamp(rel.affection + 10);
            rel.trust = clamp(rel.trust + 4);
            msg = `Ночная жизнь: познакомился(ась) с ${other.name} ${other.surname}.`;
          } else {
            msg = 'Ночная жизнь: весело, но в одиночестве.';
          }
        } else {
          msg = 'Ночная жизнь: музыка, танцы, отличное настроение.';
        }
        p.bio.push({ year: w.year, text: 'Провёл(ла) вечер на улицах.' });
        break;
      }
      case 'steal': {
        p.needs.energy = clamp(p.needs.energy - 10);
        const sChance = 0.4 + p.stats.agility / 250;
        if (this.rng.chance(sChance)) {
          const loot = Math.round(this.rng.range(800, 4000));
          p.money += loot;
          p.rep.criminal = clamp(p.rep.criminal + 5);
          msg = `Кража удалась: +${fmtMoney(loot)}.`;
        } else {
          p.stats.suspicion = clamp(p.stats.suspicion + 20);
          p.stats.reputation = clamp(p.stats.reputation - 3);
          p.stats.health = clamp(p.stats.health - this.rng.range(3, 10), 1, 100);
          msg = 'Тебя поймали на краже! Подозрение резко выросло.';
          this.beep('event');
        }
        p.bio.push({ year: w.year, text: 'Совершил(а) кражу.' });
        break;
      }
      case 'meditate':
        p.stats.selfControl = clamp(p.stats.selfControl + this.rng.range(2, 5));
        p.stats.stability = clamp(p.stats.stability + this.rng.range(2, 5));
        p.needs.mood = clamp(p.needs.mood + 5);
        msg = 'Медитация умиротворила разум.';
        break;
      case 'gamble': {
        const stake = Math.min(p.money, 2000);
        if (stake < 100) { this.toast('Мало денег'); return; }
        p.money -= stake;
        if (this.rng.chance(0.45)) {
          const win = stake * this.rng.range(2, 4);
          p.money += win;
          p.needs.mood = clamp(p.needs.mood + 10);
          msg = `Казино: выигрыш ${fmtMoney(win)}!`;
        } else {
          p.needs.mood = clamp(p.needs.mood - 8);
          msg = 'Казино забрало ставку.';
        }
        break;
      }
      case 'heal': {
        if (p.money < 1000) { this.toast('Нужно $1000'); return; }
        p.money -= 1000;
        if (p.illnesses.length) {
          const worst = [...p.illnesses].sort((a, b) => b.sev - a.sev)[0];
          const res = cureIllness(p, this.rng, 0.3);
          msg = res.cured
            ? `Лечебница вылечила: ${res.cured}! −$1000.`
            : 'Процедуры помогли частично: болезнь ослабла, но не ушла. −$1000.';
          void worst;
        } else {
          p.stats.health = clamp(p.stats.health + 30);
          msg = 'Лечебница: здоровье восстановлено.';
        }
        break;
      }
      case 'travel': {
        const hasVehicle = p.properties.some((id) => PROPERTY_BY_ID.get(id)?.kind === 'vehicle');
        const cost = hasVehicle ? 100 : 500;
        if (p.money < cost) { this.toast(`Нужно $${cost}`); return; }
        p.money -= cost;
        const dest = this.rng.pick(w.regions);
        p.location = dest.id;
        if (!p.visited.includes(dest.id)) p.visited.push(dest.id);
        const rname = dest.name;
        const arrival = travelArrival(w, this.rng, p, dest, hasVehicle);
        msg = `Путешествие${hasVehicle ? ' на своём транспорте' : ''}: ты теперь в ${rname}. ${arrival.join(' ')}`;
        p.needs.mood = clamp(p.needs.mood + (hasVehicle ? 9 : 6));
        break;
      }
      case 'walk': {
        const age = ageOf(w, p);
        if (age < 16) { this.toast('Прогулки — с 16 лет'); return; }
        const roll = this.rng.next();
        if (roll < 0.25) {
          const kin = new Set<number>([...p.parents, ...p.children, ...p.spouseIds, ...p.exIds]);
          for (const par of p.parents) for (const sib of (w.people.get(par)?.children ?? [])) kin.add(sib);
          const cand = [...w.people.values()].filter((o) =>
            o.id !== p.id && o.died == null && !kin.has(o.id) && o.spouseIds.length === 0 &&
            ageOf(w, o) >= 16 && Math.abs(o.born - p.born) <= 30 && orientationOk(p, o));
          if (cand.length) {
            const other = this.rng.pick(cand);
            addRel(p, other, w.year, { affection: 25, attraction: 35, trust: 10 });
            addRel(other, p, w.year, { affection: 20, attraction: 30, trust: 8 });
            msg = `🚶 На прогулке встретил(а) ${other.name} ${other.surname} — знакомство!`;
          } else {
            p.needs.mood = clamp(p.needs.mood + 5);
            msg = '🚶 Свежий воздух: настроение +5.';
          }
        } else if (roll < 0.45) {
          const find = this.rng.range(20, 200);
          p.money += find;
          msg = `🚶 Поднял(а) $${find} на прогулке.`;
        } else if (roll < 0.6) {
          const loss = Math.min(p.money, this.rng.range(50, 300));
          p.money -= loss;
          p.needs.mood = clamp(p.needs.mood - 4);
          msg = `🚶 Карманник: −$${loss}, настроение −4.`;
        } else {
          p.needs.mood = clamp(p.needs.mood + 5);
          msg = '🚶 Прогулка без происшествий: настроение +5.';
        }
        this.beep();
        break;
      }
      case 'legend': {
        if (p.money < 1000) { this.toast('Нужно $1000'); return; }
        const lg = w.legends.filter((x) => !x.used).pop() ?? w.legends[w.legends.length - 1];
        if (!lg) { this.toast('Легенд пока нет'); return; }
        p.money -= 1000;
        lg.used = true;
        const clarity = (100 - lg.distortion) / 100;
        const chance = 0.15 + clarity * 0.45 + p.stats.intelligence / 500;
        if (this.rng.chance(chance)) {
          const free = [...w.artifacts.values()].find((a) => a.ownerId == null);
          if (free) {
            free.ownerId = p.id;
            p.artifacts.push(free.id);
            free.region = lg.region;
            free.history.push({ year: w.year, text: `Найден по легенде «${lg.title}» (${p.name} ${p.surname}).` });
            p.rep.academic = clamp(p.rep.academic + 5);
            msg = `Легенда привела к артефакту «${free.name}»! Искажение было всего ${lg.distortion}%.`;
            this.beep('event');
          } else {
            p.money += 2500;
            msg = 'В указанном месте найдено старое кладбище монет: +$2500.';
          }
        } else {
          p.needs.mood = clamp(p.needs.mood - 4);
          msg = `Легенда оказалась искажена (${lg.distortion}%) — следы ушли в тупик.`;
        }
        p.bio.push({ year: w.year, text: `Экспедиция по легенде «${lg.title}».` });
        break;
      }
      case 'mission':
        if (p.factionId == null) { this.toast('Ты не в фракции'); return; }
        if (this.rng.chance(0.6)) {
          p.money += 3000;
          p.factionRank = clamp(p.factionRank + 1, 0, 4);
          p.stats.xp += 40;
          msg = 'Задание фракции выполнено: +$3000 и ранг.';
        } else {
          p.stats.reputation = clamp(p.stats.reputation - 4);
          msg = 'Задание провалено. Репутация пострадала.';
        }
        break;
      default:
        return;
    }
    w.flags[`act_${p.id}_${act}`] = w.year + 1;
    p.bio.push({ year: w.year, text: `Активность: ${act}.` });
    this.toast(msg);
    this.beep();
    this.renderGame();
  }

  // ── год ──
  private endYear(): void {
    const w = this.w!;
    const p = this.player()!;
    if (!p || p.died != null) return;
    this.beep('year');
    const money0 = p.money;
    const hp0 = p.stats.health;
    const res = yearTick(w);
    autosave(w);

    const np = this.player();
    if (!np || np.died != null || w.playerDead) {
      this.renderDeath();
      return;
    }

    // событие года
    const np2 = this.player();
    if (np2) {
      const fresh = checkUnlocks(w, np2);
      fresh.forEach((r) => {
        this.toast(`Открыта новая раса: ${RACES[r].name}!`);
        recordHistory(w, 'Тайна', `Открыта раса: ${RACES[r].name}`, 'Условие выполнено — новая природа доступна при создании.', [np2.id]);
      });
      const ach = checkAchievements(w, np2);
      ach.forEach((a) => this.toast(`Достижение: ${a}`));
    }

    // цели жизни: прогресс и награды
    if (np2) {
      const goalMsgs: string[] = [];
      updateGoals(w, np2, goalMsgs);
      goalMsgs.slice(0, 3).forEach((m) => this.toast(m));
    }

    const ev = res.playerEvent ?? this.pickEvent();
    const finish = (): void => {
      if (ev) this.showEvent(ev);
      else this.renderGame();
    };
    // обзор года: мировые события больше не теряются
    if (res.lines.length) {
      this.showYearReview(res.lines, money0, hp0, np, finish);
      return;
    }
    finish();
  }

  /** Модалка «Итоги года»: что случилось в мире и с тобой. */
  private showYearReview(lines: string[], money0: number, hp0: number, p: Person, next: () => void): void {
    const w = this.w!;
    const root = this.modal();
    const dMoney = p.money - money0;
    const dHp = p.stats.health - hp0;
    const seasons = ['Зима', 'Весна', 'Лето', 'Осень'];
    root.innerHTML = `
      <div class="modalcard event">
        <div class="phead"><div class="picon">📅</div>
          <div><b>Итоги ${w.year} года</b><span>${seasons[w.year % 4]} · ${esc(p.name)} ${esc(p.surname)}</span></div></div>
        <div class="kv"><span>Деньги</span><b>${dMoney >= 0 ? '+' : ''}${fmtMoney(dMoney)}</b></div>
        <div class="kv"><span>Здоровье</span><b>${dHp >= 0 ? '+' : ''}${Math.round(dHp)}</b></div>
        <div class="boxtitle">В мире</div>
        <div class="log">${lines.map((l) => `<div class="logline">${esc(l)}</div>`).join('')}</div>
        <div class="modal-opts">
          <button class="btn primary" data-review-next>Продолжить</button>
        </div>
      </div>`;
    root.querySelector('[data-review-next]')?.addEventListener('click', () => {
      this.closeModal();
      next();
    });
  }

  private pickEvent(): GameEvent | null {
    const w = this.w!;
    const p = this.player()!;
    const age = ageOf(w, p);
    const pool = PLAYER_EVENTS.filter((e) => {
      if (e.minAge != null && age < e.minAge) return false;
      if (e.maxAge != null && age > e.maxAge) return false;
      if (e.race && e.race !== p.race) return false;
      if (e.when && !e.when(w, p)) return false;
      return true;
    });
    if (!pool.length) return null;
    if (!this.rng.chance(0.55)) return null;
    return this.rng.pick(pool);
  }

  private showEvent(ev: GameEvent): void {
    const w = this.w!;
    const p = this.player()!;
    const text = ev.text(w, p);
    const root = this.modal();
    root.innerHTML = `
      <div class="modalcard event">
        <div class="phead"><div class="picon">${RACES[p.race].icon}</div>
          <div><b>${esc(ev.title ?? 'Событие')}</b><span>${esc(p.name)} ${esc(p.surname)} · ${ageOf(w, p)} лет</span></div></div>
        <p class="eventtext">${esc(text)}</p>
        <div class="modal-opts">
          ${ev.options.map((o, i) => ({ o, i }))
            .filter(({ o }) => !o.when || o.when(w, p))
            .map(({ o, i }) => {
              const gate = this.gateLabel(p, o.needs);
              const disabled = gate !== null;
              const firstOk = ev.options.findIndex((x, xi) => (!x.when || x.when(w, p)) && this.gateLabel(p, x.needs) === null) === i;
              return `<button class="btn ${firstOk ? 'primary' : ''}" data-opt="${i}" ${disabled ? 'disabled' : ''}>${esc(o.label)}<span class="hint">${disabled ? esc(gate) : esc(o.hint ?? '')}</span></button>`;
            }).join('')}
        </div>
      </div>`;
    root.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => {
      const i = parseInt((b as HTMLElement).dataset.opt!, 10);
      const lines = resolveEvent(w, this.rng, p, ev, i);
      this.beep('event');
      root.innerHTML = `
        <div class="modalcard event">
          <div class="phead"><div class="picon">✨</div><div><b>Последствие</b><span>${w.year} г.</span></div></div>
          ${lines.map((l) => `<p class="eventtext">${esc(l)}</p>`).join('')}
          <div class="modal-opts"><button class="btn primary big" data-close>Продолжить</button></div>
        </div>`;
      root.querySelector('[data-close]')?.addEventListener('click', () => {
        this.closeModal();
        autosave(w);
        if (w.playerDead || this.player()?.died != null) this.renderDeath();
        else this.renderGame();
      });
    }));
  }

  // ── смерть ──
  private renderDeath(): void {
    const w = this.w!;
    const p = this.player() ?? (w.playerId != null ? w.people.get(w.playerId) : null);
    this.screen = 'death';
    this.beep('death');
    w.flags['player_ever_died'] = true;
    const heirs = p ? p.children.map((id) => w.people.get(id)).filter((x): x is Person => !!x && x.died == null) : [];
    const ghost = p ? [...w.people.values()].find((x) => x.ghostOf === p.id && x.died == null) ?? null : null;
    const def = p ? RACES[p.race] : null;
    const age = p ? ageOf(w, p) : 0;
    const root = this.root;
    root.innerHTML = `
      <div class="death-screen">
        <div class="death-card">
          <div class="death-icon">${def?.icon ?? '☠️'}</div>
          <h2>${p ? `${esc(p.name)} ${esc(p.surname)}` : 'Путешествие окончено'}</h2>
          <div class="death-sub">${p ? `${def?.name ?? ''} · ${age} лет · ${p.deathCause ?? ''}` : ''}</div>
          <div class="death-stats">
            <div class="kv"><span>Год смерти</span><b>${w.year}</b></div>
            <div class="kv"><span>Достижений</span><b>${Object.keys(w.achievements).length}</b></div>
            <div class="kv"><span>Событий истории</span><b>${w.history.length}</b></div>
            <div class="kv"><span>Богатство</span><b>${p ? fmtMoney(p.money) : '—'}</b></div>
            ${p ? (() => { const sc = lifeScore(w, p); return `<div class="kv"><span>Оценка жизни</span><b>${sc.score}/100 — ${esc(sc.label)}</b></div>`; })() : ''}
          </div>
          ${p ? `<div class="boxtitle">Биография</div><div class="log deathlog">${p.bio.slice(-12).reverse().map((b) => `<div class="logline"><span>${b.year}</span>${esc(b.text)}</div>`).join('')}</div>` : ''}
          <div class="death-btns">
            ${heirs.length ? `<button class="mbtn primary" id="d-heir">Продолжить за ${esc(heirs[0].name)} ${esc(heirs[0].surname)} (${RACES[heirs[0].race].icon})</button>` : ''}
            ${ghost ? `<button class="mbtn" id="d-ghost">👻 Существовать как призрак</button>` : ''}
            ${p && (p.stats.level >= 15 || Object.keys(w.achievements).length >= 4) ? `<button class="mbtn" id="d-reborn">♻️ Переродиться (память прошлой жизни)</button>` : ''}
            <button class="mbtn" id="d-new-same">Новая жизнь в этом мире</button>
            <button class="mbtn" id="d-new">Совсем новый мир</button>
            <button class="mbtn" id="d-menu">В меню</button>
          </div>
        </div>
      </div>`;
    root.querySelector('#d-heir')?.addEventListener('click', () => {
      const heir = heirs[0];
      heir.isPlayer = true;
      if (p) p.isPlayer = false;
      w.playerId = heir.id;
      w.playerDead = false;
      w.flags['heir_year'] = w.year;
      recordHistory(w, 'Наследие', `${heir.name} ${heir.surname} продолжает род`, 'Новая глава династии.', [heir.id]);
      autosave(w);
      this.startWorld(w);
    });
    root.querySelector('#d-new')?.addEventListener('click', () => {
      this.sameWorld = false;
      this.renderMenu();
    });
    root.querySelector('#d-ghost')?.addEventListener('click', () => {
      if (!ghost || !p) return;
      ghost.isPlayer = true;
      w.playerId = ghost.id;
      w.playerDead = false;
      recordHistory(w, 'Тьма', `${ghost.name} ${ghost.surname} остался духом`, 'Дух отказался уходить из мира живых.', [ghost.id]);
      autosave(w);
      this.startWorld(w);
    });
    root.querySelector('#d-reborn')?.addEventListener('click', () => {
      if (!p) return;
      const rng = worldRng(w);
      const old = p;
      const baby = rebirth(w, rng, old);
      recordHistory(w, 'Перерождение', `${old.name} ${old.surname} переродился(ась)`, `Новая жизнь: ${baby.name} ${baby.surname}, память прошлого.`, [old.id, baby.id]);
      autosave(w);
      this.startWorld(w);
    });
    root.querySelector('#d-new-same')?.addEventListener('click', () => {
      this.sameWorld = true;
      this.renderCreate();
    });
    root.querySelector('#d-menu')?.addEventListener('click', () => this.renderMenu());
  }

  private checkPending(): void { /* события обрабатываются в endYear */ }
}

export function mountGame(root: HTMLElement): Game {
  return new Game(root);
}
