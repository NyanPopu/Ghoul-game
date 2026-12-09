import type { Dir, KaguneState, Look } from './types';
import { mkCanvas } from './art';

const cache = new Map<string, HTMLCanvasElement>();

const OUTLINE = '#17131a';

function r(x: CanvasRenderingContext2D, px0: number, py: number, w: number, h: number, c: string): void {
  x.fillStyle = c;
  x.fillRect(px0, py, w, h);
}

function skinOf(look: Look): string {
  return look.skin || '#e8b48c';
}

function hairStyleRects(look: Look, x: CanvasRenderingContext2D, hx: number, hy: number, hw: number, hh: number, back: boolean): void {
  const hc = look.hairColor;
  const style = look.hair;
  // base cap
  r(x, hx - 1, hy - 1, hw + 2, 5, OUTLINE);
  r(x, hx, hy, hw, 4, hc);
  r(x, hx + 1, hy, hw - 2, 1, lighten(hc, 34));
  if (back) {
    r(x, hx - 1, hy + 3, hw + 2, hh - 2, OUTLINE);
    r(x, hx, hy + 3, hw, hh - 3, hc);
    if (style === 3 || style === 5 || style === 6) {
      // long hair / ponytail behind
      r(x, hx + 2, hy + hh - 2, hw - 4, 6, hc);
      r(x, hx + 3, hy + hh + 3, hw - 6, 4, hc);
    }
    if (style === 3) {
      r(x, hx + hw - 3, hy + 4, 3, 9, hc);
    }
    return;
  }
  // fringe
  if (style === 1) {
    for (let i = 0; i < 5; i++) r(x, hx + i * 2 + 1, hy + 2 - (i % 2), 2, 4, hc);
  } else if (style === 4) {
    r(x, hx + 4, hy - 3, 5, 6, hc);
    r(x, hx + 5, hy - 4, 3, 2, lighten(hc, 40));
  } else if (style === 7) {
    r(x, hx + 4, hy - 4, 5, 5, hc);
  } else if (style === 6) {
    r(x, hx + 1, hy + 2, 4, 7, hc);
    r(x, hx + hw - 5, hy + 2, 4, 7, hc);
  } else if (style === 5) {
    r(x, hx + 1, hy + 3, 3, 8, hc);
    r(x, hx + hw - 4, hy + 3, 3, 8, hc);
  } else {
    r(x, hx + 1, hy + 3, hw - 2, 2, hc);
  }
}

function lighten(hex: string, amt: number): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const num = parseInt(full, 16);
  const rr = Math.min(255, ((num >> 16) & 255) + amt);
  const gg = Math.min(255, ((num >> 8) & 255) + amt);
  const bb = Math.min(255, (num & 255) + amt);
  return `rgb(${rr},${gg},${bb})`;
}

