import type { Prop } from './types';
import { RNG, shade } from './core';

export const TILE = 24;

const tileCache = new Map<string, HTMLCanvasElement>();
const propCache = new Map<string, HTMLCanvasElement>();

export function mkCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  const x = c.getContext('2d')!;
  x.imageSmoothingEnabled = false;
  return [c, x];
}

function px(x: CanvasRenderingContext2D, px0: number, py: number, w: number, h: number, c: string): void {
  x.fillStyle = c;
  x.fillRect(px0, py, w, h);
}

// ---------------- TILES ----------------
export type TilePainter = (x: CanvasRenderingContext2D, r: RNG, v: number) => void;

const grass: TilePainter = (x, r, v) => {
  px(x, 0, 0, 24, 24, '#2f5a35');
  for (let i = 0; i < 3; i++) {
    const gx = r.int(0, 17);
    const gy = r.int(0, 17);
    px(x, gx, gy, r.int(5, 8), r.int(4, 7), r.chance(0.5) ? '#33613a' : '#2b5431');
  }
  for (let i = 0; i < 16; i++) {
    px(x, r.int(0, 23), r.int(0, 23), 1, 1, r.chance(0.55) ? '#37643c' : '#294f2e');
  }
  for (let i = 0; i < 5; i++) {
    const gx = r.int(1, 22);
    const gy = r.int(2, 21);
    px(x, gx, gy, 1, 2, '#417045');
  }
  if (v === 1 && r.chance(0.55)) {
    const fx = r.int(3, 19);
    const fy = r.int(3, 19);
    px(x, fx, fy, 2, 2, '#d9c46a');
    px(x, fx, fy, 1, 1, '#efe3a4');
  }
  if (v === 3 && r.chance(0.5)) {
    px(x, r.int(3, 20), r.int(3, 20), 1, 1, '#c46a8a');
  }
};

const sakuraGrass: TilePainter = (x, r, v) => {
  grass(x, r, v);
  for (let i = 0; i < 4; i++) {
    px(x, r.int(0, 23), r.int(0, 23), 1, 1, r.chance(0.5) ? '#e8a8c0' : '#d97a9a');
  }
};

const sidewalk: TilePainter = (x, r) => {
  px(x, 0, 0, 24, 24, '#8b8d96');
  px(x, 0, 0, 24, 1, '#9a9ca5');
  px(x, 0, 0, 1, 24, '#9a9ca5');
  px(x, 0, 11, 24, 1, '#75777f');
  px(x, 11, 0, 1, 24, '#75777f');
  for (let i = 0; i < 12; i++) px(x, r.int(0, 23), r.int(0, 23), 1, 1, '#82848d');
  if (r.chance(0.3)) px(x, r.int(2, 20), r.int(2, 20), 2, 1, '#9fa1aa');
};

const road: TilePainter = (x, r) => {
  px(x, 0, 0, 24, 24, '#2c2e37');
  for (let i = 0; i < 20; i++) px(x, r.int(0, 23), r.int(0, 23), 1, 1, r.chance(0.5) ? '#33363f' : '#262830');
  if (r.chance(0.25)) {
    const sx = r.int(2, 18);
    const sy = r.int(2, 18);
    px(x, sx, sy, 1, 3, '#3d4048');
    px(x, sx + 1, sy + 3, 2, 1, '#3d4048');
  }
};

const roadDashH: TilePainter = (x, r) => {
  road(x, r, 0);
  px(x, 2, 11, 9, 2, '#c8c4a8');
  px(x, 14, 11, 8, 2, '#c8c4a8');
};

const roadDashV: TilePainter = (x, r) => {
  road(x, r, 0);
  px(x, 11, 2, 2, 9, '#c8c4a8');
  px(x, 11, 14, 2, 8, '#c8c4a8');
};

const crosswalk: TilePainter = (x, r) => {
  road(x, r, 0);
  for (let i = 0; i < 4; i++) px(x, 1 + i * 6, 1, 3, 22, '#d8d6c8');
};

const crosswalkH: TilePainter = (x, r) => {
  road(x, r, 0);
  for (let i = 0; i < 4; i++) px(x, 1, 1 + i * 6, 22, 3, '#d8d6c8');
};

const dirt: TilePainter = (x, r) => {
  px(x, 0, 0, 24, 24, '#4a3b2c');
  for (let i = 0; i < 30; i++) px(x, r.int(0, 23), r.int(0, 23), 1, 1, r.chance(0.5) ? '#554535' : '#3e3226');
};

const gravel: TilePainter = (x, r) => {
  px(x, 0, 0, 24, 24, '#565550');
  for (let i = 0; i < 40; i++) px(x, r.int(0, 23), r.int(0, 23), 2, 1, r.chance(0.5) ? '#62615b' : '#4a4945');
};

const water: TilePainter = (x, r) => {
  px(x, 0, 0, 24, 24, '#1b4a63');
  for (let i = 0; i < 6; i++) {
    const yy = r.int(1, 22);
    px(x, r.int(0, 16), yy, r.int(3, 8), 1, '#2a6a85');
  }
  px(x, r.int(2, 18), r.int(2, 20), 4, 1, '#4a9ab5');
};

const wood: TilePainter = (x, r) => {
  px(x, 0, 0, 24, 24, '#6b4a32');
  for (let y = 0; y < 24; y += 6) {
    px(x, 0, y, 24, 1, '#573a26');
    px(x, 0, y + 1, 24, 1, '#7a563a');
  }
  px(x, r.int(0, 20), r.int(0, 22), 6, 1, '#5e412c');
};

const tileFloor: TilePainter = (x, r) => {
  for (let yy = 0; yy < 2; yy++) {
    for (let xx = 0; xx < 2; xx++) {
      px(x, xx * 12, yy * 12, 12, 12, (xx + yy) % 2 === 0 ? '#b9b2a8' : '#a8a196');
    }
  }
  px(x, 0, 0, 24, 1, '#8f877d');
  px(x, 0, 12, 24, 1, '#8f877d');
  px(x, 12, 0, 1, 24, '#8f877d');
};

const carpet: TilePainter = (x, r) => {
  px(x, 0, 0, 24, 24, '#5c2438');
  for (let i = 0; i < 4; i++) {
    px(x, 0, i * 6 + 2, 24, 1, '#7a3450');
    px(x, i * 6 + 2, 0, 1, 24, '#7a3450');
  }
  px(x, 10, 10, 4, 4, '#c8a86a');
};

const metal: TilePainter = (x, r) => {
  px(x, 0, 0, 24, 24, '#3b414c');
  px(x, 0, 0, 24, 1, '#4a515c');
  px(x, 0, 0, 1, 24, '#4a515c');
  px(x, 0, 23, 24, 1, '#2e333c');
  px(x, 23, 0, 1, 24, '#2e333c');
  for (let i = 0; i < 4; i++) px(x, 4 + (i % 2) * 14, 4 + Math.floor(i / 2) * 14, 2, 2, '#5a6270');
};

const sewer: TilePainter = (x, r) => {
  px(x, 0, 0, 24, 24, '#2a3228');
  for (let i = 0; i < 24; i++) px(x, r.int(0, 23), r.int(0, 23), 1, 1, r.chance(0.5) ? '#33402f' : '#232a22');
  if (r.chance(0.4)) px(x, r.int(0, 18), r.int(0, 22), r.int(2, 6), 1, '#3f5a3a');
};

