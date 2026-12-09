import type {
  EnemyEntity,
  FloatText,
  GameMap,
  KaguneState,
  NpcEntity,
  Particle,
  PlayerState,
} from './types';
import { characterCanvas, drawEyeGlow, drawKagune, drawMask } from './chars';
import { TILE, getPropSprite, getTile, mkCanvas } from './art';
import { clamp } from './core';

export interface ProjectileView {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  dmg: number;
  color: string;
  r: number;
}

export interface RenderView {
  map: GameMap;
  camX: number;
  camY: number;
  player: PlayerState;
  moving: boolean;
  walkT: number;
  dir: 0 | 1 | 2 | 3;
  attacking: number;
  attackAnim: number;
  kagune: KaguneState;
  mask: boolean;
  ghoulEyes: boolean;
  npcs: NpcEntity[];
  enemies: EnemyEntity[];
  particles: Particle[];
  floats: FloatText[];
  projectiles: ProjectileView[];
  time: number;
  night: number;
  rain: number;
  lightning: number;
  shake: number;
  indoor: boolean;
  mapName: string;
  shieldT: number;
  speedBoostT: number;
  invulnT: number;
}

let lightCanvas: HTMLCanvasElement | null = null;
let lightCtx: CanvasRenderingContext2D | null = null;

function ensureLight(): CanvasRenderingContext2D {
  if (!lightCanvas) {
    const [c, x] = mkCanvas(960, 540);
    lightCanvas = c;
    lightCtx = x;
  }
  return lightCtx!;
}

interface Light {
  x: number;
  y: number;
  r: number;
  color: string;
  strength: number;
  neon?: boolean;
  flicker?: number;
}