export function characterCanvas(look: Look, dir: Dir, frame: number): HTMLCanvasElement {
  const key = `${look.gender}|${look.hair}|${look.hairColor}|${look.eyeColor}|${look.outfit}|${look.outfitColor}|${look.accessory}|${look.build}|${look.height}|${look.skin}|${dir}|${frame}`;
  let c = cache.get(key);
  if (c) return c;
  const [cv, x] = mkCanvas(28, 42);
  const feetY = 39;
  const heightAdj = [1, 0, 0, -1][look.height] || 0;
  const headW = 13;
  const headH = 13;
  const headX = 7;
  const headY = 4 + heightAdj;
  const torsoTop = headY + headH - 3;
  const torsoH = 13;
  const torsoBottom = torsoTop + torsoH;
  const legH = feetY - torsoBottom;
  const bw = 11 + look.build;
  const bx = Math.round(14 - bw / 2);
  const skin = skinOf(look);
  const cloth = look.outfitColor;
  const isWalk = frame > 0;
  const phase = frame === 0 ? 0 : frame === 2 ? 1 : frame === 1 ? -1 : 1;
  const legOff = isWalk ? phase * 2 : 0;
  const bob = isWalk && frame === 2 ? -1 : 0;

  // shadow
  x.fillStyle = 'rgba(0,0,0,0.3)';
  x.beginPath();
  x.ellipse(14, feetY + 1, 8, 2.6, 0, 0, Math.PI * 2);
  x.fill();

  const ty = torsoTop + bob;
  const by = torsoBottom + bob;

  if (dir === 3) {
    // back: hair covers head
    r(x, bx - 1, ty, bw + 2, torsoH, OUTLINE);
    r(x, bx, ty, bw, torsoH - 1, cloth);
    // hood / back detail
    if (look.outfit === 0) r(x, bx + 1, ty, bw - 2, 3, lighten(cloth, -18));
    if (look.outfit === 3) r(x, bx, by - 2, bw, 4, lighten(cloth, -12));
    // arms
    r(x, bx - 2, ty + 2, 3, torsoH - 4 + (isWalk ? phase : 0), OUTLINE);
    r(x, bx - 1, ty + 2, 2, torsoH - 5 + (isWalk ? phase : 0), cloth);
    r(x, bx + bw - 1, ty + 2, 3, torsoH - 4 - (isWalk ? phase : 0), OUTLINE);
    r(x, bx + bw, ty + 2, 2, torsoH - 5 - (isWalk ? phase : 0), cloth);
    // legs
    r(x, bx + 1, by, 4, legH, OUTLINE);
    r(x, bx + 1, by, 3, legH - 1, '#2a2e38');
    r(x, bx + bw - 5, by, 4, legH, OUTLINE);
    r(x, bx + bw - 4, by, 3, legH - 1, '#2a2e38');
    r(x, bx + 1, feetY - 2, 3, 2, '#14161c');
    r(x, bx + bw - 4, feetY - 2, 3, 2, '#14161c');
    // head back
    hairStyleRects(look, x, headX, headY + bob, headW, headH, true);
    // neck
    r(x, 12, ty - 2, 4, 3, OUTLINE);
    r(x, 12, ty - 2, 3, 2, skin);
  } else if (dir === 1 || dir === 2) {
    const flip = dir === 2;
    // legs
    const l1 = isWalk ? legOff : 0;
    r(x, bx + 2 + l1, by, 4, legH, OUTLINE);
    r(x, bx + 3 + l1, by, 2, legH - 1, '#2a2e38');
    r(x, bx + bw - 6 - l1, by, 4, legH, OUTLINE);
    r(x, bx + bw - 5 - l1, by, 2, legH - 1, '#2a2e38');
    // torso
    r(x, bx - 1, ty, bw + 2, torsoH, OUTLINE);
    r(x, bx, ty, bw, torsoH - 1, cloth);
    r(x, bx + 1, ty, bw - 2, 2, lighten(cloth, 26));
    if (look.outfit === 0) {
      r(x, bx + 2, ty + 4, bw - 4, 6, lighten(cloth, -16));
      r(x, bx + 3, ty + 6, 1, 4, lighten(cloth, 40));
    } else if (look.outfit === 3) {
      r(x, bx, by - 3, bw, 3, lighten(cloth, -14));
    } else if (look.outfit === 5) {
      r(x, bx + 2, ty + 2, bw - 4, 1, lighten(cloth, 50));
      r(x, bx + 1, ty + 5, bw - 2, 1, lighten(cloth, -20));
    }
    // arm
    const ax = flip ? bx + bw - 2 : bx - 1;
    r(x, ax, ty + 2, 3, torsoH - 5 + (isWalk ? -phase : 0), OUTLINE);
    r(x, ax + 1, ty + 2, 1, torsoH - 6 + (isWalk ? -phase : 0), look.outfit === 4 ? skin : cloth);
    // head
    r(x, headX - 1, headY - 1 + bob, headW + 2, headH + 2, OUTLINE);
    r(x, headX + 1, headY + bob, headW - 1, headH, skin);
    // nose
    r(x, flip ? headX + headW - 1 : headX, headY + 7 + bob, 1, 2, skin);
    // hair
    hairStyleRects(look, x, headX, headY + bob, headW, headH, false);
    if (flip) {
      r(x, headX + 1, headY + 3 + bob, 3, 5, look.hairColor);
    } else {
      r(x, headX + headW - 4, headY + 3 + bob, 3, 5, look.hairColor);
    }
    // eye
    const ex = flip ? headX + headW - 5 : headX + 3;
    r(x, ex, headY + 7 + bob, 2, 2, OUTLINE);
    r(x, ex, headY + 7 + bob, 1, 1, look.eyeColor);
    // accessories
    if (look.accessory === 1) {
      x.strokeStyle = '#cfd6e0';
      x.lineWidth = 1;
      x.strokeRect(flip ? headX + headW - 7 : headX + 2, headY + 6.5 + bob, 5, 4);
    }
    if (look.accessory === 2) {
      r(x, headX + 2, headY + 9 + bob, headW - 3, 4, '#1a1a22');
      r(x, headX + 3, headY + 10 + bob, 3, 1, '#e0e0e0');
    }
    if (look.accessory === 3) r(x, flip ? headX + headW : headX - 1, headY + 8 + bob, 1, 2, '#ffd24a');
    if (look.accessory === 4) r(x, bx - 1, ty - 1, bw + 2, 3, '#c83a4a');
    if (look.accessory === 5) {
      r(x, headX - 1, headY + 4 + bob, headW + 2, 1, '#2a2e38');
      r(x, headX - 1, headY + 5 + bob, 1, 3, '#2a2e38');
      r(x, headX + headW, headY + 5 + bob, 1, 3, '#2a2e38');
    }
  } else {
    // front
    // legs
    r(x, bx + 1, by + Math.max(0, legOff), 4, legH - Math.max(0, legOff), OUTLINE);
    r(x, bx + 1, by + Math.max(0, legOff), 3, legH - Math.max(0, legOff) - 1, '#2a2e38');
    r(x, bx + bw - 5, by + Math.max(0, -legOff), 4, legH - Math.max(0, -legOff), OUTLINE);
    r(x, bx + bw - 5, by + Math.max(0, -legOff), 3, legH - Math.max(0, -legOff) - 1, '#2a2e38');
    r(x, bx + 1, feetY - 2, 4, 2, '#14161c');
    r(x, bx + bw - 5, feetY - 2, 4, 2, '#14161c');
    // torso
    r(x, bx - 1, ty, bw + 2, torsoH, OUTLINE);
    r(x, bx, ty, bw, torsoH - 1, cloth);
    r(x, bx + 1, ty, bw - 2, 2, lighten(cloth, 26));
    // skirt for school uniform
    if (look.outfit === 2 && look.gender === 'f') {
      r(x, bx - 1, by - 4, bw + 2, 5, '#2a3a5a');
      r(x, bx - 1, by - 4, bw + 2, 1, '#4a6a9a');
    }
    if (look.outfit === 0) {
      r(x, bx + 2, ty + 3, bw - 4, 8, lighten(cloth, -14));
      r(x, bx + 3, ty + 5, 1, 4, lighten(cloth, 45));
      r(x, bx + bw - 4, ty + 5, 1, 4, lighten(cloth, 45));
    } else if (look.outfit === 1) {
      r(x, bx + 1, ty + 1, bw - 2, 2, lighten(cloth, -20));
      r(x, Math.round(14), ty + 2, 1, torsoH - 4, lighten(cloth, -28));
    } else if (look.outfit === 2) {
      // sailor collar
      r(x, bx, ty, bw, 3, '#e8ecf4');
      r(x, bx + 2, ty + 3, 2, 3, '#e8ecf4');
      r(x, bx + bw - 4, ty + 3, 2, 3, '#e8ecf4');
      r(x, 13, ty + 5, 2, 2, '#c83a4a');
    } else if (look.outfit === 3) {
      r(x, bx, by - 3, bw, 3, lighten(cloth, -16));
      r(x, 13, ty + 4, 1, torsoH - 7, lighten(cloth, -26));
    } else if (look.outfit === 5) {
      r(x, bx + 1, ty + 1, bw - 2, 1, lighten(cloth, 55));
      x.fillStyle = lighten(cloth, -25);
      x.beginPath();
      x.moveTo(bx + 1, ty + 1);
      x.lineTo(14, ty + 7);
      x.lineTo(bx + bw - 1, ty + 1);
      x.fill();
    }
    // arms
    const swing = isWalk ? phase * 2 : 0;
    r(x, bx - 2, ty + 3, 3, torsoH - 6 + swing, OUTLINE);
    r(x, bx - 1, ty + 3, 2, torsoH - 7 + swing, look.outfit === 4 ? skin : cloth);
    r(x, bx + bw - 1, ty + 3, 3, torsoH - 6 - swing, OUTLINE);
    r(x, bx + bw, ty + 3, 2, torsoH - 7 - swing, look.outfit === 4 ? skin : cloth);
    // head
    r(x, headX - 1, headY - 1 + bob, headW + 2, headH + 2, OUTLINE);
    r(x, headX, headY + bob, headW, headH, skin);
    r(x, headX + 1, headY + headH - 2 + bob, headW - 2, 1, lighten(skin, -18));
    // hair
    hairStyleRects(look, x, headX, headY + bob, headW, headH, false);
    // eyes
    const ey = headY + 6 + bob;
    r(x, headX + 3, ey, 3, 3, OUTLINE);
    r(x, headX + headW - 6, ey, 3, 3, OUTLINE);
    r(x, headX + 3, ey + 1, 2, 1, look.eyeColor);
    r(x, headX + headW - 6, ey + 1, 2, 1, look.eyeColor);
    r(x, headX + 4, ey + 1, 1, 1, '#ffffff');
    r(x, headX + headW - 5, ey + 1, 1, 1, '#ffffff');
    // mouth
    r(x, 13, headY + headH - 3 + bob, 2, 1, '#8a4a4a');
    // accessories
    if (look.accessory === 1) {
      x.strokeStyle = '#cfd6e0';
      x.lineWidth = 1;
      x.strokeRect(headX + 2, ey - 0.5, 5, 4);
      x.strokeRect(headX + headW - 7, ey - 0.5, 5, 4);
      x.beginPath();
      x.moveTo(headX + 7, ey + 1);
      x.lineTo(headX + headW - 7, ey + 1);
      x.stroke();
    }
    if (look.accessory === 2) {
      r(x, headX + 1, headY + 9 + bob, headW - 2, 4, '#1a1a22');
      for (let i = 0; i < 4; i++) r(x, headX + 2 + i * 3, headY + 10 + bob, 1, 2, '#d8d8e0');
    }
    if (look.accessory === 3) r(x, headX - 1, headY + 8 + bob, 1, 2, '#ffd24a');
    if (look.accessory === 4) {
      r(x, bx - 1, ty - 1, bw + 2, 3, '#c83a4a');
      r(x, bx + 2, ty + 2, 2, 5, '#c83a4a');
    }
    if (look.accessory === 5) {
      r(x, headX - 1, headY + 4 + bob, headW + 2, 1, '#2a2e38');
      r(x, headX - 2, headY + 4 + bob, 2, 5, '#3a3f4a');
      r(x, headX + headW, headY + 4 + bob, 2, 5, '#3a3f4a');
    }
  }

  // ghoul eye glow overlay handled by renderer (needs animation)
  c = cv;
  cache.set(key, c);
  return c;
}

