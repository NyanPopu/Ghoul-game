// ─── Интерфейс ─────────────────────────────────────────────────────────────
import { clamp, fmtMoney, fmtYear, hashStr, roman } from './core';
import { ERAS, SPECIES_MAP } from './data';
import { makeFamily, newWorld as buildWorld, randomSpecies, speciesOf } from './model';
import { achievements, careerTitle, createPlayer, familyOf, goalOf, goalProgress, heirsOf, player, playerYear, resolveEvent, availableActions, ACTIONS, type GameEvent } from './player';
import { deleteWorld, listWorlds, loadWorld, saveWorld, worldRng } from './save';
import { addRel, ageOf, eraOf, getRel, recordEvent, yearTick, prehistory, populationOf } from './sim';
import { sound } from './audio';
import type { Gender, Person, SpeciesId, World } from './types';

type Rng = ReturnType<typeof worldRng>;

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

const SPECIES_TINT: Record<string, string> = {
  human: '#e8b48c', vampire: '#d9c8c8', werewolf: '#c99a6b', witch: '#c9a8e8', banshee: '#bcd0e8', fae: '#b8e0c0', demon: '#e8a0a0', hybrid: '#d8b8d8',
};

export class UI {
  private root: HTMLElement;
  w: World | null = null;
  rng: Rng | null = null;
  private tab = 'life';
  private pending: GameEvent | null = null;
  private ap = 2;
  private eraFilter = '';
  private famFilter = '';
  private meFilter = false;

  constructor(root: HTMLElement) {
    this.root = root;
    document.addEventListener('pointerdown', () => sound.unlock(), { once: true });
    this.root.addEventListener('click', (e) => {
      const t = e.target as HTMLElement;
      if (t && t.closest && t.closest('button')) sound.play('click');
    });
    this.renderMenu();
  }

  // ── примитивы ────────────────────────────────────────────────────────────
  private set(html: string) {
    this.root.innerHTML = html;
  }

  private q<T extends HTMLElement = HTMLElement>(sel: string): T | null {
    return this.root.querySelector(sel) as T | null;
  }

