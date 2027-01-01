import {divert,decoyOptions} from './decoy';
import {printScale} from './skyLegacy';
import {crossPass,passChoices} from './skyPass';
import {findChest,readChest,shoalInbox} from './shoal';
import {familyChoice,bookmarkInbox,receiveBookmark} from './bookmark';
import {signMargin,marginPanel,openGates,sendKey} from './inkMargin';
import {cupChoice,signChoice,fireChoice,firePanel} from './returnFire';
import {answerSecond,secondPanel} from './secondVoice';
import {pledgePanel,pledgePlace} from './packPledge';
import {circlePanel,circleAction} from './moonCircle';
import {setDial,dialPanel} from './sundial';
import {benchAnswer,benchPanel} from './benches';
import {agenda,appointments,reveal} from './agenda';
import {bindChronicle} from './chronicle';
import {historyText,historyTitle,publicLines,sharedLines} from './journal';
import {keyAction,keyPanel} from './landingKey';
import {landingAction,landingPanel} from './landing';
import {songPanel,passVerse} from './refrain';
import {wingsPanel,wingsAction} from './wings';
import {callEquinox} from './equinox';
import {dawnAction,dawnPanel} from './dawn';
import {passSilk} from './silk';
import {recoverLine} from './lostLine';
import {colonyPanel,inviteColony,replyColony,takeSpindle} from './colony';
import {bindMargins} from './margins';
import {lanternPanel,bindLantern} from './shrineLantern';
import {bellInbox,bindBell} from './bell';
import {bindMountain} from './mountain';
import {echoPanel,answerEcho} from './echo';
import {collectSeal,sealPanel,protect,isSeal,sealHistory} from './nightWatch';
import {hearingPanel,respondHearing} from './vampireHearing';
import {replyToKin,signPanel,answerSign} from './thresholdStory';
import {replacementTable,replacements} from './replacement';
import {askGuide,answerGuide,chooseTrail,guideInbox} from './frostTrail';
import {glassPanel,bindGlass} from './glassMemory';
import {bindLessons} from './lessonArchive';

import {aidBook,offerPanel,respondHome,familyRepairView,payFamilyRepair} from './familyRepair';
import {repairsView,bindRepairs} from './repairs';
import {teamPanel,meetTeam,syncContract} from './team';
import {pensionOf} from './sim';
import {board,desk,listings} from './careerView';
import {applyCareer,careerAction,manualOnly,secretAccess} from './careers';
import {haircuts,portrait,editor,draw,generate,measurements,known,identity,appeal,introduction,reciprocates,civilian} from './portrait';
import {familyWalk,giveFood,giveVet} from './familyWalk';
import {medicalAction,medicinePanel} from './medicine';
import {mindPanel} from './mind';
import {annualFinancePanel} from './annualFinance';
import {holdCouncil} from './hybridCouncil';
import {bindBook} from './witchBook';
import {peaceNotice,requestPeace} from './inkCourt';
import {settleCourtDebt} from './courtDebt';
import {takeFallenTrial} from './fallenTrial';
import {closeWeaveOrder,openWeaveOrder} from './weaveOrder';
import {useCache} from './winterCache';
import {weighVision} from './bansheeVision';
import {giveWarning,readVision,relocateWithWarning} from './bansheeWarning';
import {moonGuide,patrolRegion} from './wolfPatrol';
import {changeMemorial} from './ghostMemorial';
import {completeCourtOrder} from './fairyCourt';
import {startLairProject} from './dragonLair';
import { useVolume } from './lichArchive';
import { teachAtShrine } from './shrineTeaching';
import {signChart,coastNotice} from './tideChart';
import {takeBreath} from './breath';
import { exploreCoast } from './sirenCoast';
import { takeWitchLesson } from './witchMentoring';
import {witnessInbox,replyToArchive} from './witness';
import { changeIdentity,standBy } from './vampireIdentity';
import { festivalPanel, joinFestival } from './festivals';
import { helpOffer,helpMove,SETTLING, FAMILY_EVENT } from './familyEvents';
import {everydayPanel,socialPanel,lookView,searchBox} from './everydayView';
import {activity,socialAction,giftAsset,renameAsset} from './everyday';
import {marketPanel} from './assetMarketView';
import {seedMarkets,listAsset,cancelOffer,buyUsed,bidAsset} from './assetMarket';
import {assetPanel,shopCalendar,inheritedCareView} from './assetView';
import {fitInheritedCare,resumeCare,ownedAssets,assetIncome,hasHome,canBuyNew,purchaseAsset,manageAsset,bestTransport,wearTravel,seasonLabel,rarities} from './assets';
import {manageEnterprise,leaveEnterprise,employmentOf,staffWage,roles,employeeTitle} from './enterprise';
import {roleContracts,compareWorkers,hiringComparison,successionHint,willShop,employmentView} from './enterpriseView';
import {buyCompanion,petAction,careCatalog,migrateCompanions} from './companions';
import {court,currentCase,openCase} from './justice';
import {publicityAction} from './publicity';
import {companionPanel,lawPanel,famePanel} from './societyView';
import {studyPair,pairBlock,workAction,studyAction,loanAction,saleValue,sellProperty,adopt,healthAction} from './life';
import {workplace,schoolLife,credit,adoption,clinic} from './lifeView';
import {atlas,businesses,courses,fare,province} from './atlas';
import {enroll,jobGate,schoolGate,pay,rent,commission,tuition,business} from './markets';
import {join,leave,council,nextFaction} from './territories';
import {nature,schools,elements} from './lineage';
import {unlockForms} from './forms';
import {abilityList,natureView,ritual,progress} from './natureView';
import {cast} from './powers';
import {estateFood,candidatePreviews,willAssets,placementHint,willPets,willCash,familyMap,archive,kinInfo} from './familyView';
import {cashPlan,inheritancePlan,continuationFamily,related,relatives,successors,switchHero} from './family';
// ─── Интерфейс годового симулятора: карточки, журнал, вкладки
import { wingBalance, clamp, fmtMoney, type Rng } from './core';
import { CALLINGS, DATE_METHODS, ERAS, JOBS, PETS, PROPERTY_CATALOG, REGIONS, SCHOOLS, TRAITS, eraOfYear, artifactEffectText, PROPERTY_BY_ID, propertyEffectText, ILLNESSES, type DateMethod } from './data';
import { makeRng } from './core';
import { RACES, RACE_LIST, RACE_START, SECRET_FORMS } from './races';
import {
  addRel, ageOf, bioLine, cureIllness, ensureRel, getRel, marry, orientationOk, personAlive, recordHistory, resolveEvent,
  factionDeclareWar, factionMakePeace, factionRecruit, factionTax,
  travelArrival, updateGoals, vocationWork, yearTick, type World,
} from './sim';
import { PLAYER_EVENTS } from './events';
import {
  autosave, loadBackup, deleteSlot, exportJson, importJson, listSlots, loadAutosave, loadSlot, saveSlot,
} from './save';
import { restoreUnlocks, ACHIEVEMENTS, checkAchievements, checkUnlocks, isUnlocked, lockHint } from './unlock';
import {
  fameOf, lifeScore, makePerson, makeWorld, rebirth, spawnChild, worldRng, WORLD_VERSION,
} from './model';
import { ensureDynasty } from './sim';
import type { GameEvent, Gender, Person, RaceId, World as W } from './types';

