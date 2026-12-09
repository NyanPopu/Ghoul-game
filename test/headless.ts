/* Headless smoke test: boots the whole game in jsdom with a no-op canvas. */
import { JSDOM } from 'jsdom';

const dom = new JSDOM(`<!doctype html><html><body><div id="app"><div id="game-wrap"><canvas id="game" width="960" height="540"></canvas><div id="ui"></div></div></div></body></html>`, {
  pretendToBeVisual: true,
  url: 'http://localhost/',
});
const g = globalThis as any;
g.window = dom.window;
g.document = dom.window.document;
try { Object.defineProperty(g, 'navigator', { value: dom.window.navigator, configurable: true }); } catch {}
g.HTMLElement = dom.window.HTMLElement;
g.localStorage = dom.window.localStorage;
g.requestAnimationFrame = (cb: any) => setTimeout(() => cb(performance.now()), 16);
g.cancelAnimationFrame = (id: any) => clearTimeout(id);
g.performance = performance;
g.getComputedStyle = dom.window.getComputedStyle;

// no-op canvas context
const noop: any = new Proxy(
  {},
  {
    get(_t, prop) {
      if (prop === 'canvas') return { width: 960, height: 540 };
      if (prop === 'measureText') return () => ({ width: 10 });
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient')
        return () => ({ addColorStop: () => {} });
      if (prop === 'getImageData') return () => ({ data: new Uint8ClampedArray(4) });
      return () => {};
    },
    set() {
      return true;
    },
  },
);
dom.window.HTMLCanvasElement.prototype.getContext = function () {
  return noop;
};
dom.window.HTMLCanvasElement.prototype.toDataURL = () => '';

const { Input } = await import('../src/core');
const { AudioEngine } = await import('../src/core');
const { Game, createInitialState } = await import('../src/game');
const { UI } = await import('../src/ui');
const { NPCS, ITEMS } = await import('../src/data');
const { npcDialogue } = await import('../src/dialogues');

const root = document.getElementById('ui') as HTMLElement;
const ui = new UI(root);
const canvas = document.getElementById('game') as HTMLCanvasElement;
const input = new Input(canvas);
const audio = new AudioEngine();
const look = {
  gender: 'm' as const,
  hair: 1,
  hairColor: '#2c1d16',
  eyeColor: '#3a2a22',
  outfit: 0,
  outfitColor: '#2a3a5a',
  accessory: 0,
  build: 1,
  height: 2,
  skin: '#e8b48c',
};
const state = createInitialState('Кайто', 'Мори', 19, look);
const game = new Game(state, input, audio);
game.attachUI(ui);
(ui as any).game = game;
document.getElementById('hud')?.classList.remove('hidden');

let errors = 0;
const check = (c: boolean, m: string) => {
  if (!c) {
    errors++;
    console.log('FAIL:', m);
  }
};

// UI panels
for (const p of ['pause', 'inventory', 'phone', 'journal', 'map', 'settings', 'skills', 'help'] as const) {
  try {
    ui.openPanel(p);
    check((document.getElementById('panel-card')?.innerHTML.length || 0) > 50, `panel ${p} rendered`);
    ui.closePanel();
  } catch (e) {
    errors++;
    console.log('PANEL ERROR', p, e);
  }
}
try {
  ui.openShop('clothing');
  ui.closePanel();
  ui.openWork('barista');
  ui.closePanel();
  ui.openMetro();
  ui.closePanel();
} catch (e) {
  errors++;
  console.log('SHOP/WORK ERROR', e);
}

// HUD refresh
try {
  ui.refresh();
  ui.update(0.016);
} catch (e) {
  errors++;
  console.log('HUD ERROR', e);
}

// simulate 12 in-game hours of updates
try {
  for (let i = 0; i < 900; i++) {
    game.update(0.08);
  }
} catch (e) {
  errors++;
  console.log('UPDATE ERROR', e);
}

// movement + collision
try {
  const startX = game.player.x;
  const startY = game.player.y;
  input.down.add('KeyD');
  for (let i = 0; i < 30; i++) game.update(0.05);
  input.down.delete('KeyD');
  check(game.player.x !== startX || game.player.y !== startY, 'player moved');
} catch (e) {
  errors++;
  console.log('MOVE ERROR', e);
}

// doors + interiors
try {
  const city = game.maps.city;
  const homeDoor = city.doors.find((d) => d.to === 'b:home_bld')!;
  game.useDoor(homeDoor);
  check(game.player.mapId === 'b:home_bld', 'entered home');
  check(game.map.base === 'home', 'home base');
  const back = game.maps['b:home_bld'].doors.find((d) => d.to === 'city')!;
  game.useDoor(back);
  check(game.player.mapId === 'city', 'returned to city');
} catch (e) {
  errors++;
  console.log('DOOR ERROR', e);
}