const rooftop: TilePainter = (x, r) => {
  px(x, 0, 0, 24, 24, '#4c515c');
  px(x, 0, 0, 24, 1, '#5c626e');
  px(x, 0, 0, 1, 24, '#5c626e');
  px(x, 0, 23, 24, 1, '#3d414a');
  px(x, 23, 0, 1, 24, '#3d414a');
  for (let i = 0; i < 8; i++) px(x, r.int(0, 22), r.int(0, 22), 1, 1, '#555a66');
};

const concrete: TilePainter = (x, r) => {
  px(x, 0, 0, 24, 24, '#6d6f76');
  for (let i = 0; i < 20; i++) px(x, r.int(0, 23), r.int(0, 23), 1, 1, r.chance(0.5) ? '#787a82' : '#63656c');
  px(x, 0, 8, 24, 1, '#60626a');
  px(x, 8, 0, 1, 24, '#60626a');
};

const hospitalFloor: TilePainter = (x) => {
  px(x, 0, 0, 24, 24, '#c8d2d8');
  px(x, 0, 0, 24, 1, '#b0bcc4');
  px(x, 0, 12, 24, 1, '#b0bcc4');
  px(x, 12, 0, 1, 24, '#b0bcc4');
  px(x, 2, 2, 2, 2, '#a8b8c0');
};

const danceFloor: TilePainter = (x, r) => {
  const cols = ['#3a1a4a', '#1a2a5a', '#4a1a2a', '#1a3a3a'];
  for (let yy = 0; yy < 3; yy++) {
    for (let xx = 0; xx < 3; xx++) {
      px(x, xx * 8, yy * 8, 8, 8, cols[(xx + yy + (r.chance(0.5) ? 1 : 0)) % cols.length]);
    }
  }
  for (let i = 0; i < 3; i++) px(x, r.int(0, 21), r.int(0, 21), 2, 2, '#e8e0ff');
};

const tatami: TilePainter = (x) => {
  px(x, 0, 0, 24, 24, '#a8a06a');
  px(x, 0, 0, 24, 1, '#8f8856');
  px(x, 0, 23, 24, 1, '#8f8856');
  px(x, 0, 0, 1, 24, '#8f8856');
  px(x, 23, 0, 1, 24, '#8f8856');
  px(x, 3, 3, 18, 1, '#b8b078');
  px(x, 3, 12, 18, 1, '#b8b078');
};

const wallTile: TilePainter = (x) => {
  px(x, 0, 0, 24, 24, '#2a2f3a');
  px(x, 0, 0, 24, 2, '#3d4452');
  px(x, 0, 22, 24, 2, '#1b1f27');
  px(x, 0, 0, 1, 24, '#343a46');
  px(x, 23, 0, 1, 24, '#20242c');
  px(x, 11, 2, 1, 20, '#313744');
  px(x, 2, 5, 8, 1, '#3a4150');
  px(x, 13, 5, 9, 1, '#3a4150');
  px(x, 2, 18, 8, 1, '#23272f');
  px(x, 13, 18, 9, 1, '#23272f');
};

const tilePainters: Record<string, TilePainter> = {
  grass,
  sakuraGrass,
  sidewalk,
  road,
  roadDashH,
  roadDashV,
  crosswalk,
  crosswalkH,
  dirt,
  gravel,
  water,
  wood,
  tileFloor,
  carpet,
  metal,
  sewer,
  rooftop,
  concrete,
  wall: wallTile,
  hospitalFloor,
  danceFloor,
  tatami,
};

const TILE_NAMES = Object.keys(tilePainters);

export function tileCount(): number {
  return TILE_NAMES.length;
}
export function tileIndex(name: string): number {
  const i = TILE_NAMES.indexOf(name);
  return i < 0 ? 0 : i;
}
export function tileName(i: number): string {
  return TILE_NAMES[i] || 'grass';
}

export function getTile(i: number, variant: number): HTMLCanvasElement {
  const name = tileName(i);
  const key = `${name}:${variant}`;
  let c = tileCache.get(key);
  if (!c) {
    const [cv, x] = mkCanvas(TILE, TILE);
    (tilePainters[name] || grass)(x, new RNG(1000 + i * 17 + variant * 131), variant);
    c = cv;
    tileCache.set(key, c);
  }
  return c;
}

// ---------------- PROPS ----------------
function border(x: CanvasRenderingContext2D, w: number, h: number, c: string): void {
  x.strokeStyle = c;
  x.lineWidth = 1;
  x.strokeRect(0.5, 0.5, w - 1, h - 1);
}

function windowPane(x: CanvasRenderingContext2D, x0: number, y0: number, w: number, h: number, lit: boolean, tint: string): void {
  px(x, x0 - 1, y0 - 1, w + 2, h + 2, '#241f26');
  px(x, x0, y0, w, h, lit ? tint : '#2a3550');
  if (lit) {
    px(x, x0 + 1, y0 + 1, w - 2, 1, 'rgba(255,255,255,0.55)');
    px(x, x0 + 1, y0 + 1, 1, h - 2, 'rgba(255,255,255,0.3)');
  } else {
    px(x, x0 + 1, y0 + 1, w - 2, 1, '#33405c');
    px(x, x0 + 2, y0 + h - 3, 3, 1, '#3a4868');
  }
  px(x, x0 + Math.floor(w / 2), y0, 1, h, '#241f26');
  px(x, x0, y0 + Math.floor(h / 2), w, 1, '#241f26');
}

function drawText(x: CanvasRenderingContext2D, text: string, x0: number, y0: number, color: string, size = 8, maxW = 100): void {
  x.font = `bold ${size}px "Courier New", monospace`;
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  x.fillStyle = color;
  let t = text;
  while (t.length > 2 && x.measureText(t).width > maxW) t = t.slice(0, -1);
  x.fillText(t, x0, y0);
  x.textAlign = 'left';
  x.textBaseline = 'alphabetic';
}

const BUILD_STYLES: Record<string, { wall: string; roof: string; trim: string; sign: string; awning: string; window: string }> = {
  shop: { wall: '#6d5a66', roof: '#3b3242', trim: '#4a3f50', sign: '#ff5c7a', awning: '#c94a6a', window: '#ffd9a0' },
  apartment: { wall: '#7c6c5c', roof: '#4a4048', trim: '#5a4c42', sign: '#ffd08a', awning: '#7a6a5a', window: '#ffcf8a' },
  office: { wall: '#4d5a70', roof: '#333b4a', trim: '#5a6a80', sign: '#7ad0ff', awning: '#3a4658', window: '#a8d8ff' },
  cafe: { wall: '#7d5a46', roof: '#3e2c28', trim: '#5c4034', sign: '#ff7a4d', awning: '#d94b5a', window: '#ffc070' },
  school: { wall: '#8d887a', roof: '#4c4c56', trim: '#6a665c', sign: '#ffe08a', awning: '#5a5a66', window: '#d8e8ff' },
  hospital: { wall: '#9aa8b8', roof: '#5a6570', trim: '#7a8794', sign: '#7ae0ff', awning: '#8aa0b0', window: '#d8f0ff' },
  police: { wall: '#5a6270', roof: '#30343c', trim: '#40464f', sign: '#6aa8ff', awning: '#3a404a', window: '#bfe0ff' },
  club: { wall: '#2c2236', roof: '#1a1420', trim: '#3a2c46', sign: '#ff3ea5', awning: '#5a2a6a', window: '#ff9ae0' },
  warehouse: { wall: '#5c5248', roof: '#3a3430', trim: '#453e36', sign: '#d0c8a0', awning: '#4a4238', window: '#b8a878' },
  house: { wall: '#8a7a62', roof: '#5e3c32', trim: '#6a5a48', sign: '#ffd9a0', awning: '#8a5a4a', window: '#ffd9a0' },
  lab: { wall: '#4a5c5a', roof: '#2e3a3a', trim: '#5a6c6a', sign: '#7affc0', awning: '#3a4a48', window: '#a8ffe0' },
  station: { wall: '#6a6a74', roof: '#3a3a44', trim: '#50505a', sign: '#ffe08a', awning: '#4a4a54', window: '#fff0c0' },
  mall: { wall: '#7a6a7c', roof: '#443848', trim: '#5a4a5c', sign: '#ff8ac0', awning: '#4a3a4c', window: '#ffd8f0' },
  abandoned: { wall: '#4a443e', roof: '#322e2a', trim: '#3a3530', sign: '#8a8070', awning: '#3a3530', window: '#1a2028' },
  dorm: { wall: '#6c6c7c', roof: '#3e3e4a', trim: '#52525e', sign: '#a0c8ff', awning: '#4a4a5a', window: '#cfe4ff' },
};