// ---------------- KAGUNE ----------------
export function drawKagune(
  x: CanvasRenderingContext2D,
  k: KaguneState,
  cx: number,
  cy: number,
  dir: Dir,
  t: number,
  attacking: number,
): void {
  if (!k.type || !k.awakened) return;
  const pulse = 0.5 + Math.sin(t * 4) * 0.5;
  const glow = (color: string, blur: number) => {
    x.shadowColor = color;
    x.shadowBlur = blur;
  };
  const lv = Math.min(1, k.level / 6);
  if (k.type === 'ukaku') {
    glow('#ff2a4a', 14 + pulse * 6);
    const spread = 0.55 + Math.sin(t * 3) * 0.12 + attacking * 0.5;
    for (const side of [-1, 1]) {
      x.save();
      x.translate(cx + side * 4, cy - 14);
      x.rotate(side * (0.5 + spread * 0.35));
      const grad = x.createLinearGradient(0, 0, 0, -34);
      grad.addColorStop(0, 'rgba(255,60,90,0.95)');
      grad.addColorStop(0.6, 'rgba(220,20,60,0.85)');
      grad.addColorStop(1, 'rgba(255,120,140,0.15)');
      x.fillStyle = grad;
      x.beginPath();
      x.moveTo(0, 4);
      x.quadraticCurveTo(side * 10, -16, side * 4, -30 - lv * 8);
      x.quadraticCurveTo(-side * 4, -14, 0, 4);
      x.fill();
      for (let i = 0; i < 3; i++) {
        x.fillStyle = 'rgba(255,200,210,0.8)';
        x.fillRect(side * (2 + i * 2), -8 - i * 6, 1, 6);
      }
      x.restore();
    }
    x.shadowBlur = 0;
  } else if (k.type === 'koukaku') {
    glow('#ff3a5a', 12);
    x.save();
    x.translate(cx + (dir === 1 ? -8 : 8), cy - 12);
    x.rotate(dir === 1 ? -0.35 : 0.35);
    const grad = x.createLinearGradient(0, 0, 0, 22);
    grad.addColorStop(0, '#e8e8f0');
    grad.addColorStop(0.5, '#b0b8c8');
    grad.addColorStop(1, '#6a7284');
    x.fillStyle = grad;
    x.beginPath();
    x.moveTo(-4, -12);
    x.lineTo(10, -6);
    x.lineTo(12, 10 + lv * 6);
    x.lineTo(-2, 14 + lv * 6);
    x.lineTo(-8, 2);
    x.closePath();
    x.fill();
    x.strokeStyle = '#ff3a5a';
    x.lineWidth = 1.5;
    x.beginPath();
    x.moveTo(-4, -12);
    x.lineTo(10, -6);
    x.stroke();
    x.shadowBlur = 0;
    x.restore();
  } else if (k.type === 'rinkaku') {
    glow('#ff2a3a', 16);
    const n = 4;
    for (let i = 0; i < n; i++) {
      const baseX = cx + (i - 1.5) * 3;
      const baseY = cy - 10;
      const ph = t * 3 + i * 1.3;
      const sway = Math.sin(ph) * (5 + attacking * 8);
      const len = 26 + lv * 10 + attacking * 12;
      x.strokeStyle = i % 2 ? 'rgba(255,70,90,0.95)' : 'rgba(200,20,50,0.95)';
      x.lineWidth = 4 - i * 0.4;
      x.lineCap = 'round';
      x.beginPath();
      x.moveTo(baseX, baseY);
      x.bezierCurveTo(baseX - 8 + sway, baseY - 10, baseX + 10 + sway, baseY - len * 0.7, baseX + sway * 1.6, baseY - len);
      x.stroke();
      x.fillStyle = 'rgba(255,180,190,0.9)';
      x.beginPath();
      x.arc(baseX + sway * 1.6, baseY - len, 1.6, 0, Math.PI * 2);
      x.fill();
    }
    x.shadowBlur = 0;
  } else if (k.type === 'bikaku') {
    glow('#ff3a4a', 12);
    const sway = Math.sin(t * 2.5) * 6;
    x.strokeStyle = 'rgba(210,30,60,0.95)';
    x.lineWidth = 6;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(cx, cy - 8);
    x.bezierCurveTo(cx + 12 + sway, cy - 4, cx + 20 + sway, cy - 16, cx + 26 + sway, cy - 24 - attacking * 6);
    x.stroke();
    x.strokeStyle = 'rgba(255,140,150,0.8)';
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(cx + 4, cy - 8);
    x.bezierCurveTo(cx + 14 + sway, cy - 4, cx + 20 + sway, cy - 12, cx + 26 + sway, cy - 20 - attacking * 6);
    x.stroke();
    for (let i = 1; i <= 3; i++) {
      const sx = cx + 8 + i * 5 + sway * (i / 3);
      const sy = cy - 10 - i * 4;
      x.fillStyle = 'rgba(255,90,110,0.9)';
      x.beginPath();
      x.moveTo(sx, sy);
      x.lineTo(sx + 4, sy - 4);
      x.lineTo(sx + 1, sy + 2);
      x.fill();
    }
    x.shadowBlur = 0;
  }
}

