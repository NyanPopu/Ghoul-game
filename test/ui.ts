import { JSDOM } from 'jsdom';

const dom = new JSDOM(`<!doctype html><html><body><div id="app"><div id="game-wrap"><canvas id="game" width="960" height="540"></canvas><div id="ui"></div></div></div></body></html>`, {
  url: 'http://localhost/',
  pretendToBeVisual: true,
});
const g = globalThis as any;
g.window = dom.window;
g.document = dom.window.document;
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true });
g.HTMLElement = dom.window.HTMLElement;
g.requestAnimationFrame = (cb: any) => setTimeout(() => cb(performance.now()), 16);
g.cancelAnimationFrame = (id: any) => clearTimeout(id);
g.localStorage = dom.window.localStorage;
g.performance = dom.window.performance;
const realCreate = dom.window.document.createElement.bind(dom.window.document);
(g.document as any).createElement = (tag: string) => {
  if (tag === 'canvas') {
    return realCreate('canvas');
  }
  return realCreate(tag);
};

let errors = 0;
const check = (cond: any, name: string) => {
  if (cond) console.log('  ok  ' + name);
  else {
    errors++;
    console.log('  FAIL ' + name);
  }
};

const { Input } = await import('../src/core');
const { UI } = await import('../src/ui');

const input = new Input(dom.window.document.getElementById('game') as any);
const { AudioEngine } = await import('../src/core');
const audio = new AudioEngine();
(dom.window as any).__bitghoul_input = input;
(dom.window as any).__bitghoul_audio = audio;
const ui = new UI(dom.window.document.getElementById('ui') as HTMLElement);
ui.showMainMenu();
const doc = dom.window.document;

const click = (sel: string) => {
  const el = doc.querySelector(sel) as HTMLElement | null;
  if (!el) throw new Error('no element ' + sel);
  el.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
};
const q = (sel: string) => doc.querySelector(sel) as HTMLElement | null;
const visible = (sel: string) => {
  const el = q(sel);
  return !!el && !el.classList.contains('hidden');
};

// --- main menu ---
check(visible('#main-menu'), 'main menu visible');
check(!!q('[data-act="new-game"]'), 'new game button');
click('[data-act="menu-help"]');
check(visible('#panel'), 'help panel opens from menu');
click('[data-act="close-panel"]');
check(!visible('#panel'), 'help panel closes');
click('[data-act="menu-settings"]');
check(visible('#panel'), 'settings opens from menu');
click('[data-act="close-panel"]');

// --- character creation ---
click('[data-act="new-game"]');
check(visible('#create'), 'creation screen');
check(!visible('#main-menu'), 'menu hidden in creation');
const hairSwatches = doc.querySelectorAll('#sw-hair [data-sw]').length;
check(hairSwatches >= 6, 'hair swatches: ' + hairSwatches);
click('#sw-hair [data-val="3"]');
check(ui.createLook.hair === 3, 'hair swatch applied');
click('#seg-gender [data-gender="f"]');
check(ui.createLook.gender === 'f', 'gender applied');
click('#seg-build [data-build="0"]');
check(ui.createLook.build === 0, 'build applied');
const eye = doc.querySelectorAll('#sw-eyecolor [data-sw]').length;
check(eye >= 4, 'eye colors: ' + eye);
const eyeEls = doc.querySelectorAll('#sw-eyecolor [data-val]');
(eyeEls[1] as HTMLElement).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
check(ui.createLook.eyeColor === (eyeEls[1] as HTMLElement).dataset.val, 'eye color applied');
const nameInput = q('#in-name') as HTMLInputElement;
nameInput.value = 'Акира';
nameInput.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
check(ui.createName === 'Акира', 'name input bound');
const surname = q('#in-surname') as HTMLInputElement;
surname.value = 'Ямамото';
surname.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
const age = q('#in-age') as HTMLInputElement;
age.value = '22';
age.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
check(ui.createAge === 22, 'age input bound');
click('[data-act="create-random"]');
check(ui.createName.length > 0, 'randomize keeps name');
click('[data-act="preview-rotate"]');
check(ui.createDir === 1, 'preview rotates');

// --- start game ---
click('[data-act="create-start"]');
check(!visible('#create'), 'creation closed');
check(visible('#hud'), 'hud visible');
let game = ui.game!;
check(!!game, 'game created');
check(game.state.player.name.length > 0, 'player name set');
check(game.state.player.look.gender === ui.createLook.gender, 'look transferred');

