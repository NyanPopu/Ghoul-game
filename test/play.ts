// Полный цикл UI: создание мира -> 60 лет жизни -> смерть -> наследник
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="app"></div></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
const g = globalThis as any;
g.window = dom.window;
g.document = dom.window.document;
g.localStorage = dom.window.localStorage;
g.HTMLElement = dom.window.HTMLElement;
g.requestAnimationFrame = (cb: any) => setTimeout(cb, 16);
Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true });
(dom.window.HTMLCanvasElement.prototype as any).getContext = () => null;

const { UI } = await import('../src/ui');
const root = document.getElementById('app') as HTMLElement;
const ui = new UI(root);
const text = () => root.textContent || '';
const click = (sel: string) => {
  const el = root.querySelector(sel) as HTMLElement | null;
  if (el) { el.click(); return true; }
  return false;
};

click('#btn-new');
(root.querySelector('#wname') as HTMLInputElement).value = 'Полный цикл';
(root.querySelector('#whistory') as HTMLSelectElement).value = '600';
click('#create');
await new Promise((r) => setTimeout(r, 150));
click('#start');
console.log('игра началась:', text().includes('Летопись жизни'));

let years = 0;
let events = 0;
while (years < 60) {
  // закрыть модалку события, если есть
  const opt = root.querySelector('.modal [data-opt]') as HTMLElement | null;
  if (opt) { opt.click(); events++; continue; }
  const heirBtn = root.querySelector('.modal [data-heir]') as HTMLElement | null;
  if (heirBtn) { heirBtn.click(); console.log('продолжил как наследник в год', years); continue; }
  if (text().includes('Конец жизни')) break;
  // два действия
  for (let k = 0; k < 2; k++) {
    const acts = [...root.querySelectorAll('[data-act]')].filter((b) => !(b as HTMLButtonElement).disabled) as HTMLElement[];
    if (acts.length) acts[Math.floor(Math.random() * acts.length)].click();
  }
  if (!click('#endyear')) break;
  years++;
}
console.log('лет сыграно:', years, 'событий разрешено:', events);
console.log('лог есть:', text().includes('Летопись жизни'));
// расследование
{
  const start = root.querySelector('[data-act="startCase"]') as HTMLElement | null;
  if (start) {
    start.click();
    console.log('дело заведено:', text().includes('Открытое дело'));
    for (let i = 0; i < 6; i++) {
      const inv = root.querySelector('[data-act="investigateCase"]') as HTMLButtonElement | null;
      if (inv && !inv.disabled) inv.click();
      else {
        const endBtn = root.querySelector('#endyear') as HTMLElement | null;
        if (endBtn) endBtn.click();
        const opt = root.querySelector('.modal [data-opt]') as HTMLElement | null;
        if (opt) opt.click();
      }
    }
    console.log('расследование завершено:', !text().includes('Открытое дело'));
  }
}

// диалог с близким человеком
click('[data-tab="rel"]');
const talk = root.querySelector('[data-talk]') as HTMLElement | null;
if (talk) {
  talk.click();
  console.log('диалог открыт:', text().includes('Разговор'));
  const opt = root.querySelector('[data-talk-opt="support"]') as HTMLElement | null;
  if (opt) { opt.click(); console.log('реплика выбрана'); }
} else {
  console.log('диалог: нет связей (пропущено)');
}

// карточка персонажа по клику в древе
click('[data-tab="family"]');
const node = root.querySelector('[data-person]') as HTMLElement | null;
if (node) {
  node.click();
  const opened = text().includes('Персонаж') || text().includes('Память');
  console.log('карточка персонажа:', opened);
  const close = root.querySelector('#close-person') as HTMLElement | null;
  if (close) close.click();
}

// сохранение -> меню -> загрузка
click('#tomenu');
const menuText = text();
console.log('меню после сохранения:', menuText.includes('Загрузить мир (1)'));
click('#btn-load');
console.log('список миров:', text().includes('Мои миры'));
const loadBtn = root.querySelector('[data-load]') as HTMLElement | null;
if (loadBtn) loadBtn.click();
console.log('загрузка мира:', text().includes('Летопись жизни'));
console.log('PLAY ALL OK');