export function drawWorld(ctx: CanvasRenderingContext2D, v: RenderView): void {
  ctx.fillStyle = '#05060c';
  ctx.fillRect(0, 0, 960, 540);
  const shakeX = v.shake > 0 ? (Math.random() - 0.5) * v.shake : 0;
  const shakeY = v.shake > 0 ? (Math.random() - 0.5) * v.shake : 0;
  const camX = Math.round(v.camX + shakeX);
  const camY = Math.round(v.camY + shakeY);
  ctx.save();
  ctx.translate(-camX, -camY);
  const x0 = Math.floor(camX / TILE) - 1;
  const x1 = Math.ceil((camX + 960) / TILE) + 1;
  const y0 = Math.floor(camY / TILE) - 1;
  const y1 = Math.ceil((camY + 540) / TILE) + 2;
  const map = v.map;

  // tiles
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
      const t = map.tiles[y * map.w + x];
      const variant = ((x * 7 + y * 13) % 4 + 4) % 4;
      ctx.drawImage(getTile(t, variant), x * TILE, y * TILE);
    }
  }

  // indoor wall shadow
  if (v.indoor) {
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(camX, camY, 960, 64);
  }

  // wet reflections on roads at night
  if (v.night > 0.2 && map.outdoor) {
    ctx.save();
    ctx.globalAlpha = 0.1 * v.night;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
        const t = map.tiles[y * map.w + x];
        if (t !== 2 && t !== 3 && t !== 4 && t !== 5) continue;
        const g = ctx.createLinearGradient(x * TILE, y * TILE, x * TILE, y * TILE + TILE);
        g.addColorStop(0, 'rgba(255,60,120,0.35)');
        g.addColorStop(1, 'rgba(60,120,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x * TILE + 3, y * TILE, TILE - 6, TILE);
      }
    }
    ctx.restore();
  }

  // ground props
  const visibleProps = map.props.filter((p) => {
    const px = p.x * TILE;
    const py = p.y * TILE;
    return px < camX + 960 + 120 && px + (p.w || 1) * TILE > camX - 120 && py < camY + 540 + 200 && py + (p.h || 1) * TILE > camY - 200;
  });
  const groundProps = visibleProps.filter((p) => p.layer !== 'over' && p.kind !== 'ceilingLamp').sort((a, b) => a.y + (a.h || 1) - (b.y + (b.h || 1)));
  for (const p of groundProps) drawProp(ctx, p);

  // entities
  type DrawEnt = { y: number; draw: () => void };
  const ents: DrawEnt[] = [];
  for (const n of v.npcs) {
    ents.push({
      y: n.y,
      draw: () => {
        drawPerson(ctx, n.x, n.y, n.dir, n.frame, n.look, n.name, false, false, v.time, 1, 0);
        const d = Math.hypot(n.x - v.player.x, n.y - v.player.y);
        if (d < 190 && !n.id.startsWith('amb')) {
          ctx.font = 'bold 8px "Courier New", monospace';
          const w = ctx.measureText(n.name).width;
          ctx.fillStyle = 'rgba(5,6,10,0.7)';
          ctx.fillRect(Math.round(n.x - w / 2 - 4), Math.round(n.y - 56), Math.round(w + 8), 11);
          ctx.fillStyle = '#f0edf6';
          ctx.textAlign = 'center';
          ctx.fillText(n.name, Math.round(n.x), Math.round(n.y - 48));
          ctx.textAlign = 'left';
        }
        if (d < 46) {
          ctx.fillStyle = 'rgba(224,36,60,0.95)';
          ctx.fillRect(Math.round(n.x - 6), Math.round(n.y - 70), 12, 12);
          ctx.fillStyle = '#fff';
          ctx.font = 'bold 8px "Courier New", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('E', Math.round(n.x), Math.round(n.y - 61));
          ctx.textAlign = 'left';
        }
      },
    });
  }
  for (const e of v.enemies) {
    if (e.state === 'dead' && e.stateT > 0.8) continue;
    ents.push({
      y: e.y,
      draw: () => drawEnemy(ctx, e, v.time),
    });
  }
  ents.push({ y: v.player.y, draw: () => drawPlayer(ctx, v) });
  ents.sort((a, b) => a.y - b.y);
  for (const e of ents) e.draw();

  // over props
  const overProps = visibleProps.filter((p) => p.layer === 'over').sort((a, b) => a.y - b.y);
  for (const p of overProps) drawProp(ctx, p);

  // projectiles
  for (const pr of v.projectiles) {
    ctx.save();
    ctx.shadowColor = pr.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = pr.color;
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, pr.r * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // particles
  for (const p of v.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(p.x, p.y, (1 - p.life / p.maxLife) * 14, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'smoke') {
      ctx.globalAlpha *= 0.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 1.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
  }
  ctx.globalAlpha = 1;

  // floating damage
  for (const f of v.floats) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.font = `bold ${f.size}px "Courier New", monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillText(f.text, f.x + 1, f.y + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.textAlign = 'left';
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // lighting
  drawLighting(ctx, v, camX, camY);
  drawRain(ctx, v);
  drawVignette(ctx, v);
  if (v.lightning > 0) {
    ctx.fillStyle = `rgba(220,230,255,${v.lightning * 1.2})`;
    ctx.fillRect(0, 0, 960, 540);
  }
}

function drawProp(ctx: CanvasRenderingContext2D, p: import('./types').Prop): void {
  const sprite = getPropSprite(p);
  if (!sprite) return;
  if (p.kind === 'building') {
    ctx.drawImage(sprite, p.x * TILE, p.y * TILE);
    return;
  }
  const w = sprite.width;
  const h = sprite.height;
  ctx.drawImage(sprite, Math.round(p.x * TILE + TILE / 2 - w / 2), Math.round(p.y * TILE + TILE - h));
}

function drawPerson(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: 0 | 1 | 2 | 3,
  frame: number,
  look: import('./types').Look,
  name: string,
  hostile: boolean,
  ghoulEyes: boolean,
  time: number,
  scale: number,
  flash: number,
): void {
  const sprite = characterCanvas(look, dir, frame);
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  if (scale !== 1) ctx.scale(scale, scale);
  ctx.drawImage(sprite, -14, -38);
  ctx.restore();
  if (ghoulEyes) drawEyeGlow(ctx, x, y, dir, time);
}

function drawPlayer(ctx: CanvasRenderingContext2D, v: RenderView): void {
  const p = v.player;
  const dir = v.dir;
  const lunge = v.attackAnim > 0 ? 3 : 0;
  const dx = [0, -1, 1, 0][dir] * lunge;
  const dy = [1, 0, 0, -1][dir] * lunge;
  const x = p.x + dx;
  const y = p.y + dy;
  const k = v.kagune;
  if (k.type && k.awakened && k.type !== 'koukaku') {
    drawKagune(ctx, k, x, y, dir, v.time + (v.attackAnim > 0 ? 0.2 : 0), v.attackAnim > 0 ? 1 : 0);
  }
  const sprite = characterCanvas(p.look, dir, v.moving ? (Math.floor(v.walkT) % 3) + 1 : 0);
  const breathe = v.moving ? 0 : Math.sin(v.time * 1.6) > 0.6 ? -1 : 0;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y + breathe));
  if (v.invulnT > 0 && Math.floor(v.time * 20) % 2 === 0) ctx.globalAlpha = 0.5;
  ctx.drawImage(sprite, -14, -38);
  ctx.restore();
  if (k.type && k.awakened && k.type === 'koukaku') {
    drawKagune(ctx, k, x, y, dir, v.time, v.attackAnim > 0 ? 1 : 0);
  }
  if (v.mask) drawMask(ctx, x, y, dir, v.time);
  if (v.ghoulEyes) drawEyeGlow(ctx, x, y, dir, v.time);
  if (v.shieldT > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(180,220,255,${0.5 + Math.sin(v.time * 8) * 0.2})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y - 18, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: EnemyEntity, time: number): void {
  const scale = e.boss ? 1.55 : 1;
  const flash = e.hitFlash > 0;
  const dying = e.state === 'dead';
  ctx.save();
  ctx.translate(Math.round(e.x), Math.round(e.y));
  if (dying) ctx.globalAlpha = clamp(1 - e.stateT, 0, 1);
  if (scale !== 1) ctx.scale(scale, scale);
  const sprite = characterCanvas(e.look, e.dir, e.frame);
  ctx.drawImage(sprite, -14, -38);
  if (flash) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.7;
    ctx.drawImage(sprite, -14, -38);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  drawEyeGlow(ctx, e.x, e.y - (e.boss ? 10 : 0), e.dir, time);
  // hp bar
  if (!dying) {
    const w = e.boss ? 70 : 34;
    const y = e.y - (e.boss ? 68 : 48);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(e.x - w / 2 - 1, y - 1, w + 2, 6);
    ctx.fillStyle = e.boss ? '#ff2038' : '#e04a5a';
    ctx.fillRect(e.x - w / 2, y, w * clamp(e.hp / e.maxHp, 0, 1), 4);
  }
  if (e.state === 'windup') {
    ctx.strokeStyle = 'rgba(255,60,80,0.8)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(e.x, e.y - 12, 18 + Math.sin(time * 20) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawLighting(ctx: CanvasRenderingContext2D, v: RenderView, camX: number, camY: number): void {
  const lx = ensureLight();
  lx.clearRect(0, 0, 960, 540);
  const night = v.night;
  const indoor = v.indoor;
  const darkness = indoor ? 0.1 : 0.05 + night * 0.5 + v.rain * 0.05;
  if (darkness <= 0.02) return;
  lx.fillStyle = `rgba(8,12,32,${darkness})`;
  lx.fillRect(0, 0, 960, 540);

  const lights: Light[] = [];
  const map = v.map;
  for (const p of map.props) {
    const px = p.x * TILE + TILE / 2 - camX;
    const py = p.y * TILE + TILE / 2 - camY;
    if (px < -160 || py < -160 || px > 1120 || py > 700) continue;
    if (p.kind === 'lamp') lights.push({ x: px, y: py - 20, r: 135, color: '#ffcf8a', strength: 1 });
    else if (p.kind === 'vending') lights.push({ x: px, y: py - 10, r: 75, color: p.color || '#7ad0ff', strength: 0.85 });
    else if (p.kind === 'sign') lights.push({ x: px, y: py, r: 155, color: p.color || '#ff3ea5', strength: 1, neon: true, flicker: 0.08 });
    else if (p.kind === 'ceilingLamp') lights.push({ x: px, y: py, r: 150, color: '#ffe0b0', strength: 0.7 });
    else if (p.kind === 'building' && p.lit) {
      lights.push({ x: px, y: py + 30, r: 120, color: '#ffcf8a', strength: 0.75 });
      lights.push({ x: px + (p.w || 2) * 8, y: py + 20, r: 85, color: '#ffe0b0', strength: 0.5 });
    } else if (p.kind === 'arcade') lights.push({ x: px, y: py, r: 50, color: '#4bd9d0', strength: 0.5 });
    else if (p.kind === 'metroGate') lights.push({ x: px, y: py, r: 70, color: '#4bd9d0', strength: 0.6 });
    else if (p.kind === 'tank') lights.push({ x: px, y: py, r: 60, color: '#7affc0', strength: 0.5 });
  }
  lights.push({ x: v.player.x - camX, y: v.player.y - 18 - camY, r: 105, color: '#cfe0ff', strength: 0.65 });
  for (const e of v.enemies) {
    if (e.state === 'dead') continue;
    lights.push({ x: e.x - camX, y: e.y - 18 - camY, r: 40, color: '#ff3040', strength: 0.25 });
  }

  lx.globalCompositeOperation = 'destination-out';
  for (const l of lights) {
    if (l.flicker && Math.sin(v.time * 30 + l.x) > 0.92) continue;
    const g = lx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r);
    g.addColorStop(0, `rgba(0,0,0,${0.95 * l.strength})`);
    g.addColorStop(0.45, `rgba(0,0,0,${0.6 * l.strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lx.fillStyle = g;
    lx.fillRect(l.x - l.r, l.y - l.r, l.r * 2, l.r * 2);
  }
  lx.globalCompositeOperation = 'source-over';
  ctx.drawImage(lightCanvas!, 0, 0);

  // additive glow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    if (l.flicker && Math.sin(v.time * 30 + l.x) > 0.92) continue;
    const g = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.r * (l.neon ? 1.25 : 0.9));
    const col = hexToRgb(l.color);
    g.addColorStop(0, `rgba(${col.r},${col.g},${col.b},${(l.neon ? 0.34 : 0.16) * l.strength})`);
    g.addColorStop(0.5, `rgba(${col.r},${col.g},${col.b},${(l.neon ? 0.14 : 0.06) * l.strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(l.x - l.r * 1.3, l.y - l.r * 1.3, l.r * 2.6, l.r * 2.6);
  }
  // neon streaks on wet ground
  if (v.night > 0.3 && map.outdoor) {
    for (const p of map.props) {
      if (p.kind !== 'sign') continue;
      const px = p.x * TILE + TILE / 2 - camX;
      const py = p.y * TILE + TILE - camY;
      if (px < -50 || py < -50 || px > 1010 || py > 590) continue;
      const col = hexToRgb(p.color || '#ff3ea5');
      const g = ctx.createLinearGradient(px, py, px, py + 120);
      g.addColorStop(0, `rgba(${col.r},${col.g},${col.b},0.22)`);
      g.addColorStop(1, `rgba(${col.r},${col.g},${col.b},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(px - 6, py, 12, 120);
    }
  }
  ctx.restore();
}

function drawRain(ctx: CanvasRenderingContext2D, v: RenderView): void {
  if (v.rain <= 0.02) return;
  ctx.save();
  ctx.strokeStyle = `rgba(180,200,230,${0.16 + v.rain * 0.22})`;
  ctx.lineWidth = 1;
  const n = Math.floor(90 + v.rain * 120);
  const t = v.time;
  for (let i = 0; i < n; i++) {
    const seed = i * 137.13;
    const x = ((seed * 7.3 + t * 240) % 1100) - 70;
    const y = ((seed * 3.7 + t * 520 + i * 13) % 640) - 60;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + 13 + v.rain * 6);
    ctx.stroke();
  }
  ctx.restore();
}