export function drawMask(x: CanvasRenderingContext2D, cx: number, cy: number, dir: Dir, t: number): void {
  if (dir === 3) return;
  const y = cy - 24;
  x.fillStyle = 'rgba(10,8,12,0.95)';
  x.beginPath();
  x.moveTo(cx - 6, y - 2);
  x.lineTo(cx + 6, y - 2);
  x.lineTo(cx + 5, y + 6);
  x.lineTo(cx, y + 9);
  x.lineTo(cx - 5, y + 6);
  x.closePath();
  x.fill();
  x.fillStyle = '#e8e0d8';
  for (let i = 0; i < 4; i++) {
    x.beginPath();
    x.moveTo(cx - 4 + i * 2.5, y + 3);
    x.lineTo(cx - 3 + i * 2.5, y + 6);
    x.lineTo(cx - 2 + i * 2.5, y + 3);
    x.fill();
  }
  x.fillStyle = '#ff2a4a';
  x.fillRect(cx - 3, y, 2, 1);
  x.fillRect(cx + 2, y, 2, 1);
  if (Math.sin(t * 6) > 0.7) {
    x.fillStyle = 'rgba(255,60,80,0.6)';
    x.fillRect(cx - 4, y - 1, 8, 1);
  }
}

export function drawEyeGlow(x: CanvasRenderingContext2D, cx: number, cy: number, dir: Dir, t: number): void {
  if (dir === 3) return;
  const y = cy - 30;
  const a = 0.55 + Math.sin(t * 5) * 0.25;
  x.fillStyle = `rgba(255,40,60,${a})`;
  x.fillRect(cx - 4, y, 3, 2);
  x.fillRect(cx + 2, y, 3, 2);
  x.shadowColor = '#ff2038';
  x.shadowBlur = 8;
  x.fillRect(cx - 3, y, 1, 1);
  x.fillRect(cx + 3, y, 1, 1);
  x.shadowBlur = 0;
}