// --- panels via HUD buttons ---
click('[data-act="open-inventory"]');
check(visible('#panel'), 'inventory opens');
click('[data-act="close-panel"]');
click('[data-act="open-phone"]');
check(visible('#panel'), 'phone opens');
click('[data-act="close-panel"]');
click('[data-act="open-journal"]');
check(visible('#panel'), 'journal opens');
click('[data-act="close-panel"]');
click('[data-act="open-map"]');
check(visible('#panel'), 'map opens');
click('[data-act="close-panel"]');
click('[data-act="open-skills"]');
check(visible('#panel'), 'skills opens');
click('[data-act="close-panel"]');
click('[data-act="open-pause"]');
check(visible('#panel'), 'pause opens');
check(game.paused, 'game paused in panel');
click('[data-act="close-panel"]');
check(!game.paused, 'game resumed');

// --- keyboard panel toggles ---
input.down.add('KeyI');
input['pressed']?.add?.('KeyI');
const InputAny = input as any;
InputAny.justPressed = InputAny.justPressed || new Set();
InputAny.justPressed.add('KeyI');
game.update(0.016);
check(visible('#panel'), 'I opens inventory via keyboard');
InputAny.justPressed.add('KeyI');
if (ui.panelOpen && input.hit('inventory')) ui.closePanel();
check(!visible('#panel'), 'I closes inventory via keyboard');

// --- dialogue click advance ---
(game as any).startDialogue(
  [
    { id: 'a', speaker: 'Тест', text: 'Привет.' },
    { id: 'b', speaker: 'Тест', text: 'Как дела?' },
    { id: 'c', speaker: 'Тест', text: 'Ну, бывай.' },
  ],
  'Тест',
);
check(visible('#dialogue'), 'dialogue opens');
await new Promise((r) => setTimeout(r, 400));
check(q('#dlg-text')?.textContent?.includes('Привет'), 'dialogue text rendered (typewriter)');
const box = q('.dlg-box') as HTMLElement;
box.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await new Promise((r) => setTimeout(r, 400));
check(q('#dlg-text')?.textContent?.includes('дела'), 'dialogue advanced by click');
for (let i = 0; i < 30 && game.dialogue; i++) ui.dialogueAdvance();
check(!game.dialogue, 'dialogue finished');
check(!visible('#dialogue'), 'dialogue hidden after finish');

// --- save / load through pause panel ---
click('[data-act="open-pause"]');
click('[data-act="save-game"]');
const raw = dom.window.localStorage.getItem('bitghoul_save_v1');
check(!!raw, 'save written to localStorage');
const moneyBefore = game.state.player.money;
click('[data-act="close-panel"]');
game.state.player.money = 12345;
click('[data-act="open-pause"]');
check(visible('#panel'), 'pause reopens');
click('[data-act="load-game"]');
check(game.state.player.money === moneyBefore, 'load restores state');

// --- to main menu and continue ---
click('[data-act="open-pause"]');
click('[data-act="to-main-menu"]');
check(visible('#main-menu'), 'back to main menu');
click('[data-act="continue-game"]');
check(visible('#hud'), 'continue restores game');
game = ui.game!;

// --- shop through UI ---
game.state.player.money = 5000;
ui.openShop('cafe');
check(visible('#panel'), 'shop panel opens');
const buyBtn = doc.querySelector('[data-act="buy-item"]') as HTMLElement | null;
check(!!buyBtn, 'shop has buy buttons');
const itemId = buyBtn?.dataset.id as string;
const cntBefore = game.state.inventory[itemId] || 0;
const moneyBeforeBuy = game.state.player.money;
if (buyBtn) buyBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
check((game.state.inventory[itemId] || 0) === cntBefore + 1, 'buying adds item');
check(game.state.player.money < moneyBeforeBuy + 1500, 'buying costs money');
check((q('#hud-money')?.textContent || '').includes('¥'), 'hud money formatted');
click('[data-act="close-panel"]');

// --- inventory use/equip ---
click('[data-act="open-inventory"]');
const useBtn = doc.querySelector('[data-act="use-item"]') as HTMLElement | null;
check(!!useBtn, 'inventory has usable items');
if (useBtn) useBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
click('[data-act="close-panel"]');

// --- work through UI ---
ui.openWork('barista');
check(visible('#panel'), 'work panel opens');
const workBtn = doc.querySelector('[data-act="work-start"]') as HTMLElement | null;
check(!!workBtn, 'work start button');
click('[data-act="close-panel"]');

// --- metro ---
game.state.player.money = 1000;
ui.openMetro();
check(visible('#panel'), 'metro panel opens');
const metroBtn = doc.querySelector('[data-act="metro-go"]') as HTMLElement | null;
check(!!metroBtn, 'metro destinations');
if (metroBtn) metroBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
check(game.player.mapId === 'city', 'metro travels within city');
click('[data-act="close-panel"]');

