import { createCanvas } from '@napi-rs/canvas';
import fs from 'node:fs';

const g = globalThis as any;
g.document = {
  createElement: (tag: string) => {
    if (tag === 'canvas') return createCanvas(1, 1);
    throw new Error('unsupported ' + tag);
  },
};
g.window = g;
g.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

const { buildWorld } = await import('../src/world');
const { createInitialState } = await import('../src/game');
const { drawWorld } = await import('../src/render');
const { NPCS } = await import('../src/data');

const world = buildWorld(12345);
const state = createInitialState('Кайто', 'Мори', 19, {
  gender: 'm',
  hair: 1,
  hairColor: '#2c1d16',
  eyeColor: '#3a2a22',
  outfit: 0,
  outfitColor: '#2a3a5a',
  accessory: 0,
  build: 1,
  height: 2,
  skin: '#e8b48c',
});

function npc(id: string, x: number, y: number) {
  const n = NPCS[id];
  return {
    id,
    name: n.name,
    x: x * 24 + 12,
    y: y * 24 + 12,
    dir: 0 as const,
    frame: 0,
    walkT: 0,
    moving: false,
    look: n.look,
    color: n.color,
    mapId: 'city',
    homeX: x * 24 + 12,
    homeY: y * 24 + 12,
    wanderT: 0,
    talkT: 0,
    scheduleLabel: '',
  };
}

function render(name: string, mapId: string, px: number, py: number, opts: any = {}) {
  const map = world.maps[mapId];
  const p = { ...state.player, mapId, x: px * 24 + 12, y: py * 24 + 12, dir: 0 as const };
  const mw = map.w * 24;
  const mh = map.h * 24;
  const camX = mw <= 960 ? (mw - 960) / 2 : Math.max(0, Math.min(p.x - 480, mw - 960));
  const camY = mh <= 540 ? (mh - 540) / 2 : Math.max(0, Math.min(p.y - 300, mh - 540));
  const canvas = createCanvas(960, 540);
  const ctx = canvas.getContext('2d');
  (ctx as any).imageSmoothingEnabled = false;
  const kagune = { ...state.ghoul };
  if (opts.kagune) {
    kagune.type = opts.kagune;
    kagune.awakened = true;
    kagune.level = 3;
  }
  drawWorld(ctx, {
    map,
    camX,
    camY,
    player: p,
    moving: false,
    walkT: 0,
    dir: p.dir,
    attacking: 0,
    attackAnim: 0,
    kagune,
    mask: !!opts.mask,
    ghoulEyes: !!opts.kagune,
    npcs: opts.npcs || [],
    enemies: opts.enemies || [],
    particles: [],
    floats: [],
    projectiles: [],
    time: opts.time ?? 4,
    night: opts.night ?? 0,
    rain: opts.rain ?? 0,
    lightning: 0,
    shake: 0,
    indoor: map.ambient === 'indoor' || map.ambient === 'hideout',
    mapName: map.name,
    shieldT: 0,
    speedBoostT: 0,
    invulnT: 0,
  } as any);
  fs.writeFileSync(`/home/user/Ghoul-game/shots/${name}.png`, canvas.toBuffer('image/png'));
  console.log('wrote', name);
}

fs.mkdirSync('/home/user/Ghoul-game/shots', { recursive: true });

render('city_day_residential', 'city', 11, 17, { night: 0, npcs: [npc('ren', 20, 18)] });
render('city_night_district', 'city', 168, 74, {
  night: 1,
  rain: 0.5,
  npcs: [npc('sora', 172, 74), npc('gorou', 170, 76)],
  kagune: 'rinkaku',
  mask: true,
});
render('city_day_park', 'city', 88, 34, { night: 0, npcs: [npc('aoi', 84, 36)] });
render('cafe_interior', 'cafe', 11, 10, { night: 0.2, npcs: [npc('yuki', 10, 6), npc('hideo', 6, 3)] });
render('sewer', 'sewer', 15, 10, { night: 1, npcs: [npc('mira', 12, 8)], kagune: 'ukaku' });
render('city_dusk_shopping', 'city', 26, 70, { night: 0.35, rain: 0.8, npcs: [npc('nana', 26, 70)] });
render('home', 'home', 8, 8, { night: 0.9 });