// dialogue run for every npc
for (const id of Object.keys(NPCS)) {
  try {
    const d = npcDialogue(id, game.state);
    if (!d) continue;
    game.startDialogue(d, NPCS[id].name);
    let guard = 0;
    while (game.dialogue && guard++ < 40) {
      const node = game.dialogue[game.dialogueIndex];
      if (node?.choices?.length) {
        const idx = node.choices.findIndex((c) => !c.cond || c.cond(game.state));
        if (idx < 0) break;
        game.chooseDialogue(idx);
      } else {
        game.advanceDialogue();
      }
    }
    game.endDialogue();
  } catch (e) {
    errors++;
    console.log('DIALOGUE ERROR', id, e);
  }
}

// item use + shop purchase
try {
  game.addItem('coffee', 2);
  game.useItem('coffee');
  game.addItem('pipe', 1);
  game.useItem('pipe');
  check(game.state.equipment.weapon === 'pipe', 'weapon equipped');
  game.work('barista');
  check(game.state.job?.id === 'barista', 'job assigned');
} catch (e) {
  errors++;
  console.log('ITEM/WORK ERROR', e);
}

// story path: become ghoul via effect
try {
  game.applyEffects([{ kind: 'flag', key: 'ghoulPath', value: true }, { kind: 'quest', id: 'q_ghoul_1', status: 'active', stage: 1 }]);
  game.learnKagune('rinkaku');
  check(game.state.ghoul.type === 'rinkaku', 'kagune learned');
  game.update(0.05);
  game.applyEffects([{ kind: 'item', id: 'rc_cell', count: 3 }]);
  game.useItem('rc_cell');
} catch (e) {
  errors++;
  console.log('GHOUL ERROR', e);
}

// combat: spawn enemy and hit it
try {
  game.player.mapId = 'city';
  game.player.x = 100 * 24;
  game.player.y = 100 * 24;
  const e = game.spawnEnemy('ghoul', game.player.x + 30, game.player.y);
  input.pressed.add('Space');
  game.update(0.016);
  input.pressed.clear();
  check(e.hp < e.maxHp, 'enemy damaged by attack');
} catch (e) {
  errors++;
  console.log('COMBAT ERROR', e);
}

// mouse attack
try {
  game.player.mapId = 'city';
  game.player.x = 100 * 24;
  game.player.y = 100 * 24;
  ui.closePanel();
  for (let i = 0; i < 40; i++) game.update(0.05);
  game.player.stamina = 100;
  const e2 = game.spawnEnemy('ghoul', game.player.x + 30, game.player.y);
  input.mouse.x = 480 + 30;
  input.mouse.y = 300;
  input.mouse.clicked = true;
  game.update(0.016);
  check(e2.hp < e2.maxHp, 'enemy damaged by mouse attack');
  check(game.attackCd > 0, 'mouse attack respects cooldown');
  input.mouse.clicked = false;
} catch (e) {
  errors++;
  console.log('MOUSE ATTACK ERROR', e);
}

// per-building interiors + staff
try {
  const city2 = game.maps.city;
  const salonDoor = city2.doors.find((d) => d.to === 'b:salon')!;
  check(!!salonDoor, 'salon door exists');
  game.useDoor(salonDoor);
  check(game.mapBase === 'clothing', 'salon interior base is clothing');
  const staff = game.npcs.filter((n) => n.id.startsWith('loc:'));
  check(staff.length >= 1, 'staff npc in salon');
  const back = game.map.doors.find((d) => d.to === 'city')!;
  game.useDoor(back);
  check(game.player.mapId === 'city', 'salon exit returns to city');
  const bakeryDoor = city2.doors.find((d) => d.to === 'b:bakery')!;
  game.useDoor(bakeryDoor);
  check(game.mapBase === 'ramen', 'bakery interior base is ramen');
  const back2 = game.map.doors.find((d) => d.to === 'city')!;
  const before = { x: game.player.x, y: game.player.y };
  game.useDoor(back2);
  check(game.player.mapId === 'city', 'bakery exit returns to city');
  check(game.player.x !== before.x || game.player.y !== before.y, 'bakery exit is not the bakery interior');
} catch (e) {
  errors++;
  console.log('INTERIOR ERROR', e);
}

// ending
try {
  ui.showEnding('ending_ghoul_boss');
  check(!document.getElementById('ending')?.classList.contains('hidden'), 'ending shown');
} catch (e) {
  errors++;
  console.log('ENDING ERROR', e);
}

console.log(errors === 0 ? 'HEADLESS ALL OK' : `${errors} errors`);
process.exit(errors ? 1 : 0);