export function buildingSprite(prop: Prop): HTMLCanvasElement {
  const style = BUILD_STYLES[prop.style || 'shop'] || BUILD_STYLES.shop;
  const key = `bld:${prop.w}:${prop.h}:${prop.style}:${prop.text}:${prop.color}:${prop.doorX}:${prop.variant}`;
  let c = propCache.get(key);
  if (c) return c;
  const W = prop.w * TILE;
  const H = prop.h * TILE;
  const [cv, x] = mkCanvas(W, H);
  const facadeH = 54;
  const roofH = H - facadeH;
  const r = new RNG(77 + prop.w * 13 + prop.h * 7 + (prop.variant || 0));
  // roof
  px(x, 0, 0, W, roofH, style.roof);
  for (let yy = 0; yy < roofH; yy += 4) {
    px(x, 0, yy, W, 1, shade(style.roof, yy % 8 === 0 ? 12 : -6));
  }
  for (let xx = 0; xx < W; xx += 12) {
    px(x, xx, 0, 1, roofH, shade(style.roof, -12));
    px(x, xx + 1, 0, 1, roofH, shade(style.roof, 6));
  }
  for (let yy = 6; yy < roofH - 4; yy += 10) {
    for (let xx = 6; xx < W - 4; xx += 14) {
      px(x, xx, yy, 1, 1, shade(style.roof, 14));
      px(x, xx + 6, yy + 4, 1, 1, shade(style.roof, -10));
    }
  }
  // roof edge highlight
  px(x, 0, roofH - 4, W, 4, shade(style.roof, 18));
  px(x, 0, roofH - 1, W, 1, shade(style.roof, -26));
  px(x, 0, 0, W, 4, shade(style.roof, -18));
  // parapet corners
  px(x, 0, 0, 3, roofH, shade(style.roof, -22));
  px(x, W - 3, 0, 3, roofH, shade(style.roof, -22));
  // roof tiles accents
  for (let i = 0; i < Math.floor(W / 26); i++) {
    const tx = 8 + i * 26;
    px(x, tx, 6, 10, 2, shade(style.roof, 22));
  }
  // AC units / vents
  const units = Math.max(1, Math.floor(prop.w / 3));
  for (let i = 0; i < units; i++) {
    const ux = 10 + Math.floor(r.next() * Math.max(1, W - 40));
    const uy = 10 + Math.floor(r.next() * Math.max(1, roofH - 34));
    px(x, ux, uy, 18, 12, '#8a8f98');
    px(x, ux, uy, 18, 2, '#a0a5ae');
    px(x, ux + 2, uy + 4, 14, 1, '#6a6f78');
    px(x, ux + 2, uy + 7, 14, 1, '#6a6f78');
    px(x, ux, uy + 12, 18, 2, '#4a4f58');
  }
  if (prop.h >= 5) {
    const wx = W - 26;
    px(x, wx, 12, 3, 26, '#5a5f68');
    px(x, wx - 4, 8, 11, 4, '#4a4f58');
    px(x, wx - 2, 38, 7, 2, '#3a3f48');
  }
  // water tank on roof
  if (prop.w >= 10) {
    const tx = 12;
    const ty = roofH - 22;
    px(x, tx, ty, 20, 14, '#8d939c');
    px(x, tx, ty, 20, 2, '#a8aeb8');
    px(x, tx, ty + 12, 20, 2, '#5e636b');
    px(x, tx + 3, ty + 4, 14, 1, '#6a6f78');
    px(x, tx + 8, ty + 14, 3, 6, '#4a4f58');
    px(x, tx + 16, ty + 14, 3, 6, '#4a4f58');
  }
  // antenna
  if (prop.variant === 2) {
    px(x, W - 12, 4, 1, roofH - 8, '#3a3f48');
    px(x, W - 16, 6, 9, 1, '#3a3f48');
    px(x, W - 14, 10, 5, 1, '#3a3f48');
  }
  if (prop.style === 'abandoned') {
    for (let i = 0; i < 6; i++) {
      px(x, r.int(0, W - 8), r.int(4, Math.max(5, roofH - 6)), r.int(2, 8), 1, '#1e1a18');
    }
  }
  // facade
  px(x, 0, roofH, W, facadeH, style.wall);
  px(x, 0, roofH, W, 3, shade(style.wall, 16));
  px(x, 0, roofH, 3, facadeH, shade(style.wall, 12));
  px(x, W - 3, roofH, 3, facadeH, shade(style.wall, -14));
  // sign band
  const signH = 14;
  px(x, 3, roofH + 4, W - 6, signH, '#1a1620');
  px(x, 3, roofH + 4, W - 6, 1, shade(style.sign, 20));
  if (prop.text) drawText(x, prop.text, W / 2, roofH + 11, style.sign, 9, W - 10);
  // windows row
  const winY = roofH + 24;
  const winH = 14;
  const slots = Math.max(1, Math.floor((W - 16) / 22));
  for (let i = 0; i < slots; i++) {
    const wx = 8 + i * ((W - 16) / slots);
    windowPane(x, Math.round(wx), winY, 14, winH, !!prop.lit && i % 3 !== 1, style.window);
    // flower box
    if (prop.style === 'house' || prop.style === 'cafe') {
      px(x, Math.round(wx) - 1, winY + winH, 16, 2, '#5a3a28');
      px(x, Math.round(wx) + 1, winY + winH - 2, 2, 2, '#d96a8a');
      px(x, Math.round(wx) + 6, winY + winH - 2, 2, 2, '#e8c85a');
      px(x, Math.round(wx) + 11, winY + winH - 2, 2, 2, '#d96a8a');
    }
  }
  // second window row for tall facades
  if (facadeH > 46) {
    for (let i = 0; i < slots; i++) {
      const wx = 8 + i * ((W - 16) / slots);
      windowPane(x, Math.round(wx), roofH + 42, 14, 8, !!prop.lit && i % 2 === 0, style.window);
    }
  }
  // door
  const doorX = (prop.doorX ?? Math.floor(prop.w / 2)) * TILE;
  px(x, doorX + 2, winY - 2, 20, 26, '#1a1620');
  px(x, doorX + 4, winY, 16, 24, prop.style === 'abandoned' ? '#2a2420' : '#3a3038');
  px(x, doorX + 4, winY, 16, 2, '#4a4048');
  px(x, doorX + 15, winY + 12, 2, 2, '#c8b070');
  px(x, doorX + 6, winY + 4, 12, 16, 'rgba(120,180,220,0.18)');
  // awning above door
  if (prop.style !== 'abandoned' && prop.style !== 'police') {
    const ay = winY - 8;
    for (let i = 0; i < 6; i++) {
      px(x, doorX - 4 + i * 6, ay, 6, 5, i % 2 === 0 ? style.awning : shade(style.awning, 40));
      px(x, doorX - 4 + i * 6, ay + 5, 6, 1, shade(style.awning, -30));
    }
  }
  // drain pipe
  px(x, W - 6, roofH + 3, 2, facadeH - 6, shade(style.wall, -26));
  px(x, W - 6, roofH + 3, 1, facadeH - 6, shade(style.wall, 10));
  // entrance step
  px(x, doorX, H - 6, 24, 3, '#6a6f78');
  px(x, doorX, H - 6, 24, 1, '#8a8f98');
  // base
  px(x, 0, H - 4, W, 4, 'rgba(0,0,0,0.35)');
  border(x, W, H, 'rgba(0,0,0,0.25)');
  c = cv;
  propCache.set(key, c);
  return c;
}