function drawVignette(ctx: CanvasRenderingContext2D, v: RenderView): void {
  const g = ctx.createRadialGradient(480, 270, 220, 480, 270, 620);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, `rgba(0,0,0,${v.indoor ? 0.45 : 0.38})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 960, 540);
  if (v.night > 0.4 && !v.indoor) {
    ctx.fillStyle = `rgba(40,20,70,${(v.night - 0.4) * 0.08})`;
    ctx.fillRect(0, 0, 960, 540);
  }
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const num = parseInt(full, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

// ---------------- MENU BACKGROUND ----------------
export function drawMenuBackground(ctx: CanvasRenderingContext2D, t: number): void {
  const w = 960;
  const h = 540;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0a0a1c');
  sky.addColorStop(0.5, '#1a1030');
  sky.addColorStop(0.75, '#3a1430');
  sky.addColorStop(1, '#0c0a14');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // moon
  const mg = ctx.createRadialGradient(760, 100, 10, 760, 100, 90);
  mg.addColorStop(0, 'rgba(255,240,220,0.9)');
  mg.addColorStop(0.3, 'rgba(255,220,200,0.25)');
  mg.addColorStop(1, 'rgba(255,200,180,0)');
  ctx.fillStyle = mg;
  ctx.fillRect(650, 0, 220, 220);
  ctx.fillStyle = '#f5e8dc';
  ctx.beginPath();
  ctx.arc(760, 100, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(200,180,170,0.35)';
  ctx.beginPath();
  ctx.arc(748, 92, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(772, 110, 5, 0, Math.PI * 2);
  ctx.fill();

  // skyline back
  const r = mulberry(1234);
  ctx.fillStyle = '#121026';
  let x = -20;
  while (x < w) {
    const bw = 40 + r() * 70;
    const bh = 90 + r() * 190;
    ctx.fillRect(x, h - bh, bw, bh);
    x += bw + 4;
  }
  // skyline front
  x = -30;
  ctx.fillStyle = '#0b0918';
  while (x < w) {
    const bw = 50 + r() * 80;
    const bh = 140 + r() * 240;
    ctx.fillRect(x, h - bh, bw, bh);
    // windows
    for (let wy = h - bh + 12; wy < h - 20; wy += 14) {
      for (let wx = x + 8; wx < x + bw - 8; wx += 12) {
        if (r() > 0.55) {
          ctx.fillStyle = r() > 0.75 ? 'rgba(255,200,120,0.55)' : 'rgba(120,200,255,0.35)';
          ctx.fillRect(wx, wy, 4, 5);
          ctx.fillStyle = '#0b0918';
        }
      }
    }
    x += bw + 6;
  }
  // neon signs
  const neon = [
    { x: 90, y: 300, text: 'РАМЕН', color: '#ff3ea5' },
    { x: 620, y: 250, text: 'КАФЕ', color: '#4bd9d0' },
    { x: 790, y: 330, text: 'БАР', color: '#ffe08a' },
  ];
  for (const n of neon) {
    ctx.save();
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillStyle = '#120c18';
    ctx.fillRect(n.x - 6, n.y - 14, ctx.measureText(n.text).width + 12, 22);
    ctx.shadowColor = n.color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = n.color;
    ctx.fillText(n.text, n.x, n.y + 2);
    ctx.restore();
  }
  // power lines
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 120 + i * 18);
    ctx.quadraticCurveTo(480, 140 + i * 18, 960, 110 + i * 18);
    ctx.stroke();
  }
  // rain
  ctx.strokeStyle = 'rgba(180,200,230,0.18)';
  for (let i = 0; i < 140; i++) {
    const rx = ((i * 97.7 + t * 300) % 1100) - 70;
    const ry = ((i * 53.3 + t * 620) % 640) - 60;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 4, ry + 16);
    ctx.stroke();
  }
  // ground reflection
  const gg = ctx.createLinearGradient(0, h - 90, 0, h);
  gg.addColorStop(0, 'rgba(255,60,120,0.10)');
  gg.addColorStop(0.5, 'rgba(60,120,255,0.06)');
  gg.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = gg;
  ctx.fillRect(0, h - 90, w, 90);
  // silhouette character
  ctx.save();
  ctx.translate(480, h - 40);
  ctx.fillStyle = '#05050a';
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-13, -52, 26, 40);
  ctx.beginPath();
  ctx.arc(0, -64, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-18, -48, 6, 30);
  ctx.fillRect(12, -48, 6, 30);
  // kagune silhouette
  ctx.strokeStyle = 'rgba(224,36,60,0.55)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(10, -50);
  ctx.bezierCurveTo(50, -80, 60, -120, 40, -150);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,80,100,0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(12, -50);
  ctx.bezierCurveTo(55, -85, 66, -125, 46, -152);
  ctx.stroke();
  ctx.restore();
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