import { diary, esc, skyline, vitals, years } from './journal';
import { regionNameOf, relationLabel } from './model';
import { pickPlayerEvent } from './sim';
import { MAX_SLOTS } from './save';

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
  surname: string;
  year: number;
  appearance: string;
  siblings: number;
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
  private lines:RaceId[]=['vampire','werewolf'];
  private element:string=elements[0];
  private tab: TabId = 'life';
  private screen: 'menu' | 'create' | 'game' | 'death' = 'menu';
  private sound = true;
  private dailyQuery = '';
  private dailyCategory = '';
  private searchQueries: Partial<Record<TabId,string>> = {};
  private design=generate("start");
  private create: Creation = { mode: 'random', name: '', surname: '', year: 1200, appearance: '', siblings: 1, gender: 'f', race: 'human', region: 'northwood', origin: 'family' };
  private modalOpen = false;
  private sameWorld = false;
  private showTree = false;
  private archiveOpen=false;
  private treeZoom=100;
  private branch=0;
  private storageWarning = false;

  private checkpoint(): boolean {
    if (!this.w) return false;
    const ok = autosave(this.w);
    if (!ok && !this.storageWarning) this.toast('Мир не сохранён. Скачай файл в разделе «Сводка».');
    this.storageWarning = !ok;
    return ok;
  }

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
        ${skyline()}
        <div class="menu-hero">
          <div class="menu-logo">ИНАЯ ЖИЗНЬ</div>
          <div class="menu-sub">МИР ЧУДОВИЩ</div>
          <div class="menu-tag">Одна жизнь открывает историю целого рода.</div>
        </div>
        <div class="menu-btns">
          <button class="mbtn primary" id="m-new">Новая жизнь</button>
          <button class="mbtn" id="m-continue" ${hasAuto ? '' : 'disabled'}>Продолжить</button>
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
          <button class="mbtn" id="s-file">Загрузить из файла</button>
          <input type="file" id="s-open" accept=".json,application/json" hidden />
          ${loadBackup()?'<button class="mbtn" id="s-restore">Восстановить резервную копию</button>':''}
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
    const file = this.root.querySelector<HTMLInputElement>('#s-open')!;
    this.on('#s-file','click',()=>file.click());
    this.on('#s-open','change',async () => {
      const chosen = file.files?.[0];
      if (!chosen) return;
      try {
        this.root.querySelector<HTMLTextAreaElement>('#s-json')!.value = await chosen.text();
        this.root.querySelector<HTMLButtonElement>('#s-import')!.click();
      } catch { this.toast('Не удалось прочитать файл'); }
      file.value = '';
    });
    this.on('#s-import', 'click', () => {
      const ta = this.root.querySelector('#s-json') as HTMLTextAreaElement;
      try {
        const w = importJson(ta.value);
        if (w.playerId == null) throw new Error('В мире нет активного героя');
        if (loadAutosave() && !window.confirm('Заменить автосохранение импортированным миром? Ручные слоты сохранятся.')) return;
        this.startWorld(w);
        this.toast('Мир импортирован');
      } catch (err) {
        this.toast('Ошибка импорта: ' + (err as Error).message);
      }
    });
    this.on('#s-restore','click',()=>{
      const backup=loadBackup();
      if(!backup||backup.playerId==null)return this.toast('Не удалось прочитать копию');
      const hero=backup.people.get(backup.playerId)!;
      if(window.confirm(`Восстановить предыдущую запись? ${hero.name} ${hero.surname} · ${backup.year} г. Текущее автосохранение будет заменено.`))this.startWorld(backup);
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
      if (!w) { this.toast('Не удалось прочитать слот'); return; }
      if (!loadAutosave() || window.confirm('Открыть этот мир вместо текущего автосохранения?')) this.startWorld(w);
    }));
    this.root.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => {
      if (!window.confirm('Удалить этот мир из слота?')) return;
      if (!deleteSlot((b as HTMLElement).dataset.del!)) this.toast('Ошибка удаления');
      this.renderSlots();
    }));
    this.on('#sl-back', 'click', () => this.renderMenu());
  }

  // ── создание персонажа ──
  private renderCreate(): void {
    this.screen = 'create';
    const c = this.create;
    const races = RACE_LIST.filter(isUnlocked);
    const locked = RACE_LIST.filter(r => !isUnlocked(r));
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
            <label class="field"><span>Имя</span><input id="c-name" maxlength="30" value="${esc(c.name)}" placeholder="Имя"/></label>
            <label class="field"><span>Фамилия</span><input id="c-surname" maxlength="30" value="${esc(c.surname)}" placeholder="Фамилия рода"/></label>
            <label class="field"><span>Пол</span>
              <select id="c-gender">
                <option value="f" ${c.gender === 'f' ? 'selected' : ''}>Женский</option>
                <option value="m" ${c.gender === 'm' ? 'selected' : ''}>Мужской</option>
              </select>
            </label>
            ${editor(this.design,c.gender)}<label class="field"><span>Особые приметы</span><input id="c-look" maxlength="70" value="${esc(c.appearance)}"/></label>
            ${this.sameWorld ? `<div>Год рождения · ${this.w!.year}</div>` : `
            <div class="era-fields">
              <label class="field"><span>Эпоха</span><select id="c-era">${ERAS.map(e=>`<option value="${e.start}" ${eraOfYear(c.year).id===e.id?'selected':''}>${e.name}</option>`).join('')}</select></label>
              <label class="field"><span>Год рождения</span><input id="c-year" type="number" min="1200" max="9999" value="${c.year}"/></label>
            </div>`}
            <label class="field"><span>Братья и сёстры в семье</span><select id="c-sibs">${[0,1,2,3,4,5].map(i=>`<option ${c.siblings===i?'selected':''}>${i}</option>`).join('')}</select></label>
` : ''}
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
          ${locked.length ? `<details><summary>Закрытые расы · ${locked.length}</summary>${locked.map(r=>`<button disabled class="race-card locked" data-race="${r}">${RACES[r].icon} ${esc(lockHint(r))}</button>`).join('')}</details>` : ''}
          ${c.race==='hybrid'?this.lines.map((line,i)=>`<label class="field"><span>Линия ${i+1}</span><select id="line${i}">${RACE_LIST.filter(r=>r!=='hybrid'&&isUnlocked(r)).map(r=>`<option value="${r}" ${line===r?'selected':''}>${RACES[r].name}</option>`).join('')}</select></label>`).join(''):''}
          ${c.race==='dragon'?`<label class="field"><span>Стихия</span><select id="element">${elements.map(x=>`<option ${x===this.element?'selected':''}>${x}</option>`).join('')}</select></label>`:''}
          <label class="field"><span>Регион</span>
            <select id="c-region">
              ${REGIONS.map((r) => `<option value="${r.id}" ${c.region === r.id ? 'selected' : ''}>${r.name}</option>`).join('')}
            </select>
          </label>
          <label class="field"><span>Происхождение</span>
            <select id="c-origin">
              <option value="family" ${c.origin === 'family' ? 'selected' : ''}>Полная семья</option>
              <option value="mixed" ${c.origin==='mixed'?'selected':''}>Смешанная семья</option>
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
    this.on('#c-surname','input',e=>{c.surname=(e.target as HTMLInputElement).value;});
    this.on('#shuffle-face','click',()=>{this.design=generate(String(Math.random()));this.renderCreate();});
    this.root.querySelectorAll<HTMLInputElement|HTMLSelectElement>('[data-face]').forEach(el=>{
      el.oninput=()=>{
        this.design[el.dataset.face as keyof typeof this.design]=Number(el.value);
        const output=el.parentElement?.querySelector('output');if(output)output.textContent=el.value;
        this.root.querySelector('#preview')!.innerHTML=draw(this.design,22,120,c.gender);
      };
    });
    this.on('#c-look','input',e=>{c.appearance=(e.target as HTMLInputElement).value;});
    this.on('#c-sibs','change',e=>{c.siblings=Number((e.target as HTMLSelectElement).value);});
    this.on('#c-era','change',e=>{
      c.year=Number((e.target as HTMLSelectElement).value);
      this.root.querySelector<HTMLInputElement>('#c-year')!.value=String(c.year);
    });
    this.on('#c-year','input',e=>{
      c.year=Number((e.target as HTMLInputElement).value);
      this.root.querySelector<HTMLSelectElement>('#c-era')!.value=String(eraOfYear(c.year).start);
    });
    this.on('#c-name', 'input', (e) => { this.create.name = (e.target as HTMLInputElement).value; });
    this.on('#c-gender', 'change', (e) => { c.gender=(e.target as HTMLSelectElement).value as Gender;
      const style=this.root.querySelector<HTMLSelectElement>('[data-face="style"]')!;
      haircuts(c.gender).forEach((name,i)=>style.options[i].text=name);
      this.root.querySelector<HTMLElement>('#beard-row')!.hidden=c.gender!=='m';
      this.root.querySelector('#preview')!.innerHTML=draw(this.design,22,120,c.gender); });
    this.on('#c-region', 'change', (e) => { this.create.region = (e.target as HTMLSelectElement).value; });
    this.on('#c-origin', 'change', (e) => { this.create.origin = (e.target as HTMLSelectElement).value; });
    this.lines.forEach((_,i)=>this.on('#line'+i,'change',e=>{
      const value=(e.target as HTMLSelectElement).value as RaceId;
      if(this.lines[1-i]===value)this.lines[1-i]=this.lines[i];
      this.lines[i]=value;this.renderCreate();
    }));
    this.on('#element','change',e=>{this.element=(e.target as HTMLSelectElement).value;});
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
    const c = this.create;
    const manual = c.mode === 'manual';
    if (!this.sameWorld && manual) {
      if (!Number.isInteger(c.year) || c.year < 1200 || c.year > 9999) { this.toast('Выбери год от 1200 до 9999'); return; }
      w.year = c.year;
    }
    if (!this.sameWorld && loadAutosave() && !window.confirm('Начать новый мир и заменить автосохранение? Ручные слоты сохранятся.')) return;
    const rng = worldRng(w);
    const player = makePerson(w,rng,{
      race:c.race, gender:manual?c.gender:rng.pick(['f','m'] as Gender[]), region:c.region, isPlayer:true,
      name:manual && c.name.trim() || undefined, surname:manual && c.surname.trim() || undefined,
      born:w.year, origin:c.origin
    });
    if(manual)player.face={...this.design};
    player.appearance=manual&&c.appearance.trim()||'Без особых примет';
    if(c.race==='hybrid'){nature(player).origins=[...this.lines];player.secondRace=this.lines[1];}
    if(c.race==='dragon')nature(player).element=this.element;
    if (c.origin==='mixed' || c.origin === 'family' || c.origin === 'adopted' || c.origin === 'ancient') {
      const isAdopted = c.origin === 'adopted';
      const randomRace = (): RaceId => civilian(rng);
      // приёмная семья: родители совершенно случайные (человек или любая другая раса)
      const parentRace: RaceId = isAdopted
        ? randomRace()
        : (c.race === 'hybrid' ? this.lines[0] : c.race);
      const motherRace: RaceId = isAdopted
        ? (rng.chance(0.7) ? parentRace : randomRace())
        : c.race==='hybrid'?this.lines[1]: c.origin==='mixed' ? rng.pick(RACE_START.filter(r=>r!==parentRace)) : parentRace;
      // родители минимум на 16 лет старше игрока (у игрока на рождении 0 лет)
      const father = makePerson(w, rng, { race: parentRace, gender: 'm', region: c.region, born: w.year - rng.range(24, 40) });
      const mother = makePerson(w, rng, { race: motherRace, gender: 'f', region: c.region, born: w.year - Math.max(22, 16) - rng.range(0, 16) });
      if (!isAdopted) {
        // родная семья носит фамилию игрока
        father.surname = player.surname;
        mother.surname = player.surname;
      }
      const pair=(a:Person,b:Person,year:number)=>{
        a.spouseIds.push(b.id);b.spouseIds.push(a.id);
        const links=ensureRel(a,b,year);
        for(const link of [links.a,links.b]){
          link.met=true;link.knowledge='personal';link.type='spouse';link.affection=75;link.trust=70;
        }
        w.marriages++;
        w.history.push({year,type:'Семья',title:`Брак · ${a.name} и ${b.name}`,text:'Начало семейной ветви.',people:[a.id,b.id]});
      };
      pair(father,mother,w.year-5);
      if(c.origin==='ancient'||c.origin==='mixed'){
        for(const parent of [father,mother]){
          const grandpa=makePerson(w,rng,{race:parent.race,gender:'m',born:parent.born-27,region:c.region,surname:parent.surname});
          const grandma=makePerson(w,rng,{race:parent.race,gender:'f',born:parent.born-25,region:c.region,surname:parent.surname});
          pair(grandpa,grandma,parent.born-2);
          parent.parents=[grandpa.id,grandma.id];
          passSilk(w,parent);
          for(const elder of [grandpa,grandma]){
            elder.children.push(parent.id);
            addRel(parent,elder,parent.born,{trust:45,affection:55});
            addRel(elder,parent,parent.born,{trust:45,affection:55});
          }
          const side=spawnChild(w,rng,grandpa,grandma,{born:parent.born+2,region:c.region});
          spawnChild(w,rng,side,null,{born:w.year-1,region:c.region});
        }
        player.gift={from:father.parents[0],stat:c.origin==='ancient'?'magic':'agility',active:false};
        w.history.sort((a,b)=>a.year-b.year);
      }
      player.parents = [father.id, mother.id];
      if(c.origin!=='adopted')passSilk(w,player);
      father.children.push(player.id);
      mother.children.push(player.id);
      addRel(player, father, w.year, { affection: 45, trust: 40, loyalty: 35 });
      addRel(player, mother, w.year, { affection: 45, trust: 40, loyalty: 35 });
      addRel(father, player, w.year, { affection: 55, loyalty: 45 });
      addRel(mother, player, w.year, { affection: 55, loyalty: 45 });
      // братья/сёстры: 1–3 штуки уже на момент рождения игрока (старше на 0–5 лет)
      const sibs = manual ? c.siblings : rng.range(1, 3);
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
        player.bio.push({ year: w.year, text: `Усыновлён(а) в семью ${father.name} ${father.surname} и ${mother.name}.` });
        recordHistory(w, 'Род', `Приёмная семья: ${player.name} ${player.surname}`, `Родители — ${father.name} и ${mother.name}.`, [player.id, father.id, mother.id]);
      }
    } else if (c.origin === 'lone') {
      player.origin = 'сирота';
      player.secrets.push('происхождение неизвестно');
      player.money = Math.max(500, player.money - 2000);
    } else {
      player.secrets.push('никто не знает, откуда ты');
    }

    if(!this.sameWorld){
      for(let i=0;i<36;i++)makePerson(w,rng,{gender:rng.chance(.5)?'m':'f',race:civilian(rng),region:i<12?c.region:rng.pick(w.regions).id,born:w.year-rng.range(0,55)});
    }
    w.playerId = player.id;
    w.playerDead = false;
    ensureDynasty(w, player.surname, w.year, rng);
    recordHistory(w, 'Рождение', `${player.name} ${player.surname} родился(ась)`, `Место рождения · ${regionNameOf(w,c.region)}.`, [player.id]);
    this.startWorld(w);
  }

  private startWorld(w: W): void {
    restoreUnlocks(w);
    this.w = w;
    this.dailyQuery='';this.dailyCategory='';this.searchQueries={};
    seedMarkets(w);
    w.flags.settlement ??= w.year;
    this.branch=0; this.showTree=false; this.archiveOpen=false;
    this.rng = worldRng(w);
    this.screen = 'game';
    this.tab = 'life';
    this.renderGame();
  }

  // ── основной экран ──
  private renderGame(): void {
    const w = this.w!;
    const p = this.player();
    if (!p || p.died != null) { this.renderDeath(); return; }
    syncContract(w,p);migrateCompanions(w,p);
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
          <button class="avatar" id="g-avatar" aria-label="Профиль">${portrait(p,w.year,38)}</button>
          <div class="who">
            <div class="who-name">${esc(p.name)} ${esc(p.surname)}</div>
            <div class="who-sub">${def.name} · ${years(age)} · ${def.stages[p.rank] ?? ''} · ${eraOfYear(w.year).name}</div>
          </div>
          <div class="money">
            <div class="money-val">${fmtMoney(p.money)}</div>
            <div class="money-sub">Банк: ${fmtMoney(p.bank)}</div>
          </div>
        </div>
        <div class="sectionbar" id="g-section"><span>${TABS.find(t=>t.id===this.tab)?.name}</span><span>${SEASONS[w.year%4]} · ${w.year} г.</span></div>
        <div class="content" id="g-content">${this.tabHtml(this.tab)}</div>
        ${vitals(p)}
        <div class="yearbar">
          <button class="yearbtn" id="g-year">＋ Прожить год · ${w.year+1}</button>
        </div>
        <nav class="bottomnav" aria-label="Разделы игры">
          ${TABS.map((t) => `<button class="navbtn ${this.tab === t.id ? 'on' : ''}" data-tab="${t.id}"><span>${t.icon}</span>${t.name}</button>`).join('')}
          <button class="navbtn" id="more"><span>•••</span>Ещё</button>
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

    this.root.querySelectorAll<HTMLButtonElement>('[data-appointment]').forEach(button=>button.addEventListener('click',()=>{
      const {who,appointment,year}=button.dataset;
      if(!button.isConnected||Number(who)!==w.playerId||Number(year)!==w.year)return;
      const item=appointments(w,p)[Number(appointment)];
      if(!item)return;
      this.tab=item.tab;
      if(item.tab==='family'){this.archiveOpen=!!item.archive;this.showTree=false;}
      this.renderGame();
      const go=()=>{if(this.tab===item.tab&&this.w===w&&p.id===w.playerId)reveal(this.root,item)};
      if(typeof requestAnimationFrame==='function')requestAnimationFrame(go);else go();
    }));
    this.root.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
      this.beep();
      this.tab = (b as HTMLElement).dataset.tab as TabId;
      this.root.querySelector('#g-content')!.scrollTop = 0;
      this.renderGame();
      const c2 = this.root.querySelector('#g-content') as HTMLElement | null;
      if (c2) c2.scrollTop = 0; // смена вкладки — к началу
    }));
    if (['job','assets','world','summary'].includes(this.tab)) {
      this.root.querySelector('.bottomnav')!.classList.add('expanded');
      this.root.querySelector('#more')!.innerHTML='<span>⌄</span>Скрыть';
    }
    this.on('#more','click',()=>{
      const nav=this.root.querySelector('.bottomnav')!;
      const expanded=nav.classList.toggle('expanded');
      this.root.querySelector('#more')!.innerHTML=expanded?'<span>⌄</span>Скрыть':'<span>•••</span>Ещё';
    });
    this.on('#vitals','click',()=>this.renderProfile());
    this.on('#g-avatar', 'click', () => { this.beep(); this.renderProfile(); });
    this.on('#g-year', 'click', () => this.endYear());
    this.bindTabEvents();
    this.checkpoint();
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
    const clean=sharedLines(w);
    const log = w.log.slice(-40).reverse().map((l) => {
      const [y, t] = l.split('|');
      return `<div class="logline"><span>${y}</span>${esc(clean(t??''))}</div>`;
    }).join('');
    const chronicle = w.playerChronicle.slice(-10).map(clean).reverse().map((c) => `<div class="logline">${esc(c)}</div>`).join('');
    return `
      ${jailBanner}
      ${p.mind?.crisis?mindPanel(w,p):''}
      ${lawPanel(w,p)}
      ${agenda(w,p)}
      ${diary(w,p)}
      ${this.secretFormHtml(w, p)}
      ${this.dynastyHtml(w, p)}
      <div class="box">
        <div class="boxtitle">${def.icon} ${esc(p.name)} ${esc(p.surname)} · ${def.stages[p.rank]}</div>
        <div class="mini">Место: ${esc(regionNameOf(w,p.location))} · Деньги: ${fmtMoney(p.money)} · Опыт: ${p.stats.level} ур.</div>
        <div class="traits">${p.traits.map((t) => `<span class="tag">${esc(TRAITS[t]?.name ?? t)}</span>`).join('')}</div>
      </div>
      ${this.statsBars(p)}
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

  private relRow(w: W, p: Person, other: Person, kinLabel?:string): string {
    const rel = getRel(p, other.id);

    const label = other.died != null ? `† ${other.died - other.born} лет` : `${ageOf(w, other)} лет`;
    const type = !kinLabel && rel?.type && rel.type !== 'stranger' ? rel.type : '';
    const aff = rel?.affection ?? 0;
    const typeNames: Record<string, string> = {
      friend: 'друг', bestfriend: 'лучший друг', lover: 'возлюбленный', partner: 'партнёр',
      spouse: 'супруг(а)', relative: 'родственник', mentor: 'наставник', student: 'ученик',
      ally: 'союзник', enemy: 'враг', rival: 'соперник', acquaintance: 'знакомый', faction: 'член фракции',
      crush: 'симпатия', ex: 'бывшие',
    };
    return `
      <div class="cardrow" data-person="${other.id}">
        ${portrait(other,w.year,40)}
        <div class="cbody">
          <div class="ctitle">${esc(other.name)} ${esc(other.surname)} ${kinLabel ? `<span class="reltag">${kinLabel}</span>` : ''} ${other.life?.adoptedYear!==undefined&&other.parents.includes(p.id)?'<span class="reltag">приёмный ребёнок</span>':''} ${type ? `<span class="reltag">${typeNames[type] ?? type}</span>` : ''}</div>
          <div class="csub">${identity(p,other)} · ${label}</div>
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
    const siblings = kin([...new Set(parents.flatMap(par=>par.children))]).filter(s=>s.id!==p.id);
    const friends = p.rels.filter((r) => r.met && (r.type === 'friend' || r.type === 'bestfriend')).map((r) => w.people.get(r.with)).filter((x): x is Person => !!x && x.died == null);
    const family=relatives(w,p);
    const dead = [...family.values()].map(r=>r.person).filter(x=>x.died!=null);
    const extra=[...family.values()].filter(r=>r.person.id!==p.id && !r.spouse && r.person.died==null && r.up+r.down>=2 && !(r.up===1 && r.down===1)).map(r=>r.person);
    const section = (title: string, list: Person[]) => list.length ? `
      <div class="sectionbar sub">${title}</div>
      ${list.map((x) => this.relRow(w, p, x,family.get(x.id)?.label)).join('')}` : '';

    const nav=`<div class="viewbtns">
      <button class="mbtn small ${!this.showTree&&!this.archiveOpen?'primary':''}" id="f-list">Список</button>
      <button class="mbtn small ${this.showTree?'primary':''}" id="f-tree">Древо</button>
      <button class="mbtn small ${this.archiveOpen?'primary':''}" id="f-archive">Архив</button></div>`;
    if(this.showTree)return nav+familyMap(w,p,this.treeZoom,this.branch)+this.willHtml(w,p);
    if(this.archiveOpen)return nav+benchPanel(w,p,true)+landingPanel(w,p,true)+keyPanel(w,p,true)+archive(w,p);
    const welcome=p.children.map(id=>{
      const c=w.people.get(id),m=c?.childMove;
      if(!c||!m||m.parent!==p.id||c.died!=null)return '';
      return '<div class="box welcome"><div class="boxtitle">'+esc(c.name+' '+c.surname)+' · новое место</div>'+
       (m.help?'<p class="mini">Выбрано · '+(m.help==='walk'?'прогулка':'подготовка к школе')+'</p>':
        (['walk','school'] as const).map(kind=>{
         const o=helpOffer(w,p,c,kind);if(!o)return '';
         const label=kind==='walk'?'Прогуляться · настроение +5, доверие +2 при совместной жизни':'Подготовиться к школе · интеллект +3, настроение +2';
         return '<p class="mini">'+label+'</p><button class="mbtn small" data-help-move="'+o.key+'" '+(o.reason?'disabled':'')+'>'+
          (kind==='walk'?'Гулять':'Заниматься · '+fmtMoney(o.cost))+' · −'+o.energy+' энергии</button> '+esc(o.reason);
        }).join(''))+'<p class="mini">Итог в '+(m.year+1)+' году. Один выбор на ребёнка.</p></div>';
    }).join('');
    const meetings = w.history.filter(event => (event.type === FAMILY_EVENT||event.type===SETTLING) && event.people.includes(p.id)).slice(-6).reverse();
    const familyNews = meetings.length ? `<details class="box" open data-family-news>
      <summary>Семейные встречи и письма</summary>
      ${meetings.map(event => `<div class="mini">${event.year} · ${esc(historyText(event,w))}</div>`).join('')}
    </details>` : '';

    return `
      ${nav}
      ${searchBox("Найти родственника")}
      ${welcome}
      ${benchPanel(w,p)}
      ${landingPanel(w,p)}
      ${guideInbox(w,p)}
      ${glassPanel(w,p)}
      ${signPanel(w,p)}
      ${familyNews}
      ${this.willHtml(w,p)}
      ${section('Родители', parents.filter(x=>x.died==null))}
      ${section('Супруг(а)', spouses)}
      ${spouses.length && ageOf(w, p) >= 16 && ageOf(w, p) <= 45 ? `<div class="row-actions"><button class="mbtn small" data-act="trybaby">👶 Попытаться зачать ребёнка (с 16 лет, шанс в год)</button></div>` : ''}
      ${adoption(w,p)}
      ${section('Дети', children.filter(x=>x.died==null))}
      ${section('Братья и сёстры', siblings.filter(x=>x.died==null))}
      ${section('Другие родственники',extra)}
      ${section('Друзья', friends.filter(x=>!family.has(x.id)&&!p.exIds.includes(x.id)))}
      ${section('Бывшие', exes.filter(x=>!family.has(x.id)))}
      ${section('Покинувшие мир', dead)}
      ${!parents.length && !children.length && !spouses.length ? '<div class="empty">Семья ещё не создана.</div>' : ''}`;
  }

  private jobHtml(w: W, p: Person): string {
    const age = ageOf(w, p);
    const sch = SCHOOLS.find((s) => s.id === p.school);
    const job = JOBS.find((j) => j.id === p.job);
    const employed=employmentOf(w,p);
    const eduBlock = sch ? `
      <div class="box"><div class="boxtitle">Учёба</div>
        <div class="mini">${esc(sch.name)} · год ${Math.min(sch.years,age-Number(w.flags['schoolAge_'+p.id]??6)+1)}/${sch.years}</div></div>`
      : p.education ? `<div class="box"><div class="boxtitle">Образование</div><div class="mini">${esc(p.education)}</div></div>` : '';

    const schoolRows = SCHOOLS.filter((s) => !p.school && age >= 6 && !p.certificates?.includes(s.id) && p.education!==s.name && (s.id==='evermore'||s.id==='university'||(age<18&&!p.education))).map((s) => `
      <div class="cardrow" data-school="${s.id}">
        <div class="cicon">🎓</div>
        <div class="cbody"><div class="ctitle">${esc(s.name)}</div>
          <div class="csub">${schoolGate(w,p,s.id)?'🔒 '+schoolGate(w,p,s.id)+' · ':''}${s.years} лет · ${s.cost ? fmtMoney(s.cost) : 'бесплатно'}</div></div>
        <div class="chev">›</div>
      </div>`).join('');

    const availJobs = JOBS.filter((j) => !j.profile && (!['alchemist','teacher','hunter'].includes(j.id)||secretAccess(p)) && (!j.races || j.races.includes(p.race)) && (!j.id.startsWith('local_')||j.id==='local_'+p.location) && j.id !== p.job);
    const jobRows = age >= 16 && !p.school && !employed ? availJobs.map((j) => {
      const gate=jobGate(w,p,j);
      const period=j.firstYear ? ` · ${j.lastYear ? j.firstYear+'–'+j.lastYear : 'с '+j.firstYear} г.` : '';
      return `
      <div class="cardrow ${gate ? 'off' : ''}" data-job="${j.id}">
        <div class="cicon">💼</div>
        <div class="cbody"><div class="ctitle">${esc(j.name)}</div>
          <div class="csub">${gate ? '🔒 ' + esc(gate) : `${esc(j.desc)} · ${fmtMoney(pay(w,p,j,0))}/год${period}`}</div></div>
        <div class="chev">${gate ? '🔒' : '›'}</div>
      </div>`;
    }).join('') : '';

    return `
      <div class="box">
        <div class="boxtitle">Карьера</div>
        <div class="kv"><span>Должность</span><b>${employed?roles[employed.employee.role].name:job ? esc(job.name) + (p.careerLevel ? ` · ур.${p.careerLevel}` : '') : 'безработный'}</b></div>
        <div class="kv"><span>Прошлый оклад</span><b>${fmtMoney(Number(w.flags['income_'+p.id]??0))}</b></div>
        <div class="kv"><span>Прогноз за год</span><b>${employed?fmtMoney(staffWage(w,employed.employee)):job ? fmtMoney(pay(w,p,job)) : '—'}</b></div>
        <div class="kv"><span>Уровень</span><b>${p.stats.level}</b></div>
      </div>
      ${employmentView(w,p)}${teamPanel(w,p)}${desk(w,p,job)}${workplace(w,p)}${board(w,p)}${eduBlock}${schoolLife(w,p,esc)}${courses(w,p)}
      ${age >= 65 && p.job ? `<div class="sectionbar sub">Пенсия</div>
        <div class="cardrow" data-act="retire"><div class="cicon">🪑</div>
          <div class="cbody"><div class="ctitle">Выйти на пенсию</div>
          <div class="csub">Годовой доход ${fmtMoney(pensionOf(p))} без работы</div></div>
          <div class="chev">›</div></div>` : ''}
      ${w.flags[`retired_${p.id}`] === true ? `<div class="sectionbar sub">Пенсия</div>
        <div class="box"><div class="boxtitle">🪑 Заслуженный отдых</div>
        <div class="kv"><span>Годовой доход</span><b>${fmtMoney(pensionOf(p))}</b></div>
        <div class="mini muted">Можно вернуться к работе — найм отменяет пенсию.</div></div>` : ''}
      ${schoolRows ? `<div class="sectionbar sub">Обучение</div>${schoolRows}` : ''}
      ${jobRows ? `<div class="sectionbar sub">Местные и традиционные вакансии</div>${jobRows}` : ''}
      ${!schoolRows && !jobRows && !employed && !(age >= 65 && p.job) && w.flags[`retired_${p.id}`] !== true ? '<div class="empty">Свободных вакансий нет — прокачивай характеристики.</div>' : ''}`;
  }

  private activitiesHtml(w: W, p: Person): string {
    const def = RACES[p.race];
    const age = ageOf(w, p);
    const abilityRows=abilityList(w,p);
    const selfImprove = `
      <div class="cardrow" data-act="train"><div class="cicon">🏃</div>
        <div class="cbody"><div class="ctitle">Тренировка</div><div class="csub">Сила, ловкость, выносливость</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="study"><div class="cicon">📚</div>
        <div class="cbody"><div class="ctitle">Самообразование</div><div class="csub">Интеллект и знания</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="meditate"><div class="cicon">🧘</div>
        <div class="cbody"><div class="ctitle">Медитация</div><div class="csub">Самоконтроль и стабильность</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="trade"><div class="cicon">📦</div>
        <div class="cbody"><div class="ctitle">Торговля</div><div class="csub">−$500 · прибыль зависит от богатства региона</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="duel"><div class="cicon">⚔️</div>
        <div class="cbody"><div class="ctitle">Поединки</div><div class="csub">Сила решает · деньги и репутация</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="hunt"><div class="cicon">🏹</div>
        <div class="cbody"><div class="ctitle">Охота</div><div class="csub">Лесные регионы · трофеи или раны</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="volunteer"><div class="cicon">🤝</div>
        <div class="cbody"><div class="ctitle">Волонтёрство</div><div class="csub">−$500 · репутация среди людей</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="nightlife"><div class="cicon">🌙</div>
        <div class="cbody"><div class="ctitle">Ночная жизнь</div><div class="csub">Настроение, знакомства, подозрение</div></div><div class="chev">›</div></div>
      ${age>=18?`<div class="cardrow" data-act="steal"><div class="cicon">🕵️</div>
        <div class="cbody"><div class="ctitle">Кража</div><div class="csub">Риск уголовного дела и штрафа</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="gamble"><div class="cicon">🎲</div>
        <div class="cbody"><div class="ctitle">Казино</div><div class="csub">Риск и удача</div></div><div class="chev">›</div></div>`:''}
      <div class="cardrow" data-act="heal"><div class="cicon">🩺</div>
        <div class="cbody"><div class="ctitle">Лечебница</div><div class="csub">Восстановить здоровье (−$1000)</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="travel"><div class="cicon">🧭</div>
        <div class="cbody"><div class="ctitle">Путешествие</div><div class="csub">Сменить регион (−$500, с исправным транспортом −$100)</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="legend"><div class="cicon">🗺️</div>
        <div class="cbody"><div class="ctitle">Искать по легенде</div><div class="csub">−$1000 · шанс артефакта (риск искажений)</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="found"><div class="cicon">⚑</div>
        <div class="cbody"><div class="ctitle">Основать организацию</div><div class="csub">${p.factionId != null ? 'Ты уже в фракции' : '$20 000 · влияние 30+'}</div></div><div class="chev">›</div></div>
      <div class="cardrow" data-act="pets"><div class="cicon">🐾</div>
        <div class="cbody"><div class="ctitle">Зоомагазин</div><div class="csub">${p.pets.length ? `Питомцы: ${p.pets.length}` : 'Возьми друга'}</div></div><div class="chev">›</div></div>
      ${age >= 16 ? `<div class="cardrow" data-act="walk"><div class="cicon">🚶</div>
        <div class="cbody"><div class="ctitle">Прогулка по городу</div><div class="csub">Бесплатно · знакомства, находки, риски</div></div><div class="chev">›</div></div>` : ''}`;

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

    return `
      ${mindPanel(w,p)}
      ${medicinePanel(w,p)}
      ${everydayPanel(w,p)}
      ${echoPanel(w,p)}
      ${hearingPanel(w,p)}
      ${sealPanel(w,p)}
      ${colonyPanel(w,p)}
      ${shoalInbox(w,p)}
      ${bookmarkInbox(w,p)}
      ${witnessInbox(w,p)}
      ${songPanel(w,p)}
      ${wingsPanel(w,p)}
      ${dawnPanel(w,p)}
      ${lanternPanel(w,p)}
      ${marginPanel(w,p)}
      ${firePanel(w,p)}
      ${secondPanel(w,p)}
      ${pledgePanel(w,p)}
      ${circlePanel(w,p)}
      ${dialPanel(w,p)}
      ${natureView(w,p,esc)}
      <div class="sectionbar sub">${def.icon} Способности (${def.name})</div>
      ${abilityRows || '<div class="empty">У твоей природы пока нет открытых способностей.</div>'}
      ${vocation}
      <div class="sectionbar sub">Занятия</div>
      <div class="cardrow" data-act="rest"><div class="cicon">🌙</div><div class="cbody"><div class="ctitle">Отдохнуть</div><div class="csub">Энергия +40 · настроение +5 · раз в год</div></div><div class="chev">›</div></div>
      ${clinic(w,p)}
      ${famePanel(w,p)}
      ${age < 6 ? kidActs : selfImprove}`;
  }

  /** Шанс успеха способа знакомства для персонажа. */
  private dateChance(p: Person, m: DateMethod): number {
    const statVal = m.stat ? (((p.stats as unknown as Record<string, number>)[m.stat] ?? 40)) : 40;
    const friends = p.rels.filter((r) => r.met && (r.type === 'friend' || r.type === 'bestfriend')).length;
    const friendBonus = m.id === 'friends' ? Math.min(0.3, friends * 0.05) : 0;
    const impression=introduction(p,this.w!.year)*(m.id==='friends'?.25:1);
    return Math.max(.1,Math.min(.9,m.base+statVal/400+friendBonus+impression));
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
        ageOf(w, o) >= 16 && !this.isCloseRelative(p,o) && Math.abs(o.born - p.born) <= (Math.min(ageOf(w,p),ageOf(w,o))<18 ? 1 : 30) && orientationOk(p, o));
      const fresh = cand.filter((o) => { const r = getRel(p, o.id); return !r?.met || (r.affection < 55 && r.type !== 'lover' && r.type !== 'spouse'); });
      let other: Person | null = fresh.length ? this.rng.pick(fresh) : null;
      if (!other) {
        const gender: Gender = p.orientation === 'hetero' ? (p.gender === 'm' ? 'f' : 'm')
          : p.orientation === 'homo' ? p.gender
          : (this.rng.chance(0.5) ? 'm' : 'f');
        const o = makePerson(w, this.rng, {
          race: civilian(this.rng),
          gender,
          born: ageOf(w,p)<18 ? p.born : Math.min(p.born + this.rng.range(-8, 8), w.year - 18),
          region: p.location,
        });
        o.orientation = p.orientation;
        w.people.set(o.id, o);
        other = o;
      }
      addRel(p, other, w.year, { affection: 35, attraction: 50, trust: 15 });
      addRel(other, p, w.year, { affection: 30+appeal(p,other,w.year), attraction: 45+appeal(p,other,w.year), trust: 10 });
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
      .sort((a, b) => (getRel(p, b.id)?.affection ?? 0) - (getRel(p, a.id)?.affection ?? 0));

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
      ${searchBox("Найти знакомого")}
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
        <div class="kv"><span>Казна</span><b>${fmtMoney(myF.treasury??2000)}</b></div>
        <div class="mini">Союзы · ${myF.allies?.map(id=>esc(w.factions.get(id)?.name??'')).join(', ')||'нет'}</div>
        <div class="mini">Земли · ${w.regions.filter(r=>r.factionKey===myF.key).map(r=>esc(r.name)).join(', ')||'нет'}</div>
        ${myF.leaderId===p.id?'<button class="mbtn small" data-tab="world">Управлять на карте</button>':'<button class="mbtn small" data-contest>Выборы главы · высший ранг и влияние 45+</button>'}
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
      ${peaceNotice(w)}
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
    const props = ownedAssets(w,p);
    const arts = p.artifacts.map((id) => w.artifacts.get(id)).filter((a) => a != null);
    const income = props.reduce((s, a) => s + assetIncome(w,a), 0);
    const eraOk = (x: import('./types').Property) => !x.eventOnly&&canBuyNew(w.year,x);
    const homeRegion = w.regions.find((r) => r.id === p.location);
    const homeOwned = hasHome(w,p);
    const lifeCost = Math.round((200 + (homeRegion?.wealth ?? 50) * 3) * eraOfYear(w.year).tech * (homeOwned ? 0.6 : 1));

    return `
      <div class="box">
        <div class="boxtitle">💰 Финансы</div>
        <div class="kv"><span>Наличные</span><b>${fmtMoney(p.money)}</b></div>
        <div class="kv"><span>Вклад</span><b>${fmtMoney(p.bank)}</b></div>
        <div class="kv"><span>Ставка банка</span><b>${(eraOfYear(w.year).bankRate * 100).toFixed(1)}% в год</b></div>
        <div class="kv"><span>Доход с имущества</span><b>${fmtMoney(income)}/год</b></div>
        <div class="kv"><span>Расходы на жизнь</span><b>${fmtMoney(lifeCost)}/год${homeOwned ? ' (свой кров)' : ''}</b></div>
        <div class="row-actions">
          <button class="mbtn small" data-act="deposit">Положить в банк</button>
          <button class="mbtn small" data-act="withdraw">Снять</button>
        </div>
        <div class="kv"><span>Образ жизни</span><b>${w.flags[`life_${p.id}`] === 'luxury' ? 'Роскошь (расходы ×2, +настроение/репутация)' : 'Скромный (базовые расходы)'}</b></div>
        <div class="row-actions">
          <button class="mbtn small" data-act="lifestyle">Переключить стиль жизни</button>
        </div>
      </div>
      ${annualFinancePanel(p)}
      ${credit(w,p)}
      ${searchBox("Найти имущество или товар")}
      ${offerPanel(w,p)}${aidBook(w,p)}${repairsView(w,p)}${assetPanel(w,p,esc)}
      ${marketPanel(w,p,esc)}
      ${businesses(w,p)}
      <div class="sectionbar sub">Купить · ${esc(w.regions.find((r) => r.id === p.location)?.name ?? '')}</div>
      ${(PROPERTY_CATALOG[p.location] ?? []).filter((pr) => !p.properties.includes(pr.id) && eraOk(pr)).map((pr) => `
        <div class="cardrow" data-buy="${pr.id}">
          <div class="cicon">🏗️</div>
          <div class="cbody"><div class="ctitle">${esc(pr.name)}</div>
            <div class="csub">${fmtMoney(pr.price)}${pr.income ? ` · доход ${fmtMoney(rent(w,pr.id))}/год` : ''}${propertyEffectText(pr) ? ' · ' + esc(propertyEffectText(pr)) : ''}</div></div>
          <div class="chev">›</div>
        </div>`).join('') || '<div class="empty">В этом регионе нет предложений.</div>'}
      <div class="sectionbar sub">Новые товары · ${w.year} г. · ${esc(eraOfYear(w.year).name)}</div>
      ${(PROPERTY_CATALOG.__global__ ?? []).filter((pr) => !p.properties.includes(pr.id) && eraOk(pr)).map((pr) => `
        <div class="cardrow" data-buy="${pr.id}">
          <div class="cicon">${pr.icon ?? (pr.kind === 'vehicle' ? '🚗' : '🖼️')}</div>
          <div class="cbody"><div class="ctitle">${esc(pr.name)}</div>
            <div class="csub">${fmtMoney(pr.price)} · ${rarities[pr.rarity??'ordinary']} · ${seasonLabel(pr)} г.${pr.seats?' · Мест '+pr.seats:''}${propertyEffectText(pr)?' · '+esc(propertyEffectText(pr)):''}</div></div>
          <div class="chev">›</div>
        </div>`).join('') || '<div class="empty">Нет новых предложений в этом году.</div>'}
      ${shopCalendar(w,esc)}
      ${companionPanel(w,p)}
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
    return `
      ${bellInbox(w,p)}
      ${atlas(w,p,esc)}
      ${festivalPanel(w,p,esc)}
      ${keyPanel(w,p)}
      <div class="box"><div class="boxtitle">⏳ ${esc(era.name)}${nextEra ? ` · до ${nextEra.start}` : ''}</div>
        <div class="mini">${esc(era.desc)}</div>
        <div class="mini muted">${esc(era.flavor)}</div>
        <div class="mini">Экономика ×${era.tech} · подозрение к нечеловекам ${era.suspicionBase}/100</div>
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
            <div class="ctitle">${esc(r.name)}${p.location === r.id ? ' <span class="reltag">ты здесь</span>' : ''}</div>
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
          <div><b>${esc(historyTitle(e,w))}</b><div class="mini">${esc(historyText(e,w))}</div></div></div>`).join('') || '<div class="empty">История только начинается.</div>'}`;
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
      ${famePanel(w,p)}
      <div class="box">
        <div class="boxtitle">🌟 Знаменитости мира</div>
        ${fame.slice(0, 5).map((e, i) => `<div class="mini ${e.x.id === p.id ? 'achgot' : ''}">${i + 1}. ${e.x.isPlayer ? '⭐ ' : ''}${esc(e.x.name)} ${esc(e.x.surname)} — ◆ известность ${e.f}</div>`).join('') || '<div class="mini">Пока никого.</div>'}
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
        ${w.playerChronicle.slice(-20).map(sharedLines(w)).reverse().map((c) => `<div class="mini">${esc(c)}</div>`).join('') || '<div class="mini">Пусто.</div>'}
      </div>
      <div class="box">
        <div class="boxtitle">🩸 Наследники</div>
        ${successors(w,p)
          .map((h) => `<div class="mini">${h.died != null ? '†' : '✓'} ${esc(h.name)} ${esc(h.surname)} — ${identity(p,h)}, ${h.died != null ? `умер в ${h.died}` : `${ageOf(w, h)} лет`}${w.wills[String(p.id)] === h.id ? ' · наследник по завещанию' : ''}</div>`)
          .join('') || '<div class="mini">Нет живых наследников.</div>'}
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
          <button class="mbtn small" id="sum-menu">Главное меню</button>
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
    return `<button data-tab="activities" class="nature-link">${RACES[p.race].icon} Природа · ${RACES[p.race].stages[p.rank]} ›<small>${progress(p)} · Открыто форм ${nature(p).forms.length}</small></button>`;
  }

  private willHtml(w: W, p: Person): string {
    const plan=inheritancePlan(w,p);
    const {primary,valid}=plan;
    const shops=willShop(p,primary,w);
    const shares=primary?cashPlan(w,p,plan):undefined;
    const pets=willPets(p,primary,shares&&estateFood(w,p,shares));
    const items=willAssets(w,p,primary);
    if(!primary&&!shops&&!pets&&!items)return '';
    return `<div class="box"><div class="boxtitle">📜 Завещание</div>
      ${primary?`<div class="mini" data-primary="${primary.id}">${valid?'По завещанию':'По порядку родства'} · <b>${esc(primary.name+' '+primary.surname)}</b> №${primary.id}</div>`:''}
      ${shops}
      ${items}
      ${pets}
      ${shares?willCash(p,shares):''}
      ${primary?`
      <p class="mini">По завещанию выбранный наследник получает 70% денег, остальные дети делят 30%. При споре суд делит деньги поровну. Владения и реликвии переходят главному наследнику. Единственный наследник получает всё.</p>
      <div class="row-actions"><button class="mbtn small" data-act="will">Выбрать наследника</button></div>`:''}
    </div>`;
  }

  // ── привязка событий вкладок ──
  private bindTabEvents(): void {
    const w = this.w!;
    const p = this.player()!;

    this.root.querySelectorAll<HTMLButtonElement>('[data-landing-key]').forEach(button=>button.addEventListener('click',()=>{
      const {place,year,guest,landingKey}=button.dataset;
      const message=keyAction(w,p,place!,Number(year),Number(guest),landingKey!);
      this.renderGame();
      this.toast(message);
    }));
    this.on('#festival-join','click',()=>{
      this.toast(joinFestival(w,p));
      this.renderGame();
    });

    const dailySearch=this.root.querySelector<HTMLInputElement>('#daily-search');
    const dailyFilter=this.root.querySelector<HTMLSelectElement>('#daily-filter');
    if(dailySearch)dailySearch.value=this.dailyQuery;
    if(dailyFilter)dailyFilter.value=this.dailyCategory;
    const filterDaily=()=>{
      const q=this.dailyQuery.toLowerCase().trim(),group=this.dailyCategory;
      this.root.querySelectorAll<HTMLElement>('[data-daily-card]').forEach(el=>{el.hidden=!(el.textContent??'').toLowerCase().includes(q)||!!group&&el.dataset.dailyGroup!==group;});
      this.root.querySelectorAll<HTMLDetailsElement>('[data-daily-section]').forEach(el=>{el.hidden=Array.from(el.querySelectorAll<HTMLElement>('[data-daily-card]')).every(c=>c.hidden);if((q||group)&&!el.hidden)el.open=true;});
    };
    this.on('#daily-search','input',e=>{this.dailyQuery=(e.target as HTMLInputElement).value;filterDaily();});
    this.on('#daily-filter','change',e=>{this.dailyCategory=(e.target as HTMLSelectElement).value;filterDaily();});
    if(dailySearch&&(this.dailyQuery||this.dailyCategory))filterDaily();
    const search=this.root.querySelector<HTMLInputElement>('#every-search');
    const searchList=()=>{
      const q=(this.searchQueries[this.tab]??'').toLowerCase().trim();
      const sel=this.tab==='assets'?'.asset-card,[data-buy]':'[data-person]';
      this.root.querySelectorAll<HTMLElement>(sel).forEach(el=>{el.hidden=!(el.textContent??'').toLowerCase().includes(q);});
    };
    if(search){search.value=this.searchQueries[this.tab]??'';if(search.value)searchList();}
    this.on('#every-search','input',e=>{this.searchQueries[this.tab]=(e.target as HTMLInputElement).value;searchList();});
    this.root.querySelectorAll<HTMLElement>('[data-daily]').forEach(el=>el.addEventListener('click',()=>{
      const id=el.dataset.daily!,choice=(this.root.querySelector('[data-daily-choice="'+id+'"]') as HTMLSelectElement|null)?.value;
      this.toast(activity(w,p,id,choice));this.renderGame();
    }));
    this.root.querySelectorAll<HTMLElement>('[data-asset-name]').forEach(el=>el.addEventListener('click',()=>{
      const id=Number(el.dataset.assetName),old=p.assetRecords?.find(a=>a.id===id);
      const n=window.prompt('Имя вещи (до 40 символов)',old?.nickname??'');
      if(n!==null){this.toast(renameAsset(w,p,id,n));this.renderGame();}
    }));

    this.root.querySelectorAll('[data-person]').forEach((el) => el.addEventListener('click', () => {
      const id = parseInt((el as HTMLElement).dataset.person!, 10);
      this.renderPersonCard(id);
    }));

    this.root.querySelectorAll<HTMLButtonElement>('[data-bench]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected)return;
      const {place,year,from,bench}=button.dataset;
      const message=benchAnswer(w,p,place!,Number(year),Number(from),bench!);
      this.renderGame();
      this.toast(message);
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-landing]').forEach(button=>button.addEventListener('click',()=>{
      const {place,year,landing}=button.dataset;
      const target=button.closest('details')?.querySelector('select');
      const message=landingAction(w,p,place!,Number(year),landing!,Number(target?.value));
      this.renderGame();
      const panel=[...this.root.querySelectorAll<HTMLDetailsElement>('[data-landing-home]')].find(x=>x.dataset.landingHome===place);
      if(panel)panel.open=true;
      this.toast(message);
    }));
    this.on('#f-tree','click',()=>{this.showTree=true;this.archiveOpen=false;this.renderGame();});
    this.root.querySelectorAll<HTMLElement>('[data-help-move]').forEach(el=>el.addEventListener('click',()=>{
      this.toast(helpMove(w,p,el.dataset.helpMove!));this.renderGame();
    }));
    this.on('#f-archive','click',()=>{this.archiveOpen=true;this.showTree=false;this.renderGame();});
    this.on('#kin-me','click',()=>this.renderProfile());
    this.root.querySelectorAll<HTMLButtonElement>('[data-guide-answer]').forEach(button=>button.addEventListener('click',()=>{
      const {guideAnswer,who,start}=button.dataset;
      this.toast(answerGuide(w,p,Number(who),Number(start),guideAnswer!));
      this.renderGame();
    }));
    bindGlass(this.root,w,p,msg=>{this.toast(msg);this.renderGame();});
    bindLessons(this.root);
    bindChronicle(this.root,w,p);
    this.on('#kin-search','input',e=>{
      const q=(e.target as HTMLInputElement).value.toLowerCase().trim();
      let count=0;
      this.root.querySelectorAll<HTMLElement>('[data-archive]').forEach(row=>{
        row.hidden=!(row.textContent??'').toLowerCase().includes(q);
        if(!row.hidden)count++;
      });
      this.root.querySelector<HTMLElement>('#kin-empty')!.hidden=count!==0;
    });
    this.on('#kin-branch','change',e=>{this.branch=Number((e.target as HTMLSelectElement).value);this.renderGame();});
    for(const [id,delta] of [['kin-in',25],['kin-out',-25],['kin-reset',0]] as const){
      this.on('#'+id,'click',()=>{this.treeZoom=delta?clamp(this.treeZoom+delta,50,150):100;this.renderGame();});
    }
    const panel=this.root.querySelector<HTMLElement>('#kin-window');
    const me=this.root.querySelector<HTMLElement>('#kin-me');
    if(panel&&me){
      panel.scrollLeft=(me.offsetLeft+73)*this.treeZoom/100-panel.clientWidth/2;
      panel.scrollTop=(me.offsetTop+48)*this.treeZoom/100-panel.clientHeight/2;
    }
    this.on('#f-list', 'click', () => { this.showTree = false; this.archiveOpen=false; this.beep(); this.renderGame(); });

    for(const [attr,action] of [
      ['medical',medicalAction],['work',workAction],['study-life',studyAction],['loan',loanAction],['health-life',healthAction],['sell-property',sellProperty],['asset-action',manageAsset],['market-list',listAsset],['market-cancel',cancelOffer],['market-buy',buyUsed],['market-bid',bidAsset],
      ['adopt',(world:W,person:Person,id:string)=>adopt(world,person,Number(id))]
    ] as const){
      this.root.querySelectorAll<HTMLElement>('[data-'+attr+']').forEach(el=>el.addEventListener('click',()=>{
        const id=el.getAttribute('data-'+attr)!;
        if((attr==='market-buy'||attr==='market-bid'||attr==='sell-property'||attr==='work'&&id==='quit'||attr==='adopt')&&!window.confirm(attr==='market-buy'?'Купить этот экземпляр по указанной цене?':attr==='market-bid'?'Зарезервировать указанную сумму для ставки до следующего года?':attr==='adopt'?'Подтвердить усыновление за $4 000?':attr==='work'?'Уволиться и потерять карьерный уровень?':'Продать это имущество?'))return;
        const freightPanel=el.closest<HTMLElement>('[data-freight-panel]')?.dataset.freightPanel;
        this.toast(action(w,p,id));this.renderGame();
        if(freightPanel)this.root.querySelector<HTMLDetailsElement>('[data-freight-panel="'+freightPanel+'"]')?.setAttribute('open','');

      }));
    }
    const carePanel=this.root.querySelector<HTMLDetailsElement>('[data-care-plan]');
    if(carePanel){
      const selection=()=>new Set(Array.from(carePanel.querySelectorAll<HTMLInputElement>('[data-care-id]:checked'),el=>Number(el.dataset.careId)));
      let previous:Set<number>|undefined;
      const refreshCare=(ids:Set<number>,focus:string)=>{
        const template=document.createElement('template');
        template.innerHTML=inheritedCareView(w,p,esc,ids);
        const updated=template.content.querySelector('details');
        if(!updated){this.renderGame();return;}
        carePanel.replaceChildren(...Array.from(updated.childNodes));
        if(previous){
          const undo=document.createElement('button');
          undo.type='button';undo.className='mbtn small';undo.dataset.undoCare='';
          undo.textContent=ids.size?'Вернуть прежний выбор':'Ничего не подходит · вернуть выбор';
          carePanel.querySelector('[data-resume-care]')?.before(undo);
        }
        carePanel.querySelector<HTMLElement>(focus)?.focus({preventScroll:true});
      };
      carePanel.addEventListener('change',event=>{
        const target=event.target;
        if(!(target instanceof HTMLInputElement)||!target.dataset.careId)return;
        previous=undefined;
        refreshCare(selection(),'[data-care-id="'+target.dataset.careId+'"]');
      });
      carePanel.addEventListener('click',event=>{
        if(event.target instanceof Element&&event.target.closest('[data-fit-care]')){
          previous=selection();
          refreshCare(fitInheritedCare(w,p,previous),'[data-undo-care]');
          return;
        }
        if(previous&&event.target instanceof Element&&event.target.closest('[data-undo-care]')){
          const restore=previous;previous=undefined;
          refreshCare(restore,'[data-fit-care]');
          return;
        }
        const button=event.target instanceof Element?event.target.closest<HTMLButtonElement>('[data-resume-care]'):null;
        if(!button||button.disabled)return;
        const chosen=selection();
        const warning=carePanel.querySelector('[data-care-warning]')?.textContent?.trim();
        if(!window.confirm((warning?warning+'\n':'')+'Возобновить ежегодный уход? Выбрано объектов · '+chosen.size+'. '+button.textContent+' со следующего года.'))return;
        this.toast(resumeCare(w,p,button.dataset.resumeCare!,chosen));this.renderGame();
      });
    }
    this.root.querySelectorAll<HTMLElement>('[data-vet-gift]').forEach(el=>el.addEventListener('click',()=>{
      this.toast(giveVet(w,p,el.dataset.vetGift!));this.renderGame();
      this.root.querySelector('[data-vet-help]')?.setAttribute('open','');
    }));
    this.root.querySelectorAll<HTMLElement>('[data-food-gift]').forEach(el=>el.addEventListener('click',()=>{
      this.toast(giveFood(w,p,el.dataset.foodGift!));this.renderGame();
    }));
    this.root.querySelectorAll<HTMLElement>('[data-talk-kin]').forEach(el=>el.onclick=()=>{
      this.toast(replyToKin(w,p,Number(el.dataset.kin),el.dataset.talkKin!));this.renderGame();
      this.root.querySelector('[data-sign-done]')?.setAttribute('open','');
    });
    this.root.querySelectorAll<HTMLElement>('[data-sign-act]').forEach(el=>el.onclick=()=>{this.toast(answerSign(w,p,Number(el.dataset.kin),el.dataset.signAct!));this.renderGame();});
    this.root.querySelectorAll<HTMLElement>('[data-family-walk]').forEach(el=>el.addEventListener('click',()=>{
      const id=el.dataset.familyWalk!;
      const guest=this.root.querySelector<HTMLSelectElement>('#walk-'+id)?.value;
      this.toast(familyWalk(w,p,id+':'+guest));this.renderGame();
    }));
    this.root.querySelectorAll<HTMLElement>('[data-pet-care]').forEach(el=>el.addEventListener('click',()=>{
      const [id,act]=el.dataset.petCare!.split(':');
      let name:string|undefined;
      if(act==='rename'){
        const value=window.prompt('Новая кличка',p.companions?.find(c=>c.id===Number(id))?.name??'');
        if(value===null)return;name=value;
      }
      if(act==='shelter'&&!window.confirm('Передать питомца в приют? Вернуть его можно через архив в год передачи и следующие два года, если позволяет возраст. Запас корма будет списан.'))return;
      this.toast(petAction(w,p,Number(id),act,name));checkAchievements(w,p);this.renderGame();
      if(act==='food-first'||act==='stock-food')this.root.querySelector('[data-pet-forecast]')?.setAttribute('open','');
    }));
    this.root.querySelectorAll<HTMLElement>('[data-court]').forEach(el=>el.addEventListener('click',()=>{
      const choice=el.dataset.court;
      // The diplomacy panels also carry a numeric court ID. Only a defence button may resolve a case.
      if(choice!=='accept'&&choice!=='contest'&&choice!=='counsel')return;
      if(choice==='accept'&&!window.confirm('Признать вину? Решение суда будет окончательным.'))return;
      this.toast(court(w,p,worldRng(w),choice));checkAchievements(w,p);this.renderGame();
    }));
    this.root.querySelectorAll<HTMLElement>('[data-publicity]').forEach(el=>el.addEventListener('click',()=>{
      this.toast(publicityAction(w,p,el.dataset.publicity!));checkAchievements(w,p);this.renderGame();
    }));
    // работа / учёба
    this.root.querySelectorAll('[data-course]').forEach(el=>el.addEventListener('click',()=>{
      this.toast(tuition(w,p,(el as HTMLElement).dataset.course!));this.renderGame();
    }));
    this.root.querySelectorAll<HTMLSelectElement>('[data-order-filter]').forEach(select=>{
      const shelf=select.closest('[data-order-shelf]')!;
      const refresh=()=>{
        shelf.querySelectorAll<HTMLElement>('[data-filters]').forEach(el=>el.hidden=el.dataset.filters![Number(select.value)]!=='1');
        shelf.querySelectorAll<HTMLElement>('[data-archive-total]').forEach(el=>el.hidden=el.dataset.archiveTotal!==select.value);
      };
      select.addEventListener('change',refresh);refresh();
    });
    this.root.querySelectorAll<HTMLSelectElement>('[data-priority]').forEach(select=>{
      const panel=select.closest('[data-procurement]')!;
      const floor=panel.querySelector<HTMLInputElement>('[data-cash-floor]')!;
      const checkCash=()=>{
        const amount=floor.valueAsNumber,ok=Number.isSafeInteger(amount)&&amount>=0;
        const lines=panel.querySelectorAll<HTMLElement>('[data-low]');
        let count=0;
        lines.forEach(line=>{
          const gap=Math.ceil(amount-Number(line.dataset.low)),debt=Number(line.dataset.newDebt);
          if(ok&&gap<=0&&!debt)count++;
          line.textContent=!ok?'':(gap>0?'До запаса не хватает '+fmtMoney(gap):'Запас сохранится')+
            (debt>0?' · новый долг '+fmtMoney(debt):' · без новых долгов');
        });
        panel.querySelector('[data-cash-count]')!.textContent=ok?
          'Сохранят запас без новых долгов · '+count+' из '+lines.length+'. Проверка не меняет приоритет.':
          'Введите целую сумму от нуля.';
      };
      floor.addEventListener('input',checkCash);checkCash();
      const refresh=()=>{
        const list=panel.querySelector('[data-ranked]')!;
        const cards=Array.from(list.querySelectorAll<HTMLElement>('[data-option]'));
        const best=panel.querySelector<HTMLElement>('[data-best="'+select.value+'"]')!;
        panel.querySelectorAll<HTMLElement>('[data-best]').forEach(el=>el.hidden=el!==best);
        cards.sort((a,b)=>Number(a.dataset.option)-Number(b.dataset.option));
        list.append(...cards);
        list.prepend(cards[Number(best.dataset.index)]);
      };
      select.addEventListener('change',refresh);refresh();
    });
    this.root.querySelectorAll<HTMLDetailsElement>('[data-replace]').forEach(panel=>{
      const v=p.ventures?.find(v=>v.detail?.id===Number(panel.dataset.replace));
      if(!v)return;
      const out=panel.querySelector<HTMLElement>('[data-offers]')!;
      const external=panel.querySelector<HTMLSelectElement>('[data-external]');
      const internal=panel.querySelector<HTMLSelectElement>('[data-internal]');
      const floor=panel.querySelector<HTMLInputElement>('[data-replace-floor]')!;
      const checkFloor=()=>{
        const amount=floor.valueAsNumber;
        out.querySelectorAll<HTMLElement>('[data-minimum]').forEach(line=>{
          const gap=Math.ceil(amount-Number(line.dataset.minimum));
          const debt=Number(line.dataset.newDebt);
          line.querySelector('span')!.textContent=!Number.isSafeInteger(amount)||amount<0?
            'Введите целую сумму от нуля.':(gap>0?'До запаса не хватает '+fmtMoney(gap):'Запас сохранится')+
            (debt>0?' · появится долг':' · без новых долгов');
        });
      };
      floor.addEventListener('input',checkFloor);
      const refresh=()=>{
        if(!panel.open||!panel.isConnected)return;
        const a=Number(external?.value),b=Number(internal?.value);
        const html=replacementTable(w,p,v,a,b);
        const expanded=!!out.querySelector('[data-unchanged][open]');
        out.innerHTML=html;
        if(expanded)out.querySelector('[data-unchanged]')?.setAttribute('open','');
        checkFloor();
        out.querySelectorAll<HTMLButtonElement>('[data-appoint]').forEach(button=>button.onclick=()=>{
          if(!button.isConnected||!panel.open)return;
          const plan=replacements(w,p,v,a,b);
          const hire=button.dataset.appoint==='hire';
          if(!plan||!(hire?plan.hire:plan.move)||html!==replacementTable(w,p,v,a,b)){refresh();return;}
          this.toast(manageEnterprise(w,p,v,hire?'hire':'role',hire?a:b,plan.role));
          checkAchievements(w,p);this.renderGame();
        });
      };
      panel.addEventListener('toggle',refresh);
      external?.addEventListener('change',refresh);internal?.addEventListener('change',refresh);
    });
    this.root.querySelectorAll<HTMLElement>('[data-role-orders]').forEach(box=>{
      const panel=box.closest<HTMLDetailsElement>('[data-role-preview]')!;
      panel.addEventListener('toggle',()=>{
        if(panel.open&&panel.isConnected)box.innerHTML=roleContracts(w,p,Number(box.dataset.roleOrders),Number(panel.dataset.rolePreview));
      });
    });
    this.root.querySelectorAll<HTMLSelectElement>('.hiring select[aria-label]').forEach(select=>{
      const card=select.closest('.hiring')!;
      const panel=card.querySelector<HTMLDetailsElement>('[data-worker-panel]');
      const compare=()=>{
        if(!panel?.open)return;
        const second=panel.querySelector<HTMLSelectElement>('[data-pair-id]')!;
        const role=panel.querySelector<HTMLSelectElement>('[data-pair-role]')!;
        const result=panel.querySelector<HTMLElement>('[data-pair-result]')!;
        for(const item of Array.from(second.options))item.disabled=item.value===select.value;
        if(second.value===select.value)second.value=Array.from(second.options).find(o=>!o.disabled)?.value??'';
        const v=p.ventures?.[Number(card.getAttribute('data-shop-index'))];
        const render=()=>v?compareWorkers(w,p,v,Number(select.value),Number(second.value),role.value):'';
        result.innerHTML=render()||'Кандидат больше недоступен.';
        result.querySelector('[data-use-worker]')?.addEventListener('click',()=>{
          if(!render()){compare();return;}
          const old=select.value;
          select.value=second.value;second.value=old;
          select.dispatchEvent(new Event('change'));
        });
      };
      panel?.addEventListener('toggle',compare);
      panel?.addEventListener('change',compare);
      const refresh=()=>{
        compare();
        const comparison=card.querySelector<HTMLElement>('[data-hire-options]')!;
        const expanded=!!comparison.querySelector('details[open]');
        comparison.innerHTML=hiringComparison(w,p,Number(card.getAttribute('data-shop-index')),Number(select.value));
        if(expanded)comparison.querySelector('details')?.setAttribute('open','');
        card.querySelector('.candidate-info')!.textContent=select.selectedOptions[0]?.dataset.info??'';
        card.querySelectorAll<HTMLElement>('[data-enterprise]').forEach(button=>{
          const parts=button.dataset.enterprise!.split(':');
          parts[2]=select.value;
          button.dataset.enterprise=parts.join(':');
        });
      };
      select.addEventListener('change',refresh);refresh();
    });
    this.root.querySelectorAll<HTMLElement>('[data-enterprise]').forEach(el=>el.addEventListener('click',()=>{
      const [index,act,target,value]=el.dataset.enterprise!.split(':');
      const v=p.ventures?.[Number(index)];if(!v)return;
      const choosing=act==='procure'||act==='temporary';
      const dropsReserve=v.detail?.order?.reserve&&(act==='supply'&&value==='automatic'||choosing&&!value.startsWith('0_')||act==='restoreSupply'&&v.detail.restoreSupply?.supply==='automatic');
      if((choosing||dropsReserve||act==='keepSupply'||act==='restoreSupply')&&!window.confirm((dropsReserve?'Резерв второй партии будет снят. Товар станет доступен для розницы. ':'')+(act==='temporary'?'Применить режим до конца заказа?':act==='restoreSupply'?'Вернуть прежние настройки сейчас?':act==='keepSupply'?'Оставить текущий режим после заказа?':'Изменить режим закупок предприятия?')))return;
      if(act==='familyLesson'&&!window.confirm('Провести семейный урок для сотрудника №'+target+'? Вы потратите 15 энергии, сотрудник — 8. Повторное обучение возможно со следующего года.'))return;
      if(act==='wholesale'&&!window.confirm(el.textContent+'? Оплата сразу, товар поступит на склад.'))return;
      if(act==='baseline'&&!window.confirm('Сохранить текущий прогноз для сравнения с результатом? Заменить его в этом договоре нельзя.'))return;
      if(act==='retain'&&!window.confirm('Подтвердить действие «'+el.textContent+'» для сотрудника №'+target+'?'))return;
      if(act==='planShifts'&&!window.confirm('Изменить график и оклады сотрудников по предложенному плану?'))return;
      if(act==='fire'&&!window.confirm('Прекратить договор с сотрудником?'))return;
      const choice=act==='budget'&&value==='apply'?this.root.querySelector<HTMLInputElement>('#budget-'+v.detail?.id)?.value.trim():value;
      this.toast(manageEnterprise(w,p,v,act,target?Number(target):undefined,choice||undefined));
      checkAchievements(w,p);this.renderGame();
      if(choosing||act==='retain'||act==='baseline')this.root.querySelectorAll('.enterprise-card')[Number(index)]?.querySelector('[data-procurement]')?.setAttribute('open','');
    }));
    this.root.querySelector('[data-enterprise-leave]')?.addEventListener('click',()=>{
      if(!window.confirm('Расторгнуть трудовой договор?'))return;
      this.toast(leaveEnterprise(w,p));this.renderGame();
    });
    this.root.querySelectorAll('[data-biz]').forEach(el=>el.addEventListener('click',()=>{
      const act=(el as HTMLElement).dataset.biz!;
      if(act.startsWith('sell_')&&!window.confirm('Продать предприятие? Доход от него прекратится.'))return;
      this.toast(business(w,p,act));this.renderGame();
    }));
    this.root.querySelectorAll('[data-school]').forEach((el) => el.addEventListener('click', () => {
      const id = (el as HTMLElement).dataset.school!;
      const s = SCHOOLS.find((x) => x.id === id);
      if (!s) return;
      if(!schoolGate(w,p,id)&&p.money>=s.cost&&p.job&&!window.confirm('Очное обучение потребует уйти с работы. Поступить?'))return;
      this.toast(enroll(w,p,id));
      this.beep();
      this.renderGame();
    }));
    this.on('[data-meet-team]','click',()=>{this.toast(meetTeam(w,p));this.renderGame();});
    this.root.querySelectorAll<HTMLButtonElement>('[data-home-yes],[data-home-no]').forEach(button=>button.addEventListener('click',()=>{
      const yes=button.dataset.homeYes!==undefined;
      if(yes&&!window.confirm('Принять помощь и отремонтировать жильё за счёт родственника?'))return;
      this.toast(respondHome(w,p,button.dataset.homeYes??button.dataset.homeNo!,yes));this.renderGame();
    }));
    bindRepairs(this.root,w,p,msg=>{this.toast(msg);this.renderGame();});
    const boardEl=this.root.querySelector<HTMLElement>('.career-board');
    const jobSearch=boardEl?.querySelector<HTMLInputElement>('[data-job-search]');
    const sector=boardEl?.querySelector<HTMLSelectElement>('[data-sector]');
    const ready=boardEl?.querySelector<HTMLInputElement>('[data-ready]');
    let limit=10;
    const updateJobs=()=>{
      const list=boardEl?.querySelector<HTMLElement>('[data-vacancies]');
      if(list)list.innerHTML=listings(w,p,sector?.value,jobSearch?.value,ready?.checked,limit);
    };
    for(const input of [jobSearch,sector,ready])input?.addEventListener('input',()=>{limit=10;updateJobs();});
    const careerClick=(event:Event)=>{
      const b=(event.target as Element).closest<HTMLButtonElement>('button');
      if(!b||b.disabled)return;
      if(b.hasAttribute('data-load-jobs')){limit+=10;updateJobs();return;}
      const id=b.dataset.apply,act=b.dataset.career;
      if(!id&&!act)return;
      const j=JOBS.find(a=>a.id===id);
      if(j&&(p.job||manualOnly(j))&&!window.confirm(j.name+' · '+(manualOnly(j)?'Участие добровольное. Условия и риски понятны? ':'')+'При успешном найме прежняя работа и её надбавки будут потеряны. Продолжить?'))return;
      this.toast(id?applyCareer(w,p,id,true):careerAction(w,p,act!));
      this.renderGame();
      const next=this.root.querySelector<HTMLInputElement>('[data-job-search]');
      if(next&&jobSearch&&sector&&ready){
        next.value=jobSearch.value;
        this.root.querySelector<HTMLSelectElement>('[data-sector]')!.value=sector.value;
        this.root.querySelector<HTMLInputElement>('[data-ready]')!.checked=ready.checked;
        next.dispatchEvent(new Event('input'));
      }
    };
    boardEl?.addEventListener('click',careerClick);
    this.root.querySelector('[data-desk]')?.addEventListener('click',careerClick);
    this.root.querySelectorAll('[data-job]').forEach((el) => el.addEventListener('click', () => {
      const id = (el as HTMLElement).dataset.job!;
      const jobDef = JOBS.find((x) => x.id === id);
      if(!jobDef||jobDef.profile)return;
      if(manualOnly(jobDef)&&!window.confirm('Есть риск уголовного дела. Продолжить?'))return;
      const reason=jobGate(w,p,jobDef);
      if(reason){this.toast(reason);return;}
      w.flags['retired_'+p.id]=false;
      if (jobDef?.repReq && (p.rep[jobDef.repReq.axis] ?? 0) < jobDef.repReq.min) {
        this.toast(`Требование: ${jobDef.repReq.label}`);
        return;
      }
      if((p.jailedUntil??0)>w.year||w.pending){this.toast('Работа сейчас недоступна');return;}
      p.job = id;
      if(p.life){delete p.life.work;delete p.life.quitYear;}
      p.careerLevel = 0;
      p.bio.push({ year: w.year, text: `Устроился(лась): ${JOBS.find((j) => j.id === id)?.name}.` });
      this.toast('Ты принят(а) на работу!');
      this.beep();
      this.renderGame();
    }));

    // способности
    this.root.querySelectorAll<HTMLButtonElement>('[data-print-scale]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected)return;
      const {year,original,printScale:source}=button.dataset;
      this.natureUpdate(printScale(w,p,Number(year),Number(source),Number(original)));
      this.root.querySelector('#dragon-pass')?.setAttribute('open','');
      this.root.querySelector('#scale-print')?.scrollIntoView?.({block:'nearest'});
    }));
    const focus=this.root.querySelector<HTMLSelectElement>('#decoy-to');
    const veil=this.root.querySelector<HTMLElement>('#decoy-choice');
    if(focus&&veil){
      focus.addEventListener('change',()=>{veil.innerHTML=decoyOptions(w,p,Number(focus.value));});
      veil.addEventListener('click',event=>{
        const button=(event.target as Element).closest<HTMLButtonElement>('[data-decoy]');
        if(!button?.isConnected||button.disabled)return;
        const {year,end,target,decoy}=button.dataset;
        this.natureUpdate(divert(w,p,Number(year),Number(end),Number(target),decoy!));
        this.root.querySelector('#fox-decoy')?.setAttribute('open','');
      });
    }
    const pass=this.root.querySelector<HTMLSelectElement>('#pass-to');
    const choices=this.root.querySelector<HTMLElement>('#pass-choices');
    if(pass&&choices){
      pass.addEventListener('change',()=>{choices.innerHTML=passChoices(w,p,pass.value);});
      choices.addEventListener('click',event=>{
        const button=(event.target as Element).closest<HTMLButtonElement>('[data-pass-mode]');
        if(!button?.isConnected || button.disabled)return;
        const {year,from,to,passMode}=button.dataset;
        this.natureUpdate(crossPass(w,p,Number(year),from!,to!,passMode!));
        this.root.querySelector('#dragon-pass')?.setAttribute('open','');
      });
    }
    this.root.querySelectorAll<HTMLButtonElement>('[data-breath]').forEach(button=>button.addEventListener('click',()=>{
      this.natureUpdate(takeBreath(w,p,button.dataset.breath!));
      const panel=this.root.querySelector<HTMLDetailsElement>('#siren-coast');
      if(panel)panel.open=true;
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-siren-dive]').forEach(button=>button.addEventListener('click',()=>{
      this.natureUpdate(exploreCoast(w,p,button.dataset.sirenDive!));
      const panel=this.root.querySelector<HTMLDetailsElement>('#siren-coast');
      if(panel)panel.open=true;
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-nest]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected)return;
      const {home,start,nest}=button.dataset;
      const id=Number(button.closest('details')?.querySelector<HTMLSelectElement>('[data-kin]')?.value);
      const msg=nest==='take'?takeSpindle(w,p,home!,Number(start)):nest==='invite'?inviteColony(w,p,home!,Number(start),id):replyColony(w,p,home!,Number(start),nest!);
      this.renderGame();this.toast(msg);
      const box=document.getElementById('colony-'+home) as HTMLDetailsElement|null;
      if(box){box.open=true;box.scrollIntoView({block:'nearest'});}
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-shoal-find],[data-shoal-read]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected)return;
      const {shoalFind,shoalRead,court,year}=button.dataset;
      const reader=this.root.querySelector<HTMLSelectElement>('#shoal-reader');
      const message=shoalRead?readChest(w,p,Number(court),Number(year),shoalRead):
        findChest(w,p,Number(shoalFind),Number(year),Number(reader?.value));
      this.natureUpdate(message);
      const box=this.root.querySelector<HTMLDetailsElement>('#shoal-letter');
      if(box){box.open=true;box.scrollIntoView({block:'nearest'});}
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-tide-pact]').forEach(button=>button.addEventListener('click',()=>{
      this.natureUpdate(signChart(w,p,Number(button.dataset.court),button.dataset.tidePact!));
      const panel=this.root.querySelector<HTMLDetailsElement>('#siren-coast');
      if(panel)panel.open=true;
    }));
    this.on('#council-hold','click',()=>{
      const first=this.root.querySelector<HTMLSelectElement>('#council-member-0');
      const second=this.root.querySelector<HTMLSelectElement>('#council-member-1');
      if(!first||!second)return;
      this.natureUpdate(holdCouncil(w,p,Number(first.value),Number(second.value)));
      const panel=this.root.querySelector<HTMLDetailsElement>('#hybrid-council');
      if(panel)panel.open=true;
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-ink]').forEach(button=>button.addEventListener('click',()=>{
      const {court,year,sides,ink}=button.dataset;
      const [a,b]=sides!.split(',').map(Number);
      this.natureUpdate(requestPeace(w,p,Number(court),a,b,Number(year),ink!));
      const panel=this.root.querySelector<HTMLDetailsElement>('#ink-court');
      if(panel)panel.open=true;
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-court-debt]').forEach(button=>button.addEventListener('click',()=>{
      const action=button.dataset.courtDebt;
      if(action!=='pay'&&action!=='defer')return;
      this.natureUpdate(settleCourtDebt(w,p,Number(button.dataset.debtIndex),action));
      const panel=this.root.querySelector<HTMLDetailsElement>('#court-debt');
      if(panel)panel.open=true;
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-fallen-trial]').forEach(button=>button.addEventListener('click',()=>{
      this.natureUpdate(takeFallenTrial(w,p,button.dataset.fallenTrial!));
      const panel=this.root.querySelector<HTMLDetailsElement>('#fallen-trials');
      if(panel)panel.open=true;
    }));
    const updateWeave=(message:string)=>{
      this.natureUpdate(message);
      const panel=this.root.querySelector<HTMLDetailsElement>('#weave-shop');
      if(panel)panel.open=true;
    };
    this.on('#weave-open','click',()=>{
      const client=this.root.querySelector<HTMLSelectElement>('#weave-client');
      const product=this.root.querySelector<HTMLSelectElement>('#weave-product');
      if(client&&product)updateWeave(openWeaveOrder(w,p,Number(client.value),product.value));
    });
    this.on('#weave-finish','click',()=>updateWeave(closeWeaveOrder(w,p)));
    this.on('#weave-cancel','click',()=>updateWeave(closeWeaveOrder(w,p,true)));
    for(const action of ['store','take'] as const){
      this.on('#cache-'+action,'click',()=>{
        this.natureUpdate(useCache(w,p,action));
        const panel=this.root.querySelector<HTMLDetailsElement>('#winter-cache');
        if(panel)panel.open=true;
      });
    }
    const showFrost=(text:string)=>{
      this.natureUpdate(text);
      const panel=this.root.querySelector<HTMLDetailsElement>('#frost-trail');
      if(panel)panel.open=true;
    };
    this.on('#frost-ask','click',()=>{
      const target=this.root.querySelector<HTMLSelectElement>('#frost-guide');
      if(target)showFrost(askGuide(w,p,Number(target.value)));
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-frost-path]').forEach(button=>button.addEventListener('click',()=>{
      const {start,guide,frostPath}=button.dataset;
      showFrost(chooseTrail(w,p,Number(guide),Number(start),frostPath!));
    }));
    const showWarning=(text:string)=>{
      this.natureUpdate(text);
      const panel=this.root.querySelector<HTMLDetailsElement>('#banshee-warning');
      if(panel)panel.open=true;
    };
    for(const [selector,fn] of [['#read-vision',readVision],['#warn-resident',giveWarning]] as const){
      this.on(selector,'click',()=>{
        const select=this.root.querySelector<HTMLSelectElement>('#warning-target');
        if(select)showWarning(fn(w,p,Number(select.value)));
      });
    }
    this.root.querySelectorAll<HTMLButtonElement>('[data-vision]').forEach(button=>button.addEventListener('click',()=>{
      const {vision,target,year}=button.dataset;
      showWarning(weighVision(w,p,Number(target),Number(year),vision!));
    }));
    const guideButton=this.root.querySelector<HTMLButtonElement>('#wolf-guide');
    if(guideButton){
      const friend=this.root.querySelector<HTMLSelectElement>('#patrol-partner')!;
      const month=this.root.querySelector<HTMLSelectElement>('#patrol-month')!;
      const update=()=>{
        const g=moonGuide(w,p,Number(friend.value),Number(month.value));
        guideButton.hidden=!g;
        guideButton.style.display=g?'':'none';
        guideButton.textContent=g?'Выйти вместе · наставник №'+g.mentor.id+' −'+(g.energy+8)+' энергии, ученик №'+g.pupil.id+' −'+g.energy+' энергии и +6 контроля':'';
      };
      friend.addEventListener('change',update);month.addEventListener('change',update);update();
      guideButton.onclick=()=>{
        this.natureUpdate(patrolRegion(w,p,Number(friend.value),Number(month.value),true));
        const panel=this.root.querySelector<HTMLDetailsElement>('#patrol-panel');
        if(panel)panel.open=true;
      };
    }
    this.on('#wolf-patrol','click',()=>{
      const partner=this.root.querySelector<HTMLSelectElement>('#patrol-partner');
      const month=this.root.querySelector<HTMLSelectElement>('#patrol-month');
      if(!partner || !month)return;
      this.natureUpdate(patrolRegion(w,p,Number(partner.value),Number(month.value)));
      const panel=this.root.querySelector<HTMLDetailsElement>('#patrol-panel');
      if(panel)panel.open=true;
    });
    for(const action of ['bind','move','release'] as const){
      this.on('#memorial-'+action,'click',()=>{
        const select=this.root.querySelector<HTMLSelectElement>('#memorial-witness');
        this.natureUpdate(changeMemorial(w,p,action,Number(select?.value)));
        const panel=this.root.querySelector<HTMLDetailsElement>('#ghost-memorial');
        if(panel)panel.open=true;
      });
    }
    this.root.querySelectorAll<HTMLButtonElement>('[data-equinox]').forEach(button=>button.addEventListener('click',()=>{
      const {assembly,year,equinox}=button.dataset;
      this.natureUpdate(callEquinox(w,p,Number(assembly),Number(year),equinox!));
      const panel=this.root.querySelector<HTMLDetailsElement>('#fairy-orders');
      if(panel)panel.open=true;
    }));
    this.on('#fairy-order','click',()=>{
      this.natureUpdate(completeCourtOrder(w,p));
      const panel=this.root.querySelector<HTMLDetailsElement>('#fairy-orders');
      if(panel)panel.open=true;
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-build-lair]').forEach(button=>button.addEventListener('click',()=>{
      this.natureUpdate(startLairProject(w,p,Number(button.dataset.buildLair)));
      const panel=this.root.querySelector<HTMLDetailsElement>('#dragon-lair');
      if(panel)panel.open=true;
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-line-way]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected||button.disabled)return;
      const {lineWay,year,volume}=button.dataset;
      const message=recoverLine(w,p,Number(year),Number(volume),lineWay!);
      this.renderGame();
      this.root.querySelector('#memory-archive')?.setAttribute('open','');
      this.root.querySelector('#lost-line')?.scrollIntoView?.({block:'nearest'});
      this.toast(message);
    }));
    bindMargins(this.root,w,p,msg=>{
      this.natureUpdate(msg);
      const panel=this.root.querySelector<HTMLDetailsElement>('#memory-archive');
      if(panel)panel.open=true;
    });
    for(const action of ['family','restore'] as const){
      this.root.querySelectorAll<HTMLButtonElement>('[data-memory-'+action+']').forEach(button=>button.addEventListener('click',()=>{
        this.natureUpdate(useVolume(w,p,Number(button.getAttribute('data-memory-'+action)),action));
        const panel=this.root.querySelector<HTMLDetailsElement>('#memory-archive');
        if(panel)panel.open=true;
      }));
    }
    this.root.querySelectorAll<HTMLButtonElement>('[data-verse]').forEach(button=>button.addEventListener('click',()=>{
      const {sourceId,date,verse}=button.dataset;
      const who=button.closest('section')?.querySelector('select');
      this.natureUpdate(passVerse(w,p,Number(sourceId),Number(date),verse!,Number(who?.value)));
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-wings]').forEach(button=>button.addEventListener('click',()=>{
      const {ownerId,date,wings}=button.dataset;
      const who=button.closest('section')?.querySelector('select');
      this.natureUpdate(wingsAction(w,p,Number(ownerId),Number(date),wings!,Number(who?.value)));
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-dawn]').forEach(button=>button.addEventListener('click',()=>{
      const {dawn,spirit,date}=button.dataset;
      const target=button.closest('section')?.querySelector('select');
      this.natureUpdate(dawnAction(w,p,Number(spirit),Number(date),dawn!,Number(button.dataset.witness??target?.value)));
      const panel=this.root.querySelector<HTMLDetailsElement>('#dawn');
      if(panel)panel.open=true;
    }));
    bindLantern(this.root,w,p,this.rng,(message,teacher)=>{
      this.natureUpdate(message);
      const panel=this.root.querySelector<HTMLDetailsElement>('#shrine-teaching');
      if(teacher&&panel)panel.open=true;
    });
    this.on('#shrine-lesson','click',()=>{
      const select=this.root.querySelector<HTMLSelectElement>('#shrine-pupil');
      if(!select)return;
      this.natureUpdate(teachAtShrine(w,p,Number(select.value)));
      const panel=this.root.querySelector<HTMLDetailsElement>('#shrine-teaching');
      if(panel)panel.open=true;
    });
    const showMountain=(msg:string)=>{
      this.natureUpdate(msg);
      const panel=this.root.querySelector<HTMLDetailsElement>('#mountain');
      if(panel)panel.open=true;
    };
    bindMountain(this.root,w,p,showMountain);
    bindBell(this.root,w,p,showMountain);
    bindBook(this.root,w,p,msg=>{
      this.natureUpdate(msg);
      const book=this.root.querySelector<HTMLDetailsElement>('#witch-book');
      if(book){
        book.open=true;
        book.querySelector('#bookmark-send [data-bookmark-send]')?.closest('section')?.scrollIntoView?.({block:'nearest'});
      }
    });
    this.on('#witch-lesson','click',()=>{
      const select=this.root.querySelector<HTMLSelectElement>('#witch-mentor');
      if(!select)return;
      this.natureUpdate(takeWitchLesson(w,p,Number(select.value)));
      const panel=this.root.querySelector<HTMLDetailsElement>('#witch-mentoring');
      if(panel)panel.open=true;
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-echo-answer]').forEach(button=>button.addEventListener('click',()=>{
      const {echoSeal,imprint,receiver,echoAnswer}=button.dataset;
      this.natureUpdate(answerEcho(w,p,Number(echoSeal),Number(imprint),Number(receiver),echoAnswer!));
    }));
    this.on('[data-watch-collect]','click',()=>this.natureUpdate(collectSeal(w,p)));
    this.root.querySelectorAll<HTMLButtonElement>('[data-protect]').forEach(button=>button.addEventListener('click',()=>{
      const id=Number(button.dataset.protect);
      const target=this.root.querySelector<HTMLSelectElement>('[data-protect-target="'+id+'"]');
      if(target)this.natureUpdate(protect(w,p,id,Number(target.value)));
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-hearing]').forEach(button=>button.addEventListener('click',()=>{
      const {factionKey,opened,hearing}=button.dataset;
      this.natureUpdate(respondHearing(w,p,Number(factionKey),Number(opened),hearing!));
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-folio-act]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected)return;
      const {owner,sent,year,child,folioAct}=button.dataset;
      const msg=familyChoice(w,p,Number(owner),Number(sent),Number(year),Number(child),folioAct!);
      this.renderGame();
      this.root.querySelector('#folio-note-'+Number(owner))?.setAttribute('open','');
      this.toast(msg);
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-bookmark-reply]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected)return;
      const {sender,year,bookmarkReply}=button.dataset;
      const message=receiveBookmark(w,p,Number(sender),Number(year),bookmarkReply!);
      this.renderGame();
      this.root.querySelector('[data-bookmark-from="'+Number(sender)+'"]')?.setAttribute('open','');
      this.toast(message);
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-archive-reply]').forEach(button=>button.addEventListener('click',()=>{
      const {owner,year,archiveReply}=button.dataset;
      this.natureUpdate(replyToArchive(w,p,Number(owner),Number(year),archiveReply!));
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-key-reply]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected)return;
      const {assembly,opened,year,keyReply}=button.dataset;
      const msg=sendKey(w,p,Number(assembly),Number(opened),Number(year),keyReply!);
      this.renderGame();this.root.querySelector('#ink-margin')?.setAttribute('open','');this.toast(msg);
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-gate-way]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected)return;
      const {assembly,opened,year,gateWay}=button.dataset;
      const msg=openGates(w,p,Number(assembly),Number(opened),Number(year),gateWay!);
      this.renderGame();this.root.querySelector('#ink-margin')?.setAttribute('open','');this.toast(msg);
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-margin]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected)return;
      const {opened,court,margin}=button.dataset;
      const message=signMargin(w,p,Number(court),Number(opened),margin!);
      this.renderGame();
      this.root.querySelector('#ink-margin')?.setAttribute('open','');
      this.toast(message);
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-cup-action]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected)return;
      const {owner,child,start,year,cupAction}=button.dataset;
      const msg=cupChoice(w,p,Number(owner),Number(child),Number(start),Number(year),cupAction!);
      this.renderGame();
      this.root.querySelector('#return-fire')?.setAttribute('open','');
      this.toast(msg);
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-lodge-act]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected)return;
      const {student,guide,start,year,lodgeAct}=button.dataset;
      const msg=signChoice(w,p,Number(student),Number(guide),Number(start),Number(year),lodgeAct!);
      this.renderGame();
      this.root.querySelector('#return-fire')?.setAttribute('open','');
      this.toast(msg);
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-fire-choice]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected)return;
      const {start,guide,fireChoice:action}=button.dataset;
      const message=fireChoice(w,p,Number(start),Number(guide),action!);
      this.renderGame();
      this.root.querySelector('#return-fire')?.setAttribute('open','');
      this.toast(message);
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-second]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected)return;
      const {seer,issued,second}=button.dataset;
      const message=answerSecond(w,p,Number(seer),Number(issued),second!);
      this.renderGame();
      this.root.querySelector('#second-voice')?.setAttribute('open','');
      this.toast(message);
    }));
    this.on('[data-pledge-place]','click',()=>{
      const place=pledgePlace(w,p);
      if(place)this.renderRegionCard(place);
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-circle]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected)return;
      this.natureUpdate(circleAction(w,p,Number(button.dataset.group),Number(button.dataset.year),button.dataset.circle!));
      this.root.querySelector('#moon-circle')?.setAttribute('open','');
    }));
    this.root.querySelectorAll<HTMLButtonElement>('[data-dial]').forEach(button=>button.addEventListener('click',()=>{
      if(!button.isConnected)return;
      this.natureUpdate(setDial(w,p,Number(button.dataset.year),button.dataset.dial!));
      this.root.querySelector('#sundial')?.setAttribute('open','');
    }));
    this.on('#identity-stay','click',()=>{
      const offer=this.root.querySelector<HTMLButtonElement>('#identity-stay');
      const target=this.root.querySelector<HTMLSelectElement>('#identity-close');
      if(!offer||!target)return;
      this.natureUpdate(standBy(w,p,Number(target.value),Number(offer.dataset.year)));
      const panel=this.root.querySelector<HTMLDetailsElement>('#vampire-identity');
      if(panel)panel.open=true;
    });
    this.on('#identity-rename','click',()=>{
      const input=this.root.querySelector<HTMLInputElement>('#identity-name');
      if(!input)return;
      const witness=this.root.querySelector<HTMLSelectElement>('#identity-witness')?.value;
      this.natureUpdate(changeIdentity(w,p,input.value,witness?Number(witness):undefined));
      const panel=this.root.querySelector<HTMLDetailsElement>('#vampire-identity');
      if(panel)panel.open=true;
    });
    this.root.querySelectorAll('[data-ritual]').forEach(el=>el.addEventListener('click',()=>this.natureUpdate(ritual(w,p,(el as HTMLElement).dataset.ritual!))));
    this.on('#magic-school','change',e=>{nature(p).school=schools[Number((e.target as HTMLSelectElement).value)];this.natureUpdate('Школа · '+nature(p).school);});
    this.on('#nature-focus','change',e=>{nature(p).focus=Number((e.target as HTMLSelectElement).value);this.checkpoint();});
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
    this.on('[data-contest]','click',()=>{
      const f=w.factions.get(p.factionId??-1);
      if(!f||p.factionRank<f.ranks.length-1||p.stats.influence<45||ageOf(w,p)<18){this.toast('Нужны 18 лет, высший ранг и влияние 45+');return;}
      if(f.decision===w.year){this.toast('Совет уже заседал');return;}
      f.leaderId=p.id;f.decision=w.year;
      f.history.push(w.year+' · Совет избрал главой '+p.name);
      recordHistory(w,'Выборы',f.name,'Новый глава · '+p.name,[p.id]);this.renderGame();this.toast('Совет избрал тебя главой');
    });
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
          if(w.flags['tribute_'+f.id]===w.year){this.toast('Дань в этом году уже собрана');return;}
          const take = factionTax(w, f, p.id);
          this.toast(take ? `💰 Дань собрана: +$${take} (члены недовольны).` : 'Некого облагать — ты один в фракции.');
          this.renderGame();
          return;
        }
        if (act === 'recruit') {
          if (p.money < 1000) { this.toast('Нужно $1000 на вербовку'); return; }
          p.money -= 1000;
          const n = factionRecruit(w, this.rng, f, p.id);
          if(!n)p.money+=1000;
          this.toast(n ? `🤝 Вербовано ${n} чел. (−$1000), мощь +${n * 3}.` : 'Некого вербовать.');
          this.renderGame();
          return;
        }
      }
      if (act === 'leave') {
        if (p.factionId != null) {
          const f = w.factions.get(p.factionId);
          leave(w,p);
          this.toast('Ты покинул(а) фракцию');
          this.renderGame();
        }
      }
    }));

    // имущество
    this.root.querySelectorAll('[data-buy]').forEach((el) => el.addEventListener('click', () => {
      const id = (el as HTMLElement).dataset.buy!;
      this.toast(purchaseAsset(w,p,id));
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

    this.on('#sum-menu','click',()=>{ if (this.checkpoint() || window.confirm('Сохранить не удалось. Выйти без сохранения?')) this.renderMenu(); });
    this.on('#sum-save', 'click', () => {
      if (listSlots().length >= MAX_SLOTS) { this.toast('Все слоты заняты. Освободи слот в меню «Миры».'); return; }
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
    this.on('#sum-export', 'click', async () => {
      const json = exportJson(w);
      try {
        await navigator.clipboard.writeText(json);
        this.toast('JSON скопирован в буфер');
      } catch {
        this.toast('Скопируйте через настройки');
      }
    });
  }

  private willModal(): void {
    const w = this.w!;
    const p = this.player()!;
    const links=relatives(w,p);
    const heirs=successors(w,p,links);
    if (!heirs.length) { this.toast('Наследников нет'); return; }
    const previews=candidatePreviews(w,p,heirs);
    const root = this.modal();
    root.innerHTML = `
      <div class="modalcard">
        <div class="phead"><div class="picon">📜</div><div><b>Завещание</b><span>Кто получит наследство?</span></div></div>
        <div class="will-tools">
        <input type="search" id="heir-find" placeholder="Имя, родство или номер" aria-label="Найти наследника">
        ${previews.some(x=>x.placement.moving.length||x.placement.shelter.length)?'<label class="repair-item"><input type="checkbox" id="heir-safe"><span>Примет всех питомцев и сможет кормить даже при споре</span></label>':''}
        <div class="kv"><span role="status" id="heir-count"></span><button class="mbtn small" id="heir-reset" hidden>Сбросить</button></div>
        <p class="mini">Прогноз по текущим деньгам и доле наследства. Другие доходы и расходы года не учтены.</p></div>
        <div class="modal-opts">
          ${previews.map(({h,hint,shares}) => `<button class="btn ${w.wills[String(p.id)] === h.id ? 'primary' : ''}" data-heir="${h.id}">◆ ${esc(h.name)} ${esc(h.surname)} №${h.id} · ${links.get(h.id)?.label} · ${years(ageOf(w,h))}<span class="hint">Доля · ${fmtMoney(shares.normal[0])}${shares.disputed?" · при споре "+fmtMoney(shares.disputed[0]):""}</span>${hint}${successionHint(w,p,h)}</button>`).join('')}
          ${w.wills[String(p.id)]?'<button class="btn danger" id="will-clear">Отменить завещание</button>':''}
          <button class="btn ghost" data-close>Назад</button>
        </div>
      </div>`;
    const query=root.querySelector<HTMLInputElement>('#heir-find')!;
    const safe=root.querySelector<HTMLInputElement>('#heir-safe');
    const reset=root.querySelector<HTMLButtonElement>('#heir-reset')!;
    const count=root.querySelector<HTMLElement>('#heir-count')!;
    const rows=Array.from(root.querySelectorAll<HTMLButtonElement>('[data-heir]'));
    const fold=(value:string)=>value.toLowerCase().replace(/ё/g,'е').trim();
    const names=previews.map(({h})=>fold(h.name+' '+h.surname+' '+links.get(h.id)?.label));
    const filter=()=>{
      const q=fold(query.value??""),number=q.match(/^№?\s*(\d+)$/);
      let shown=0;
      rows.forEach((row,i)=>{
        const matches=number?previews[i].h.id===Number(number[1]):names[i].includes(q);
        row.hidden=!matches||!!safe?.checked&&!previews[i].supportsAll;
        if(!row.hidden)shown++;
      });
      count.textContent=shown?'Найдено '+shown+' из '+rows.length:'Нет подходящих наследников';
      reset.hidden=!query.value&&!safe?.checked;
    };
    query.addEventListener('input',filter);
    safe?.addEventListener('change',filter);
    reset.addEventListener('click',()=>{query.value='';if(safe)safe.checked=false;filter();query.focus();});
    filter();
    this.on('#will-clear','click',()=>{delete w.wills[String(p.id)];bioLine(w,p,'Завещание отменено.');this.closeModal();this.renderGame();});
    root.querySelectorAll('[data-heir]').forEach((b) => b.addEventListener('click', () => {
      if((b as HTMLElement).hidden)return;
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
      const id = nextFaction(w);
      const f = {
        id, key: `player_${id}`, name: `${el.dataset.name} ${p.surname}`,
        type: el.dataset.type!, ideology: el.dataset.ideol!,
        leaderId: p.id, members: [p.id], power: 40, rep: 30, founded: w.year,
        history: [`${w.year}: основана ${p.name} ${p.surname}.`],
        ranks: ['Новичок', 'Соратник', 'Страж', 'Советник', 'Основатель'],
        treasury:2000,allies:[],atWarWith: [] as number[],
      };
      w.factions.set(id, f);
      p.factionId = id;
      p.factionRank = f.ranks.length-1;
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
    const w=this.w!,p=this.player()!,root=this.modal();
    syncContract(w,p);migrateCompanions(w,p);
    const count=p.companions?.filter(c=>c.status==='home').length??0;
    root.innerHTML=`
      <div class="modalcard">
        <div class="phead"><div class="picon">🐾</div><div><b>Зоомагазин</b><span>Питомцы в семье · ${count}/8</span></div></div>
        <div class="modal-opts">
          ${PETS.map(pet=>`<button class="btn" data-pet="${pet.id}" ${p.money<pet.price||count>=8||(pet.id==='phoenix'&&(p.stats.magic<55||p.location!=='evermore'))?'disabled':''}>${esc(pet.name)} — ${fmtMoney(pet.price)}<span class="hint">${esc(pet.desc)} · уход ${fmtMoney(careCatalog[pet.id].food)}/год${pet.id==='phoenix'?' · Эвермор, магия 55+':''}</span></button>`).join('')}
          <button class="btn ghost" data-close>Закрыть</button>
        </div>
      </div>`;
    root.querySelectorAll<HTMLElement>('[data-pet]').forEach(b=>b.addEventListener('click',()=>{
      const msg=buyCompanion(w,p,b.dataset.pet!);
      this.toast(msg);this.closeModal();this.tab='assets';checkAchievements(w,p);this.renderGame();
    }));
    root.querySelector('[data-close]')?.addEventListener('click',()=>this.closeModal());
  }

  // ── карточки ──
  private renderPersonCard(id: number): void {
    const w = this.w!;
    const other = w.people.get(id);
    const p = this.player();
    if (!other || !p) return;
    const rel = getRel(p, other.id);
    const def = RACES[other.race];
    const clean=publicLines(w);
    const blocked=pairBlock(w,p,other);
    const age = ageOf(w, other);
    const root = this.modal();
    root.innerHTML = `
      <div class="modalcard person">
        <div class="phead ${other.died != null ? 'dead' : ''}">
          ${portrait(other,w.year,68)}
          <div><b>${esc(other.name)} ${esc(other.surname)}</b><span>${identity(p,other)} · ${other.died != null ? `† ${other.died}` : `${age} лет`}</span></div>
        </div>
        ${kinInfo(w,p,other)}
         ${measurements(other,w.year)}
        ${known(p,other)?'<div class="kv"><span>Ранг</span><b>'+def.stages[other.rank]+'</b></div>':other.died==null?'<button class="btn" data-talk="secret" '+((getRel(other,p.id)?.trust??0)<50?'disabled':'')+'>Спросить о природе · доверие '+Math.floor(getRel(other,p.id)?.trust??0)+'/50</button>':''}
        <div class="kv"><span>Место</span><b>${esc(regionNameOf(w,other.location))}</b></div>
        <div class="kv"><span>Работа</span><b>${esc(employeeTitle(w,other)??(other.job ? (JOBS.find((j) => j.id === other.job)?.name ?? other.job) : '—'))}</b></div>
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
        ${rel?.met?lookView(other):''}
        ${rel?.met&&age>=18&&ageOf(w,p)>=18&&other.died==null&&!this.isCloseRelative(p,other)&&orientationOk(p,other)?'<div class="mini">Первое впечатление · '+(appeal(p,other,w.year)>3?'Ваша внешность нравится собеседнику':appeal(p,other,w.year)<-3?'Симпатия может вырасти со временем':'Важнее общение')+'<br>Ответная симпатия · '+Math.round(getRel(other,p.id)?.affection??0)+'/100</div>':''}
        ${rel?.met&&p.school&&other.school&&other.died==null?`<div class="box" id="pair-info">
          <div class="boxtitle">Совместная учёба</div>
          <p class="mini">Каждому · −12 энергии, +6 к успеваемости, +10 к доверию и +14 к симпатии. Одно занятие в год вместо подготовки.</p>
          <button class="btn" id="study-pair" ${blocked?'disabled':''}>Учиться вместе</button>
          <div class="mini">${esc(blocked)}</div></div>`:''}
        ${familyRepairView(w,p,other)}
        ${socialPanel(w,p,other)}
        <div class="modal-opts">
          ${related(w,p,other) && !rel?.met && rel?.knowledge!=='documents' ? `<button id="kin-doc" class="btn" data-document="${other.id}">Изучить семейные документы</button>` : ''}
          ${other.died == null && !other.isPlayer && this.isCloseRelative(p, other) ? '<button class="btn primary" data-switch>Управлять этим персонажем</button>' : ''}
          ${other.died == null && rel && rel.knowledge !== 'personal' ? '<button class="btn" data-talk="research">Разузнать (−$200)</button>' : ''}
          ${other.died == null && RACES[p.race] && this.racialTalkLabel(p.race) ? `<button class="btn" data-talk="racial">${esc(this.racialTalkLabel(p.race))}</button>` : ''}
          ${other.died == null ? `
          <button class="btn" data-talk="chat">Поговорить</button>
          <button class="btn" data-talk="gift">Подарок (−$500)</button>
          <button class="btn" data-talk="help">Помочь</button>
          ${!['lover','partner'].includes(rel?.type??'')&&orientationOk(p,other)&&!p.spouseIds.length&&!other.spouseIds.length&&!this.isCloseRelative(p,other) && Math.min(ageOf(w,p),ageOf(w,other))>=16 && (Math.min(ageOf(w,p),ageOf(w,other))>=18 || Math.abs(p.born-other.born)<=1) ? '<button class="btn" data-talk="confess">Признаться в симпатии</button>' : ''}
          ${ageOf(w, p) >= 25 && ageOf(w, other) <= ageOf(w, p) - 5 && p.stats.influence >= 40 && rel?.type !== 'mentor' && rel?.type !== 'student' ? '<button class="btn" data-talk="mentor">Взять в ученики</button>' : ''}
          ${rel?.type === 'mentor' || rel?.type === 'student' ? `<button class="btn" data-talk="mentor">${rel.type === 'student' ? 'Мой ученик' : 'Мой наставник'}</button>` : ''}
          ${p.spouseIds.includes(other.id) ? '<button class="btn danger" data-talk="divorce">Развод</button>' : ''}
          ${!this.isCloseRelative(p,other) && !p.spouseIds.length && other.spouseIds.length === 0 && rel && ['lover','partner'].includes(rel.type) && rel.affection > 60 && ageOf(w, p) >= 18 && ageOf(w, other) >= 18 ? '<button class="btn primary" data-talk="marry">Предложить брак (с 18 лет)</button>' : ''}
          ` : `<div class="mini">Умер(ла) в ${other.died}. Причина: ${esc(other.deathCause ?? 'неизвестна')}.</div>`}
          <button class="btn ghost" data-close>Закрыть</button>
        </div>
        ${known(p,other)&&other.memories.length ? `<div class="boxtitle">Воспоминания</div>${other.memories.slice(-4).map(t=>`<p class="mini">${esc(clean(t))}</p>`).join('')}` : ''}
        ${known(p,other)&&other.bio.length ? `<div class="boxtitle">Биография</div><div class="log">${other.bio.slice(-8).reverse().map((b) => `<div class="logline"><span>${b.year}</span>${esc(clean(b.text))}</div>`).join('')}</div>` : ''}
      </div>`;
    root.querySelectorAll<HTMLButtonElement>('[data-help-home]').forEach(button=>button.addEventListener('click',()=>{
      if(!window.confirm('Оплатить ремонт жилья родственника со своего счёта? '+button.textContent))return;
      this.toast(payFamilyRepair(w,p,other,button.dataset.helpHome!));
      this.closeModal();this.renderGame();this.renderPersonCard(id);
    }));
    this.on('#study-pair','click',()=>{
      this.toast(studyPair(w,p,id));this.closeModal();this.renderGame();this.renderPersonCard(id);
      this.root.querySelector('#pair-info')?.scrollIntoView({block:'center'});
    });
    this.on('#kin-doc','click',()=>{
      const key=this.root.querySelector<HTMLElement>('#kin-doc')?.dataset.document;
      const subject=w.people.get(Number(key));
      if(!subject || subject===p || !related(w,p,subject))return;
      const {a}=ensureRel(p,subject,w.year);
      if(a.met || a.knowledge==='documents')return;
      a.knowledge='documents';
      p.memories.push(`Архив · ${subject.name} ${subject.surname}, ${subject.born} г.`);
      bioLine(w,p,`Изучены документы · ${subject.name} ${subject.surname}.`);
      this.checkpoint();
      this.renderPersonCard(subject.id);
    });
    root.querySelectorAll<HTMLElement>('[data-daily-social]').forEach(el=>el.addEventListener('click',()=>{
      this.toast(socialAction(w,p,other,el.dataset.dailySocial!));this.closeModal();this.renderGame();this.renderPersonCard(other.id);const panel=this.root.querySelector<HTMLDetailsElement>('.every-social');if(panel)panel.open=true;
    }));
    root.querySelector('#daily-gift')?.addEventListener('click',()=>{
      const val=(root.querySelector('#daily-gift-choice') as HTMLSelectElement|null)?.value;
      if(val&&window.confirm('Подарить этот экземпляр безвозвратно?')){this.toast(giftAsset(w,p,other,Number(val)));this.closeModal();this.renderGame();this.renderPersonCard(other.id);}
    });
    root.querySelectorAll('[data-talk]').forEach((b) => b.addEventListener('click', () => {
      this.talkAction((b as HTMLElement).dataset.talk!, other.id);
    }));
    root.querySelector('[data-switch]')?.addEventListener('click', () => {
      if(!switchHero(w,other.id))return;
      this.branch=0;
      this.closeModal();
      this.toast(`Теперь ты: ${other.name} ${other.surname}`);
      this.beep('event');
      this.renderGame();
    });
    root.querySelector('[data-close]')?.addEventListener('click', () => this.closeModal());
  }

  /** null = можно; иначе текст требования. */
  private gateLabel(p: Person, needs?: { money?: number; trait?: string; stat?: string; min?: number; rep?: keyof Person['rep']; repMin?: number }): string | null {
    if (!needs) return null;
    if (needs.money && p.money<needs.money) return `нужно ${fmtMoney(needs.money)}`;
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

  private isCloseRelative(p:Person,other:Person):boolean{
    return related(this.w!,p,other);
  }

  private talkAction(kind: string, otherId: number): void {
    const w = this.w!;
    const p = this.player()!;
    const other = w.people.get(otherId);
    if (!other || other.died != null) return;
    const { a } = ensureRel(p, other, w.year);
    let msg = '';
    switch (kind) {
      case 'secret':
        if((getRel(other,p.id)?.trust??0)<50)return;
        a.confided=true;this.renderGame();this.renderPersonCard(other.id);return;
      case 'chat':
        addRel(other,p,w.year,{affection:5,trust:4});
        addRel(p, other, w.year, { affection: 5, trust: 3 });
        msg = 'Вы поговорили. Симпатия чуть выросла.';
        break;
      case 'gift':
        if (p.money < 500) { this.toast('Не хватает денег'); return; }
        p.money -= 500;
        addRel(p, other, w.year, { affection: 15, trust: 8 });
        addRel(other, p, w.year, { affection: 12 });
        other.money+=500;
        other.memories.push(`${w.year} · ${p.name} подарил(а) мне $500.`);
        msg = `${other.name} принял(а) подарок. Симпатия выросла.`;
        break;
      case 'help':
        addRel(p, other, w.year, { loyalty: 12, affection: 8 });
        addRel(other,p,w.year,{trust:8,loyalty:12});
        other.needs.mood=clamp(other.needs.mood+8);
        other.memories.push(`${w.year} · ${p.name} помог(ла) мне в трудный день.`);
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
      case 'confess': {
        if(['lover','partner'].includes(a.type))return;
        const min=Math.min(ageOf(w,p),ageOf(w,other));
        if(min<16||min<18&&Math.abs(p.born-other.born)>1||this.isCloseRelative(p,other)||!orientationOk(p,other)||p.spouseIds.length||other.spouseIds.length)return;
        const back=ensureRel(p,other,w.year).b;
        if(reciprocates(p,other,w.year)){
          back.type='lover';
          a.type = a.type === 'spouse' ? 'spouse' : 'lover';
          a.attraction = Math.max(a.attraction, 60);
          addRel(other, p, w.year, { affection: 15, attraction: 20 });
          msg = `${other.name} ответил(а) взаимностью!`;
          this.beep('event');
        } else {
          msg = 'Сейчас чувства не взаимны. Нужно больше доверия и общения.';
        }
        break;
      }
      case 'marry':
        if(!['lover','partner'].includes(a.type)||!orientationOk(p,other)||this.isCloseRelative(p,other)||p.spouseIds.length||other.spouseIds.length)return;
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
          p.gauges.balance=wingBalance(p.gauges);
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
    p.bio.push({ year: w.year, text: `${kind === 'chat' ? 'Разговор' : kind==='confess'?'Признание в симпатии':kind}: ${other.name} ${other.surname}.` });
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
        <div class="log">${f.history.slice(-6).reverse().map((h) => `<div class="logline">${esc(publicLines(w)(h))}</div>`).join('') || '<div class="mini">Пока тихо.</div>'}</div>
        <div class="modal-opts">
          ${p.factionId === f.id ? '' : `<button class="btn primary" data-join>Вступить</button>`}
          <button class="btn ghost" data-close>Закрыть</button>
        </div>
      </div>`;
    root.querySelector('[data-join]')?.addEventListener('click', () => {
      if(p.factionId!=null&&!window.confirm('Покинуть текущую организацию и вступить в новую?'))return;
      join(w,p,f);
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

    root.innerHTML = `
      <div class="modalcard">
        <button class="dismiss-region" data-close aria-label="Закрыть регион">×</button>
        <div class="phead"><div class="picon">📍</div><div><b>${esc(r.name)}</b><span>${p.location === regionId ? 'ты здесь' : p.visited.includes(regionId) ? 'посещён' : 'регион'}</span></div></div>
        <p>${esc(r.desc)}</p>
        <div class="kv"><span>Население</span><b>${r.population}</b></div>
        <div class="kv"><span>Опасность</span><b>${r.danger}/100</b></div>
        <div class="kv"><span>Богатство</span><b>${r.wealth}/100</b></div>
        <div class="kv"><span>Фракция</span><b>${r.factionKey ? esc(w.factions.get([...w.factions.values()].find((f) => f.key === r.factionKey)?.id ?? 0)?.name ?? r.factionKey) : '—'}</b></div>
        ${province(w,p,r,esc)}
        ${r.id==="silvercoast"?coastNotice(w):""}
        <div class="boxtitle">Секреты</div>
        ${r.secrets.map((sec, i) => {
          const known = r.knownSecrets.includes(sec);
          return known
            ? `<div class="mini">◆ ${esc(sec)}</div>`
            : `<div class="mini muted">🔒 Тайна не изучена</div>`;
        }).filter((_, i) => true).join('')}
        <div class="boxtitle" style="margin-top:8px">Фракция региона</div>
        ${(() => {
          const f = r.factionKey ? [...w.factions.values()].find((x) => x.key === r.factionKey) : null;
          if (!f) return '<div class="mini muted">Независимая территория</div>';
          const wars = f.atWarWith.map((id) => w.factions.get(id)?.name).filter(Boolean);
          return `<div class="kv"><span>${esc(f.name)}</span><b>${wars.length ? '⚔️ война: ' + wars.map(esc).join(', ') : 'мир'}</b></div>`;
        })()}
        <div class="modal-opts">
          ${p.location===r.id&&r.knownSecrets.length < r.secrets.length ? '<button class="btn primary" data-study>Изучить тайны (−$300, −20 энергии)</button>' : ''}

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
    const done=(msg:string)=>{this.closeModal();this.renderGame();this.toast(msg);};
    root.querySelectorAll('[data-go]').forEach(el=>el.addEventListener('click',()=>{
      this.tab=(el as HTMLElement).dataset.go as TabId;done(r.name);
      this.root.querySelector('#g-content')!.scrollTop=0;
    }));
    root.querySelector('[data-owner]')?.addEventListener('click',()=>{
      const owner=[...w.factions.values()].find(x=>x.key===r.factionKey);
      if(owner)this.renderFactionCard(owner.id);
    });
    root.querySelector('[data-commission]')?.addEventListener('click',()=>done(commission(w,p,r)));
    root.querySelectorAll('[data-policy]').forEach(el=>el.addEventListener('click',()=>{
      const act=(el as HTMLElement).dataset.policy!;
      if(act==='claim'&&!window.confirm('Начать войну за регион? Это изменит доходы и подвергнет членов фракции риску.'))return;
      done(council(w,p,r,act));
    }));
    const depart=(visit:boolean)=>{
      if((p.jailedUntil??0)>w.year){this.toast('Недоступно в заключении');return;}
      const cost=Math.ceil(fare(w,p,r.id)/(visit?2:1));
      if(p.money<cost){this.toast('Недостаточно денег');return;}
      p.money-=cost;
      if(!p.visited.includes(regionId))p.visited.push(regionId);
      const vehicle=wearTravel(w,p);
      const msg=visit?'Поездка · '+r.name+'. '+travelArrival(w,this.rng,p,r,!!vehicle).join(' '):'Переезд · '+r.name;
      if(!visit)relocateWithWarning(p,regionId);
      bioLine(w,p,msg+' · −$'+cost);
      recordHistory(w,'Дорога',p.name+' · '+r.name,msg,[p.id]);done(msg);
    };
    root.querySelector('[data-move]')?.addEventListener('click',()=>depart(false));
    root.querySelector('[data-visit]')?.addEventListener('click',()=>depart(true));
    root.querySelectorAll('[data-close]').forEach(el=>el.addEventListener('click', () => this.closeModal()));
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
        ${isSeal(a)?sealHistory(a):`<div class="log">${a.history.slice(-8).reverse().map((h) => `<div class="logline"><span>${h.year}</span>${esc(publicLines(w)(h.text))}</div>`).join('')}</div>`}
        <div class="modal-opts"><button class="btn ghost" data-close>Закрыть</button></div>
      </div>`;
    root.querySelector('[data-close]')?.addEventListener('click', () => this.closeModal());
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
          ${portrait(p,w.year,78)}
          <div><b>${esc(p.name)} ${esc(p.surname)}</b></div>
          <span class="you">ТЫ</span>
        </div>
        <div class="plogo">🔍 Профиль</div>
        <div class="kv"><span>Пол</span><b>${p.gender === 'm' ? 'Мужской' : 'Женский'}</b></div>
        ${kinInfo(w,p,p)}
        ${measurements(p,w.year)}<div class="kv"><span>Особые приметы</span><b>${esc(p.appearance ?? 'Не указана')}</b></div>${lookView(p)}
        <div class="kv"><span>Рождение</span><b>${p.born} г. · ${esc(p.birthplace ? regionNameOf(w,p.birthplace) : 'неизвестно')}</b></div>
        <div class="kv"><span>Возраст</span><b>${age}</b></div>
        <div class="kv"><span>Раса</span><b>${def.name} · ${def.stages[p.rank]}</b></div>
        <div class="kv"><span>Ориентация</span><b>${p.orientation === 'hetero' ? 'Гетеро' : p.orientation === 'homo' ? 'Гомо' : 'Би'}</b></div>
        <div class="kv"><span>Семейное положение</span><b>${p.spouseIds.length ? 'В браке' : p.rels.some((r) => r.type === 'lover') ? 'В отношениях' : 'Один(одна)'}</b></div>
        <div class="kv"><span>Дети</span><b>${p.children.length ? `${p.children.length} чел.` : 'нет'}</b></div>
        <div class="kv"><span>Образование</span><b>${esc(p.education ?? (p.school ? 'учится' : 'нет'))}</b></div>
        <div class="kv"><span>Работа</span><b>${esc(employeeTitle(w,p)??(p.job ? (JOBS.find((j) => j.id === p.job)?.name ?? p.job) : 'нет'))}</b></div>
        <div class="kv"><span>Место</span><b>${esc(regionNameOf(w,p.location))}</b></div>
        ${bar('Здоровье', p.stats.health, '#22a55b')}
        ${bar('Интеллект', p.stats.intelligence, '#2b7de9')}
        ${bar('Сила', p.stats.strength, '#d9822b')}
        ${bar('Магия', p.stats.magic, '#a13bd9')}
        ${bar('Ловкость', p.stats.agility, '#7a5ad9')}
        ${bar('Выносливость', p.stats.endurance, '#1fa3a3')}
        ${bar('Привлекательность', p.stats.beauty, '#e05a8a')}
        ${bar('Человечность', p.stats.humanity, '#17a778')}
        ${bar('Жестокость', p.stats.cruelty, '#d93025')}
        ${bar('Самоконтроль', p.stats.selfControl, '#1fa3a3')}
        ${bar('Устойчивость', p.stats.stability, '#2b7de9')}
        ${bar('Подозрения', p.stats.suspicion, '#d93025')}
        ${bar('Влияние', p.stats.influence, '#9960db')}
        <div class="kv"><span>Уровень ${p.stats.level}</span><b>${p.stats.xp} опыта</b></div>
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
  private useAbility(id:string):void {
    const w=this.w!,p=this.player()!;
    const result=cast(w,p,id,this.rng);
    if(result.ok){
      this.natureUpdate(result.msg);
      if(id==='illusionK'&&(p.nature?.masks??0)>w.year){
        const pane=this.root.querySelector<HTMLDetailsElement>('#fox-decoy');
        if(pane){pane.open=true;pane.scrollIntoView?.({block:'start'});}
      }
      if(id==='dragonForm'){
        const box=this.root.querySelector<HTMLDetailsElement>('#dragon-pass');
        if(box){box.open=true;box.scrollIntoView?.({block:'start'});}
      }
      if(id==='breath'&&p.nature?.ember?.year===w.year){
        const panel=this.root.querySelector<HTMLDetailsElement>('#mountain');
        if(panel){
          panel.open=true;
          if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>panel.scrollIntoView?.({block:'start'}));
        }
      }
      if(id==='spell'&&p.nature?.folio?.trace?.year===w.year){
        const book=this.root.querySelector<HTMLDetailsElement>('#witch-book');
        if(book){
          book.open=true;
          if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>book.querySelector('button[data-write-page]')?.scrollIntoView?.({block:'center'}));
        }
      }
    }else this.toast(result.msg);
  }

  private natureUpdate(msg:string){
    const w=this.w!,p=this.player()!;
    const forms=unlockForms(w,p);
    checkAchievements(w,p);checkUnlocks(w,p);
    this.renderGame();
    this.toast([msg,...forms].join(' · '));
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
        <div class="mini muted">Раз в год банк начисляет проценты. Раз в ~80 лет возможен кризис: −35% вклада.</div>
        <div class="modal-opts">
          <button class="btn primary" data-dep="0.25">Положить 25%</button>
          <button class="btn" data-dep="0.5">Положить 50%</button>
          <button class="btn" data-dep="1">Положить всё</button>
          <button class="btn" data-wd="0.5">Снять 50%</button>
          <button class="btn" data-wd="1">Снять всё</button>
          <button class="btn ghost" data-close>Закрыть</button>
        </div>
      </div>`;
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
      case 'rest':
        p.needs.energy=clamp(p.needs.energy+40);
        p.needs.mood=clamp(p.needs.mood+5);
        msg='После отдыха силы вернулись.';
        break;
      case 'retire': {
        const age = ageOf(w, p);
        if (age < 65) { this.toast('Пенсия с 65 лет'); return; }
        if (!p.job) { this.toast('Ты и так не работаешь'); return; }
        p.job = null;
        if(p.life)delete p.life.work;
        w.flags[`retired_${p.id}`] = true;
        const pens = pensionOf(p);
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
        if(ageOf(w,p)<18){this.toast('Доступно с 18 лет');return;}
        if(currentCase(p)){this.toast('Сначала реши открытое судебное дело');return;}
        if(p.needs.energy<10){this.toast('Нужно 10 энергии');return;}
        p.needs.energy-=10;
        p.stats.humanity=clamp(p.stats.humanity-3);
        if(this.rng.chance(0.4+p.stats.agility/250)){
          const loot=this.rng.range(800,4000);p.money+=loot;
          p.rep.criminal=clamp(p.rep.criminal+5);p.stats.suspicion=clamp(p.stats.suspicion+8);
          msg='Кража · '+fmtMoney(loot)+'. Подозрения выросли.';
        }else{
          p.stats.suspicion=clamp(p.stats.suspicion+20);
          openCase(w,p,'theft',this.rng.range(35,95));
          msg='Возбуждено дело. Выбери защиту в разделе «Жизнь».';
          this.tab='life';
        }
        break;
      }
      case 'meditate':
        p.stats.selfControl = clamp(p.stats.selfControl + this.rng.range(2, 5));
        p.stats.stability = clamp(p.stats.stability + this.rng.range(2, 5));
        p.needs.mood = clamp(p.needs.mood + 5);
        msg = 'Медитация умиротворила разум.';
        break;
      case 'gamble': {
        if(ageOf(w,p)<18){this.toast('Доступно с 18 лет');return;}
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
        const hasVehicle = !!bestTransport(w,p);
        const cost = hasVehicle ? 100 : 500;
        if (p.money < cost) { this.toast(`Нужно $${cost}`); return; }
        p.money -= cost;
        const dest = this.rng.pick(w.regions.filter(r=>r.id!==p.location));
        if (!p.visited.includes(dest.id)) p.visited.push(dest.id);
        const rname = dest.name;
        if(hasVehicle)wearTravel(w,p);
        const arrival = travelArrival(w, this.rng, p, dest, hasVehicle);
        relocateWithWarning(p,dest.id);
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
            ageOf(w, o) >= 16 && !this.isCloseRelative(p,o) && Math.abs(o.born - p.born) <= (Math.min(ageOf(w,p),ageOf(w,o))<18 ? 1 : 30) && orientationOk(p, o));
          if (cand.length) {
            const other = this.rng.pick(cand);
            addRel(p, other, w.year, { affection: 25, attraction: 35, trust: 10 });
            addRel(other, p, w.year, { affection: 20+appeal(p,other,w.year), attraction: 30+appeal(p,other,w.year), trust: 8 });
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
          const faction=w.factions.get(p.factionId)!;
          p.factionRank=clamp(p.factionRank+1,0,faction.ranks.length-1);
          faction.power=clamp(faction.power+4);faction.treasury=(faction.treasury??2000)+500;
          if(p.factionRank===faction.ranks.length-1&&w.year-p.born>=18&&faction.leaderId==null)faction.leaderId=p.id;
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
    if (msg) bioLine(w,p,msg);
    this.toast(msg);
    this.beep();
    this.renderGame();
  }

  // ── год ──
  private endYear(): void {
    const w = this.w!;
    const p = this.player()!;
    if (!p || p.died != null || w.pending || this.root.querySelector('#modal.show')) return;
    this.beep('year');
    const money0 = p.money;
    const hp0 = p.stats.health;
    const res = yearTick(w);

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
    if (!ev) bioLine(w,np,`Здоровье: ${Math.round(np.stats.health)} из 100. На руках ${fmtMoney(np.money)}.`);
    w.pending = ev ? {id:ev.id,title:ev.title ?? '',text:ev.text(w,np),options:ev.options.map(o=>({label:o.label}))} : null;
    this.checkpoint();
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
      if (w.flags['lastEvent_'+p.id]===e.id) return false;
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
    const text = ev.id==='sealed_letter'?ev.text(w,p):w.pending?.text ?? ev.text(w, p);
    const available=ev.options.some(o=>(!o.when || o.when(w,p)) && !this.gateLabel(p,o.needs));
    if (!available) {
      w.pending=null;
      bioLine(w,p,`${ev.title ?? 'Событие'} · Не хватило возможностей вмешаться.`);
      this.renderGame();
      return;
    }
    const root = this.modal();
    root.innerHTML = `
      <div class="modalcard event">
        <div class="phead"><div class="picon">${RACES[p.race].icon}</div>
          <div><b>${esc(ev.title ?? 'Событие')}</b><span>${esc(p.name)} ${esc(p.surname)} · ${ageOf(w, p)} лет</span></div></div>
        <div class="mini">Здоровье ${Math.round(p.stats.health)} · Самоконтроль ${Math.round(p.stats.selfControl)} · Подозрения ${Math.round(p.stats.suspicion)}</div>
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
      w.pending=null;
      const lines = resolveEvent(w, this.rng, p, ev, i);
      if(p.died==null){
        for(const name of unlockForms(w,p))lines.push('Открыта форма · '+name);
        checkAchievements(w,p);checkUnlocks(w,p);
      }
      w.flags['lastEvent_'+p.id]=ev.id;
      bioLine(w,p,`${ev.title ?? 'Событие'} · ${ev.options[i].label}. ${lines.join(' ')}`);
      this.checkpoint();
      this.beep('event');
      root.innerHTML = `
        <div class="modalcard event">
          <div class="phead"><div class="picon">✨</div><div><b>Последствие</b><span>${w.year} г.</span></div></div>
          ${lines.map((l) => `<p class="eventtext">${esc(l)}</p>`).join('')}
          <div class="modal-opts"><button class="btn primary big" data-close>Продолжить</button></div>
        </div>`;
      root.querySelector('[data-close]')?.addEventListener('click', () => {
        this.closeModal();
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
    if(p){checkUnlocks(w,p);checkAchievements(w,p);}
    w.pending = null;
    this.checkpoint();
    const family=p?continuationFamily(w,p):null;
    const heirs=p&&family?successors(w,p,family):[];
    const ghost = p ? [...w.people.values()].find((x) => x.ghostOf === p.id && x.died == null) ?? null : null;
    const def = p ? RACES[p.race] : null;
    const age = p ? ageOf(w, p) : 0;
    const root = this.root;
    root.innerHTML = `
      <div class="death-screen">
        <div class="death-card">
          <div class="death-icon">${def?.icon ?? '☠️'}</div>
          <h2>${p ? `${esc(p.name)} ${esc(p.surname)}` : 'Путешествие окончено'}</h2>
          <div class="death-sub">${p ? `${def?.name ?? ''} · ${years(age)} · ${esc(p.deathCause ?? '')}` : ''}</div>
          <div class="death-stats">
            <div class="kv"><span>Год смерти</span><b>${w.year}</b></div>
            <div class="kv"><span>Достижений</span><b>${Object.keys(w.achievements).length}</b></div>
            <div class="kv"><span>Событий истории</span><b>${w.history.length}</b></div>
            <div class="kv"><span>Богатство</span><b>${p ? fmtMoney(p.estate?.total ?? p.money+p.bank) : '—'}</b></div>
            ${p ? (() => { const sc = lifeScore(w, p); return `<div class="kv"><span>Оценка жизни</span><b>${sc.score}/100 — ${esc(sc.label)}</b></div>`; })() : ''}
          </div>
          ${p ? `<div class="boxtitle">Биография</div><div class="log deathlog">${p.bio.slice(-12).reverse().map((b) => `<div class="logline"><span>${b.year}</span>${esc(publicLines(w)(b.text))}</div>`).join('')}</div>` : ''}
          ${p?.estate?`<div class="estate-note"><b>Раздел наследства</b><br/>${esc(p.estate.summary)}</div>`:''}
          <div class="death-btns">
            ${p ? heirs.map((h,i)=>`<button class="mbtn primary" ${i===0?'id="d-heir"':''} data-heir-play="${h.id}">Продолжить за ${esc(h.name)} ${esc(h.surname)} · ${family?.get(h.id)?.label} · ${years(ageOf(w,h))}${placementHint(p,h)}</button>`).join('') : ''}
            ${ghost ? `<button class="mbtn" id="d-ghost">👻 Существовать как призрак</button>` : ''}
            ${p && (p.stats.level >= 15 || Object.keys(w.achievements).length >= 4) ? `<button class="mbtn" id="d-reborn">♻️ Переродиться (память прошлой жизни)</button>` : ''}
            <button class="mbtn" id="d-new-same">Новая жизнь в этом мире</button>
            <button class="mbtn" id="d-new">Совсем новый мир</button>
            <button class="mbtn" id="d-menu">В меню</button>
          </div>
        </div>
      </div>`;
    root.querySelectorAll('[data-heir-play]').forEach(button=>button.addEventListener('click', () => {
      const heir = w.people.get(Number((button as HTMLElement).dataset.heirPlay))!;
      if (!heir || heir.died!=null) return;
      if(!switchHero(w,heir.id))return;
      w.flags['heir_year'] = w.year;
      recordHistory(w, 'Наследие', `${heir.name} ${heir.surname} продолжает род`, 'Новая глава династии.', [heir.id]);
      this.startWorld(w);
    }));
    root.querySelector('#d-new')?.addEventListener('click', () => {
      this.sameWorld = false;
      this.renderMenu();
    });
    root.querySelector('#d-ghost')?.addEventListener('click', () => {
      if (!ghost || !p) return;
      p.isPlayer = false;
      ghost.isPlayer = true;
      w.playerId = ghost.id;
      w.playerDead = false;
      recordHistory(w, 'Тьма', `${ghost.name} ${ghost.surname} остался духом`, 'Дух отказался уходить из мира живых.', [ghost.id]);
      this.startWorld(w);
    });
    root.querySelector('#d-reborn')?.addEventListener('click', () => {
      if (!p) return;
      const rng = worldRng(w);
      const old = p;
      const baby = rebirth(w, rng, old);
      recordHistory(w, 'Перерождение', `${old.name} ${old.surname} переродился(ась)`, `Новая жизнь: ${baby.name} ${baby.surname}, память прошлого.`, [old.id, baby.id]);
      this.startWorld(w);
    });
    root.querySelector('#d-new-same')?.addEventListener('click', () => {
      this.sameWorld = true;
      this.renderCreate();
    });
    root.querySelector('#d-menu')?.addEventListener('click', () => this.renderMenu());
  }

  private checkPending(): void {
    const w=this.w!, p=this.player();
    if (!w.pending || !p) return;
    const ev=pickPlayerEvent(w,this.rng,p,w.pending.id);
    if (ev) this.showEvent(ev);
    else { w.pending=null; this.checkpoint(); this.toast('Событие из старой версии недоступно'); }
  }
}

export function mountGame(root: HTMLElement): Game {
  return new Game(root);
}