function treeSprite(variant: number): HTMLCanvasElement {
  const key = `tree:${variant}`;
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(72, 72);
  const r = new RNG(300 + variant * 7);
  const trunk = variant === 1 ? '#5a4436' : '#4a3628';
  const leaf =
    variant === 1
      ? ['#e88aa8', '#d9688a', '#f0a8c0', '#c8587a']
      : variant === 2
      ? ['#2c5a3a', '#244a30', '#356a44', '#1e4028']
      : ['#3a6b3a', '#2f5a30', '#4a7d45', '#27502c'];
  // shadow
  x.fillStyle = 'rgba(0,0,0,0.28)';
  x.beginPath();
  x.ellipse(36, 64, 22, 7, 0, 0, Math.PI * 2);
  x.fill();
  // trunk
  px(x, 32, 44, 8, 22, trunk);
  px(x, 33, 44, 2, 22, shade(trunk, 16));
  px(x, 36, 50, 2, 16, shade(trunk, -14));
  // dark outline canopy
  for (let i = 0; i < 22; i++) {
    const cx = 36 + r.int(-16, 16);
    const cy = 28 + r.int(-13, 12);
    x.fillStyle = '#1a2a1a';
    x.beginPath();
    x.arc(cx, cy, r.int(7, 12), 0, Math.PI * 2);
    x.fill();
  }
  // canopy
  for (let i = 0; i < 26; i++) {
    const cx = 36 + r.int(-15, 15);
    const cy = 27 + r.int(-12, 11);
    x.fillStyle = leaf[r.int(0, leaf.length - 1)];
    x.beginPath();
    x.arc(cx, cy, r.int(5, 10), 0, Math.PI * 2);
    x.fill();
  }
  // highlights
  for (let i = 0; i < 14; i++) {
    px(x, 24 + r.int(0, 24), 16 + r.int(0, 16), 2, 2, shade(leaf[2], 26));
  }
  c = cv;
  propCache.set(key, c);
  return c;
}

function bushSprite(variant: number): HTMLCanvasElement {
  const key = `bush:${variant}`;
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE);
  const r = new RNG(410 + variant);
  x.fillStyle = 'rgba(0,0,0,0.22)';
  x.beginPath();
  x.ellipse(12, 20, 10, 4, 0, 0, Math.PI * 2);
  x.fill();
  for (let i = 0; i < 12; i++) {
    const cx = 6 + r.int(0, 12);
    const cy = 12 + r.int(0, 7);
    x.fillStyle = ['#2f5a35', '#3a6b40', '#27502e'][r.int(0, 2)];
    x.beginPath();
    x.arc(cx, cy, r.int(3, 5), 0, Math.PI * 2);
    x.fill();
  }
  c = cv;
  propCache.set(key, c);
  return c;
}

function lampSprite(): HTMLCanvasElement {
  const key = 'lamp';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE * 2);
  px(x, 11, 6, 2, 40, '#3a3f48');
  px(x, 10, 44, 4, 3, '#2a2e36');
  px(x, 7, 4, 10, 3, '#4a5058');
  px(x, 9, 2, 6, 3, '#cfd6de');
  px(x, 10, 1, 4, 2, '#fff2c0');
  c = cv;
  propCache.set(key, c);
  return c;
}

function signSprite(text: string, color: string, vertical: boolean): HTMLCanvasElement {
  const key = `sign:${text}:${color}:${vertical}`;
  let c = propCache.get(key);
  if (c) return c;
  const w = vertical ? 20 : 88;
  const h = vertical ? 96 : 22;
  const [cv, x] = mkCanvas(w, h);
  px(x, 0, 0, w, h, '#14121a');
  border(x, w, h, shade(color, -20));
  x.shadowColor = color;
  x.shadowBlur = 6;
  if (vertical) {
    const chars = (text || 'БАР').slice(0, 6).split('');
    chars.forEach((ch, i) => drawText(x, ch, w / 2, 10 + i * 15, color, 11));
  } else {
    drawText(x, text || 'OTKRYTO', w / 2, h / 2, color, 10, w - 6);
  }
  x.shadowBlur = 0;
  c = cv;
  propCache.set(key, c);
  return c;
}

function vendingSprite(color: string): HTMLCanvasElement {
  const key = `vend:${color}`;
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE * 1.5);
  px(x, 1, 2, 22, 32, color);
  px(x, 1, 2, 22, 2, shade(color, 30));
  px(x, 3, 5, 18, 12, '#dff3ff');
  px(x, 3, 5, 18, 1, '#ffffff');
  for (let i = 0; i < 3; i++) px(x, 5 + i * 6, 7, 3, 4, ['#e04a5a', '#4a8ae0', '#e0c04a'][i]);
  px(x, 4, 20, 16, 3, '#2a2e36');
  px(x, 6, 26, 12, 2, '#1a1e26');
  px(x, 0, 33, 24, 2, 'rgba(0,0,0,0.4)');
  c = cv;
  propCache.set(key, c);
  return c;
}

function benchSprite(): HTMLCanvasElement {
  const key = 'bench';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 2, TILE);
  px(x, 1, 10, 46, 5, '#7a5a3a');
  px(x, 1, 10, 46, 1, '#8f6a45');
  px(x, 1, 16, 46, 3, '#5e442c');
  px(x, 4, 19, 3, 5, '#3a3f48');
  px(x, 41, 19, 3, 5, '#3a3f48');
  c = cv;
  propCache.set(key, c);
  return c;
}

function carSprite(color: string): HTMLCanvasElement {
  const key = `car:${color}`;
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 2, TILE);
  px(x, 2, 6, 44, 14, color);
  px(x, 2, 6, 44, 2, shade(color, 35));
  px(x, 2, 18, 44, 2, shade(color, -30));
  px(x, 12, 8, 10, 5, '#bfe0f0');
  px(x, 26, 8, 9, 5, '#bfe0f0');
  px(x, 12, 8, 10, 1, '#e8f8ff');
  px(x, 4, 18, 6, 3, '#22262e');
  px(x, 38, 18, 6, 3, '#22262e');
  px(x, 3, 9, 2, 3, '#ffe9a0');
  px(x, 43, 9, 2, 3, '#ff8a8a');
  c = cv;
  propCache.set(key, c);
  return c;
}