  private on(sel: string, ev: string, fn: (e: Event) => void) {
    this.root.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, fn));
  }

  // ── главное меню ─────────────────────────────────────────────────────────
  renderMenu() {
    const worlds = listWorlds();
    this.set(`
      <div class="menu">
        <div class="menu-bg"></div>
        <div class="menu-card">
          <div class="logo"><span class="logo-mark">◈</span> БИТВА ЛЕГЕНД</div>
          <div class="logo-sub">СИМУЛЯТОР ЖИЗНИ · ДИНАСТИИ · СКРЫТЫЙ МИР</div>
          <p class="tagline">Одна жизнь. Один род. Тысяча лет истории.</p>
          <div class="menu-actions">
            <button class="btn primary big" id="btn-new">Новая жизнь</button>
            <button class="btn big" id="btn-load" ${worlds.length ? '' : 'disabled'}>Загрузить мир (${worlds.length})</button>
            <button class="btn big" id="btn-how">Как играть</button>
            <button class="btn big" id="btn-settings">Настройки</button>
          </div>
          <div class="menu-foot">Твой выбор меняет мир. Мир меняет твоих детей.</div>
        </div>
      </div>`);
    this.on('#btn-new', 'click', () => this.renderWorldCreate());
    this.on('#btn-load', 'click', () => this.renderWorldList());
    this.on('#btn-how', 'click', () => this.renderHow());
    this.on('#btn-settings', 'click', () => this.renderSettings());
  }

  // ── создание мира ────────────────────────────────────────────────────────
  private renderWorldCreate() {
    this.set(`
      <div class="page">
        <header class="page-head"><button class="btn ghost" id="back">← Меню</button><h1>Новый мир</h1></header>
        <div class="card">
          <label class="field">Название мира
            <input id="wname" maxlength="32" placeholder="Например: Эпоха Тумана" />
          </label>
          <label class="field">Зерно мира (число)
            <input id="wseed" type="number" value="${Math.floor(Math.random() * 99999)}" />
          </label>
          <label class="field">Глубина предыстории
            <select id="whistory">
              <option value="600">Короткая (600 лет)</option>
              <option value="1200" selected>Обычная (1200 лет)</option>
              <option value="1800">Глубокая (1800 лет)</option>
            </select>
          </label>
          <p class="hint">Мир проживает века до твоего рождения: рождаются династии, идут войны, складываются легенды. Ты входишь в уже живую историю.</p>
          <button class="btn primary big" id="create">Создать мир</button>
        </div>
      </div>`);
    this.on('#back', 'click', () => this.renderMenu());
    this.on('#create', 'click', () => {
      const name = (this.q<HTMLInputElement>('#wname')?.value || '').trim() || 'Безымянный мир';
      const seed = parseInt(this.q<HTMLInputElement>('#wseed')?.value || '1', 10) || 1;
      const years = parseInt(this.q<HTMLSelectElement>('#whistory')?.value || '1200', 10);
      this.set(`<div class="loading"><div class="spinner"></div><h2>Мир рождается…</h2><p class="muted">Династии, войны и легенды складываются прямо сейчас.</p></div>`);
      setTimeout(() => {
        const w = this.newWorld(name, seed, years);
        this.renderCharacterCreate(w);
      }, 50);
    });
  }

  private newWorld(name: string, seed: number, preYears: number): World {
    const w = buildWorld(seed, name);
    const rng = worldRng(w);
    prehistory(w, preYears, rng);
    // ставим текущий год на начало современной эпохи
    const target = ERAS[4].from + 120;
    if (w.year < target) {
      const skip = target - w.year;
      for (let i = 0; i < skip; i++) yearTick(w, rng);
    }
    this.rng = worldRng(w);
    return w;
  }

  // ── создание персонажа ───────────────────────────────────────────────────
  private renderCharacterCreate(w: World) {
    const sp = (Object.keys(SPECIES_TINT) as SpeciesId[]).filter((s) => s !== 'hybrid');
    this.set(`
      <div class="page">
        <header class="page-head"><button class="btn ghost" id="back">← Меню</button><h1>Кто ты?</h1><span class="muted">${esc(w.name)} · ${fmtYear(w.year)} · ${eraOf(w).name}</span></header>
        <div class="card">
          <div class="row">
            <label class="field">Имя<input id="pname" maxlength="16" value="Алекс" /></label>
            <label class="field">Фамилия<input id="psurname" maxlength="20" value="Мори" /></label>
            <label class="field">Пол
              <select id="pgender"><option value="m">Мужской</option><option value="f">Женский</option></select>
            </label>
          </div>
          <div class="field-label">Вид</div>
          <div class="chips" id="species">
            ${sp.map((s) => `<button class="chip" data-sp="${s}"><b>${SPECIES_MAP[s].name}</b><span>${SPECIES_MAP[s].desc}</span></button>`).join('')}
          </div>
          <div class="field-label">Происхождение</div>
          <div class="chips" id="origin">
            <button class="chip" data-or="poor"><b>Бедность</b><span>200 ₽, никаких связей</span></button>
            <button class="chip" data-or="middle"><b>Средний класс</b><span>2 500 ₽, обычная жизнь</span></button>
            <button class="chip" data-or="rich"><b>Богатая семья</b><span>22 000 ₽, связи и имя</span></button>
            <button class="chip" data-or="noble"><b>Древний род</b><span>90 000 ₽, титул и наследие</span></button>
          </div>
          <div class="field-label">Где родиться</div>
          <div class="chips" id="place">
            ${[...w.settlements.values()].filter((s) => s.population > 0).map((s) => `<button class="chip" data-pl="${s.id}"><b>${esc(s.name)}</b><span>${s.kind} · ${s.government}</span></button>`).join('')}
          </div>
          <div class="create-actions">
            <button class="btn" id="randomize">Случайно</button>
            <button class="btn primary big" id="start">Начать жизнь</button>
          </div>
          <p class="hint">Вид определяет продолжительность жизни, магию и слабости. Смешанные браки дают гибридов — их не примет ни одно общество.</p>
        </div>
      </div>`);
    const state = { species: 'human' as SpeciesId, origin: 'middle' as 'poor' | 'middle' | 'rich' | 'noble', place: 'karasu' };
    const mark = (sel: string, attr: string, val: string) => {
      this.root.querySelectorAll(sel).forEach((b) => b.classList.toggle('on', (b as HTMLElement).dataset[attr] === val));
    };
    mark('#species .chip', 'sp', state.species);
    mark('#origin .chip', 'or', state.origin);
    mark('#place .chip', 'pl', state.place);
    this.on('#species .chip', 'click', (e) => { state.species = (e.currentTarget as HTMLElement).dataset.sp as SpeciesId; mark('#species .chip', 'sp', state.species); });
    this.on('#origin .chip', 'click', (e) => { state.origin = (e.currentTarget as HTMLElement).dataset.or as typeof state.origin; mark('#origin .chip', 'or', state.origin); });
    this.on('#place .chip', 'click', (e) => { state.place = (e.currentTarget as HTMLElement).dataset.pl as string; mark('#place .chip', 'pl', state.place); });
    this.on('#randomize', 'click', () => {
      state.species = randomSpecies(this.rng!);
      if (state.species === 'hybrid') state.species = 'human';
      state.origin = (['poor', 'middle', 'rich', 'noble'] as const)[Math.floor(Math.random() * 4)];
      state.place = [...w.settlements.values()].filter((s) => s.population > 0)[Math.floor(Math.random() * 4)].id;
      const nm = ['Алекс', 'Рэн', 'Юки', 'Элен', 'Дамиан', 'Сакура', 'Омар', 'Нора', 'Люк', 'Мия'][Math.floor(Math.random() * 10)];
      (this.q<HTMLInputElement>('#pname') as HTMLInputElement).value = nm;
      mark('#species .chip', 'sp', state.species);
      mark('#origin .chip', 'or', state.origin);
      mark('#place .chip', 'pl', state.place);
    });
    this.on('#back', 'click', () => this.renderMenu());
    this.on('#start', 'click', () => {
      const name = (this.q<HTMLInputElement>('#pname')?.value || 'Алекс').trim();
      const surname = (this.q<HTMLInputElement>('#psurname')?.value || 'Мори').trim();
      const gender = (this.q<HTMLSelectElement>('#pgender')?.value || 'm') as Gender;
      const p = createPlayer(w, this.rng!, { name, surname, gender, species: state.species, origin: state.origin, settlement: state.place });
      const fam = makeFamily(w, this.rng!, p, state.origin === 'noble');
      fam.wealth = { poor: 200, middle: 2500, rich: 22000, noble: 90000 }[state.origin];
      fam.reputation = { poor: 5, middle: 15, rich: 35, noble: 55 }[state.origin];
      if (state.origin === 'noble') {
        fam.titles.push('Древний род');
        fam.estates.push('родовое поместье');
        fam.secrets.push('древний договор с демонами');
      }
      this.rng = worldRng(w);
      this.w = w;
      this.attach();
      this.renderGame();
    });
  }

  // ── список миров ─────────────────────────────────────────────────────────
  private renderWorldList() {
    const worlds = listWorlds();
    this.set(`
      <div class="page">
        <header class="page-head"><button class="btn ghost" id="back">← Меню</button><h1>Мои миры</h1></header>
        <div class="card">
          ${worlds.length ? worlds.map((x) => `
            <div class="world-row">
              <div><b>${esc(x.name)}</b><div class="muted">${esc(x.player)} · ${fmtYear(x.year)}</div></div>
              <div class="row-actions">
                <button class="btn" data-load="${x.id}">Играть</button>
                <button class="btn danger" data-del="${x.id}">Удалить</button>
              </div>
            </div>`).join('') : '<p class="hint">Пока нет сохранённых миров. Создай первую жизнь.</p>'}
          <button class="btn primary big" id="neww">Создать новый мир</button>
        </div>
      </div>`);
    this.on('#back', 'click', () => this.renderMenu());
    this.on('#neww', 'click', () => this.renderWorldCreate());
    this.on('[data-load]', 'click', (e) => {
      const id = (e.currentTarget as HTMLElement).dataset.load!;
      const w = loadWorld(id);
      if (!w) return;
      this.w = w;
      this.rng = worldRng(w);
      this.tab = 'life';
      this.attach();
      this.renderGame();
    });
    this.on('[data-del]', 'click', (e) => {
      deleteWorld((e.currentTarget as HTMLElement).dataset.del!);
      this.renderWorldList();
    });
  }

  // ── как играть / настройки ───────────────────────────────────────────────
  private renderHow() {
    this.set(`
      <div class="page">
        <header class="page-head"><button class="btn ghost" id="back">← Меню</button><h1>Как играть</h1></header>
        <div class="card prose">
          <h3>Одна жизнь — много поколений</h3>
          <p>Ты проживаешь жизнь одного персонажа. Каждый год — решения: учёба, работа, любовь, семья, организации, тайны. Потом годы идут, мир меняется, и однажды ты умираешь.</p>
          <p>После смерти можно продолжить как наследника — и прожить уже его жизнь. Династия копит имущество, титулы, артефакты, союзников и врагов.</p>
          <h3>Мир живёт без тебя</h3>
          <p>Пока ты решаешь свои дела, NPC рождаются, учатся, женятся, воюют, создают организации и государства. Всё это попадает в архив истории. Через века реальные события превращаются в легенды — иногда искажённые.</p>
          <h3>Два мира</h3>
          <p>Есть обычный город и скрытые поселения сверхъестественных. Репутация у людей и у существ считается отдельно: можно быть героем для одних и чудовищем для других.</p>
          <h3>Советы</h3>
          <ul>
            <li>Каждый год у тебя 2 действия. «Завершить год» переводит время.</li>
            <li>События требуют выбора — последствия необратимы.</li>
            <li>Дети наследуют вид, способности и имущество. Смешанные виды дают гибридов.</li>
            <li>Организации дают власть, деньги и врагов. Династия — долгую память.</li>
            <li>Артефакты передаются по наследству, теряются и находятся. Их можно использовать, покупать и продавать — но у многих есть проклятия.</li>
            <li>У героя есть цель жизни, связанная с амбицией. Достигни её — и род станет сильнее.</li>
            <li>Политика: набери влияние, баллотируйся на пост лидера поселения и проводи реформы.</li>
            <li>Клик по любому персонажу в древе открывает его полную карточку.</li>
          </ul>
          <button class="btn primary big" id="back2">Понятно</button>
        </div>
      </div>`);
    this.on('#back', 'click', () => this.renderMenu());
    this.on('#back2', 'click', () => this.renderMenu());
  }

  private renderSettings() {
    this.set(`
      <div class="page">
        <header class="page-head"><button class="btn ghost" id="back">← Меню</button><h1>Настройки</h1></header>
        <div class="card">
          <label class="field">Размер шрифта
            <select id="fs"><option>Обычный</option><option>Крупный</option></select>
          </label>
          <label class="field">Анимации
            <select id="anim"><option>Включены</option><option>Выключены</option></select>
          </label>
          <button class="btn primary" id="back2">Готово</button>
        </div>
      </div>`);
    this.on('#back', 'click', () => this.renderMenu());
    this.on('#back2', 'click', () => this.renderMenu());
    const fs = this.q<HTMLSelectElement>('#fs');
    const anim = this.q<HTMLSelectElement>('#anim');
    const savedFs = localStorage.getItem('bl_fs') || 'Обычный';
    const savedAnim = localStorage.getItem('bl_anim') || 'Включены';
    if (fs) { fs.value = savedFs; fs.addEventListener('change', () => { localStorage.setItem('bl_fs', fs.value); document.body.style.fontSize = fs.value === 'Крупный' ? '16px' : '14px'; }); }
    if (anim) { anim.value = savedAnim; anim.addEventListener('change', () => { localStorage.setItem('bl_anim', anim.value); document.body.classList.toggle('noanim', anim.value === 'Выключены'); }); }
    document.body.style.fontSize = savedFs === 'Крупный' ? '16px' : '14px';
    document.body.classList.toggle('noanim', savedAnim === 'Выключены');
  }

  // ── игровой экран ────────────────────────────────────────────────────────
  private attach() {
    // очистка старых обработчиков не нужна: innerHTML пересоздаётся
  }

  private renderGame() {
    const w = this.w!;
    const p = player(w)!;
    const age = ageOf(w, p);
    const tabs = [
      ['life', 'Жизнь'], ['family', 'Семья'], ['rel', 'Отношения'], ['dynasty', 'Династия'],
      ['orgs', 'Организации'], ['artifacts', 'Артефакты'], ['history', 'История'], ['world', 'Мир'],
    ];
    this.set(`
      <div class="game">
        <header class="topbar">
          <div class="brand">◈ <b>БИТВА ЛЕГЕНД</b></div>
          <div class="topinfo">
            <span class="pill">${esc(w.name)}</span>
            <span class="pill">${fmtYear(w.year)} · ${eraOf(w).name}</span>
            <span class="pill">Возраст ${age}</span>
            <span class="pill money">${fmtMoney(p.money)}</span>
          </div>
          <div class="topbtns">
            <button class="btn ghost" id="mute" title="Звук">${sound.enabled ? '🔊' : '🔇'}</button>
            <button class="btn ghost" id="save">Сохранить</button>
            <button class="btn ghost" id="tomenu">Меню</button>
          </div>
        </header>
        <nav class="tabs">
          ${tabs.map(([id, label]) => `<button class="tab ${this.tab === id ? 'on' : ''}" data-tab="${id}">${label}</button>`).join('')}
        </nav>
        <main class="content">
          <aside class="sidebar">${this.renderSidebar(p)}</aside>
          <section class="stage">${this.renderTab(p)}</section>
        </main>
      </div>
      <div class="modal-root" id="modal-root"></div>`);
    this.on('[data-tab]', 'click', (e) => { this.tab = (e.currentTarget as HTMLElement).dataset.tab!; this.renderGame(); });
    this.on('#save', 'click', () => { saveWorld(w); this.toast('Мир сохранён'); });
    this.on('#mute', 'click', () => { sound.toggle(); this.renderGame(); });
    this.on('#tomenu', 'click', () => { saveWorld(w); this.renderMenu(); });
    this.on('[data-act]', 'click', (e) => this.doAction((e.currentTarget as HTMLElement).dataset.act!));
    this.on('#endyear', 'click', () => this.endYear());
    const ef = this.q<HTMLSelectElement>('#erafilter');
    if (ef) ef.addEventListener('change', () => { this.eraFilter = ef.value; this.renderGame(); });
    const mf = this.q<HTMLInputElement>('#mefilter');
    if (mf) mf.addEventListener('change', () => { this.meFilter = mf.checked; this.renderGame(); });
    const ff = this.q<HTMLSelectElement>('#famfilter');
    if (ff) ff.addEventListener('change', () => { this.famFilter = ff.value; this.renderGame(); });
    this.on('#open-event', 'click', () => this.openPending());
    this.on('[data-heir]', 'click', () => this.continueHeir());
    this.on('[data-talk]', 'click', (e) => {
      e.stopPropagation();
      this.talkTo(parseInt((e.currentTarget as HTMLElement).dataset.talk!, 10));
    });
    this.on('[data-person]', 'click', (e) => {
      const id = parseInt((e.currentTarget as HTMLElement).dataset.person!, 10);
      this.showPerson(id);
    });
    this.on('#newlife', 'click', () => this.renderWorldCreate());
    this.bindKeys();
    if (this.tab === 'world') this.drawMap(player(w)!);
    const logEl = this.q('.log');
    if (logEl) logEl.scrollTop = logEl.scrollHeight;
    if (this.pending) this.openPending();
  }

  private renderSidebar(p: Person) {
    const w = this.w!;
    const sp = speciesOf(p.species);
    const bars: [string, number, string][] = [
      ['Здоровье', p.stats.health, 'hp'],
      ['Счастье', p.stats.happiness, 'mood'],
      ['Рассудок', p.stats.sanity, 'sanity'],
      ['Интеллект', p.stats.intelligence, 'int'],
      ['Харизма', p.stats.charisma, 'chr'],
      ['Внешность', p.stats.looks, 'look'],
      ['Магия', p.stats.magic, 'mag'],
    ];
    const fam = familyOf(w, p);
    return `
      <div class="charcard">
        ${this.avatarHtml(p, 96)}
        <div class="charname">${esc(p.name)}<br/>${esc(p.surname)}</div>
        <div class="charkind">${sp.name}${p.hybridOf ? ` (${SPECIES_MAP[p.hybridOf[0]].name} × ${SPECIES_MAP[p.hybridOf[1]].name})` : ''}</div>
        <div class="chartemper">${p.temperament} · ${p.gender === 'm' ? 'муж.' : 'жен.'}</div>
        <div class="chardesc">${sp.desc}</div>
        ${fam ? `<div class="charfam">Род: <b>${esc(fam.name)}</b> · влияние ${Math.round(fam.influence)}</div>` : ''}
      </div>
      <div class="bars">
        ${bars.map(([label, v, cls]) => `<div class="bar-row"><span>${label}</span><div class="bar"><i class="${cls}" style="width:${clamp(v, 0, 100)}%"></i></div><b>${Math.round(v)}</b></div>`).join('')}
      </div>
      ${this.goalHtml(p)}
      <div class="repbox">
        <div class="boxtitle">Репутация</div>
        ${this.repRow('Известность', p.rep.public)}
        ${this.repRow('Среди людей', p.rep.human)}
        ${this.repRow('Среди существ', p.rep.supernatural)}
        ${this.repRow('Политика', p.rep.political)}
        ${this.repRow('Семья', p.rep.family)}
        ${this.repRow('Криминал', p.rep.criminal)}
        ${this.repRow('Наука', p.rep.academic)}
      </div>
      <div class="traits">
        <div class="boxtitle">Характер</div>
        <div class="tags">${p.traits.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}${p.gifts.map((g) => `<span class="tag gift">✦ ${esc(g)}</span>`).join('')}</div>
        ${p.gifts.length ? `<div class="tags">${p.gifts.map((g) => `<span class="tag gift">✦ ${esc(g)}</span>`).join('')}</div>` : ''}
        <div class="tags">${p.values.map((t) => `<span class="tag alt">${esc(t)}</span>`).join('')}</div>
        <div class="mini">Боится: ${p.fears.map(esc).join(', ')}</div>
        <div class="mini">Хочет: ${p.desires.map(esc).join(', ')}</div>
        <div class="mini">Амбиция: ${esc(p.ambition)}</div>
      </div>`;
  }

  private goalHtml(p: Person) {
    const w = this.w!;
    const g = goalOf(p);
    const pr = Math.round(goalProgress(w, p) * 100);
    const done = !!w.flags[`goal_${p.id}`];
    return `<div class="goalbox ${done ? 'done' : ''}">
      <div class="boxtitle">Цель жизни</div>
      <b>${esc(g.title)}</b>
      <span>${esc(g.desc)}</span>
      <div class="mini-bar big"><i style="width:${pr}%"></i></div>
      <div class="mini">${done ? 'Достигнута' : `Прогресс: ${pr}%`}</div>
    </div>`;
  }

  private repRow(label: string, v: number) {
    return `<div class="rep-row"><span>${label}</span><div class="mini-bar"><i style="width:${clamp(v, 0, 100)}%"></i></div><b>${Math.round(v)}</b></div>`;
  }

  private renderTab(p: Person) {
    switch (this.tab) {
      case 'family': return this.tabFamily(p);
      case 'rel': return this.tabRelations(p);
      case 'dynasty': return this.tabDynasty(p);
      case 'orgs': return this.tabOrgs(p);
      case 'artifacts': return this.tabArtifacts(p);
      case 'history': return this.tabHistory();
      case 'world': return this.tabWorld(p);
      default: return this.tabLife(p);
    }
  }

  // ── жизнь ────────────────────────────────────────────────────────────────
  private tabLife(p: Person) {
    const w = this.w!;
    const acts = availableActions(w, p);
    const log = w.log.slice(-120).map((l) => {
      const i = l.indexOf('|');
      return `<div class="logline"><span class="logyear">${esc(l.slice(0, i))}</span>${esc(l.slice(i + 1))}</div>`;
    }).join('');
    return `
      <div class="life">
        <div class="logbox">${this.caseHtml()}
          <div class="boxtitle">Летопись жизни</div><div class="log">${log || '<div class="muted">История только начинается…</div>'}</div>
          <div class="boxtitle" style="margin-top:12px">В мире</div>
          <div class="worldnews">${w.history.slice(-3).reverse().map((e) => `<div class="newsrow"><span>${fmtYear(e.year)}</span>${esc(e.title)}</div>`).join('') || '<div class="mini">Мир пока тих.</div>'}</div>
        </div>
        <div class="actions">
          <div class="boxtitle">Действия <span class="ap">Очки: ${this.ap}</span></div>
          ${w.year - p.born <= 8 && !w.flags['tutorial_done'] ? `<div class="tutorial">Выбери действия (2 очка в год) и нажми «Завершить год». Каждый год — новые события.</div>` : ''}
          <div class="yearrow">
            <button class="btn primary big" id="endyear">Завершить год →</button>
            ${this.pending ? '<button class="btn warn" id="open-event">⚠ Событие!</button>' : ''}
          </div>
          ${this.actionGroups(acts)}
        </div>
      </div>`;
  }

  private caseHtml() {
    const w = this.w!;
    const c = w.cases.find((x) => !x.solved);
    if (!c) return '';
    const solvedCount = w.cases.filter((x) => x.solved).length;
    return `<div class="casebox">
      <div class="boxtitle">Открытое дело <span class="muted">раскрыто: ${solvedCount}</span></div>
      <b>${esc(c.title)}</b>
      <span>${esc(c.desc)}</span>
      <div class="clues">${c.clues.map((cl, i) => `<div class="clue ${i < c.found ? 'found' : ''}">${i < c.found ? '✓' : '•'} ${i < c.found ? esc(cl) : 'улика не найдена'}</div>`).join('')}</div>
      <div class="mini">Награда: ${c.reward} ₽ · заведено в ${fmtYear(c.year)}</div>
    </div>`;
  }

  private actionGroups(acts: typeof ACTIONS) {
    const groups: [string, string[]][] = [
      ['Учёба и работа', ['study', 'read', 'work', 'enrollAcademy', 'invest', 'business']],
      ['Люди и семья', ['social', 'play', 'date', 'confess', 'marry', 'child', 'adopt', 'divorce', 'reconcile', 'arrangeMarriage', 'parent', 'educateChild', 'giveArtifact', 'help']],
      ['Власть и тайны', ['joinOrg', 'rankUp', 'foundOrg', 'investigate', 'crime', 'moveHidden', 'runForLeader', 'reform']],
      ['Имущество и торговля', ['buyEstate', 'useArtifact', 'sellArtifact', 'buyArtifact', 'donateArtifact', 'followLegend', 'foundColony', 'readSpellbook', 'tradeRoute', 'startCase', 'investigateCase', 'bankDeposit', 'bankWithdraw', 'writeWill', 'familyArchive']],
      ['Тело и дух', ['sport', 'rest', 'magic', 'travel']],
    ];
    return groups
      .map(([name, ids]) => {
        const list = acts.filter((a) => ids.includes(a.id));
        if (!list.length) return '';
        return `<details class="agroup" open><summary class="agroup-title">${name} <span class="muted">${list.length}</span></summary><div class="actiongrid">
          ${list.map((a) => `<button class="action" data-act="${a.id}" ${this.ap < a.cost ? 'disabled' : ''}><b>${a.label}</b><span>${a.hint}</span><em>${a.cost} очк.</em></button>`).join('')}
        </div></details>`;
      })
      .join('');
  }

  // ── семья ────────────────────────────────────────────────────────────────
  private tabFamily(p: Person) {
    const w = this.w!;
    const fam = familyOf(w, p);
    const members = fam ? fam.members.map((id) => w.people.get(id)).filter((x): x is Person => !!x) : [];
    const tree = this.treeHtml(p, 0, new Set());
    return `
      <div class="twocol">
        <div class="card">
          <div class="boxtitle">Генеалогическое древо</div>
          <div class="tree">${tree}</div>
        </div>
        <div class="card">
          <div class="boxtitle">Род ${fam ? esc(fam.name) : '—'}</div>
          ${fam ? `
            <div class="crest" style="--crest:${fam.crest.split('|')[0]}">${this.crestIcon(fam.crest.split('|')[1])}</div>
            <div class="motto">«${esc(fam.motto)}»</div>
            <div class="kv"><span>Основан</span><b>${fmtYear(fam.founded)}</b></div>
            <div class="kv"><span>Влияние</span><b>${Math.round(fam.influence)}</b></div>
            <div class="kv"><span>Репутация</span><b>${Math.round(fam.reputation)}</b></div>
            <div class="kv"><span>Богатство</span><b>${fmtMoney(fam.wealth)}</b></div>
            <div class="kv"><span>Титулы</span><b>${fam.titles.map(esc).join(', ') || '—'}</b></div>
            <div class="kv"><span>Поместья</span><b>${fam.estates.map(esc).join(', ') || '—'}</b></div>
            <div class="kv"><span>Союзники</span><b>${fam.allies.map((id) => esc(w.families.get(id)?.name || '—')).join(', ') || '—'}</b></div>
            <div class="kv"><span>Враги</span><b>${fam.enemies.map((id) => esc(w.families.get(id)?.name || '—')).join(', ') || '—'}</b></div>
            <div class="mini">Секреты: ${fam.secrets.map(esc).join('; ') || '—'}</div>
            ${fam.allies.length || fam.enemies.length ? `<div class="mini">Союзники и враги рода влияют на его судьбу.</div>` : ''}
            <div class="boxtitle" style="margin-top:12px">Члены рода (${members.filter((m) => m.alive).length} живых)</div>
            <div class="memberlist">${members.map((m) => this.personRow(m)).join('')}</div>
            <div class="boxtitle" style="margin-top:12px">Хроника рода</div>
            ${w.history.filter((e) => e.families.includes(fam.id)).slice(-10).reverse().map((e) => `<div class="mini">${fmtYear(e.year)} · ${esc(e.title)}</div>`).join('') || '<div class="mini">Пока пусто.</div>'}
          ` : '<p class="hint">Твой род ещё не основан. Он появится, когда у тебя будут дети или титул.</p>'}
        </div>
      </div>`;
  }

  private treeHtml(p: Person, depth: number, seen: Set<number>): string {
    if (depth > 3 || seen.has(p.id)) return '';
    seen.add(p.id);
    const w = this.w!;
    const anc = [p.mother, p.father].filter((x): x is number => x != null).map((id) => w.people.get(id)).filter((x): x is Person => !!x);
    const kids = p.children.map((id) => w.people.get(id)).filter((x): x is Person => !!x);
    const spouse = p.rels.find((r) => r.type === 'spouse');
    const sp = spouse ? w.people.get(spouse.with) : null;
    const self = `<div class="treenode ${p.alive ? '' : 'dead'}" data-person="${p.id}">${this.avatarHtml(p, 34)}<div><b>${esc(p.name)} ${esc(p.surname)}</b><span>${speciesOf(p.species).name} · ${p.alive ? `${ageOf(w, p)} лет` : `умер в ${p.died}`}</span>${sp ? `<span class="spouse">⚭ ${esc(sp.name)} ${esc(sp.surname)}</span>` : ''}</div></div>`;
    return `<div class="treebranch">
      ${anc.length ? `<div class="treeanc">${anc.map((a) => this.treeHtml(a, depth + 1, seen)).join('')}</div>` : ''}
      ${self}
      ${kids.length ? `<div class="treedes">${kids.map((k) => this.treeHtml(k, depth + 1, seen)).join('')}</div>` : ''}
    </div>`;
  }

  private personRow(p: Person) {
    const w = this.w!;
    return `<div class="personrow" data-person="${p.id}">${this.avatarHtml(p, 30)}<div><b>${esc(p.name)} ${esc(p.surname)}</b><span>${speciesOf(p.species).name} · ${p.alive ? `${ageOf(w, p)} лет` : `умер в ${p.died}`} · ${p.job || 'без Profession'}</span></div></div>`;
  }

  // ── отношения ────────────────────────────────────────────────────────────
  private tabRelations(p: Person) {
    const w = this.w!;
    const rows = p.rels
      .map((r) => ({ r, o: w.people.get(r.with) }))
      .filter((x) => !!x.o)
      .sort((a, b) => b.r.sympathy + b.r.romance - (a.r.sympathy + a.r.romance));
    return `<div class="card"><div class="boxtitle">Отношения</div>
      ${rows.length ? rows.map(({ r, o }) => `
        <div class="relrow">
          ${this.avatarHtml(o!, 34)}
          <div class="relmain" data-person="${o!.id}"><b>${esc(o!.name)} ${esc(o!.surname)}</b><span>${this.relLabel(r.type)} · ${o!.alive ? `${ageOf(w, o!)} лет` : 'мёртв'}</span></div>
          <div class="relbars">
            <div class="mini-bar"><i class="symp" style="width:${clamp((r.sympathy + 100) / 2, 0, 100)}%"></i></div>
            <div class="mini-bar"><i class="trust" style="width:${r.trust}%"></i></div>
            <div class="mini-bar"><i class="rom" style="width:${r.romance}%"></i></div>
          </div>
          <div class="mini">симп. ${Math.round(r.sympathy)} · дов. ${Math.round(r.trust)} · ром. ${Math.round(r.romance)}</div>
          <button class="btn small" data-talk="${o!.id}">Поговорить</button>
        </div>`).join('') : '<p class="hint">Пока никого. Общайся и ходи на свидания.</p>'}
    </div>`;
  }

  private relLabel(t: string) {
    return ({ friend: 'Друг', rival: 'Соперник', enemy: 'Враг', lover: 'Возлюбленный', spouse: 'Супруг', ex: 'Бывший', parent: 'Родитель', child: 'Ребёнок', sibling: 'Брат/сестра', relative: 'Родственник' } as Record<string, string>)[t] || t;
  }

  // ── династия ─────────────────────────────────────────────────────────────
  private tabDynasty(p: Person) {
    const w = this.w!;
    const mine = familyOf(w, p);
    const fams = [...w.families.values()]
      .sort((a, b) => b.influence - a.influence)
      .filter((f, i) => i < 18 || f.id === mine?.id);
    return `<div class="card"><div class="boxtitle">Династии мира <span class="muted">топ-18 · всего ${w.families.size}</span></div>
      ${fams.map((f) => `
        <div class="dynrow">
          <div class="crest small" style="--crest:${f.crest.split('|')[0]}">${this.crestIcon(f.crest.split('|')[1])}</div>
          <div class="dynmain"><b>${esc(f.name)}</b><span>«${esc(f.motto)}» · основан ${fmtYear(f.founded)}</span></div>
          <div class="dynstats">
            <span>Влияние ${Math.round(f.influence)}</span>
            <span>Реп. ${Math.round(f.reputation)}</span>
            <span>${fmtMoney(f.wealth)}</span>
            <span>${f.titles.map(esc).join(', ') || 'без титула'}</span>
          </div>
        </div>`).join('')}
    </div>`;
  }

  // ── организации ──────────────────────────────────────────────────────────
  private tabOrgs(p: Person) {
    const w = this.w!;
    const orgs = [...w.orgs.values()].sort((a, b) => b.power - a.power);
    return `<div class="card"><div class="boxtitle">Организации</div>
      ${orgs.map((o) => {
        const my = o.members.find((m) => m.person === p.id);
        const leader = o.leader != null ? w.people.get(o.leader) : null;
        return `<div class="orgrow">
          <div class="orgmain"><b>${esc(o.name)}</b><span>${esc(o.type)} · ${esc(o.territory)}</span>
          <em>${esc(o.ideology)}</em></div>
          <div class="orgstats">
            <span>Сила ${Math.round(o.power)}</span>
            <span>Казна ${fmtMoney(o.treasury)}</span>
            <span>Членов ${o.members.length}</span>
            <span>Лидер: ${leader ? esc(leader.name) : '—'}</span>
            ${o.allies.length ? `<span>Союзники: ${o.allies.map((id) => esc(w.orgs.get(id)?.name || '—')).join(', ')}</span>` : ''}
            ${o.enemies.length ? `<span>Враги: ${o.enemies.map((id) => esc(w.orgs.get(id)?.name || '—')).join(', ')}</span>` : ''}
            ${my ? `<span class="you">Ты: ранг ${my.rank + 1}/6</span>` : ''}
          </div>
        </div>`;
      }).join('')}
      <p class="hint">Вступить в организацию можно в разделе «Жизнь» → «Вступить в организацию». Повышение даёт власть и деньги, но и врагов.</p>
    </div>`;
  }

  // ── артефакты ────────────────────────────────────────────────────────────
  private tabArtifacts(p: Person) {
    const w = this.w!;
    const mine = p.artifacts.map((id) => w.artifacts.get(id)).filter((x): x is NonNullable<typeof x> => !!x);
    const all = [...w.artifacts.values()].sort((a, b) => b.year - a.year).slice(0, 40);
    return `<div class="twocol">
      <div class="card"><div class="boxtitle">Твоя коллекция</div>
        ${mine.length ? mine.map((a) => this.artifactHtml(a, p)).join('') : '<p class="hint">Артефактов нет. Ищи их в расследованиях или получай по наследству.</p>'}
      </div>
      <div class="card"><div class="boxtitle">Известные артефакты мира</div>
        <div class="artlist">${all.map((a) => this.artifactHtml(a, p, true)).join('')}</div>
      </div>
    </div>`;
  }

  private artifactHtml(a: any, p: Person, short = false) {
    const w = this.w!;
    const owner = a.owner != null ? w.people.get(a.owner) : null;
    return `<div class="artrow">
      <div class="artrarity ${a.rarity}">${a.rarity}</div>
      <div class="artmain"><b>${esc(a.name)}</b><span>${a.kind} · ${esc(a.origin)} · ${fmtYear(a.year)}</span>
      <em>${esc(a.effect)}</em>${a.curse ? `<div class="curse">⚠ ${esc(a.curse)}</div>` : ''}
      ${short ? '' : `<div class="mini">${owner ? `Владелец: ${esc(owner.name)} ${esc(owner.surname)}` : 'Владелец: неизвестен'}</div>`}
      </div>
    </div>`;
  }

  // ── история ──────────────────────────────────────────────────────────────
  private tabHistory() {
    const w = this.w!;
    let filtered = this.eraFilter ? w.history.filter((e) => e.era === this.eraFilter) : w.history;
    if (this.famFilter) filtered = filtered.filter((e) => e.families.includes(parseInt(this.famFilter, 10)));
    if (this.meFilter) filtered = filtered.filter((e) => e.people.includes(w.playerId!));
    const events = filtered.slice().reverse().slice(0, 160);
    return `<div class="twocol">
      <div class="card"><div class="boxtitle">Летопись мира <span class="muted">(${w.history.length} записей)</span></div>
        <div class="row" style="margin-bottom:10px"><select id="erafilter" class="field" style="margin:0">
          <option value="">Все эпохи</option>
          ${ERAS.map((e) => `<option ${this.eraFilter === e.name ? 'selected' : ''}>${e.name}</option>`).join('')}
        </select>
        <label class="field" style="margin:0;flex-direction:row;align-items:center;gap:6px">
          <input type="checkbox" id="mefilter" ${this.meFilter ? 'checked' : ''} /> только обо мне
        </label>
        <select id="famfilter" class="field" style="margin:0">
          <option value="">Все рода</option>
          ${[...w.families.values()].sort((a, b) => b.influence - a.influence).slice(0, 20).map((f) => `<option value="${f.id}" ${this.famFilter === String(f.id) ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}
        </select></div>
        <div class="histlist">${events.map((e) => `
          <div class="histrow imp-${Math.min(9, e.importance)}">
            <span class="histyear">${fmtYear(e.year)}</span>
            <div><b>${esc(e.title)}</b><span>${esc(e.text)}</span></div>
            <em>${esc(e.era)}</em>
          </div>`).join('')}</div>
      </div>
      <div class="card"><div class="boxtitle">Легенды</div>
        ${w.legends.slice().reverse().slice(0, 40).map((l) => `
          <div class="legendrow"><b>${esc(l.title)}</b><span>${esc(l.text)}</span>
          <div class="mini">${fmtYear(l.year)} · искажение ${l.distortion}% · ${esc(l.region)}${l.distortion > 50 ? ' · в пересказах уже не узнать правду' : l.distortion > 25 ? ' · детали постепенно меняются' : ''}</div></div>`).join('') || '<p class="hint">Легенды ещё не сложились.</p>'}
        <div class="boxtitle" style="margin-top:14px">Легендарные личности</div>
        <div class="legends-people">
          ${[...w.people.values()]
            .filter((x) => x.rep.public >= 50 || (x.died == null && w.year - x.born > 150))
            .sort((a, b) => b.rep.public - a.rep.public)
            .slice(0, 12)
            .map((x) => `<div class="mini" data-person="${x.id}" style="cursor:pointer">${esc(x.name)} ${esc(x.surname)} — ${speciesOf(x.species).name}, ${x.alive ? `${ageOf(w, x)} лет` : `умер в ${x.died}`}, известность ${Math.round(x.rep.public)}</div>`)
            .join('') || '<div class="mini">Пока никого.</div>'}
        </div>
        <div class="boxtitle" style="margin-top:14px">Статистика</div>
        <div class="kv"><span>Население</span><b>${populationOf(w)}</b></div>
        <div class="kv"><span>Рождений</span><b>${w.stats.births}</b></div>
        <div class="kv"><span>Смертей</span><b>${w.stats.deaths}</b></div>
        <div class="kv"><span>Войн</span><b>${w.stats.wars}</b></div>
        <div class="kv"><span>Легенд</span><b>${w.stats.legends}</b></div>
        <div class="kv"><span>Колоний</span><b>${w.colony}</b></div>
      </div>
    </div>`;
  }

  // ── мир ──────────────────────────────────────────────────────────────────
  private tabWorld(p: Person) {
    const w = this.w!;
    const towns = [...w.settlements.values()].sort((a, b) => b.population - a.population);
    return `<div class="card"><div class="boxtitle">Карта мира <span class="muted">клик по городу — подробности</span></div>
      <canvas id="worldmap" width="920" height="420" class="worldmap"></canvas>
      <div id="mapdetail" class="mapdetail">${this.mapDetail(p.location)}</div>
      <div class="boxtitle" style="margin-top:14px">Города и поселения</div>
      <div class="towns">${towns.map((s) => `
        <div class="townrow">
          <div><b>${esc(s.name)}</b> ${s.hidden ? '<span class="tag alt">скрытый</span>' : ''}
          <span>${s.kind} · ${s.government}</span></div>
          <div class="orgstats">
            <span>Нас. ${s.population.toLocaleString('ru-RU')}</span>
            <span>Лидер: ${s.leader != null ? esc(w.people.get(s.leader)?.name || '—') : '—'}</span>
            <span>Богатство ${s.wealth}</span>
            <span>Опасность ${s.danger}</span>
          </div>
        </div>`).join('')}</div>
      <div class="boxtitle" style="margin-top:14px">Войны</div>
      ${w.wars.slice(-12).map((x) => `<div class="kv"><span>${esc(x.name)}</span><b>${fmtYear(x.start)} — ${x.end ? fmtYear(x.end) : 'идёт'}</b></div>`).join('') || '<p class="hint">Мир пока живёт без больших войн.</p>'}
      ${w.eraIndex >= 6 ? `<div class="boxtitle" style="margin-top:14px">Космическая эпоха</div>
        <div class="kv"><span>Колоний</span><b>${w.colony}</b></div>
        <div class="kv"><span>Технологии</span><b>${Math.round(w.tech)}</b></div>
        <div class="kv"><span>Эпоха</span><b>${eraOf(w).name}</b></div>
        <p class="hint">Межзвёздная торговля, магические технологии и новые формы жизни — часть этого мира.</p>` : ''}
      <div class="boxtitle" style="margin-top:14px">Ты</div>
      <div class="kv"><span>Локация</span><b>${esc(w.settlements.get(p.location)?.name || p.location)}</b></div>
      <div class="kv"><span>Работа</span><b>${p.job ? `${careerTitle(p)}` : '—'}</b></div>
      <div class="kv"><span>Вклад в банке</span><b>${fmtMoney(p.bank)}</b></div>
      <div class="kv"><span>Образование</span><b>${p.education ? (p.education.graduated ? `${p.education.stage} (окончено)` : p.education.stage) : '—'}</b></div>
    </div>`;
  }

  private mapDetail(id: string) {
    const w = this.w!;
    const s = w.settlements.get(id);
    if (!s) return '';
    const leader = s.leader != null ? w.people.get(s.leader) : null;
    return `<div class="mapcard">
      <div><b>${esc(s.name)}</b> ${s.hidden ? '<span class="tag alt">скрытый</span>' : ''}
      <div class="muted">${s.kind} · ${s.government}</div></div>
      <div class="orgstats">
        <span>Население ${s.population.toLocaleString('ru-RU')}</span>
        <span>Богатство ${s.wealth} · Опасность ${s.danger}</span>
        <span>Лидер: ${leader ? esc(leader.name) : '—'}</span>
        <span>Основан ${fmtYear(s.founded)}</span>
      </div>
      <div class="mini">${s.history.slice(-3).map(esc).join(' · ') || 'История пока не написана.'}</div>
    </div>`;
  }

  private drawMap(p: Person) {
    const cv = this.q<HTMLCanvasElement>('#worldmap');
    if (!cv) return;
    let c: CanvasRenderingContext2D | null = null;
    try { c = cv.getContext('2d'); } catch { c = null; }
    if (!c) return;
    const w = this.w!;
    const pos: Record<string, [number, number]> = {
      karasu: [50, 58], londrium: [18, 28], wolfpit: [30, 76], bloodcourt: [72, 22],
      mistcoven: [82, 56], agraat: [58, 82], crown: [86, 16], ashen: [24, 44], ruins: [66, 78],
    };
    const W = cv.width, H = cv.height;
    c.clearRect(0, 0, W, H);
    c.fillStyle = '#0a0c12';
    c.fillRect(0, 0, W, H);
    // сетка
    c.strokeStyle = 'rgba(255,255,255,0.04)';
    c.lineWidth = 1;
    for (let x = 0; x < W; x += 40) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    for (let y = 0; y < H; y += 40) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    const towns = [...w.settlements.values()].filter((s) => s.population > 0);
    const pt = (id: string) => {
      const p0 = pos[id] || [20 + (hashStr(id) % 60), 20 + (hashStr(id + 'y') % 60)];
      return [(p0[0] / 100) * W, (p0[1] / 100) * H] as [number, number];
    };
    // связи
    c.strokeStyle = 'rgba(120,140,180,0.18)';
    c.setLineDash([4, 4]);
    for (const s of towns) {
      const a = pt(s.id);
      for (const o of towns) {
        if (o.id <= s.id) continue;
        const b = pt(o.id);
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (d < 320) { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
      }
    }
    c.setLineDash([]);
    // города
    for (const s of towns) {
      const [x, y] = pt(s.id);
      const r = 5 + Math.min(9, Math.log10(Math.max(10, s.population)) * 2.2);
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fillStyle = s.hidden ? '#5a3a7a' : '#2a4a6a';
      c.fill();
      c.strokeStyle = s.hidden ? '#9a6ad8' : '#4a9ad0';
      c.lineWidth = s.leader === p.id ? 3 : 1.5;
      c.stroke();
      if (s.id === p.location) {
        c.beginPath();
        c.arc(x, y, r + 5, 0, Math.PI * 2);
        c.strokeStyle = '#e0243c';
        c.lineWidth = 2;
        c.stroke();
      }
      c.fillStyle = '#c9c7d0';
      c.font = '11px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText(s.name, x, y - r - 6);
    }
    c.fillStyle = '#6a6f80';
    c.font = '10px system-ui, sans-serif';
    c.textAlign = 'left';
    c.fillText('● — ты здесь · пунктир — скрытые поселения', 12, H - 12);
    cv.onclick = (e) => {
      const rect = cv.getBoundingClientRect();
      const mx = ((e.clientX - rect.left) / rect.width) * W;
      const my = ((e.clientY - rect.top) / rect.height) * H;
      let best: { id: string; d: number } | null = null;
      for (const s of towns) {
        const [x, y] = pt(s.id);
        const d = Math.hypot(x - mx, y - my);
        if (!best || d < best.d) best = { id: s.id, d };
      }
      if (best && best.d < 40) {
        const el = this.q('#mapdetail');
        if (el) el.innerHTML = this.mapDetail(best.id);
      }
    };
  }

  // ── действия ─────────────────────────────────────────────────────────────
  private doAction(id: string) {
    const w = this.w!;
    const p = player(w);
    if (!p) return;
    const act = ACTIONS.find((a) => a.id === id);
    if (!act || this.ap < act.cost) return;
    this.ap -= act.cost;
    const res = act.run(w, this.rng!, p);
    res.lines.forEach((l) => w.log.push(`${w.year}|${l}`));
    if (res.event) this.pending = res.event;
    if (this.ap <= 0) this.ap = 0;
    this.renderGame();
  }

  private endYear() {
    const w = this.w!;
    const p = player(w);
    if (!p) return;
    sound.play('year');
    this.w!.flags['tutorial_done'] = true;
    // мир живёт
    yearTick(w, this.rng!);
    // игрок
    const res = playerYear(w, this.rng!);
    res.lines.forEach((l) => w.log.push(`${w.year}|${l}`));
    this.ap = 2;
    if (res.event) this.pending = res.event;
    if (w.year % 5 === 0) saveWorld(w);
    this.renderGame();
    if (res.died) this.showDeath();
  }

  private openPending() {
    if (!this.pending) return;
    const ev = this.pending;
    const root = this.q('#modal-root');
    if (!root) return;
    sound.play('event');
    root.innerHTML = `<div class="modal"><div class="modalcard">
      <div class="modal-kicker">Событие · ${fmtYear(this.w!.year)}</div>
      <h2>${esc(ev.title)}</h2>
      <p>${esc(ev.text)}</p>
      <div class="modal-opts">${ev.options.map((o, i) => `<button class="btn" data-opt="${i}">${esc(o.label)}</button>`).join('')}</div>
    </div></div>`;
    root.querySelectorAll('[data-opt]').forEach((b) =>
      b.addEventListener('click', () => {
        const i = parseInt((b as HTMLElement).dataset.opt!, 10);
        const p = player(this.w!);
        let resultText = '';
        if (p) {
          const lines = resolveEvent(this.w!, this.rng!, p, ev, i);
          lines.forEach((l) => this.w!.log.push(`${this.w!.year}|${l}`));
          resultText = lines.join(' ');
        }
        const dead = this.w!.playerDead;
        root.innerHTML = `<div class="modal"><div class="modalcard">
          <div class="modal-kicker">Последствие · ${fmtYear(this.w!.year)}</div>
          <h2>${esc(ev.title)}</h2>
          <p>${esc(resultText)}</p>
          <div class="modal-opts"><button class="btn primary big" id="close-result">Продолжить</button></div>
        </div></div>`;
        this.on('#close-result', 'click', () => {
          root.innerHTML = '';
          this.pending = null;
          this.renderGame();
          if (dead) this.showDeath();
        });
      }),
    );
  }

  private showDeath() {
    const w = this.w!;
    const p = player(w);
    if (!p) return;
    const ending = this.endingFor(p);
    w.ending = ending.title;
    const heirs = heirsOf(w, p);
    const root = this.q('#modal-root');
    if (!root) return;
    const age = w.year - p.born;
    const fam = familyOf(w, p);
    const legendsAbout = w.legends.filter((l) => l.subject === p.id).length;
    const goal = goalOf(p);
    const goalDone = !!w.flags[`goal_${p.id}`];
    recordEvent(w, 'Смерть', `Смерть игрока: ${p.name}`, `${p.name} ${p.surname} умер(ла) в ${age} лет. ${ending.title}.`, 8, [p.id], p.familyId != null ? [p.familyId] : [], []);
    saveWorld(w);
    sound.play('death');
    root.innerHTML = `<div class="modal"><div class="modalcard death">
      <div class="modal-kicker">Конец жизни · ${fmtYear(w.year)}</div>
      <h2>${esc(p.name)} ${esc(p.surname)}</h2>
      <div class="ending">${esc(ending.title)}</div>
      <p class="endingdesc">${esc(ending.desc)}</p>
      <div class="kv"><span>Возраст</span><b>${age}</b></div>
      <div class="kv"><span>Вид</span><b>${speciesOf(p.species).name}</b></div>
      <div class="kv"><span>Деньги</span><b>${fmtMoney(p.money)}</b></div>
      <div class="kv"><span>Дети</span><b>${p.children.length}</b></div>
      <div class="kv"><span>Артефакты</span><b>${p.artifacts.length}</b></div>
      <div class="kv"><span>Титулы</span><b>${p.titles.map(esc).join(', ') || '—'}</b></div>
      ${fam ? `<div class="kv"><span>Род</span><b>${esc(fam.name)} · влияние ${Math.round(fam.influence)}</b></div>` : ''}
      <div class="kv"><span>Цель жизни</span><b>${goalDone ? 'достигнута' : 'не достигнута'}</b></div>
      <div class="kv"><span>Легенд о тебе</span><b>${legendsAbout}</b></div>
      ${legendsAbout ? '<p class="hint">О тебе будут рассказывать. Каждое десятилетие — чуть иначе, чем было.</p>' : ''}
      <div class="boxtitle" style="margin-top:14px">Достижения</div>
      <div class="achgrid">${achievements(w, p).filter((a) => a.done).map((a) => `<div class="ach done"><b>${esc(a.title)}</b><span>${esc(a.desc)}</span></div>`).join('') || '<div class="mini">Пока ни одного.</div>'}</div>
      <div class="modal-opts">
        ${heirs.length ? '<button class="btn primary big" data-heir>Продолжить как наследника</button>' : ''}
        <button class="btn" id="newlife-same">Новая жизнь в этом мире</button>
        <button class="btn ghost" id="newlife">Совсем новый мир</button>
      </div>
    </div></div>`;
    this.on('#newlife', 'click', () => { root.innerHTML = ''; this.renderMenu(); });
    this.on('#newlife-same', 'click', () => {
      root.innerHTML = '';
      this.rng = worldRng(w);
      this.renderCharacterCreate(w);
    });
    this.on('[data-heir]', 'click', () => {
      const heir = this.continueHeir();
      root.innerHTML = '';
      if (heir) { this.renderGame(); this.toast(`Теперь ты — ${heir.name} ${heir.surname}`); }
    });
  }

  private endingFor(p: Person) {
    const w = this.w!;
    const fam = familyOf(w, p);
    if (p.stats.magic >= 90 && w.eraIndex >= 6) return { title: 'Вознесшийся', desc: 'Ты перестал быть просто существом. Оставшиеся смотрят в небо.' };
    if (p.rep.public >= 85 && w.legends.some((l) => l.subject === p.id)) return { title: 'Легенда', desc: 'О тебе рассказывают истории. Ими пугают детей и утешают стариков.' };
    if (fam && fam.influence >= 70) return { title: 'Основатель династии', desc: 'Твой род переживёт века. Его имя вырубят на камне.' };
    if (p.rep.criminal >= 80 || p.rep.political >= 80) return { title: 'Тёмный владыка', desc: 'Ты держал город в тени. Страх — тоже память.' };
    if (p.rep.academic >= 80) return { title: 'Хранитель знаний', desc: 'Твои записки изучают в академиях. Ты стал частью истории.' };
    if (p.causeOfDeath === 'война') return { title: 'Павший на войне', desc: 'Ты умер так, как жил — в гуще событий.' };
    return { title: 'Забытый', desc: 'Мир не заметил твоего ухода. Но ты жил — и это было.' };
  }

  private continueHeir(): Person | null {
    const w = this.w!;
    const p = player(w);
    if (!p) return null;
    const heirs = heirsOf(w, p);
    if (!heirs.length) return null;
    const heir = heirs.sort((a, b) => a.born - b.born)[0];
    p.isPlayer = false;
    heir.isPlayer = true;
    w.playerId = heir.id;
    w.playerDead = false;
    w.ending = null;
    recordEvent(w, 'Наследие', `Наследник: ${heir.name}`, `${heir.name} ${heir.surname} продолжает род после смерти ${p.name}.`, 6, [heir.id], heir.familyId != null ? [heir.familyId] : [], []);
    this.ap = 2;
    return heir;
  }

  private showPerson(id: number) {
    const w = this.w!;
    const p = w.people.get(id);
    if (!p) return;
    const root = this.q('#modal-root');
    if (!root) return;
    const fam = familyOf(w, p);
    const sp = speciesOf(p.species);
    const rels = p.rels.map((r) => ({ r, o: w.people.get(r.with) })).filter((x) => !!x.o).slice(0, 8);
    root.innerHTML = `<div class="modal"><div class="modalcard person-modal">
      <div class="modal-kicker">${p.alive ? 'Персонаж' : 'Память'} · ${fmtYear(w.year)}</div>
      <div class="personhead">${this.avatarHtml(p, 72)}
        <div><h2>${esc(p.name)} ${esc(p.surname)}</h2>
        <div class="muted">${sp.name} · ${p.gender === 'm' ? 'муж.' : 'жен.'} · ${p.alive ? `${ageOf(w, p)} лет` : `умер(ла) в ${p.died}`}</div>
        ${p.hybridOf ? `<div class="muted">Гибрид: ${SPECIES_MAP[p.hybridOf[0]].name} × ${SPECIES_MAP[p.hybridOf[1]].name}</div>` : ''}</div>
      </div>
      <div class="tags">${p.traits.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}${p.gifts.map((g) => `<span class="tag gift">✦ ${esc(g)}</span>`).join('')}</div>
      <div class="mini">${p.temperament} · ценности: ${p.values.map(esc).join(', ')}</div>
      <div class="mini">Боится: ${p.fears.map(esc).join(', ')} · хочет: ${p.desires.map(esc).join(', ')}</div>
      <div class="mini">Амбиция: ${esc(p.ambition)}</div>
      <div class="personstats">
        <div>Здоровье <b>${Math.round(p.stats.health)}</b></div>
        <div>Интеллект <b>${Math.round(p.stats.intelligence)}</b></div>
        <div>Харизма <b>${Math.round(p.stats.charisma)}</b></div>
        <div>Магия <b>${Math.round(p.stats.magic)}</b></div>
        <div>Рассудок <b>${Math.round(p.stats.sanity)}</b></div>
        <div>Деньги <b>${fmtMoney(p.money)}</b></div>
      </div>
      <div class="kv"><span>Работа</span><b>${esc(p.job || '—')}</b></div>
      <div class="kv"><span>Образование</span><b>${p.education ? (p.education.graduated ? `${p.education.stage} (окончено)` : p.education.stage) : '—'}</b></div>
      <div class="kv"><span>Род</span><b>${fam ? `${esc(fam.name)} · влияние ${Math.round(fam.influence)}` : '—'}</b></div>
      <div class="kv"><span>Организации</span><b>${p.orgs.map((o) => esc(w.orgs.get(o.orgId)?.name || '—')).join(', ') || '—'}</b></div>
      <div class="kv"><span>Артефакты</span><b>${p.artifacts.map((a) => esc(w.artifacts.get(a)?.name || '—')).join(', ') || '—'}</b></div>
      <div class="kv"><span>Дети</span><b>${p.children.length}</b></div>
      ${rels.length ? `<div class="boxtitle" style="margin-top:12px">Ближайшие связи</div>
        ${rels.map(({ r, o }) => `<div class="mini">${esc(o!.name)} ${esc(o!.surname)} — ${this.relLabel(r.type)}, симп. ${Math.round(r.sympathy)}</div>`).join('')}` : ''}
      ${p.memories.length ? `<div class="boxtitle" style="margin-top:12px">Помнит</div>${p.memories.slice(-4).map((m) => `<div class="mini">${esc(m)}</div>`).join('')}` : ''}
      <div class="modal-opts"><button class="btn" id="close-person">Закрыть</button></div>
    </div></div>`;
    this.on('#close-person', 'click', () => { root.innerHTML = ''; });
  }

  private bindKeys() {
    if ((this as any)._keysBound) return;
    (this as any)._keysBound = true;
    document.addEventListener('keydown', (e) => {
      if (!this.w) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'Enter') {
        const btn = this.q<HTMLElement>('#endyear');
        if (btn && !this.q('.modal')) { e.preventDefault(); this.endYear(); }
      }
      if (e.key === 'Escape') {
        const root = this.q('#modal-root');
        if (root && root.querySelector('#close-person')) root.innerHTML = '';
      }
    });
  }

  private talkTo(id: number) {
    const w = this.w!;
    const me = player(w);
    const t = w.people.get(id);
    if (!me || !t || !t.alive) return;
    const root = this.q('#modal-root');
    if (!root) return;
    const r = getRel(me, id);
    const lines = {
      'Сангвиник': 'Рад(а) тебя видеть! Расскажи, что нового?',
      'Холерик': 'Наконец-то! У меня столько дел, что голова кругом.',
      'Меланхолик': 'Я как раз думал(а) о тебе. Присядь.',
      'Флегматик': 'Спокойно. Слушаю тебя.',
    } as Record<string, string>;
    const greeting = lines[t.temperament] || 'Привет.';
    const isRomance = me.gender !== t.gender && (me.orientation !== 'homo' || t.gender !== me.gender);
    root.innerHTML = `<div class="modal"><div class="modalcard">
      <div class="modal-kicker">Разговор · ${fmtYear(w.year)}</div>
      <div class="personhead">${this.avatarHtml(t, 56)}<div><h2>${esc(t.name)} ${esc(t.surname)}</h2>
        <div class="muted">${this.relLabel(r?.type || 'friend')} · симпатия ${Math.round(r?.sympathy ?? 0)}</div></div></div>
      <p class="speech">«${esc(greeting)}»</p>
      <div class="modal-opts">
        <button class="btn" data-talk-opt="support">Поддержать и выслушать</button>
        <button class="btn" data-talk-opt="ask">Расспросить о прошлом</button>
        <button class="btn" data-talk-opt="help">Попросить о помощи</button>
        ${isRomance && (r?.type === 'friend' || r?.type === 'lover') ? '<button class="btn" data-talk-opt="date">Позвать на свидание</button>' : ''}
        <button class="btn ghost" data-talk-opt="close">Закончить разговор</button>
      </div>
    </div></div>`;
    root.querySelectorAll('[data-talk-opt]').forEach((b) =>
      b.addEventListener('click', () => {
        const opt = (b as HTMLElement).dataset.talkOpt!;
        const out: string[] = [];
        if (opt === 'support') {
          addRel(me, t, 'friend', 8, 6, 2);
          addRel(t, me, 'friend', 8, 6, 2);
          me.stats.happiness = clamp(me.stats.happiness + 4, 0, 100);
          out.push(`${t.name} благодарен(на) за поддержку.`);
        } else if (opt === 'ask') {
          me.stats.intelligence = clamp(me.stats.intelligence + 2, 1, 100);
          if (r) r.trust = clamp(r.trust + 8, 0, 100);
          out.push(`Ты узнал(а) о прошлом ${t.name}: ${t.memories.slice(-1)[0] || 'история пока не рассказана'}.`);
        } else if (opt === 'help') {
          const ok = !!r && r.trust > 40;
          if (ok) { me.money += 3000; out.push(`${t.name} помог(ла) деньгами.`); }
          else { if (r) r.sympathy = clamp(r.sympathy - 6, -100, 100); out.push(`${t.name} отказал(а): доверия пока мало.`); }
        } else if (opt === 'date') {
          addRel(me, t, 'lover', 12, 8, 25);
          addRel(t, me, 'lover', 12, 8, 25);
          me.stats.happiness = clamp(me.stats.happiness + 6, 0, 100);
          out.push(`Свидание с ${t.name} прошло отлично.`);
        }
        out.forEach((l) => w.log.push(`${w.year}|${l}`));
        root.innerHTML = '';
        this.renderGame();
      }),
    );
  }

  // ── аватар ───────────────────────────────────────────────────────────────
  private avatarHtml(p: Person, size: number) {
    const w = this.w!;
    const tint = SPECIES_TINT[p.species] || '#e8b48c';
    const hair = p.species === 'vampire' ? '#1a1420' : p.species === 'fae' ? '#7ad0a0' : p.species === 'demon' ? '#8a1f2b' : p.species === 'witch' ? '#5a2b6e' : '#3a2a22';
    const eyes = p.species === 'vampire' ? '#e0243c' : p.species === 'demon' ? '#ffb020' : p.species === 'fae' ? '#40e0a0' : '#2f4b8a';
    const id = `av${p.id}_${size}_${Math.floor(Math.random() * 9999)}`;
    queueMicrotask(() => {
      const cv = document.getElementById(id) as HTMLCanvasElement | null;
      if (!cv) return;
      let c: CanvasRenderingContext2D | null = null;
      try { c = cv.getContext('2d'); } catch { c = null; }
      if (!c) return;
      const S = 16;
      const px = (x: number, y: number, w2: number, h2: number, col: string) => { c.fillStyle = col; c.fillRect(x, y, w2, h2); };
      px(0, 0, S, S, '#141824');
      px(2, 3, 12, 10, tint);
      px(3, 2, 10, 2, hair);
      px(2, 4, 1, 6, hair);
      px(13, 4, 1, 6, hair);
      px(4, 6, 2, 2, '#fff');
      px(10, 6, 2, 2, '#fff');
      px(4, 6, 1, 2, eyes);
      px(11, 6, 1, 2, eyes);
      px(7, 9, 2, 1, '#c88');
      px(6, 11, 4, 1, p.species === 'vampire' ? '#7a1420' : '#b06a6a');
      px(5, 13, 6, 3, p.species === 'vampire' ? '#3a1420' : '#2a3a5a');
      if (p.species === 'demon') { px(3, 1, 1, 2, '#8a1f2b'); px(12, 1, 1, 2, '#8a1f2b'); }
      if (p.species === 'fae') { px(1, 7, 1, 1, '#7ad0a0'); px(14, 7, 1, 1, '#7ad0a0'); }
    });
    return `<canvas class="avatar" id="${id}" width="16" height="16" style="width:${size}px;height:${size}px"></canvas>`;
  }

  private crestIcon(kind: string) {
    const map: Record<string, string> = { wolf: '🐺', raven: '🐦', moon: '☾', rose: '✿', blade: '⚔', eye: '◉' };
    return map[kind] || '◈';
  }

  private toast(text: string) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('out'), 2600);
    setTimeout(() => el.remove(), 3100);
  }
}
