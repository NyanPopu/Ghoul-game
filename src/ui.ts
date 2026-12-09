import type { GameState, Look, NpcEntity } from './types';
import {
  ACCESSORIES,
  BUILDS,
  EYE_COLORS,
  HAIR_COLORS,
  HAIR_STYLES,
  OUTFITS,
  OUTFIT_COLORS,
} from './types';
import { Game, createInitialState } from './game';
import { ITEMS, JOBS, NPCS, QUESTS, KAGUNE_TYPES, GHoul_SKILLS, ENDINGS, isGhoul } from './data';
import type { DlgNode } from './dialogues';
import { characterCanvas } from './chars';
import { fmtMoney, gameTimeString, hasSave, loadGame, clearSave, WEEK_DAYS, Input, AudioEngine, saveOptions } from './core';
import { DISTRICTS } from './world';
import { drawMenuBackground } from './render';

type PanelName = 'pause' | 'inventory' | 'phone' | 'journal' | 'map' | 'settings' | 'shop' | 'work' | 'metro' | 'skills' | 'help';

export class UI {
  root: HTMLElement;
  game: Game | null = null;
  private hud!: HTMLElement;
  private promptEl!: HTMLElement;
  private toastEl!: HTMLElement;
  private dialogueEl!: HTMLElement;
  private panelEl!: HTMLElement;
  private menuEl!: HTMLElement;
  private createEl!: HTMLElement;
  private endingEl!: HTMLElement;
  private chapterEl!: HTMLElement;
  private minimap!: HTMLCanvasElement;
  private portraitCanvas!: HTMLCanvasElement;
  private panelName: PanelName | null = null;
  private shopId = 'store';
  private jobId = 'barista';
  private typeTimer: number | null = null;
  private typingText = '';
  private typingIndex = 0;
  private fullText = '';
  private typingDone = false;
  private currentNodes: DlgNode[] = [];
  private lastHud = 0;
  private lastMap = 0;
  private quality: 'low' | 'medium' | 'high' = 'high';
  private showFps = false;
  private fps = 60;
  private createLook: Look = {
    gender: 'm',
    hair: 1,
    hairColor: HAIR_COLORS[1],
    eyeColor: EYE_COLORS[1],
    outfit: 0,
    outfitColor: OUTFIT_COLORS[0],
    accessory: 0,
    build: 1,
    height: 2,
    skin: '#e8b48c',
  };
  private createDir: 0 | 1 | 2 | 3 = 0;
  private createName = '';
  private createSurname = '';
  private createAge = 19;
  private previewCanvas!: HTMLCanvasElement;
  private confirmCb: (() => void) | null = null;

  constructor(root: HTMLElement) {
    this.root = root;
    this.build();
    this.bindEvents();
  }

  private build(): void {
    this.root.innerHTML = `
      <div id="hud" class="hidden">
        <div class="hud-left">
          <div class="portrait-wrap"><canvas id="portrait" width="72" height="72"></canvas></div>
          <div class="vitals">
            <div class="player-name" id="hud-name">—</div>
            <div class="bar-row"><span class="bar-label">HP</span><div class="bar hp"><i id="bar-hp"></i></div><span class="bar-val" id="val-hp">100</span></div>
            <div class="bar-row"><span class="bar-label">Энергия</span><div class="bar energy"><i id="bar-energy"></i></div><span class="bar-val" id="val-energy">100</span></div>
            <div class="bar-row"><span class="bar-label">Настроение</span><div class="bar mood"><i id="bar-mood"></i></div><span class="bar-val" id="val-mood">70</span></div>
            <div class="bar-row"><span class="bar-label">Голод</span><div class="bar hunger"><i id="bar-hunger"></i></div><span class="bar-val" id="val-hunger">80</span></div>
            <div class="bar-row ghoul-only hidden" id="ghoul-row"><span class="bar-label">RC</span><div class="bar rc"><i id="bar-rc"></i></div><span class="bar-val" id="val-rc">0</span></div>
          </div>
          <div class="money" id="hud-money">¥0</div>
        </div>
        <div class="hud-right">
          <div class="clock" id="hud-clock">08:00</div>
          <div class="date" id="hud-date">Пн, день 1</div>
          <div class="district" id="hud-district">Карасу-Сити</div>
          <div class="hud-buttons">
            <button class="hbtn" data-act="open-inventory" title="Инвентарь (I)">I</button>
            <button class="hbtn" data-act="open-phone" title="Телефон (P)">P</button>
            <button class="hbtn" data-act="open-journal" title="Журнал (L)">L</button>
            <button class="hbtn" data-act="open-map" title="Карта (M)">M</button>
            <button class="hbtn" data-act="open-skills" title="Способности">K</button>
            <button class="hbtn" data-act="open-pause" title="Меню (Esc)">☰</button>
          </div>
        </div>
        <div class="quest-tracker" id="quest-tracker"></div>
        <div class="minimap-wrap"><canvas id="minimap" width="440" height="320"></canvas><div class="mm-label">КАРТА</div></div>
        <div class="prompt" id="prompt"></div>
        <div class="hint-bar">WASD — движение · E — действие · ЛКМ/Пробел — атака · Shift — уклонение · 1-4 — способности</div>
        <div class="toast-stack" id="toasts"></div>
        <div class="fps hidden" id="fps"></div>
      </div>

      <div id="dialogue" class="hidden">
        <div class="dlg-box">
          <div class="dlg-portrait"><canvas id="dlg-portrait" width="96" height="96"></canvas></div>
          <div class="dlg-main">
            <div class="dlg-name" id="dlg-name">—</div>
            <div class="dlg-text" id="dlg-text"></div>
            <div class="dlg-choices" id="dlg-choices"></div>
          </div>
          <div class="dlg-hint">E / клик — далее</div>
        </div>
      </div>

      <div id="panel" class="hidden"><div class="panel-card" id="panel-card"></div></div>

      <div id="main-menu">
        <canvas id="menu-canvas" width="960" height="540"></canvas>
        <div class="menu-overlay">
          <div class="menu-top">
            <div class="menu-kicker">2D RPG · OPEN WORLD · LIFE SIM</div>
            <h1 class="title"><span class="t-bit">BIT</span> <span class="t-ghoul">GHOUL</span></h1>
            <div class="menu-sub">ONE LIFE: TWO PATHS</div>
          </div>
          <div class="menu-buttons">
            <button class="mbtn primary" data-act="new-game">Новая игра</button>
            <button class="mbtn" data-act="continue-game" id="btn-continue">Продолжить</button>
            <button class="mbtn" data-act="menu-settings">Настройки</button>
            <button class="mbtn" data-act="menu-help">Как играть</button>
          </div>
          <div class="menu-foot">Карасу-Сити · дождь · 2026</div>
        </div>
      </div>

      <div id="create" class="hidden">
        <div class="create-card">
          <div class="create-head">
            <div>
              <h2>Создание персонажа</h2>
              <p>Одна жизнь. Ты решаешь, кем её прожить.</p>
            </div>
            <div class="create-nav">
              <button class="mbtn small" data-act="create-random">Случайно</button>
              <button class="mbtn small" data-act="create-back">Назад</button>
            </div>
          </div>
          <div class="create-body">
            <div class="create-preview">
              <canvas id="preview" width="196" height="294"></canvas>
              <div class="preview-name" id="preview-name">Новый житель</div>
              <button class="mini" data-act="preview-rotate">⟳ Повернуть</button>
            </div>
            <div class="create-controls">
              <div class="cc-row">
                <label class="field"><span>Имя</span><input id="in-name" maxlength="14" value="Кайто" /></label>
                <label class="field"><span>Фамилия</span><input id="in-surname" maxlength="16" value="Мори" /></label>
                <label class="field"><span>Возраст</span><input id="in-age" type="number" min="16" max="45" value="19" /></label>
              </div>
              <div class="cc-group">
                <div class="cc-title">Пол</div>
                <div class="seg" id="seg-gender">
                  <button data-gender="m" class="on">Мужской</button>
                  <button data-gender="f">Женский</button>
                </div>
              </div>
              <div class="cc-group">
                <div class="cc-title">Причёска</div>
                <div class="swatches" id="sw-hair"></div>
              </div>
              <div class="cc-group">
                <div class="cc-title">Цвет волос</div>
                <div class="swatches colors" id="sw-haircolor"></div>
              </div>
              <div class="cc-group">
                <div class="cc-title">Цвет глаз</div>
                <div class="swatches colors" id="sw-eyecolor"></div>
              </div>
              <div class="cc-group">
                <div class="cc-title">Одежда</div>
                <div class="swatches" id="sw-outfit"></div>
              </div>
              <div class="cc-group">
                <div class="cc-title">Цвет одежды</div>
                <div class="swatches colors" id="sw-outfitcolor"></div>
              </div>
              <div class="cc-group">
                <div class="cc-title">Аксессуар</div>
                <div class="swatches" id="sw-accessory"></div>
              </div>
              <div class="cc-group">
                <div class="cc-title">Телосложение</div>
                <div class="seg" id="seg-build">
                  <button data-build="0">Худощавое</button>
                  <button data-build="1" class="on">Среднее</button>
                  <button data-build="2">Крепкое</button>
                </div>
              </div>
              <div class="cc-group">
                <div class="cc-title">Рост</div>
                <input type="range" id="in-height" min="0" max="3" step="1" value="2" />
              </div>
            </div>
          </div>
          <div class="create-foot">
            <div class="create-tip">Внешность сохраняется на всё прохождение. Одежду можно менять в магазине.</div>
            <button class="mbtn primary" data-act="create-start">Начать жизнь</button>
          </div>
        </div>
      </div>

      <div id="ending" class="hidden">
        <div class="ending-card">
          <div class="ending-kicker" id="ending-kicker">КОНЦОВКА</div>
          <h2 id="ending-title">—</h2>
          <p id="ending-text"></p>
          <div class="ending-stats" id="ending-stats"></div>
          <button class="mbtn primary" data-act="new-game">Новая жизнь</button>
        </div>
      </div>

      <div id="chapter-card" class="hidden">
        <div class="chapter-inner">
          <div class="chapter-kicker">BITGHOUL</div>
          <h2 id="chapter-title"></h2>
          <p id="chapter-text"></p>
        </div>
      </div>

      <div id="confirm" class="hidden">
        <div class="confirm-card">
          <p id="confirm-text"></p>
          <div class="confirm-buttons">
            <button class="mbtn primary" data-act="confirm-yes">Да</button>
            <button class="mbtn" data-act="confirm-no">Отмена</button>
          </div>
        </div>
      </div>
    `;
    this.hud = this.root.querySelector('#hud') as HTMLElement;
    this.promptEl = this.root.querySelector('#prompt') as HTMLElement;
    this.toastEl = this.root.querySelector('#toasts') as HTMLElement;
    this.dialogueEl = this.root.querySelector('#dialogue') as HTMLElement;
    this.panelEl = this.root.querySelector('#panel') as HTMLElement;
    this.menuEl = this.root.querySelector('#main-menu') as HTMLElement;
    this.createEl = this.root.querySelector('#create') as HTMLElement;
    this.endingEl = this.root.querySelector('#ending') as HTMLElement;
    this.chapterEl = this.root.querySelector('#chapter-card') as HTMLElement;
    this.minimap = this.root.querySelector('#minimap') as HTMLCanvasElement;
    this.portraitCanvas = this.root.querySelector('#portrait') as HTMLCanvasElement;
    this.previewCanvas = this.root.querySelector('#preview') as HTMLCanvasElement;
  }