function hydrantSprite(): HTMLCanvasElement {
  const key = 'hydrant';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE);
  px(x, 9, 10, 6, 10, '#c83a3a');
  px(x, 7, 14, 10, 3, '#a82e2e');
  px(x, 10, 7, 4, 3, '#d84a4a');
  px(x, 8, 20, 8, 2, '#7a2222');
  c = cv;
  propCache.set(key, c);
  return c;
}

function trashSprite(): HTMLCanvasElement {
  const key = 'trash';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE);
  px(x, 6, 8, 12, 14, '#2f333a');
  px(x, 6, 8, 12, 2, '#3e434b');
  px(x, 5, 6, 14, 3, '#24272d');
  px(x, 7, 12, 2, 2, '#4a5058');
  px(x, 14, 16, 2, 2, '#4a5058');
  px(x, 17, 18, 5, 3, '#3a3f47');
  c = cv;
  propCache.set(key, c);
  return c;
}

function planterSprite(): HTMLCanvasElement {
  const key = 'planter';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE);
  px(x, 3, 14, 18, 8, '#8a5a3a');
  px(x, 3, 14, 18, 2, '#a06a46');
  for (let i = 0; i < 8; i++) {
    x.fillStyle = ['#3a6b3a', '#4a7d45', '#2f5a30'][i % 3];
    x.beginPath();
    x.arc(6 + (i % 4) * 4, 12 - Math.floor(i / 4) * 3, 3, 0, Math.PI * 2);
    x.fill();
  }
  c = cv;
  propCache.set(key, c);
  return c;
}

function doorFrameSprite(): HTMLCanvasElement {
  const key = 'doorframe';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE + 8);
  px(x, 1, 0, 22, 32, '#4a3628');
  px(x, 2, 1, 20, 30, '#5e4430');
  px(x, 4, 4, 16, 26, '#171a22');
  px(x, 5, 5, 14, 24, '#242a36');
  px(x, 5, 5, 14, 1, '#3a4252');
  px(x, 15, 15, 2, 2, '#c8b070');
  px(x, 0, 0, 24, 3, '#6a4e38');
  c = cv;
  propCache.set(key, c);
  return c;
}

function bookshelfSprite(): HTMLCanvasElement {
  const key = 'bookshelf';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 2, TILE * 2);
  px(x, 1, 1, 46, 46, '#3a2a1e');
  px(x, 2, 2, 44, 44, '#4e3826');
  for (let row = 0; row < 3; row++) {
    const y = 5 + row * 14;
    px(x, 3, y, 42, 10, '#241a12');
    let bx = 4;
    while (bx < 43) {
      const bw = 2 + ((bx * 7 + row * 3) % 3);
      const cols = ['#a83a3a', '#3a5aa8', '#3aa86a', '#c8a03a', '#8a3aa8', '#c86a3a'];
      px(x, bx, y + 1, bw, 9, cols[(bx + row) % cols.length]);
      bx += bw + 1;
    }
    px(x, 2, y + 10, 44, 2, '#5e4430');
  }
  px(x, 1, 1, 46, 2, '#6a4e38');
  c = cv;
  propCache.set(key, c);
  return c;
}

function windowSprite(): HTMLCanvasElement {
  const key = 'window';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 2, TILE);
  px(x, 0, 0, 48, 24, '#5a4a38');
  px(x, 1, 1, 46, 22, '#3a3028');
  px(x, 3, 3, 42, 18, '#1a2a44');
  px(x, 3, 3, 42, 8, '#2a4a6a');
  px(x, 3, 3, 14, 18, 'rgba(140,190,230,0.35)');
  px(x, 23, 3, 2, 18, '#5a4a38');
  px(x, 3, 11, 42, 2, '#5a4a38');
  c = cv;
  propCache.set(key, c);
  return c;
}

function floorLampSprite(): HTMLCanvasElement {
  const key = 'floorlamp';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE * 2);
  px(x, 10, 34, 4, 12, '#2a2a30');
  px(x, 6, 44, 12, 3, '#3a3a44');
  px(x, 8, 12, 8, 22, '#3a3a44');
  px(x, 5, 4, 14, 10, '#e8d8a8');
  px(x, 6, 5, 12, 8, '#f5ecc8');
  px(x, 5, 4, 14, 2, '#c8b888');
  c = cv;
  propCache.set(key, c);
  return c;
}

function tableSprite(variant: number): HTMLCanvasElement {
  const key = `table:${variant}`;
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE);
  const top = variant === 1 ? '#5a3a2a' : '#8a6242';
  px(x, 2, 8, 20, 10, top);
  px(x, 2, 8, 20, 2, shade(top, 30));
  px(x, 3, 18, 3, 4, '#3a2a1e');
  px(x, 18, 18, 3, 4, '#3a2a1e');
  c = cv;
  propCache.set(key, c);
  return c;
}

function chairSprite(color: string): HTMLCanvasElement {
  const key = `chair:${color}`;
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE);
  px(x, 7, 8, 10, 8, color);
  px(x, 7, 8, 10, 2, shade(color, 30));
  px(x, 7, 16, 10, 3, shade(color, -20));
  px(x, 8, 19, 2, 4, '#2a2e36');
  px(x, 14, 19, 2, 4, '#2a2e36');
  c = cv;
  propCache.set(key, c);
  return c;
}

function counterSprite(w: number): HTMLCanvasElement {
  const key = `counter:${w}`;
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(w * TILE, TILE);
  px(x, 0, 6, w * TILE, 16, '#6a4a32');
  px(x, 0, 6, w * TILE, 3, '#8a6242');
  px(x, 0, 20, w * TILE, 2, '#3a2a1e');
  for (let i = 0; i < w; i++) px(x, i * TILE + 4, 10, 1, 8, '#5a3e28');
  c = cv;
  propCache.set(key, c);
  return c;
}

function shelfSprite(w: number): HTMLCanvasElement {
  const key = `shelf:${w}`;
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(w * TILE, TILE * 1.4);
  const W = w * TILE;
  px(x, 0, 0, W, 34, '#5a3e2a');
  px(x, 0, 0, W, 2, '#7a5638');
  for (let row = 0; row < 2; row++) {
    const y = 6 + row * 14;
    px(x, 2, y + 10, W - 4, 2, '#3e2a1a');
    const r = new RNG(90 + row + w);
    for (let i = 0; i < w * 4; i++) {
      const bw = r.int(3, 6);
      const bh = r.int(6, 9);
      px(x, 3 + i * Math.floor((W - 8) / (w * 4)), y + 10 - bh, bw, bh, ['#c85a4a', '#4a7ac8', '#d8c05a', '#5aa86a', '#a85ac8'][r.int(0, 4)]);
    }
  }
  c = cv;
  propCache.set(key, c);
  return c;
}