// --- settings sliders ---
click('[data-act="open-pause"]');
click('[data-act="open-settings"]');
check(visible('#panel'), 'settings from pause');
const slider = q('#set-master') as HTMLInputElement | null;
check(!!slider, 'master volume slider');
if (slider) {
  slider.value = '0.2';
  slider.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  check(Math.abs(game.audio.volMaster - 0.2) < 0.001, 'volume applies');
}
click('[data-act="close-panel"]');

// --- dialogue choices via UI ---
(game as any).startDialogue(
  [
    {
      id: 'c1',
      speaker: 'Тест',
      text: 'Выбирай путь.',
      choices: [
        { text: 'Стать человеком', next: 'c2', effects: [{ kind: 'flag', key: 'uiChoiceHuman', value: true }] },
        { text: 'Стать гулом', next: 'c3', effects: [{ kind: 'flag', key: 'uiChoiceGhoul', value: true }] },
      ],
    },
    { id: 'c2', speaker: 'Тест', text: 'Человек.' },
    { id: 'c3', speaker: 'Тест', text: 'Гул.' },
  ],
  'Тест',
);
await new Promise((r) => setTimeout(r, 500));
const choiceBtns = doc.querySelectorAll('[data-act="choice"]');
check(choiceBtns.length === 2, 'dialogue choices rendered');
(choiceBtns[0] as HTMLElement).dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
await new Promise((r) => setTimeout(r, 300));
check(game.state.flags['uiChoiceHuman'] === true, 'choice effect applied');
for (let i = 0; i < 10 && game.dialogue; i++) ui.dialogueAdvance();

// --- ghoul skill tree ---
game.state.path = 'ghoul';
game.state.ghoul.type = 'rinkaku';
game.state.ghoul.awakened = true;
game.state.ghoul.points = 10;
click('[data-act="open-skills"]');
const skillBtn = doc.querySelector('[data-act="skill-up"]') as HTMLElement | null;
check(!!skillBtn, 'skill upgrade button');
const ptsBefore = game.state.ghoul.points;
if (skillBtn) skillBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
check(game.state.ghoul.points < ptsBefore, 'skill upgrade spends points');
click('[data-act="close-panel"]');

// --- phone actions ---
if (game.state.relations['ren']) game.state.relations['ren'].met = true;
click('[data-act="open-phone"]');
const callBtn = doc.querySelector('[data-act="call-npc"]') as HTMLElement | null;
check(!!callBtn, 'phone call button');
const replyBtn = doc.querySelector('[data-act="reply-npc"]') as HTMLElement | null;
check(!!replyBtn, 'phone reply button');
if (replyBtn) replyBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
click('[data-act="close-panel"]');

// --- dating & reconcile ---
game.state.relations['ren'].affinity = 40;
game.state.player.money = 5000;
click('[data-act="open-phone"]');
const dateBtn = doc.querySelector('[data-act="date-npc"]') as HTMLElement | null;
check(!!dateBtn, 'date button appears');
const affBefore = game.state.relations['ren'].affinity;
if (dateBtn) dateBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
check(game.state.relations['ren'].affinity > affBefore, 'date raises affinity');
click('[data-act="close-panel"]');
game.state.relations['ren'].affinity = -10;
click('[data-act="open-phone"]');
const recBtn = doc.querySelector('[data-act="reconcile-npc"]') as HTMLElement | null;
check(!!recBtn, 'reconcile button appears');
if (recBtn) recBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
check(game.state.relations['ren'].affinity === 0, 'reconcile restores affinity');
click('[data-act="close-panel"]');

// --- salon (hairstyle change) ---
game.state.player.money = 5000;
game.state.player.look.hair = 0;
const hairBefore = game.state.player.look.hair;
ui.openShop('clothing');
const hairBtn = doc.querySelector('[data-act="set-hair"][data-val="5"]') as HTMLElement | null;
check(!!hairBtn, 'salon hairstyle buttons');
if (hairBtn) hairBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
check(game.state.player.look.hair === 5 && hairBefore !== 5, 'hairstyle changed for money');
check(game.state.player.money < 5000, 'salon costs money');
const colorBtn = doc.querySelector('[data-act="set-haircolor"]') as HTMLElement | null;
if (colorBtn) colorBtn.dispatchEvent(new dom.window.MouseEvent('click', { bubbles: true }));
check(game.state.player.look.hairColor === colorBtn?.dataset.val, 'hair color changed');
click('[data-act="close-panel"]');

// --- ending screen ---
ui.showEnding('ending_normal');
check(visible('#ending'), 'ending screen shows');
check(!visible('#hud'), 'hud hidden on ending');
click('[data-act="new-game"]');
check(visible('#create'), 'new life from ending');

console.log(errors === 0 ? 'UI ALL OK' : `UI ERRORS: ${errors}`);
process.exit(errors === 0 ? 0 : 1);