  private bindEvents(): void {
    this.root.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement;
      const btn = target.closest('[data-act]') as HTMLElement | null;
      if (btn) {
        const act = btn.dataset.act as string;
        this.handleAction(act, btn);
        return;
      }
      const sw = target.closest('[data-sw]') as HTMLElement | null;
      if (sw) {
        this.handleSwatch(sw);
        return;
      }
      const gen = target.closest('[data-gender]') as HTMLElement | null;
      if (gen) {
        this.createLook.gender = gen.dataset.gender as 'm' | 'f';
        this.renderCreateControls();
        this.refreshPreview();
        return;
      }
      const build = target.closest('[data-build]') as HTMLElement | null;
      if (build) {
        this.createLook.build = parseInt(build.dataset.build as string);
        this.renderCreateControls();
        this.refreshPreview();
        return;
      }
      if (target.closest('#dialogue') && !target.closest('button')) {
        this.dialogueClick();
      }
    });
    this.root.addEventListener('input', (ev) => {
      const t = ev.target as HTMLInputElement;
      if (t.id === 'in-name') this.createName = t.value;
      if (t.id === 'in-surname') this.createSurname = t.value;
      if (t.id === 'in-age') this.createAge = clampN(parseInt(t.value) || 19, 16, 45);
      if (t.id === 'in-height') {
        this.createLook.height = parseInt(t.value);
        this.refreshPreview();
      }
      this.updatePreviewName();
    });
    this.dialogueEl.addEventListener('click', (ev) => {
      if ((ev.target as HTMLElement).closest('button')) return;
      this.dialogueClick();
    });
    window.addEventListener('resize', () => this.fit());
    this.fit();
  }

  fit(): void {
    const wrap = document.getElementById('game-wrap') as HTMLElement;
    if (!wrap) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let w = vw;
    let h = (vw * 9) / 16;
    if (h > vh) {
      h = vh;
      w = (vh * 16) / 9;
    }
    wrap.style.width = w + 'px';
    wrap.style.height = h + 'px';
    const s = w / 960;
    this.root.style.setProperty('--s', String(s));
    this.root.style.fontSize = `${clampN(13 * s, 9, 22)}px`;
  }

  private handleAction(act: string, el: HTMLElement): void {
    this.game?.audio.ensure();
    this.game?.audio.sfx('click');
    switch (act) {
      case 'new-game':
        this.showCreate();
        break;
      case 'continue-game':
        this.continueGame();
        break;
      case 'menu-settings':
        this.openPanel('settings');
        break;
      case 'menu-help':
        this.openPanel('help');
        break;
      case 'create-random':
        this.randomizeCreate();
        break;
      case 'create-back':
        this.showMainMenu();
        break;
      case 'create-start':
        this.startNewGame();
        break;
      case 'preview-rotate':
        this.createDir = ((this.createDir + 1) % 4) as 0 | 1 | 2 | 3;
        this.refreshPreview();
        break;
      case 'open-inventory':
        this.togglePanel('inventory');
        break;
      case 'open-phone':
        this.togglePanel('phone');
        break;
      case 'open-journal':
        this.togglePanel('journal');
        break;
      case 'open-map':
        this.togglePanel('map');
        break;
      case 'open-skills':
        this.togglePanel('skills');
        break;
      case 'open-pause':
        this.togglePanel('pause');
        break;
      case 'open-settings':
        this.openPanel('settings');
        break;
      case 'open-help':
        this.openPanel('help');
        break;
      case 'close-panel':
        this.closePanel();
        break;
      case 'resume':
        this.closePanel();
        break;
      case 'save-game':
        this.game?.save();
        break;
      case 'load-game': {
        const s = loadGame();
        if (s) {
          this.game?.applyLoaded(s);
          this.closePanel();
        } else this.toast('Сохранение не найдено.');
        break;
      }
      case 'to-main-menu':
        this.closePanel();
        this.showMainMenu();
        break;
      case 'set-hair':
        this.changeStyle('hair', el.dataset.val as string);
        break;
      case 'set-haircolor':
        this.changeStyle('hairColor', el.dataset.val as string);
        break;
      case 'set-eyecolor':
        this.changeStyle('eyeColor', el.dataset.val as string);
        break;
      case 'use-item':
        this.game?.useItem(el.dataset.id as string);
        this.renderPanel();
        break;
      case 'equip-weapon':
        this.game?.useItem(el.dataset.id as string);
        this.renderPanel();
        break;
      case 'buy-item':
        this.buyItem(el.dataset.id as string);
        break;
      case 'sell-item':
        this.sellItem(el.dataset.id as string);
        break;
      case 'work-start':
        this.game?.work(el.dataset.job as string);
        this.closePanel();
        break;
      case 'metro-go':
        this.game?.travelTo(parseInt(el.dataset.x as string), parseInt(el.dataset.y as string));
        this.closePanel();
        break;
      case 'choice':
        this.game?.chooseDialogue(parseInt(el.dataset.i as string));
        break;
      case 'dlg-next':
        this.dialogueClick();
        break;
      case 'skill-up':
        this.upgradeSkill(parseInt(el.dataset.i as string));
        break;
      case 'toggle-mask':
        if (this.game) {
          this.game.state.equipment.mask = !this.game.state.equipment.mask;
          this.game.audio.sfx('kagune');
          this.renderPanel();
        }
        break;
      case 'call-npc':
        this.callNpc(el.dataset.id as string);
        break;
      case 'reply-npc':
        this.replyNpc(el.dataset.id as string, parseInt(el.dataset.i as string));
        break;
      case 'date-npc':
        this.game?.dateNpc(el.dataset.id as string);
        this.renderPanel();
        break;
      case 'reconcile-npc':
        this.game?.reconcileNpc(el.dataset.id as string);
        this.renderPanel();
        break;
      case 'settings-quality':
        break;
      case 'confirm-yes':
        if (this.confirmCb) this.confirmCb();
        this.hideConfirm();
        break;
      case 'confirm-no':
        this.hideConfirm();
        break;
      case 'delete-save':
        clearSave();
        this.toast('Сохранение удалено.');
        this.renderPanel();
        break;
      case 'toggle-fps':
        this.showFps = !this.showFps;
        document.getElementById('fps')?.classList.toggle('hidden', !this.showFps);
        break;
      case 'open-shop-cafe':
        this.openShop('cafe');
        break;
      case 'open-shop-store':
        this.openShop('store');
        break;
      default:
        break;
    }
  }

  private handleSwatch(el: HTMLElement): void {
    const group = el.dataset.group as string;
    const val = el.dataset.val as string;
    if (group === 'hair') this.createLook.hair = parseInt(val);
    if (group === 'hairColor') this.createLook.hairColor = val;
    if (group === 'eyeColor') this.createLook.eyeColor = val;
    if (group === 'outfit') this.createLook.outfit = parseInt(val);
    if (group === 'outfitColor') this.createLook.outfitColor = val;
    if (group === 'accessory') this.createLook.accessory = parseInt(val);
    if (group === 'build') this.createLook.build = parseInt(val);
    if (group === 'gender') this.createLook.gender = val as 'm' | 'f';
    this.renderCreateControls();
    this.refreshPreview();
  }

  // ---------- MENU ----------
  showMainMenu(): void {
    (window as any).__bitghoul_audio?.setMode?.('menu');
    this.menuEl.classList.remove('hidden');
    this.createEl.classList.add('hidden');
    this.endingEl.classList.add('hidden');
    this.hud.classList.add('hidden');
    this.dialogueEl.classList.add('hidden');
    this.closePanel();
    const cont = document.getElementById('btn-continue') as HTMLButtonElement;
    if (cont) cont.disabled = !hasSave();
    this.game = null;
    this.startMenuLoop();
  }

  private menuRaf = 0;
  private startMenuLoop(): void {
    cancelAnimationFrame(this.menuRaf);
    const cv = document.getElementById('menu-canvas') as HTMLCanvasElement;
    const ctx = cv.getContext('2d')!;
    const loop = (t: number) => {
      if (!this.menuEl.classList.contains('hidden')) {
        drawMenuBackground(ctx, t / 1000);
      }
      this.menuRaf = requestAnimationFrame(loop);
    };
    this.menuRaf = requestAnimationFrame(loop);
  }

  showCreate(): void {
    this.menuEl.classList.add('hidden');
    this.createEl.classList.remove('hidden');
    this.renderCreateControls();
    this.refreshPreview();
    this.updatePreviewName();
    const n = document.getElementById('in-name') as HTMLInputElement;
    const s = document.getElementById('in-surname') as HTMLInputElement;
    const a = document.getElementById('in-age') as HTMLInputElement;
    if (n) this.createName = n.value;
    if (s) this.createSurname = s.value;
    if (a) this.createAge = parseInt(a.value) || 19;
  }

  private randomizeCreate(): void {
    const rnd = (a: unknown[]) => a[Math.floor(Math.random() * a.length)] as never;
    this.createLook = {
      gender: Math.random() < 0.5 ? 'm' : 'f',
      hair: Math.floor(Math.random() * HAIR_STYLES.length),
      hairColor: rnd(HAIR_COLORS),
      eyeColor: rnd(EYE_COLORS),
      outfit: Math.floor(Math.random() * OUTFITS.length),
      outfitColor: rnd(OUTFIT_COLORS),
      accessory: Math.floor(Math.random() * ACCESSORIES.length),
      build: Math.floor(Math.random() * 3),
      height: Math.floor(Math.random() * 4),
      skin: ['#f2c8a0', '#e8b48c', '#d9a878', '#c89060', '#8a5a3a', '#f7d6b8'][Math.floor(Math.random() * 6)],
    };
    const names = ['Кайто', 'Рэн', 'Юки', 'Аои', 'Сора', 'Хару', 'Мира', 'Такэси', 'Нана', 'Рэй'];
    const surnames = ['Мори', 'Амамия', 'Кагами', 'Фудзивара', 'Оку', 'Тачибана', 'Куро', 'Хосино'];
    this.createName = names[Math.floor(Math.random() * names.length)];
    this.createSurname = surnames[Math.floor(Math.random() * surnames.length)];
    this.createAge = 17 + Math.floor(Math.random() * 20);
    (document.getElementById('in-name') as HTMLInputElement).value = this.createName;
    (document.getElementById('in-surname') as HTMLInputElement).value = this.createSurname;
    (document.getElementById('in-age') as HTMLInputElement).value = String(this.createAge);
    (document.getElementById('in-height') as HTMLInputElement).value = String(this.createLook.height);
    this.renderCreateControls();
    this.refreshPreview();
    this.updatePreviewName();
  }

  private renderCreateControls(): void {
    const mk = (
      id: string,
      items: { label: string; val: string; cls?: string }[],
      group: string,
      sel: string,
      preview?: 'head' | 'torso',
    ) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = items
        .map((it) => {
          if (it.cls === 'color') {
            return `<button class="sw color ${it.val === sel ? 'on' : ''}" data-sw data-group="${group}" data-val="${it.val}" title="${it.label}" style="background:${it.val}"></button>`;
          }
          if (preview) {
            return `<button class="sw preview ${it.val === sel ? 'on' : ''}" data-sw data-group="${group}" data-val="${it.val}" title="${it.label}"><canvas width="28" height="28"></canvas></button>`;
          }
          return `<button class="sw ${it.val === sel ? 'on' : ''}" data-sw data-group="${group}" data-val="${it.val}" title="${it.label}">${it.label}</button>`;
        })
        .join('');
      if (!preview) return;
      el.querySelectorAll<HTMLElement>('[data-sw]').forEach((b, i) => {
        const cv = b.querySelector('canvas') as HTMLCanvasElement | null;
        if (!cv) return;
        const c2 = cv.getContext('2d');
        if (!c2) return;
        c2.imageSmoothingEnabled = false;
        const variant = {
          ...this.createLook,
          [group]: parseInt(items[i].val, 10),
        } as Look;
        const spr = characterCanvas(variant, 0, 0);
        if (preview === 'head') c2.drawImage(spr, 7, 2, 14, 14, 0, 0, 28, 28);
        else c2.drawImage(spr, 7, 14, 14, 14, 0, 0, 28, 28);
      });
    };
    mk('sw-hair', HAIR_STYLES.map((h, i) => ({ label: h, val: String(i) })), 'hair', String(this.createLook.hair), 'head');
    mk('sw-haircolor', HAIR_COLORS.map((c) => ({ label: c, val: c, cls: 'color' })), 'hairColor', this.createLook.hairColor);
    mk('sw-eyecolor', EYE_COLORS.map((c) => ({ label: c, val: c, cls: 'color' })), 'eyeColor', this.createLook.eyeColor);
    mk('sw-outfit', OUTFITS.map((h, i) => ({ label: h, val: String(i) })), 'outfit', String(this.createLook.outfit), 'torso');
    mk('sw-outfitcolor', OUTFIT_COLORS.map((c) => ({ label: c, val: c, cls: 'color' })), 'outfitColor', this.createLook.outfitColor);
    mk('sw-accessory', ACCESSORIES.map((h, i) => ({ label: h, val: String(i) })), 'accessory', String(this.createLook.accessory), 'head');
    const g = document.getElementById('seg-gender');
    if (g) g.querySelectorAll<HTMLElement>('[data-gender]').forEach((b) => b.classList.toggle('on', b.dataset.gender === this.createLook.gender));
    const bd = document.getElementById('seg-build');
    if (bd) bd.querySelectorAll<HTMLElement>('[data-build]').forEach((b) => b.classList.toggle('on', parseInt(b.dataset.build as string) === this.createLook.build));
  }

  private updatePreviewName(): void {
    const el = document.getElementById('preview-name');
    if (!el) return;
    const n = (document.getElementById('in-name') as HTMLInputElement)?.value || 'Новый житель';
    el.textContent = `${n} ${(document.getElementById('in-surname') as HTMLInputElement)?.value || ''}`.trim();
  }

  private refreshPreview(): void {
    if (!this.previewCanvas) return;
    const ctx = this.previewCanvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 196, 294);
    const g = ctx.createLinearGradient(0, 0, 0, 294);
    g.addColorStop(0, 'rgba(255,255,255,0.04)');
    g.addColorStop(1, 'rgba(0,0,0,0.2)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 196, 294);
    const sprite = characterCanvas(this.createLook, this.createDir, 0);
    ctx.drawImage(sprite, 0, 0, 28, 42, 196 / 2 - 84, 40, 168, 252);
  }

  private startNewGame(): void {
    const name = ((document.getElementById('in-name') as HTMLInputElement)?.value || '').trim() || 'Кайто';
    const surname = ((document.getElementById('in-surname') as HTMLInputElement)?.value || '').trim() || 'Мори';
    const age = clampN(parseInt((document.getElementById('in-age') as HTMLInputElement)?.value || '19'), 16, 45);
    const state = createInitialState(name, surname, age, { ...this.createLook });
    this.launchGame(state);
  }

  private continueGame(): void {
    const s = loadGame();
    if (!s) {
      this.toast('Сохранение не найдено.');
      return;
    }
    this.launchGame(s);
  }

  private launchGame(state: GameState): void {
    cancelAnimationFrame(this.menuRaf);
    const w = window as any;
    const input = w.__bitghoul_input || new Input(document.getElementById('game') as HTMLCanvasElement);
    const audio = w.__bitghoul_audio || new AudioEngine();
    w.__bitghoul_input = input;
    w.__bitghoul_audio = audio;
    const g = new Game(state, input, audio);
    this.game = g;
    g.attachUI(this);
    g.audio.setMode('day');
    this.menuEl.classList.add('hidden');
    this.createEl.classList.add('hidden');
    this.endingEl.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.closePanel();
    this.refresh();
    this.toast(`Добро пожаловать, ${state.player.name}.`);
  }

  // ---------- HUD ----------
  update(dt: number): void {
    if (!this.game) return;
    this.fps = this.fps * 0.95 + (1 / Math.max(0.001, dt)) * 0.05;
    if (this.showFps) {
      const el = document.getElementById('fps');
      if (el) el.textContent = Math.round(this.fps) + ' FPS';
    }
    this.lastHud += dt;
    if (this.lastHud > 0.12) {
      this.lastHud = 0;
      this.refresh();
    }
    this.promptEl.textContent = this.game.promptLabel || '';
    this.promptEl.classList.toggle('hidden', !this.game.promptLabel || !!this.game.dialogue);
    this.lastMap += dt;
    if (this.lastMap > 0.4) {
      this.lastMap = 0;
      this.drawMinimap();
    }
    if (this.quality === 'low') {
      // reduce effects handled by renderer via settings
    }
  }

  refresh(): void {
    if (!this.game) return;
    const g = this.game;
    const s = g.state;
    const p = s.player;
    const setBar = (id: string, v: number, max: number) => {
      const el = document.getElementById('bar-' + id) as HTMLElement;
      if (el) el.style.width = clampN((v / max) * 100, 0, 100) + '%';
    };
    setBar('hp', p.hp, p.maxHp);
    setBar('energy', p.energy, p.maxEnergy);
    setBar('mood', p.mood, 100);
    setBar('hunger', p.hunger, 100);
    setBar('rc', s.ghoul.hunger, 100);
    const setVal = (id: string, v: number) => {
      const el = document.getElementById('val-' + id);
      if (el) el.textContent = String(Math.round(v));
    };
    setVal('hp', p.hp);
    setVal('energy', p.energy);
    setVal('mood', p.mood);
    setVal('hunger', p.hunger);
    setVal('rc', s.ghoul.hunger);
    const gh = document.getElementById('ghoul-row');
    if (gh) gh.classList.toggle('hidden', !isGhoul(s));
    const nameEl = document.getElementById('hud-name');
    if (nameEl) nameEl.textContent = `${p.name} ${p.surname}`;
    const moneyEl = document.getElementById('hud-money');
    if (moneyEl) moneyEl.textContent = fmtMoney(p.money);
    const clock = document.getElementById('hud-clock');
    const t = gameTimeString(s.time);
    if (clock) clock.textContent = t.label;
    const date = document.getElementById('hud-date');
    if (date) date.textContent = `${WEEK_DAYS[t.weekday]}, день ${t.day}`;
    const dist = document.getElementById('hud-district');
    if (dist) dist.textContent = g.map.name;
    this.drawPortrait();
    this.renderQuestTracker();
    if (this.panelName === 'shop' || this.panelName === 'work') this.renderPanel();
  }

  private drawPortrait(): void {
    if (!this.game || !this.portraitCanvas) return;
    const ctx = this.portraitCanvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 72, 72);
    ctx.fillStyle = '#10121c';
    ctx.fillRect(0, 0, 72, 72);
    const sprite = characterCanvas(this.game.state.player.look, 0, 0);
    ctx.drawImage(sprite, 5, 1, 18, 18, 8, 6, 56, 63);
  }

  private renderQuestTracker(): void {
    const el = document.getElementById('quest-tracker');
    if (!el || !this.game) return;
    const s = this.game.state;
    const active = Object.entries(s.quests)
      .filter(([, q]) => q.status === 'active')
      .map(([id]) => QUESTS[id])
      .filter(Boolean)
      .slice(0, 3);
    if (!active.length) {
      el.innerHTML = '';
      return;
    }
    el.innerHTML = active
      .map((q) => {
        const st = s.quests[q.id].stage;
        const obj = q.objectives[Math.min(st, q.objectives.length - 1)];
        return `<div class="qt"><div class="qt-title">${q.title}</div><div class="qt-obj">▸ ${obj}</div></div>`;
      })
      .join('');
  }

  private drawMinimap(): void {
    if (!this.game) return;
    const ctx = this.minimap.getContext('2d')!;
    const map = this.game.maps.city;
    ctx.clearRect(0, 0, 440, 320);
    ctx.fillStyle = '#0a0c12';
    ctx.fillRect(0, 0, 440, 320);
    const sx = 440 / map.w;
    const sy = 320 / map.h;
    for (const d of DISTRICTS) {
      ctx.fillStyle = d.color + '33';
      ctx.fillRect(d.x * sx, d.y * sy, d.w * sx, d.h * sy);
    }
    // roads
    ctx.fillStyle = '#2a2d38';
    ctx.fillRect(0, 52 * sy, 440, 6 * sy);
    ctx.fillRect(0, 104 * sy, 440, 6 * sy);
    ctx.fillRect(62 * sx, 0, 6 * sx, 320);
    ctx.fillRect(148 * sx, 0, 6 * sx, 320);
    // buildings
    ctx.fillStyle = '#4a4f5c';
    for (const b of this.game.world.buildings) {
      ctx.fillRect(b.x * sx, b.y * sy, b.w * sx, b.h * sy);
    }
    // npcs
    for (const n of this.game.npcs) {
      if (n.mapId !== 'city') continue;
      ctx.fillStyle = '#7ad0ff';
      ctx.fillRect((n.x / 24) * sx - 1, (n.y / 24) * sy - 1, 3, 3);
    }
    // player + viewport
    const p = this.game.player;
    if (p.mapId === 'city') {
      ctx.strokeStyle = 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1;
      ctx.strokeRect(this.game.cam.x * sx, this.game.cam.y * sy, 960 * sx, 540 * sy);
      const pulse = 4 + Math.sin(performance.now() / 220) * 1.2;
      ctx.fillStyle = 'rgba(255,58,90,0.25)';
      ctx.beginPath();
      ctx.arc((p.x / 24) * sx, (p.y / 24) * sy, pulse + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff3a5a';
      ctx.beginPath();
      ctx.arc((p.x / 24) * sx, (p.y / 24) * sy, pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    // border
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.strokeRect(0.5, 0.5, 439, 319);
  }

  get panelOpen(): boolean {
    return this.panelName !== null;
  }

  dialogueAdvance(): void {
    this.dialogueClick();
  }

  toast(text: string): void {
    if (!this.toastEl) return;
    const d = document.createElement('div');
    d.className = 'toast';
    d.textContent = text;
    this.toastEl.appendChild(d);
    setTimeout(() => {
      d.classList.add('out');
      setTimeout(() => d.remove(), 400);
    }, 3200);
    while (this.toastEl.children.length > 5) this.toastEl.firstChild?.remove();
  }

  chapterCard(title: string, text: string): void {
    const t = document.getElementById('chapter-title');
    const p = document.getElementById('chapter-text');
    if (t) t.textContent = title;
    if (p) p.textContent = text;
    this.chapterEl.classList.remove('hidden');
    this.chapterEl.classList.add('show');
    this.game?.audio.sfx('levelup');
    setTimeout(() => {
      this.chapterEl.classList.add('hidden');
      this.chapterEl.classList.remove('show');
    }, 4200);
  }

  // ---------- DIALOGUE ----------
  openDialogue(node: DlgNode, npcName: string, nodes: DlgNode[]): void {
    this.currentNodes = nodes;
    this.dialogueEl.classList.remove('hidden');
    const nameEl = document.getElementById('dlg-name');
    if (nameEl) nameEl.textContent = node.speaker || npcName || '';
    const textEl = document.getElementById('dlg-text');
    const choicesEl = document.getElementById('dlg-choices');
    if (!textEl || !choicesEl) return;
    choicesEl.innerHTML = '';
    this.fullText = (node.text || '').replace(/\{name\}/g, this.game?.state.player.name || '');
    this.typingIndex = 0;
    this.typingDone = false;
    textEl.textContent = '';
    if (this.typeTimer) clearInterval(this.typeTimer);
    this.typeTimer = window.setInterval(() => {
      this.typingIndex += 2;
      textEl.textContent = this.fullText.slice(0, this.typingIndex);
      if (this.typingIndex >= this.fullText.length) {
        if (this.typeTimer) clearInterval(this.typeTimer);
        this.typeTimer = null;
        this.typingDone = true;
        this.showChoices(node, choicesEl);
      }
    }, 18);
    this.drawDlgPortrait(npcName || node.speaker || '');
    this.game && (this.game.paused = false);
  }

  private showChoices(node: DlgNode, choicesEl: HTMLElement): void {
    if (!node.choices) return;
    const available = node.choices.filter((c) => !c.cond || c.cond(this.game!.state));
    choicesEl.innerHTML = available
      .map((c, i) => `<button class="dlg-choice" data-act="choice" data-i="${node.choices!.indexOf(c)}">▸ ${c.text}</button>`)
      .join('');
  }

  private drawDlgPortrait(name: string): void {
    const cv = document.getElementById('dlg-portrait') as HTMLCanvasElement;
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0d0f16';
    ctx.fillRect(0, 0, 96, 96);
    const npc = Object.values(NPCS).find((n) => n.name === name);
    let look = npc?.look;
    if (!look && this.game) {
      if (name === this.game.state.player.name) look = this.game.state.player.look;
    }
    if (!look) {
      ctx.fillStyle = '#3a3f4a';
      ctx.beginPath();
      ctx.arc(48, 48, 24, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const sprite = characterCanvas(look, 0, 0);
    ctx.drawImage(sprite, 5, 1, 18, 18, 8, 6, 80, 86);
  }

  private dialogueClick(): void {
    if (!this.game || !this.game.dialogue) return;
    if (!this.typingDone) {
      if (this.typeTimer) clearInterval(this.typeTimer);
      this.typeTimer = null;
      this.typingDone = true;
      const textEl = document.getElementById('dlg-text');
      if (textEl) textEl.textContent = this.fullText;
      const node = this.game.dialogue[this.game.dialogueIndex];
      this.showChoices(node, document.getElementById('dlg-choices') as HTMLElement);
      return;
    }
    const node = this.game.dialogue[this.game.dialogueIndex];
    if (node?.choices && node.choices.some((c) => !c.cond || c.cond(this.game!.state))) return;
    this.game.advanceDialogue();
  }

  closeDialogue(): void {
    this.dialogueEl.classList.add('hidden');
    if (this.typeTimer) clearInterval(this.typeTimer);
    this.typeTimer = null;
  }

  // ---------- PANELS ----------
  togglePanel(name: PanelName): void {
    if (!this.game) return;
    if (this.panelName === name) {
      this.closePanel();
      return;
    }
    this.openPanel(name);
  }

  openPanel(name: PanelName | 'help'): void {
    if (!this.game && name !== 'settings' && name !== 'help') return;
    this.panelName = name as PanelName;
    this.panelEl.classList.remove('hidden');
    if (this.game) this.game.paused = true;
    this.renderPanel();
  }

  closePanel(): void {
    this.panelName = null;
    this.panelEl.classList.add('hidden');
    if (this.game) this.game.paused = false;
  }

  openShop(id: string): void {
    this.shopId = id;
    this.openPanel('shop');
  }

  openWork(id: string): void {
    this.jobId = id;
    this.openPanel('work');
  }

  openMetro(): void {
    this.openPanel('metro');
  }

  confirm(text: string, cb: () => void): void {
    const el = document.getElementById('confirm-text');
    if (el) el.textContent = text;
    document.getElementById('confirm')?.classList.remove('hidden');
    this.confirmCb = cb;
  }

  hideConfirm(): void {
    document.getElementById('confirm')?.classList.add('hidden');
    this.confirmCb = null;
  }

  private renderPanel(): void {
    const card = document.getElementById('panel-card');
    if (!card) return;
    if (!this.game && this.panelName !== 'settings' && this.panelName !== 'help') return;
    const g = this.game as Game;
    const s = g?.state;
    const closeBtn = `<button class="panel-close" data-act="close-panel">✕</button>`;
    let html = '';
    switch (this.panelName) {
      case 'pause':
        html = `<div class="panel-head"><h2>Пауза</h2>${closeBtn}</div>
          <div class="pause-grid">
            <button class="mbtn" data-act="resume">Продолжить</button>
            <button class="mbtn" data-act="open-inventory">Инвентарь</button>
            <button class="mbtn" data-act="open-phone">Телефон</button>
            <button class="mbtn" data-act="open-journal">Журнал</button>
            <button class="mbtn" data-act="open-map">Карта</button>
            <button class="mbtn" data-act="open-skills">Способности</button>
            <button class="mbtn" data-act="save-game">Сохранить</button>
            <button class="mbtn" data-act="load-game">Загрузить</button>
            <button class="mbtn" data-act="open-settings">Настройки</button>
            <button class="mbtn danger" data-act="to-main-menu">В главное меню</button>
          </div>
          <div class="panel-foot">Автосохранение происходит каждый игровой час.</div>`;
        break;
      case 'inventory': {
        const items = Object.entries(s.inventory);
        const eq = s.equipment;
        html = `<div class="panel-head"><h2>Инвентарь</h2>${closeBtn}</div>
          <div class="inv-cols">
            <div>
              <div class="section-title">Сумка</div>
              <div class="inv-list">${
                items.length
                  ? items
                      .map(([id, count]) => {
                        const it = ITEMS[id];
                        if (!it) return '';
                        const eqNow = eq.weapon === id;
                        return `<div class="inv-item">
                          <div class="inv-icon ${it.kind}"></div>
                          <div class="inv-info"><div class="inv-name">${it.name}${count > 1 ? ' ×' + count : ''}</div><div class="inv-desc">${it.desc}</div></div>
                          <div class="inv-actions">${
                            it.kind === 'weapon'
                              ? `<button class="mini ${eqNow ? 'on' : ''}" data-act="equip-weapon" data-id="${id}">${eqNow ? 'В руках' : 'Экипировать'}</button>`
                              : it.kind === 'clothing'
                              ? `<button class="mini" data-act="use-item" data-id="${id}">${it.outfit === -1 ? 'Маска' : 'Надеть'}</button>`
                              : it.effects
                              ? `<button class="mini" data-act="use-item" data-id="${id}">Использовать</button>`
                              : ''
                          }</div>
                        </div>`;
                      })
                      .join('')
                  : '<div class="empty">Пусто. Загляни в магазин.</div>'
              }</div>
              <div class="section-title">Экипировка</div>
              <div class="equip-row">Оружие: <b>${eq.weapon ? ITEMS[eq.weapon]?.name : 'Кулаки'}</b> <span class="muted">(урон ${g.weaponDmg})</span></div>
              <div class="equip-row">Маска: <b>${eq.mask ? 'надета' : 'нет'}</b> <button class="mini" data-act="toggle-mask">${eq.mask ? 'Снять' : 'Надеть'}</button></div>
            </div>
            <div class="char-sheet">
              <div class="section-title">Персонаж</div>
              <div class="cs-row"><span>Имя</span><b>${s.player.name} ${s.player.surname}, ${s.player.age}</b></div>
              <div class="cs-row"><span>Здоровье</span><b>${Math.round(s.player.hp)} / ${s.player.maxHp}</b></div>
              <div class="cs-row"><span>Энергия</span><b>${Math.round(s.player.energy)}</b></div>
              <div class="cs-row"><span>Настроение</span><b>${Math.round(s.player.mood)}</b></div>
              <div class="cs-row"><span>Голод</span><b>${Math.round(s.player.hunger)}</b></div>
              <div class="cs-row"><span>Стресс</span><b>${Math.round(s.stats.stress)}</b></div>
              <div class="cs-row"><span>Деньги</span><b>${fmtMoney(s.player.money)}</b></div>
              <div class="section-title">Навыки</div>
              ${Object.entries(s.stats)
                .filter(([k]) => !['stress', 'repHuman', 'repGhoul', 'repCCG'].includes(k))
                .map(([k, v]) => `<div class="cs-row"><span>${skillName(k)}</span><b>${Math.round(v as number)}</b></div>`)
                .join('')}
              <div class="section-title">Репутация</div>
              <div class="cs-row"><span>Люди</span><b>${Math.round(s.stats.repHuman)}</b></div>
              <div class="cs-row"><span>Гули</span><b>${Math.round(s.stats.repGhoul)}</b></div>
              <div class="cs-row"><span>CCG</span><b>${Math.round(s.stats.repCCG)}</b></div>
            </div>
          </div>`;
        break;
      }
      case 'phone': {
        for (const m of s.messages) m.read = true;
        const contacts = Object.values(NPCS).filter((n) => n.phone);
        const msgs = s.messages.slice(-14).reverse();
        html = `<div class="panel-head"><h2>Телефон</h2>${closeBtn}</div>
          <div class="phone-cols">
            <div>
              <div class="section-title">Контакты</div>
              ${contacts
                .map((n) => {
                  const rel = s.relations[n.id];
                  if (!rel?.met) return '';
                  return `<div class="contact">
                    <div class="contact-dot" style="background:${n.color}"></div>
                    <div class="contact-info"><div>${n.name} ${n.surname}</div><div class="muted">${n.role}</div></div>
                    <div class="aff">${Math.round(rel.affinity)}</div>
                    <button class="mini" data-act="call-npc" data-id="${n.id}">Позвонить</button>
                    <button class="mini" data-act="reply-npc" data-id="${n.id}" data-i="0">Написать</button>
                    ${rel.affinity >= 25 ? `<button class="mini" data-act="date-npc" data-id="${n.id}">Свидание</button>` : ''}
                    ${rel.affinity < 0 ? `<button class="mini" data-act="reconcile-npc" data-id="${n.id}">Извиниться</button>` : ''}
                  </div>`;
                })
                .join('')}
            </div>
            <div>
              <div class="section-title">Сообщения</div>
              <div class="msg-list">${
                msgs.length
                  ? msgs
                      .map(
                        (m) =>
                          `<div class="msg"><div class="msg-from">${m.from}</div><div class="msg-text">${m.text}</div><div class="msg-time">${gameTimeString(m.time).label}</div></div>`,
                      )
                      .join('')
                  : '<div class="empty">Нет сообщений.</div>'
              }</div>
            </div>
          </div>`;
        break;
      }
      case 'journal': {
        const active = Object.entries(s.quests).filter(([, q]) => q.status === 'active');
        const done = Object.entries(s.quests).filter(([, q]) => q.status === 'done');
        html = `<div class="panel-head"><h2>Журнал</h2>${closeBtn}</div>
          <div class="journal-cols">
            <div>
              <div class="section-title">Активные задания</div>
              ${active
                .map(([id, q]) => {
                  const def = QUESTS[id];
                  if (!def) return '';
                  return `<div class="quest"><div class="q-title">${def.title}</div><div class="q-desc">${def.desc}</div><ol class="q-obj">${def.objectives
                    .map((o, i) => `<li class="${i <= q.stage ? 'done' : ''}">${o}</li>`)
                    .join('')}</ol></div>`;
                })
                .join('') || '<div class="empty">Нет активных заданий. Исследуй город.</div>'}
              <div class="section-title">Завершённые</div>
              ${done.map(([id]) => `<div class="q-done">✓ ${QUESTS[id]?.title || id}</div>`).join('') || '<div class="empty">Пока ничего.</div>'}
            </div>
            <div>
              <div class="section-title">Связи</div>
              ${Object.entries(s.relations)
                .filter(([, r]) => r.met)
                .map(([id, r]) => {
                  const n = NPCS[id];
                  if (!n) return '';
                  return `<div class="rel"><div class="rel-name" style="color:${n.color}">${n.name}</div><div class="rel-bars"><span>Симпатия ${Math.round(r.affinity)}</span><span>Доверие ${Math.round(r.trust)}</span></div></div>`;
                })
                .join('') || '<div class="empty">Познакомься с жителями города.</div>'}
              <div class="section-title">Дневник</div>
              <div class="log-list">${s.log
                .slice(-12)
                .reverse()
                .map((l) => `<div class="log-line">${l}</div>`)
                .join('')}</div>
            </div>
          </div>`;
        break;
      }
      case 'map': {
        html = `<div class="panel-head"><h2>Карта города</h2>${closeBtn}</div>
          <div class="map-layout">
            <canvas id="bigmap" width="660" height="480"></canvas>
            <div class="map-legend">
              <div class="section-title">Районы</div>
              ${DISTRICTS.map(
                (d) => `<div class="legend-row"><span class="lg-dot" style="background:${d.color}"></span><span>${d.name}</span><span class="muted">${d.danger > 0.3 ? 'опасно' : d.danger > 0.1 ? 'ночной' : 'спокойно'}</span></div>`,
              ).join('')}
              <div class="section-title">Метро</div>
              <button class="mbtn small" data-act="close-panel">Выйти на улицу</button>
            </div>
          </div>`;
        break;
      }
      case 'settings':
        html = `<div class="panel-head"><h2>Настройки</h2>${closeBtn}</div>
          <div class="settings">
            <label class="set-row">Общая громкость <input type="range" id="set-master" min="0" max="1" step="0.05" value="${this.game?.audio.volMaster ?? 0.7}" /></label>
            <label class="set-row">Музыка <input type="range" id="set-music" min="0" max="1" step="0.05" value="${this.game?.audio.volMusic ?? 0.55}" /></label>
            <label class="set-row">Звуки <input type="range" id="set-sfx" min="0" max="1" step="0.05" value="${this.game?.audio.volSfx ?? 0.8}" /></label>
            <div class="set-row">Качество графики
              <select id="set-quality">
                <option value="low">Низкое</option>
                <option value="medium">Среднее</option>
                <option value="high">Высокое</option>
              </select>
            </div>
            <div class="set-row"><button class="mbtn small" data-act="toggle-fps">Показать FPS</button></div>
            <div class="set-row"><label class="chk"><input type="checkbox" id="set-mouse-attack" ${this.game?.options.mouseAttack !== false ? 'checked' : ''} /> Атака по клику мыши</label></div>
            <div class="set-row"><label class="chk"><input type="checkbox" id="set-autosave" ${this.game?.options.autosave !== false ? 'checked' : ''} /> Автосохранение каждый час</label></div>
            <div class="set-row"><button class="mbtn small danger" data-act="delete-save">Удалить сохранение</button></div>
            <div class="panel-foot">Управление: WASD/стрелки — движение, E — действие, Пробел/J — атака, Shift — уклонение, 1-4 — способности, I/P/L/M — меню.</div>
          </div>`;
        break;
      case 'help':
        html = `<div class="panel-head"><h2>Как играть</h2>${closeBtn}</div>
          <div class="help">
            <p><b>Карасу-Сити</b> живёт своей жизнью: у каждого жителя есть расписание, а у города — день и ночь.</p>
            <p><b>Выживай.</b> Следи за здоровьем, энергией, голодом и стрессом. Спи дома, ешь в кафе, не гуляй ночью в опасных районах без нужды.</p>
            <p><b>Зарабатывай.</b> Работа в кафе, магазине, офисе или лаборатории. Карьера растёт с каждой сменой.</p>
            <p><b>Выбирай.</b> Говори с людьми, помогай, предавай, дружи. Они запомнят. Один выбор может закрыть целую ветку.</p>
            <p><b>Сражайся.</b> Пробел — атака, Shift — уклонение, 1-4 — способности гуля. У людей — оружие из инвентаря.</p>
            <p><b>Два пути.</b> Человек или гул. Следователь или хищник. Или третий путь — тот, что между.</p>
            <p class="muted">Сохранение — F5, загрузка — F9. Автосохранение — каждый игровой час.</p>
          </div>`;
        break;
      case 'shop': {
        const shop = SHOPS_LOCAL[this.shopId] || SHOPS_LOCAL.store;
        const items = shop.items.map((id) => ITEMS[id]).filter(Boolean);
        html = `<div class="panel-head"><h2>${shop.name}</h2>${closeBtn}</div>
          <div class="shop-cols">
            <div>
              <div class="section-title">Купить</div>
              <div class="shop-list">${items
                .map(
                  (it) => `<div class="shop-item">
                    <div class="inv-icon ${it.kind}"></div>
                    <div class="inv-info"><div class="inv-name">${it.name}</div><div class="inv-desc">${it.desc}</div></div>
                    <div class="shop-price">${fmtMoney(it.price)}</div>
                    <button class="mini" data-act="buy-item" data-id="${it.id}" ${s.player.money < it.price ? 'disabled' : ''}>Купить</button>
                  </div>`,
                )
                .join('')}</div>
            </div>
            <div>
              <div class="section-title">Продать</div>
              <div class="shop-list">${Object.entries(s.inventory)
                .map(([id, count]) => {
                  const it = ITEMS[id];
                  if (!it || it.quest || it.price <= 0) return '';
                  return `<div class="shop-item"><div class="inv-name">${it.name} ×${count}</div><div class="shop-price">${fmtMoney(it.sell)}</div><button class="mini" data-act="sell-item" data-id="${id}">Продать</button></div>`;
                })
                .join('') || '<div class="empty">Нечего продать.</div>'}</div>
              <div class="section-title">Кошелёк</div>
              <div class="money-big">${fmtMoney(s.player.money)}</div>
            </div>
          </div>
          ${
            this.shopId === 'clothing'
              ? `<div class="salon">
                  <div class="section-title">Салон «Кагэ» — сменить образ (800¥)</div>
                  <div class="salon-row"><span>Причёска</span><div class="swatches">${HAIR_STYLES.map(
                    (h, i) => `<button class="sw ${s.player.look.hair === i ? 'on' : ''}" data-act="set-hair" data-val="${i}" title="${h}">${i + 1}</button>`,
                  ).join('')}</div></div>
                  <div class="salon-row"><span>Цвет волос</span><div class="swatches colors">${HAIR_COLORS.map(
                    (c) => `<button class="sw color ${s.player.look.hairColor === c ? 'on' : ''}" style="background:${c}" data-act="set-haircolor" data-val="${c}"></button>`,
                  ).join('')}</div></div>
                  <div class="salon-row"><span>Цвет глаз</span><div class="swatches colors">${EYE_COLORS.map(
                    (c) => `<button class="sw color ${s.player.look.eyeColor === c ? 'on' : ''}" style="background:${c}" data-act="set-eyecolor" data-val="${c}"></button>`,
                  ).join('')}</div></div>
                </div>`
              : ''
          }`;
        break;
      }
      case 'work': {
        const job = JOBS[this.jobId];
        if (!job) break;
        const cur = s.job;
        const lvl = cur?.id === job.id ? cur.level : 0;
        html = `<div class="panel-head"><h2>${job.name}</h2>${closeBtn}</div>
          <div class="work-card">
            <p>${job.desc}</p>
            <div class="work-stats">
              <div><span>Оплата за смену</span><b>${fmtMoney(job.pay * (1 + Math.max(0, lvl - 1) * 0.3))}</b></div>
              <div><span>Длительность</span><b>${job.hours} ч</b></div>
              <div><span>Навык</span><b>${skillName(job.skill)}</b></div>
              <div><span>Карьера</span><b>${lvl ? job.titles[Math.min(lvl - 1, job.titles.length - 1)] : 'Не устроен'}</b></div>
            </div>
            <div class="req">Требования: ${job.req.stat ? `${skillName(job.req.stat)} ${job.req.level}` : 'нет'}</div>
            <button class="mbtn primary" data-act="work-start" data-job="${job.id}">Отработать смену (${job.hours} ч)</button>
          </div>`;
        break;
      }
      case 'metro':
        html = `<div class="panel-head"><h2>Метро «Карасу»</h2>${closeBtn}</div>
          <div class="metro-list">
            ${METRO_STOPS.map(
              (m) => `<button class="metro-stop" data-act="metro-go" data-x="${m.x}" data-y="${m.y}"><b>${m.name}</b><span>${m.desc}</span><em>150¥</em></button>`,
            ).join('')}
          </div>
          <div class="panel-foot">Поездка занимает 20 минут игрового времени.</div>`;
        break;
      case 'skills': {
        const gh = s.ghoul;
        html = `<div class="panel-head"><h2>Способности</h2>${closeBtn}</div>
          <div class="skills">
            <div class="section-title">Статус</div>
            <div class="cs-row"><span>Путь</span><b>${isGhoul(s) ? 'Гул' : 'Человек'}</b></div>
            <div class="cs-row"><span>Кагуне</span><b>${gh.type ? KAGUNE_TYPES.find((k) => k.id === gh.type)?.name : 'не пробуждён'}</b></div>
            <div class="cs-row"><span>Уровень</span><b>${gh.level}</b></div>
            <div class="cs-row"><span>Очки навыков</span><b>${gh.points}</b></div>
            ${
              gh.type
                ? `<div class="section-title">Дерево способностей</div>
                  <div class="skill-list">${(GHoul_SKILLS[gh.type] || [])
                    .map((sk, i) => {
                      const lvl = gh.skills[i] || 0;
                      const unlocked = lvl > 0;
                      return `<div class="skill ${unlocked ? 'unlocked' : ''}">
                        <div class="skill-info"><div class="skill-name">${sk.name} ${unlocked ? '· ур.' + lvl : ''}</div><div class="skill-desc">${sk.desc}</div></div>
                        <button class="mini" data-act="skill-up" data-i="${i}" ${!unlocked && gh.points < sk.cost ? 'disabled' : ''}>${unlocked ? 'Улучшить' : 'Открыть'} (${sk.cost})</button>
                      </div>`;
                    })
                    .join('')}</div>`
                : '<div class="empty">Кагуне ещё не пробуждён. Продолжай сюжет.</div>'
            }
            <div class="section-title">Маска</div>
            <button class="mbtn small" data-act="toggle-mask">${s.equipment.mask ? 'Снять маску' : 'Надеть маску'}</button>
          </div>`;
        break;
      }
      default:
        html = closeBtn;
    }
    card.innerHTML = html;
    if (this.panelName === 'map') this.drawBigMap();
    if (this.panelName === 'settings') this.bindSettings();
  }

  private bindSettings(): void {
    const opt = this.game?.options;
    const mouseEl = document.getElementById('set-mouse-attack') as HTMLInputElement | null;
    if (mouseEl && opt) {
      mouseEl.addEventListener('change', () => {
        opt.mouseAttack = mouseEl.checked;
        saveOptions(opt);
      });
    }
    const autoEl = document.getElementById('set-autosave') as HTMLInputElement | null;
    if (autoEl && opt) {
      autoEl.addEventListener('change', () => {
        opt.autosave = autoEl.checked;
        saveOptions(opt);
        this.toast(opt.autosave ? 'Автосохранение включено.' : 'Автосохранение выключено.');
      });
    }
    const a = this.game?.audio;
    if (!a) return;
    const bind = (id: string, cb: (v: number) => void) => {
      const el = document.getElementById(id) as HTMLInputElement | null;
      if (!el) return;
      el.addEventListener('input', () => cb(parseFloat(el.value)));
    };
    bind('set-master', (v) => {
      a.volMaster = v;
      a.applyVolumes();
    });
    bind('set-music', (v) => {
      a.volMusic = v;
      a.applyVolumes();
    });
    bind('set-sfx', (v) => {
      a.volSfx = v;
      a.applyVolumes();
    });
    const q = document.getElementById('set-quality') as HTMLSelectElement | null;
    if (q) {
      q.value = this.quality;
      q.addEventListener('change', () => {
        this.quality = q.value as typeof this.quality;
        this.toast('Качество: ' + q.value);
      });
    }
  }

  private drawBigMap(): void {
    const cv = document.getElementById('bigmap') as HTMLCanvasElement;
    if (!cv || !this.game) return;
    const ctx = cv.getContext('2d')!;
    const map = this.game.maps.city;
    ctx.fillStyle = '#0a0c12';
    ctx.fillRect(0, 0, 660, 480);
    const sx = 660 / map.w;
    const sy = 480 / map.h;
    for (const d of DISTRICTS) {
      ctx.fillStyle = d.color + '44';
      ctx.fillRect(d.x * sx, d.y * sy, d.w * sx, d.h * sy);
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.font = '10px "Courier New", monospace';
      ctx.fillText(d.name.split('«')[0].trim(), d.x * sx + 6, d.y * sy + 14);
    }
    ctx.fillStyle = '#2a2d38';
    ctx.fillRect(0, 52 * sy, 660, 6 * sy);
    ctx.fillRect(0, 104 * sy, 660, 6 * sy);
    ctx.fillRect(62 * sx, 0, 6 * sx, 480);
    ctx.fillRect(148 * sx, 0, 6 * sx, 480);
    ctx.fillStyle = '#565c6a';
    for (const b of this.game.world.buildings) ctx.fillRect(b.x * sx, b.y * sy, b.w * sx, b.h * sy);
    const p = this.game.player;
    ctx.fillStyle = '#ff3a5a';
    ctx.beginPath();
    ctx.arc((p.x / 24) * sx, (p.y / 24) * sy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.stroke();
  }

  private changeStyle(kind: 'hair' | 'hairColor' | 'eyeColor', val: string): void {
    if (!this.game) return;
    const COST = 800;
    if (this.game.state.player.money < COST) {
      this.toast('Не хватает денег на смену образа.');
      return;
    }
    const look = this.game.state.player.look as any;
    if (look[kind] === (kind === 'hair' ? parseInt(val) : val)) return;
    this.game.state.player.money -= COST;
    if (kind === 'hair') look.hair = parseInt(val);
    else look[kind] = val;
    this.game.audio.sfx('pickup');
    this.toast('Новый образ готов.');
    this.renderPanel();
    this.refresh();
  }

  private buyItem(id: string): void {
    if (!this.game) return;
    const it = ITEMS[id];
    if (!it) return;
    if (this.game.state.player.money < it.price) {
      this.toast('Недостаточно денег.');
      return;
    }
    this.game.state.player.money -= it.price;
    this.game.addItem(id, 1);
    this.game.notePurchase();
    this.renderPanel();
    this.refresh();
  }

  private sellItem(id: string): void {
    if (!this.game) return;
    const it = ITEMS[id];
    if (!it || !this.game.state.inventory[id]) return;
    this.game.state.inventory[id]--;
    if (this.game.state.inventory[id] <= 0) delete this.game.state.inventory[id];
    this.game.state.player.money += it.sell;
    this.game.audio.sfx('pickup');
    this.renderPanel();
    this.refresh();
  }

  private upgradeSkill(i: number): void {
    if (!this.game) return;
    const gh = this.game.state.ghoul;
    if (!gh.type) return;
    const sk = (GHoul_SKILLS[gh.type] || [])[i];
    if (!sk) return;
    const lvl = gh.skills[i] || 0;
    if (gh.points < sk.cost) {
      this.toast('Недостаточно очков навыков.');
      return;
    }
    gh.points -= sk.cost;
    gh.skills[i] = lvl + 1;
    this.game.state.stats.ghoulPower += 0.5;
    this.game.audio.sfx('levelup');
    this.toast(`Способность открыта: ${sk.name}`);
    this.renderPanel();
  }

  private callNpc(id: string): void {
    if (!this.game) return;
    const n = NPCS[id];
    const rel = this.game.state.relations[id];
    if (!n || !rel) return;
    if (rel.affinity < 15) {
      this.toast(`${n.name} не отвечает.`);
      return;
    }
    rel.affinity = Math.min(100, rel.affinity + 2);
    const lines = [
      'Привет. Рад(а) слышать тебя.',
      'Сейчас не очень удобно. Перезвони позже?',
      'Я как раз думал(а) о тебе. Что-то случилось?',
      'Давай встретимся в «Акари». Мне нужно поговорить.',
    ];
    this.toast(`${n.name}: «${lines[Math.floor(Math.random() * lines.length)]}»`);
    this.game.audio.sfx('pickup2');
    this.renderPanel();
  }

  private replyNpc(id: string, i: number): void {
    if (!this.game) return;
    const rel = this.game.state.relations[id];
    if (!rel) return;
    const delta = i === 0 ? 3 : i === 1 ? 1 : -2;
    rel.affinity = Math.max(-100, Math.min(100, rel.affinity + delta));
    this.toast('Сообщение отправлено.');
    this.renderPanel();
  }

  showEnding(id: string): void {
    const e = ENDINGS[id] || ENDINGS.ending_normal;
    this.closePanel();
    this.hud.classList.add('hidden');
    if (this.game) this.game.paused = true;
    this.dialogueEl.classList.add('hidden');
    this.endingEl.classList.remove('hidden');
    const k = document.getElementById('ending-kicker');
    if (k) k.textContent = e.tone === 'secret' ? 'СЕКРЕТНАЯ КОНЦОВКА' : e.tone === 'good' ? 'ХОРОШАЯ КОНЦОВКА' : e.tone === 'bad' ? 'ТЬМА' : 'КОНЦОВКА';
    const t = document.getElementById('ending-title');
    if (t) t.textContent = e.title;
    const p = document.getElementById('ending-text');
    if (p) p.textContent = e.text;
    const st = document.getElementById('ending-stats');
    if (st && this.game) {
      const s = this.game.state;
      st.innerHTML = `<div><span>Дней прожито</span><b>${s.day}</b></div><div><span>Побед</span><b>${s.kills}</b></div><div><span>Друзей</span><b>${
        Object.values(s.relations).filter((r) => r.affinity > 60).length
      }</b></div><div><span>Деньги</span><b>${fmtMoney(s.player.money)}</b></div>`;
    }
    this.game?.audio.setMode('sad');
  }
}

function clampN(v: number, a: number, b: number): number {
  return v < a ? a : v > b ? b : v;
}

function skillName(k: string): string {
  const map: Record<string, string> = {
    strength: 'Сила',
    intellect: 'Интеллект',
    charisma: 'Харизма',
    observation: 'Наблюдательность',
    combat: 'Боевой навык',
    ghoulPower: 'Сила гуля',
    repHuman: 'Репутация (люди)',
    repGhoul: 'Репутация (гули)',
    repCCG: 'Репутация (CCG)',
    stress: 'Стресс',
  };
  return map[k] || k;
}

const SHOPS_LOCAL: Record<string, { name: string; items: string[] }> = {
  cafe: { name: 'Кафе «Акари»', items: ['coffee', 'cake', 'sandwich', 'water'] },
  store: { name: 'Магазин 24/7', items: ['onigiri', 'sandwich', 'water', 'energy_drink', 'bandage', 'medicine'] },
  clothing: { name: '«Кагэ-Мод»', items: ['clothes_hoodie', 'clothes_jacket', 'clothes_coat', 'clothes_school', 'clothes_kimono', 'clothes_tshirt', 'mask_half'] },
  mall: { name: '«Юмэ-Плаза»', items: ['clothes_hoodie', 'clothes_jacket', 'clothes_tshirt', 'umbrella', 'charm'] },
  blackmarket: { name: 'Тайный продавец', items: ['knife', 'pipe', 'mask_half', 'rc_cell'] },
};

const METRO_STOPS = [
  { name: 'Ханами', desc: 'Жилой район', x: 30, y: 46 },
  { name: 'Торговая улица', desc: 'Магазины и кафе', x: 26, y: 60 },
  { name: 'Центр', desc: 'Больница, полиция, офисы', x: 104, y: 60 },
  { name: 'Ночной квартал', desc: 'Клубы и бары', x: 167, y: 60 },
  { name: 'Заброшенный квартал', desc: 'Склады и руины', x: 20, y: 112 },
  { name: 'Университет', desc: 'Кампус «Тэйто»', x: 170, y: 20 },
];