function bedSprite(): HTMLCanvasElement {
  const key = 'bed';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 2, TILE * 2);
  px(x, 2, 4, 44, 42, '#6a4a3a');
  px(x, 4, 6, 40, 38, '#d8d2c8');
  px(x, 4, 6, 40, 3, '#f0ece4');
  px(x, 7, 9, 34, 12, '#ffffff');
  px(x, 8, 10, 12, 3, '#e8e2d8');
  px(x, 5, 23, 38, 20, '#8a3a4a');
  px(x, 5, 23, 38, 3, '#a84a5a');
  px(x, 5, 23, 3, 20, '#7a3040');
  px(x, 2, 44, 44, 3, '#4a3024');
  px(x, 0, 2, 4, 46, '#5a3e2c');
  c = cv;
  propCache.set(key, c);
  return c;
}

function wardrobeSprite(): HTMLCanvasElement {
  const key = 'wardrobe';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 1.5, TILE * 2);
  px(x, 1, 2, 34, 44, '#5a3e2a');
  px(x, 2, 3, 32, 42, '#6a4a34');
  px(x, 17, 3, 2, 42, '#3a2618');
  px(x, 5, 8, 10, 1, '#3a2618');
  px(x, 22, 8, 10, 1, '#3a2618');
  px(x, 14, 22, 2, 3, '#c8b070');
  px(x, 20, 22, 2, 3, '#c8b070');
  c = cv;
  propCache.set(key, c);
  return c;
}

function deskSprite(): HTMLCanvasElement {
  const key = 'desk';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 1.5, TILE);
  px(x, 0, 6, 36, 12, '#6a4a32');
  px(x, 0, 6, 36, 2, '#8a6242');
  px(x, 2, 18, 3, 6, '#3a2a1e');
  px(x, 31, 18, 3, 6, '#3a2a1e');
  px(x, 10, 2, 10, 6, '#2a2e36');
  px(x, 11, 3, 8, 4, '#7ad0ff');
  c = cv;
  propCache.set(key, c);
  return c;
}

function sofaSprite(): HTMLCanvasElement {
  const key = 'sofa';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 2, TILE * 1.3);
  px(x, 1, 8, 46, 18, '#4a3a5a');
  px(x, 1, 8, 46, 3, '#5c4a70');
  px(x, 3, 12, 20, 8, '#5c4a70');
  px(x, 25, 12, 20, 8, '#5c4a70');
  px(x, 2, 26, 44, 4, '#332840');
  c = cv;
  propCache.set(key, c);
  return c;
}

function tvSprite(): HTMLCanvasElement {
  const key = 'tv';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 1.5, TILE);
  px(x, 2, 4, 32, 18, '#14161c');
  px(x, 4, 6, 28, 14, '#2a3a4a');
  px(x, 6, 8, 12, 1, '#7ad0ff');
  px(x, 6, 10, 20, 1, '#4a90c0');
  px(x, 16, 22, 4, 3, '#2a2e36');
  px(x, 10, 25, 16, 2, '#1a1e26');
  c = cv;
  propCache.set(key, c);
  return c;
}

function fridgeSprite(): HTMLCanvasElement {
  const key = 'fridge';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE * 2);
  px(x, 2, 2, 20, 44, '#c8ccd2');
  px(x, 2, 2, 20, 2, '#e0e4ea');
  px(x, 2, 16, 20, 1, '#9a9ea6');
  px(x, 18, 8, 2, 5, '#8a8e96');
  px(x, 18, 20, 2, 8, '#8a8e96');
  px(x, 2, 44, 20, 2, '#8a8e96');
  c = cv;
  propCache.set(key, c);
  return c;
}

function stoveSprite(): HTMLCanvasElement {
  const key = 'stove';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE);
  px(x, 1, 2, 22, 20, '#4a4e56');
  px(x, 1, 2, 22, 2, '#5c606a');
  px(x, 4, 6, 7, 7, '#22262e');
  px(x, 13, 6, 7, 7, '#22262e');
  px(x, 4, 15, 7, 4, '#2e323a');
  px(x, 13, 15, 7, 4, '#2e323a');
  c = cv;
  propCache.set(key, c);
  return c;
}

function sinkSprite(): HTMLCanvasElement {
  const key = 'sink';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE);
  px(x, 1, 4, 22, 18, '#a8b0b8');
  px(x, 3, 6, 18, 12, '#c8d0d8');
  px(x, 6, 9, 12, 6, '#8a949e');
  px(x, 11, 2, 2, 5, '#6a747e');
  c = cv;
  propCache.set(key, c);
  return c;
}

function plantSprite(): HTMLCanvasElement {
  const key = 'plant';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE);
  px(x, 8, 16, 8, 6, '#8a5a3a');
  px(x, 8, 16, 8, 1, '#a06a46');
  for (let i = 0; i < 10; i++) {
    x.fillStyle = ['#2f6b3a', '#3a7d45', '#275a30'][i % 3];
    x.beginPath();
    x.arc(12 + (i % 3) * 3 - 3, 12 - Math.floor(i / 3) * 3, 3, 0, Math.PI * 2);
    x.fill();
  }
  c = cv;
  propCache.set(key, c);
  return c;
}

function crateSprite(): HTMLCanvasElement {
  const key = 'crate';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE);
  px(x, 2, 4, 20, 18, '#7a5a32');
  px(x, 2, 4, 20, 2, '#8f6a42');
  px(x, 2, 20, 20, 2, '#5a4022');
  px(x, 2, 4, 2, 18, '#5a4022');
  px(x, 20, 4, 2, 18, '#5a4022');
  px(x, 4, 10, 16, 2, '#5a4022');
  c = cv;
  propCache.set(key, c);
  return c;
}

function barrelSprite(): HTMLCanvasElement {
  const key = 'barrel';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE);
  px(x, 4, 4, 16, 18, '#4a5a3a');
  px(x, 4, 4, 16, 2, '#5c7048');
  px(x, 4, 10, 16, 2, '#2e3a24');
  px(x, 4, 18, 16, 2, '#2e3a24');
  px(x, 5, 6, 2, 12, '#5c7048');
  c = cv;
  propCache.set(key, c);
  return c;
}

function fenceSprite(w: number): HTMLCanvasElement {
  const key = `fence:${w}`;
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(w * TILE, TILE);
  for (let i = 0; i < w * 4; i++) px(x, i * 6, 4, 2, 16, '#6a6e76');
  px(x, 0, 8, w * TILE, 2, '#7a7e86');
  px(x, 0, 14, w * TILE, 2, '#7a7e86');
  c = cv;
  propCache.set(key, c);
  return c;
}

function awningSprite(w: number, color: string): HTMLCanvasElement {
  const key = `awn:${w}:${color}`;
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(w * TILE, 12);
  for (let i = 0; i < w * 3; i++) {
    px(x, i * 8, 0, 8, 9, i % 2 === 0 ? color : shade(color, 55));
  }
  px(x, 0, 9, w * TILE, 3, shade(color, -40));
  c = cv;
  propCache.set(key, c);
  return c;
}

function puddleSprite(): HTMLCanvasElement {
  const key = 'puddle';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 2, TILE);
  x.fillStyle = 'rgba(90,140,200,0.35)';
  x.beginPath();
  x.ellipse(24, 12, 20, 6, 0, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = 'rgba(160,210,255,0.25)';
  x.beginPath();
  x.ellipse(20, 10, 10, 3, 0, 0, Math.PI * 2);
  x.fill();
  c = cv;
  propCache.set(key, c);
  return c;
}

function manholeSprite(): HTMLCanvasElement {
  const key = 'manhole';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE);
  x.fillStyle = '#3a3d44';
  x.beginPath();
  x.arc(12, 12, 8, 0, Math.PI * 2);
  x.fill();
  x.strokeStyle = '#4a4e56';
  x.beginPath();
  x.arc(12, 12, 6, 0, Math.PI * 2);
  x.stroke();
  px(x, 8, 11, 8, 1, '#2a2d34');
  px(x, 11, 8, 1, 8, '#2a2d34');
  c = cv;
  propCache.set(key, c);
  return c;
}

function graffitiSprite(): HTMLCanvasElement {
  const key = 'graffiti';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 2, TILE * 1.5);
  x.strokeStyle = '#d94b6a';
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(6, 24);
  x.lineTo(14, 8);
  x.lineTo(22, 24);
  x.stroke();
  x.strokeStyle = '#4bd9d0';
  x.beginPath();
  x.arc(32, 16, 8, 0, Math.PI * 2);
  x.stroke();
  c = cv;
  propCache.set(key, c);
  return c;
}

function trafficLightSprite(): HTMLCanvasElement {
  const key = 'tlight';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE * 2);
  px(x, 11, 8, 2, 36, '#3a3f48');
  px(x, 7, 4, 10, 22, '#22262e');
  px(x, 9, 6, 6, 6, '#e04a3a');
  px(x, 9, 12, 6, 6, '#3a3a2a');
  px(x, 9, 18, 6, 6, '#2a4a2a');
  c = cv;
  propCache.set(key, c);
  return c;
}

function busStopSprite(): HTMLCanvasElement {
  const key = 'busstop';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 2, TILE * 1.6);
  px(x, 2, 6, 44, 3, '#7a8494');
  px(x, 2, 6, 2, 30, '#6a7484');
  px(x, 44, 6, 2, 30, '#6a7484');
  px(x, 4, 8, 40, 16, '#bfe0f0');
  px(x, 4, 8, 40, 2, '#e0f4ff');
  px(x, 8, 14, 12, 4, '#2a6a9a');
  c = cv;
  propCache.set(key, c);
  return c;
}

function statueSprite(): HTMLCanvasElement {
  const key = 'statue';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 1.5, TILE * 2);
  px(x, 4, 34, 28, 12, '#6a6f78');
  px(x, 6, 32, 24, 3, '#7a808a');
  px(x, 14, 18, 8, 14, '#8a909a');
  px(x, 12, 12, 12, 8, '#9aa0aa');
  px(x, 16, 6, 6, 8, '#9aa0aa');
  px(x, 10, 20, 4, 8, '#8a909a');
  px(x, 22, 20, 4, 8, '#8a909a');
  c = cv;
  propCache.set(key, c);
  return c;
}

function fountainSprite(): HTMLCanvasElement {
  const key = 'fountain';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 4, TILE * 3);
  const W = TILE * 4;
  const H = TILE * 3;
  // basin shadow
  x.fillStyle = 'rgba(0,0,0,0.3)';
  x.beginPath();
  x.ellipse(W / 2, H - 8, 44, 12, 0, 0, Math.PI * 2);
  x.fill();
  // stone basin
  x.fillStyle = '#7a8494';
  x.beginPath();
  x.ellipse(W / 2, H - 16, 44, 20, 0, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#9aa2ae';
  x.beginPath();
  x.ellipse(W / 2, H - 20, 40, 17, 0, 0, Math.PI * 2);
  x.fill();
  // water
  x.fillStyle = '#2a6a85';
  x.beginPath();
  x.ellipse(W / 2, H - 19, 34, 13, 0, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = 'rgba(120,200,230,0.35)';
  x.beginPath();
  x.ellipse(W / 2 - 6, H - 22, 20, 6, 0, 0, Math.PI * 2);
  x.fill();
  // pillar
  px(x, W / 2 - 5, H - 52, 10, 30, '#8a909a');
  px(x, W / 2 - 4, H - 52, 3, 30, '#a8b0ba');
  px(x, W / 2 - 9, H - 58, 18, 7, '#9aa2ae');
  // top bowl
  x.fillStyle = '#a8b0ba';
  x.beginPath();
  x.ellipse(W / 2, H - 58, 16, 6, 0, 0, Math.PI * 2);
  x.fill();
  x.fillStyle = '#7ad0e8';
  x.beginPath();
  x.ellipse(W / 2, H - 59, 11, 4, 0, 0, Math.PI * 2);
  x.fill();
  // water jets
  x.strokeStyle = 'rgba(180,230,255,0.6)';
  x.lineWidth = 1;
  for (let i = 0; i < 4; i++) {
    x.beginPath();
    x.moveTo(W / 2, H - 60);
    x.quadraticCurveTo(W / 2 + (i - 1.5) * 10, H - 78, W / 2 + (i - 1.5) * 16, H - 66);
    x.stroke();
  }
  // sparkles
  for (let i = 0; i < 6; i++) px(x, W / 2 - 20 + r0(i) * 40, H - 24 + r0(i + 3) * 10, 1, 1, 'rgba(220,245,255,0.8)');
  c = cv;
  propCache.set(key, c);
  return c;
}

function r0(i: number): number {
  return ((i * 37) % 11) / 11;
}

function stairsSprite(): HTMLCanvasElement {
  const key = 'stairs';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE);
  for (let i = 0; i < 4; i++) {
    px(x, 0, i * 6, 24, 6, i % 2 ? '#4a4e56' : '#3a3e46');
    px(x, 0, i * 6, 24, 1, '#5c606a');
  }
  c = cv;
  propCache.set(key, c);
  return c;
}

function metroGateSprite(): HTMLCanvasElement {
  const key = 'metrogate';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 2, TILE);
  px(x, 0, 4, 12, 20, '#4a4e56');
  px(x, 36, 4, 12, 20, '#4a4e56');
  px(x, 2, 6, 8, 16, '#2a2e36');
  px(x, 38, 6, 8, 16, '#2a2e36');
  px(x, 4, 8, 4, 3, '#4bd9d0');
  px(x, 40, 8, 4, 3, '#4bd9d0');
  c = cv;
  propCache.set(key, c);
  return c;
}

function lockerSprite(): HTMLCanvasElement {
  const key = 'locker';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE * 2);
  px(x, 1, 2, 22, 44, '#3e4a5a');
  px(x, 1, 2, 22, 2, '#4e5a6a');
  px(x, 11, 4, 1, 40, '#2a3440');
  px(x, 4, 10, 3, 2, '#8a94a4');
  px(x, 17, 10, 3, 2, '#8a94a4');
  px(x, 4, 28, 3, 2, '#8a94a4');
  px(x, 17, 28, 3, 2, '#8a94a4');
  c = cv;
  propCache.set(key, c);
  return c;
}

function arcadeSprite(color: string): HTMLCanvasElement {
  const key = `arcade:${color}`;
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE * 2);
  px(x, 1, 2, 22, 44, color);
  px(x, 3, 6, 18, 14, '#14161c');
  px(x, 4, 7, 16, 12, '#2a3a5a');
  for (let i = 0; i < 8; i++) px(x, 5 + (i % 4) * 4, 9 + Math.floor(i / 4) * 4, 2, 2, ['#ff5c7a', '#4bd9d0', '#ffe08a'][i % 3]);
  px(x, 4, 24, 8, 4, '#22262e');
  px(x, 14, 24, 6, 3, '#c83a3a');
  px(x, 5, 32, 14, 8, '#1a1e26');
  c = cv;
  propCache.set(key, c);
  return c;
}

function barCounterSprite(w: number): HTMLCanvasElement {
  const key = `bar:${w}`;
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(w * TILE, TILE);
  px(x, 0, 4, w * TILE, 18, '#3a2a2e');
  px(x, 0, 4, w * TILE, 3, '#5a3a40');
  px(x, 0, 20, w * TILE, 2, '#241a1e');
  for (let i = 0; i < w * 3; i++) px(x, 4 + i * 7, 8, 1, 10, 'rgba(255,120,150,0.12)');
  c = cv;
  propCache.set(key, c);
  return c;
}

function hospitalBedSprite(): HTMLCanvasElement {
  const key = 'hbed';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 1.5, TILE * 2);
  px(x, 1, 6, 34, 38, '#c8d4dc');
  px(x, 2, 8, 32, 34, '#e8f0f4');
  px(x, 4, 10, 28, 10, '#ffffff');
  px(x, 3, 24, 30, 16, '#8ab0c8');
  px(x, 1, 42, 34, 3, '#6a8494');
  c = cv;
  propCache.set(key, c);
  return c;
}

function receptionSprite(w: number): HTMLCanvasElement {
  const key = `recep:${w}`;
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(w * TILE, TILE * 1.4);
  px(x, 0, 4, w * TILE, 26, '#5a6470');
  px(x, 0, 4, w * TILE, 3, '#7a8494');
  px(x, 0, 28, w * TILE, 2, '#3a424c');
  for (let i = 0; i < w; i++) px(x, i * TILE + 5, 12, 14, 8, '#8a949e');
  c = cv;
  propCache.set(key, c);
  return c;
}

function schoolDeskSprite(): HTMLCanvasElement {
  const key = 'schooldesk';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE, TILE);
  px(x, 2, 10, 20, 8, '#8a6a42');
  px(x, 2, 10, 20, 2, '#a07a4e');
  px(x, 4, 18, 2, 5, '#3a3e46');
  px(x, 18, 18, 2, 5, '#3a3e46');
  c = cv;
  propCache.set(key, c);
  return c;
}

function blackboardSprite(w: number): HTMLCanvasElement {
  const key = `bb:${w}`;
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(w * TILE, TILE * 1.4);
  px(x, 0, 2, w * TILE, 30, '#6a4a32');
  px(x, 2, 4, w * TILE - 4, 24, '#243a2e');
  x.strokeStyle = 'rgba(220,230,210,0.5)';
  x.lineWidth = 1;
  x.beginPath();
  x.moveTo(6, 12);
  x.lineTo(w * TILE - 8, 12);
  x.moveTo(6, 18);
  x.lineTo(w * TILE - 14, 18);
  x.stroke();
  c = cv;
  propCache.set(key, c);
  return c;
}

function tankSprite(): HTMLCanvasElement {
  const key = 'tank';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 1.4, TILE * 2);
  px(x, 3, 4, 28, 42, '#2a3a3a');
  px(x, 4, 5, 26, 40, 'rgba(80,220,180,0.22)');
  px(x, 6, 8, 22, 34, 'rgba(120,255,210,0.15)');
  for (let i = 0; i < 6; i++) px(x, 8 + (i % 3) * 7, 12 + Math.floor(i / 3) * 10, 2, 2, 'rgba(180,255,230,0.7)');
  px(x, 2, 2, 30, 3, '#3a4a4a');
  px(x, 2, 44, 30, 3, '#3a4a4a');
  c = cv;
  propCache.set(key, c);
  return c;
}

function danceFloorSprite(): HTMLCanvasElement {
  const key = 'dancefloor';
  let c = propCache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(TILE * 2, TILE * 2);
  const cols = ['#3a1a4a', '#1a2a5a', '#4a1a2a', '#1a3a3a'];
  for (let yy = 0; yy < 6; yy++) {
    for (let xx = 0; xx < 6; xx++) {
      px(x, xx * 8, yy * 8, 8, 8, cols[(xx + yy) % cols.length]);
    }
  }
  c = cv;
  propCache.set(key, c);
  return c;
}

function couchSprite(): HTMLCanvasElement {
  return sofaSprite();
}

export function getPropSprite(p: Prop): HTMLCanvasElement | null {
  switch (p.kind) {
    case 'building':
      return buildingSprite(p);
    case 'tree':
      return treeSprite(p.variant || 0);
    case 'bush':
      return bushSprite(p.variant || 0);
    case 'lamp':
      return lampSprite();
    case 'sign':
      return signSprite(p.text || 'БАР', p.color || '#ff5c7a', !!p.variant);
    case 'vending':
      return vendingSprite(p.color || '#c83a4a');
    case 'bench':
      return benchSprite();
    case 'car':
      return carSprite(p.color || '#3a5a9a');
    case 'hydrant':
      return hydrantSprite();
    case 'trash':
      return trashSprite();
    case 'planter':
      return planterSprite();
    case 'doorFrame':
      return doorFrameSprite();
    case 'bookshelf':
      return bookshelfSprite();
    case 'window':
      return windowSprite();
    case 'floorLamp':
      return floorLampSprite();
    case 'table':
      return tableSprite(p.variant || 0);
    case 'chair':
      return chairSprite(p.color || '#6a4a32');
    case 'counter':
      return counterSprite(p.w);
    case 'shelf':
      return shelfSprite(p.w);
    case 'bed':
      return bedSprite();
    case 'wardrobe':
      return wardrobeSprite();
    case 'desk':
      return deskSprite();
    case 'sofa':
    case 'couch':
      return sofaSprite();
    case 'tv':
      return tvSprite();
    case 'fridge':
      return fridgeSprite();
    case 'stove':
      return stoveSprite();
    case 'sink':
      return sinkSprite();
    case 'plant':
      return plantSprite();
    case 'crate':
      return crateSprite();
    case 'barrel':
      return barrelSprite();
    case 'fence':
      return fenceSprite(p.w);
    case 'awning':
      return awningSprite(p.w, p.color || '#d94b5a');
    case 'puddle':
      return puddleSprite();
    case 'manhole':
      return manholeSprite();
    case 'graffiti':
      return graffitiSprite();
    case 'trafficLight':
      return trafficLightSprite();
    case 'busStop':
      return busStopSprite();
    case 'statue':
      return statueSprite();
    case 'fountain':
      return fountainSprite();
    case 'stairs':
      return stairsSprite();
    case 'metroGate':
      return metroGateSprite();
    case 'locker':
      return lockerSprite();
    case 'arcade':
      return arcadeSprite(p.color || '#5a2a8a');
    case 'bar':
      return barCounterSprite(p.w);
    case 'hospitalBed':
      return hospitalBedSprite();
    case 'reception':
      return receptionSprite(p.w);
    case 'schoolDesk':
      return schoolDeskSprite();
    case 'blackboard':
      return blackboardSprite(p.w);
    case 'tank':
      return tankSprite();
    case 'dancefloor':
      return danceFloorSprite();
    default:
      return null;
  }
}

export function propSpriteSize(p: Prop): { w: number; h: number } {
  const s = getPropSprite(p);
  if (s) return { w: s.width, h: s.height };
  return { w: (p.w || 1) * TILE, h: (p.h || 1) * TILE };
}
