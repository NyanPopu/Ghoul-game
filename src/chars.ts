import type { Dir, KaguneState, Look } from './types';
import { mkCanvas } from './art';

const cache = new Map<string, HTMLCanvasElement>();

const OUTLINE = '#17131a';

function shade(hex: string, amt: number): string {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const num = parseInt(full, 16);
  const rr = Math.max(0, Math.min(255, ((num >> 16) & 255) + amt));
  const gg = Math.max(0, Math.min(255, ((num >> 8) & 255) + amt));
  const bb = Math.max(0, Math.min(255, (num & 255) + amt));
  return `rgb(${rr},${gg},${bb})`;
}

type Ctx = CanvasRenderingContext2D;

/**
 * Детализированный пиксельный персонаж 28×42.
 * Пропорции: голова 12×12, торс 12, ноги 11; якорь — ступни (y = 39).
 * Направления: 0 — вперёд, 1 — влево, 2 — вправо, 3 — назад.
 * Кадры: 0 — стойка, 1/2/3 — шаг.
 */
export function characterCanvas(look: Look, dir: Dir, frame: number): HTMLCanvasElement {
  const key = `${look.gender}|${look.hair}|${look.hairColor}|${look.eyeColor}|${look.outfit}|${look.outfitColor}|${look.accessory}|${look.build}|${look.height}|${look.skin}|${dir}|${frame}`;
  let cached = cache.get(key);
  if (cached) return cached;

  const [cv, x] = mkCanvas(28, 42);
  const skin = look.skin || '#e8b48c';
  const skinHi = shade(skin, 16);
  const skinLo = shade(skin, -22);
  const hair = look.hairColor;
  const hairHi = shade(hair, 34);
  const hairLo = shade(hair, -26);
  const cloth = look.outfitColor;
  const clothHi = shade(cloth, 24);
  const clothLo = shade(cloth, -24);
  const pants = '#262a34';
  const pantsHi = '#343947';
  const shoe = '#12151c';
  const female = look.gender === 'f';

  const heightAdj = look.height === 3 ? 1 : look.height === 0 ? -1 : 0;
  const legH = 11 + heightAdj;
  const torsoH = 12;
  const headH = 12;
  const feetY = 39;
  const legTop = feetY - legH;
  const torsoTop = legTop - torsoH;
  const headY = torsoTop - headH + 1;
  const shoulderW = 10 + look.build * 2;
  const bx = Math.round(14 - shoulderW / 2);

  const walk = frame > 0;
  const phase = frame === 1 ? 1 : frame === 3 ? -1 : 0;
  const bob = frame === 2 ? -1 : 0;

  const flip = dir === 2;
  const side = dir === 1 || dir === 2;
  const back = dir === 3;

  const P = (x0: number, y0: number, w = 1, h = 1, c = '#000'): void => {
    x.fillStyle = c;
    x.fillRect(flip ? 28 - x0 - w : x0, y0, w, h);
  };

  // ---------- тень ----------
  x.fillStyle = 'rgba(0,0,0,0.32)';
  x.beginPath();
  x.ellipse(14, feetY + 1.5, 9, 2.4, 0, 0, Math.PI * 2);
  x.fill();

  // ---------- задняя масса волос (длинные причёски) ----------
  const longHair = look.hair === 3 || look.hair === 5 || look.hair === 6;
  if (longHair && !back) {
    P(7, headY + 8, 14, 10, OUTLINE);
    P(8, headY + 9, 12, 9, hair);
    P(9, headY + 12, 2, 5, hairLo);
    P(17, headY + 11, 2, 6, hairLo);
    P(10, headY + 9, 4, 1, hairHi);
  }

  // ---------- ноги ----------
  const legA = phase > 0 ? -1 : 0;
  const legB = phase < 0 ? -1 : 0;
  if (!side) {
    const spread = walk ? 1 : 0;
    P(bx + 1 - spread, legTop + legA, 4, legH - legA, OUTLINE);
    P(bx + 1 - spread, legTop + legA, 3, legH - legA - 2, pants);
    P(bx + 1 - spread, legTop + legA, 1, legH - legA - 2, pantsHi);
    P(bx + 1 - spread, feetY - 2, 4, 2, shoe);
    P(bx + shoulderW - 5 + spread, legTop + legB, 4, legH - legB, OUTLINE);
    P(bx + shoulderW - 5 + spread, legTop + legB, 3, legH - legB - 2, pants);
    P(bx + shoulderW - 5 + spread, legTop + legB, 1, legH - legB - 2, pantsHi);
    P(bx + shoulderW - 5 + spread, feetY - 2, 4, 2, shoe);
  } else {
    // профиль: одна нога впереди, другая сзади
    const front = phase >= 0 ? 1 : 0;
    const backOff = phase > 0 ? 2 : 0;
    P(11, legTop + legA, 4, legH - legA, OUTLINE);
    P(11, legTop + legA, 3, legH - legA - 2, pants);
    P(11, feetY - 2, 5, 2, shoe);
    P(15 - backOff, legTop + legB + 1, 4, legH - legB - 1, OUTLINE);
    P(15 - backOff, legTop + legB + 1, 3, legH - legB - 3, pants);
    P(15 - backOff, feetY - 2, 4, 2, shoe);
    if (front && walk) P(11, legTop + 3, 1, 3, pantsHi);
  }

  // ---------- юбка (школьная форма) ----------
  if (look.outfit === 2 && female) {
    P(bx - 1, legTop - 3, shoulderW + 2, 5, OUTLINE);
    P(bx, legTop - 3, shoulderW, 4, clothLo);
    P(bx, legTop - 3, shoulderW, 1, cloth);
  }

  // ---------- торс ----------
  P(bx - 1, torsoTop + bob, shoulderW + 2, torsoH, OUTLINE);
  P(bx, torsoTop + bob, shoulderW, torsoH - 1, cloth);
  P(bx, torsoTop + bob, shoulderW, 2, clothHi);
  P(bx + shoulderW - 3, torsoTop + 2 + bob, 3, torsoH - 3, clothLo);
  P(bx, torsoTop + torsoH - 2 + bob, shoulderW, 1, clothLo);
  // складки
  P(bx + 2, torsoTop + 5 + bob, 1, 4, clothLo);
  P(bx + shoulderW - 3, torsoTop + 6 + bob, 1, 3, clothLo);

  // ---------- детали одежды ----------
  const collarY = torsoTop + bob;
  if (look.outfit === 0) {
    // худи: капюшон, карман, шнурки
    P(bx + 1, collarY, shoulderW - 2, 2, clothLo);
    P(bx + 2, collarY, shoulderW - 4, 1, cloth);
    P(bx + 2, collarY + torsoH - 5, shoulderW - 4, 3, clothLo);
    P(bx + 3, collarY + torsoH - 5, shoulderW - 6, 1, cloth);
    P(12, collarY + 2, 1, 5, '#e8e0d0');
    P(15, collarY + 2, 1, 5, '#e8e0d0');
  } else if (look.outfit === 1) {
    // куртка: воротник, молния, карманы
    P(bx + 1, collarY, 4, 3, clothLo);
    P(bx + shoulderW - 5, collarY, 4, 3, clothLo);
    P(13, collarY + 2, 1, torsoH - 4, clothLo);
    P(13, collarY + 2, 1, torsoH - 4, shade(cloth, -40));
    P(bx + 2, collarY + 7, 3, 1, clothLo);
    P(bx + shoulderW - 5, collarY + 7, 3, 1, clothLo);
  } else if (look.outfit === 2) {
    if (female) {
      // матросский воротник
      P(bx, collarY, shoulderW, 3, '#e9edf5');
      P(bx + 2, collarY + 3, 2, 3, '#e9edf5');
      P(bx + shoulderW - 4, collarY + 3, 2, 3, '#e9edf5');
      P(13, collarY + 4, 2, 2, '#c83a4a');
      P(bx, collarY, shoulderW, 1, '#c9d2e2');
    } else {
      // гакаран
      P(bx, collarY, shoulderW, 2, '#1f2430');
      P(bx + 1, collarY + 2, shoulderW - 2, 1, '#39404e');
      P(13, collarY + 3, 1, torsoH - 5, '#39404e');
      P(12, collarY + 5, 1, 1, '#c8a040');
      P(15, collarY + 5, 1, 1, '#c8a040');
    }
  } else if (look.outfit === 3) {
    // пальто: длинный подол, пуговицы, пояс
    P(bx, legTop - 4, shoulderW, 4, OUTLINE);
    P(bx, legTop - 4, shoulderW, 3, cloth);
    P(bx + 2, legTop - 2, shoulderW - 4, 1, clothLo);
    P(13, collarY + 2, 1, torsoH - 3, clothLo);
    P(11, collarY + 4, 1, 1, '#c8a040');
    P(16, collarY + 4, 1, 1, '#c8a040');
    P(11, collarY + 8, 1, 1, '#c8a040');
    P(16, collarY + 8, 1, 1, '#c8a040');
  } else if (look.outfit === 4) {
    // футболка: короткий рукав, принт
    P(bx + 3, collarY + 4, shoulderW - 6, 5, clothLo);
    P(bx + 4, collarY + 5, 2, 2, clothHi);
    P(bx + shoulderW - 6, collarY + 5, 2, 2, clothHi);
    P(bx + 1, collarY, 3, 2, clothHi);
    P(bx + shoulderW - 4, collarY, 3, 2, clothHi);
  } else if (look.outfit === 5) {
    // кимоно: crossed collar + оби
    x.fillStyle = clothHi;
    x.beginPath();
    x.moveTo(flip ? bx + shoulderW : bx, collarY);
    x.lineTo(14, collarY + 6);
    x.lineTo(flip ? bx : bx + shoulderW, collarY);
    x.fill();
    P(bx + 1, collarY + 1, 2, 1, clothHi);
    P(bx + shoulderW - 3, collarY + 1, 2, 1, clothHi);
    P(bx, collarY + 7, shoulderW, 3, '#8a2a3a');
    P(bx, collarY + 7, shoulderW, 1, '#b84a5a');
    P(13, collarY + 8, 2, 1, '#e8c85a');
  }

  // ---------- руки ----------
  const armSwing = walk ? phase : 0;
  if (!side) {
    // левая
    P(bx - 2, torsoTop + 2 + bob, 3, torsoH - 4 + armSwing, OUTLINE);
    P(bx - 1, torsoTop + 2 + bob, 2, torsoH - 5 + armSwing, look.outfit === 4 ? skin : cloth);
    if (look.outfit === 4) P(bx - 1, torsoTop + 6 + bob + armSwing, 2, 3, skinLo);
    P(bx - 1, torsoTop + torsoH - 3 + bob + armSwing, 2, 2, skin);
    // правая
    P(bx + shoulderW - 1, torsoTop + 2 + bob, 3, torsoH - 4 - armSwing, OUTLINE);
    P(bx + shoulderW, torsoTop + 2 + bob, 2, torsoH - 5 - armSwing, look.outfit === 4 ? skin : cloth);
    if (look.outfit === 4) P(bx + shoulderW, torsoTop + 6 + bob - armSwing, 2, 3, skinLo);
    P(bx + shoulderW, torsoTop + torsoH - 3 + bob - armSwing, 2, 2, skin);
  } else {
    // профиль: одна видимая рука по центру
    const ax = 12;
    P(ax - 1, torsoTop + 2 + bob, 4, torsoH - 5 + armSwing, OUTLINE);
    P(ax, torsoTop + 2 + bob, 3, torsoH - 6 + armSwing, look.outfit === 4 ? skin : cloth);
    if (look.outfit === 4) P(ax, torsoTop + 6 + bob + armSwing, 3, 3, skinLo);
    P(ax, torsoTop + torsoH - 3 + bob + armSwing, 3, 2, skin);
  }

  // ---------- шея и голова ----------
  P(12, headY + headH - 2, 4, 3, OUTLINE);
  P(12, headY + headH - 2, 3, 2, skinLo);

  const hx = 8;
  const hy = headY + bob;
  if (!back) {
    // контур головы со скруглёнными углами
    P(hx + 2, hy - 1, headH - 4, 1, OUTLINE);
    P(hx + 1, hy, headH - 2, 1, OUTLINE);
    P(hx, hy + 1, headH, headH - 2, OUTLINE);
    P(hx + 1, hy + headH - 1, headH - 2, 1, OUTLINE);
    P(hx + 2, hy + headH, headH - 4, 1, OUTLINE);
    // кожа
    P(hx + 2, hy, headH - 4, 1, skinHi);
    P(hx + 1, hy + 1, headH - 2, headH - 2, skin);
    P(hx + 2, hy + headH - 1, headH - 4, 1, skinLo);
    P(hx + headH - 3, hy + 2, 2, headH - 4, skinLo);
    P(hx + 2, hy + headH - 3, headH - 4, 2, skinLo);
    // уши
    P(hx - 1, hy + 6, 1, 3, OUTLINE);
    P(hx - 1, hy + 6, 1, 2, skin);
    P(hx + headH, hy + 6, 1, 3, OUTLINE);
    P(hx + headH, hy + 6, 1, 2, skin);
  }

  // ---------- лицо ----------
  if (!back) {
    const ey = hy + 6;
    if (!side) {
      // глаза
      P(hx + 2, ey, 3, 3, OUTLINE);
      P(hx + 2, ey + 1, 2, 2, '#f7f7fb');
      P(hx + 3, ey + 1, 1, 2, look.eyeColor);
      P(hx + 3, ey + 2, 1, 1, '#141018');
      P(hx + 3, ey + 1, 1, 1, '#ffffff');
      P(hx + headH - 5, ey, 3, 3, OUTLINE);
      P(hx + headH - 5, ey + 1, 2, 2, '#f7f7fb');
      P(hx + headH - 4, ey + 1, 1, 2, look.eyeColor);
      P(hx + headH - 4, ey + 2, 1, 1, '#141018');
      P(hx + headH - 4, ey + 1, 1, 1, '#ffffff');
      // брови
      P(hx + 2, ey - 2, 3, 1, hairLo);
      P(hx + headH - 5, ey - 2, 3, 1, hairLo);
      if (female) {
        P(hx + 1, ey - 1, 1, 1, OUTLINE);
        P(hx + headH - 3, ey - 1, 1, 1, OUTLINE);
      }
      // нос и рот
      P(13, ey + 3, 2, 1, skinLo);
      P(12, ey + 5, 4, 1, '#9a4a4a');
      if (female) P(12, ey + 5, 4, 1, '#c85a6a');
      // румянец
      P(hx + 1, ey + 3, 2, 1, 'rgba(224,110,120,0.28)');
      P(hx + headH - 3, ey + 3, 2, 1, 'rgba(224,110,120,0.28)');
    } else {
      // профиль: один глаз, нос, губы
      const fx = flip ? hx + headH - 3 : hx + 1;
      P(fx, ey, 3, 3, OUTLINE);
      P(fx, ey + 1, 2, 2, '#f7f7fb');
      P(flip ? fx : fx + 1, ey + 1, 1, 2, look.eyeColor);
      P(flip ? fx : fx + 1, ey + 2, 1, 1, '#141018');
      P(flip ? fx : fx + 1, ey + 1, 1, 1, '#ffffff');
      P(flip ? fx + 1 : fx - 1, ey - 2, 2, 1, hairLo);
      // нос
      P(flip ? hx + headH - 1 : hx, ey + 2, 1, 2, skinLo);
      P(flip ? hx + headH - 1 : hx, ey + 3, 1, 1, skinHi);
      // губы
      P(flip ? hx + headH - 2 : hx + 1, ey + 5, 2, 1, '#9a4a4a');
    }
  }

  // ---------- волосы ----------
  drawHair(P, look, hx, hy, headH, back, side, flip, hair, hairHi, hairLo);

  if (back) {
    // уши и шея видны сзади
    P(7, hy + 7, 1, 3, OUTLINE);
    P(7, hy + 7, 1, 2, skin);
    P(20, hy + 7, 1, 3, OUTLINE);
    P(20, hy + 7, 1, 2, skin);
    P(12, hy + headH - 1, 4, 2, OUTLINE);
    P(12, hy + headH - 1, 3, 1, skinLo);
  }

  // ---------- аксессуары ----------
  if (!back) {
    const ey = hy + 6;
    if (look.accessory === 1) {
      // очки
      if (!side) {
        x.strokeStyle = '#d8dee8';
        x.lineWidth = 1;
        x.strokeRect(flip ? hx + headH - 6 : hx + 1.5, ey - 0.5, 4, 4);
        x.strokeRect(flip ? hx + 2 : hx + headH - 5.5, ey - 0.5, 4, 4);
        P(hx + 5, ey + 1, 2, 1, '#d8dee8');
      } else {
        x.strokeStyle = '#d8dee8';
        x.strokeRect(flip ? hx + headH - 5 : hx + 1.5, ey - 0.5, 4, 4);
      }
    }
    if (look.accessory === 2) {
      // маска на нижнюю часть лица
      P(hx + 1, ey + 3, headH - 2, 4, '#1a1a22');
      P(hx + 1, ey + 3, headH - 2, 1, '#2e2e3a');
      P(hx + 3, ey + 5, 1, 1, '#8a8a96');
      P(hx + headH - 4, ey + 5, 1, 1, '#8a8a96');
      P(hx + 2, ey + 4, headH - 4, 1, '#3a3a48');
    }
    if (look.accessory === 3) {
      P(flip ? hx + headH : hx - 1, ey + 3, 1, 2, '#ffd24a');
      P(flip ? hx + headH : hx - 1, ey + 4, 1, 1, '#fff0b0');
    }
    if (look.accessory === 4) {
      // шарф
      P(bx + 1, torsoTop - 1 + bob, shoulderW - 2, 3, '#b8364a');
      P(bx + 1, torsoTop - 1 + bob, shoulderW - 2, 1, '#d95a6a');
      P(bx + shoulderW - 5, torsoTop + 2 + bob, 3, 5, '#b8364a');
      P(bx + shoulderW - 4, torsoTop + 3 + bob, 1, 3, '#d95a6a');
    }
    if (look.accessory === 5) {
      // наушники
      P(hx + 1, hy + 1, headH - 2, 1, '#2a2e38');
      P(hx, hy + 2, 2, 1, '#2a2e38');
      P(hx + headH - 2, hy + 2, 2, 1, '#2a2e38');
      P(hx - 1, hy + 4, 2, 4, '#3a3f4a');
      P(hx - 1, hy + 5, 1, 2, '#5a6070');
      P(hx + headH - 1, hy + 4, 2, 4, '#3a3f4a');
      P(hx + headH, hy + 5, 1, 2, '#5a6070');
    }
  } else {
    // назад: шарф/наушники видны сзади
    if (look.accessory === 5) {
      P(hx + 1, hy + 1, headH - 2, 1, '#2a2e38');
      P(hx - 1, hy + 4, 2, 4, '#3a3f4a');
      P(hx + headH - 1, hy + 4, 2, 4, '#3a3f4a');
    }
    if (look.accessory === 4) {
      P(bx + 1, torsoTop - 1 + bob, shoulderW - 2, 3, '#b8364a');
    }
  }

  cached = cv;
  cache.set(key, cached);
  return cached;
}

type Px = (x0: number, y0: number, w: number, h: number, c: string) => void;

/** Волосы: 8 стилей, фронт/профиль/зад. */
function drawHair(
  P: Px,
  look: Look,
  hx: number,
  hy: number,
  headH: number,
  back: boolean,
  side: boolean,
  flip: boolean,
  hair: string,
  hairHi: string,
  hairLo: string,
): void {
  const style = look.hair;
  const capTop = hy - 2;

  if (back) {
    // затылок полностью закрыт волосами (скруглённые углы + объём)
    P(hx + 2, capTop, headH - 4, 1, OUTLINE);
    P(hx + 1, capTop + 1, headH - 2, 1, OUTLINE);
    P(hx, capTop + 2, headH, headH - 2, OUTLINE);
    P(hx + 1, capTop + headH - 1, headH - 2, 1, OUTLINE);
    P(hx + 2, capTop + headH, headH - 4, 1, OUTLINE);
    P(hx + 2, capTop + 1, headH - 4, 1, hair);
    P(hx + 1, capTop + 2, headH - 2, headH - 2, hair);
    P(hx + 2, capTop + headH - 1, headH - 4, 1, hairLo);
    // объём и блики
    P(hx + 3, capTop + 2, headH - 6, 1, hairHi);
    P(hx + 2, capTop + 3, 2, 1, hairHi);
    P(hx + headH - 4, capTop + 3, 2, 2, hairLo);
    P(hx + 3, capTop + 6, headH - 6, 1, hairLo);
    P(hx + 2, capTop + 8, 2, 1, hairHi);
    P(hx + headH - 5, capTop + 8, 3, 1, hairHi);
    P(hx + 1, capTop + headH - 3, headH - 2, 2, hairLo);
    if (style === 3 || style === 5) {
      P(hx + 1, capTop + headH, headH - 2, 5, OUTLINE);
      P(hx + 2, capTop + headH, headH - 4, 4, hair);
      P(hx + 3, capTop + headH + 1, 2, 2, hairLo);
    }
    if (style === 4) {
      // хвост
      P(12, capTop - 3, 4, 4, OUTLINE);
      P(13, capTop - 2, 2, 3, hair);
      P(12, capTop + 1, 4, 9, OUTLINE);
      P(13, capTop + 1, 2, 8, hair);
      P(13, capTop + 2, 1, 4, hairHi);
    }
    if (style === 6) {
      // косички
      P(hx - 2, capTop + 6, 3, 9, OUTLINE);
      P(hx - 1, capTop + 7, 2, 8, hair);
      P(hx + headH - 1, capTop + 6, 3, 9, OUTLINE);
      P(hx + headH, capTop + 7, 2, 8, hair);
    }
    return;
  }

  // ---------- фронт/профиль ----------
  // верхняя кромка
  P(hx + 1, capTop, headH - 2, 2, OUTLINE);
  P(hx + 2, capTop, headH - 4, 1, hair);
  P(hx + 1, capTop + 1, headH - 2, 2, hair);
  P(hx + 2, capTop + 1, 3, 1, hairHi);
  P(hx + headH - 4, capTop + 1, 2, 1, hairHi);

  const styleDraw = (): void => {
    if (style === 0) {
      // короткая: ровная чёлка
      P(hx + 1, capTop + 2, headH - 2, 2, hair);
      for (let i = 0; i < 5; i++) P(hx + 1 + i * 2, capTop + 3 - (i % 2), 2, 2, hair);
      P(hx + 1, capTop + 4, 2, 2, hairLo);
      P(hx + headH - 3, capTop + 4, 2, 2, hairLo);
    } else if (style === 1) {
      // растрёпанная: рваные пряди
      P(hx + 1, capTop + 2, headH - 2, 2, hair);
      const spikes = [3, 5, 4, 6, 3, 5];
      for (let i = 0; i < 6; i++) P(hx + 1 + i * 2, capTop + 3, 2, spikes[i] - 3, hair);
      P(hx + 2, capTop + 5, 2, 2, hairLo);
      P(hx + headH - 5, capTop + 4, 2, 3, hairLo);
      P(hx + 4, capTop + 2, 3, 1, hairHi);
    } else if (style === 2) {
      // боб: объём по бокам
      P(hx + 1, capTop + 2, headH - 2, 3, hair);
      P(hx, capTop + 3, 2, 8, hair);
      P(hx + headH - 2, capTop + 3, 2, 8, hair);
      P(hx, capTop + 10, 2, 2, hairLo);
      P(hx + headH - 2, capTop + 10, 2, 2, hairLo);
      P(hx + 3, capTop + 2, 3, 2, hair);
      P(hx + 4, capTop + 2, 2, 1, hairHi);
      P(hx + 1, capTop + 5, 2, 3, hairLo);
    } else if (style === 3) {
      // хвост: гладкий верх + пряди у лица
      P(hx + 1, capTop + 2, headH - 2, 2, hair);
      P(hx + 1, capTop + 4, 2, 5, hair);
      P(hx + headH - 3, capTop + 4, 2, 5, hair);
      P(hx + 3, capTop + 2, 4, 1, hairHi);
      P(hx + 4, capTop + 3, 3, 1, hair);
      P(13, capTop - 1, 3, 2, hairLo);
    } else if (style === 4) {
      // ирокез
      P(hx + 1, capTop + 2, headH - 2, 2, hair);
      P(hx + 4, capTop - 3, 4, 4, hair);
      P(hx + 5, capTop - 3, 2, 1, hairHi);
      P(hx + 1, capTop + 3, 2, 2, hairLo);
      P(hx + headH - 3, capTop + 3, 2, 2, hairLo);
    } else if (style === 5) {
      // длинная: прямые пряди до плеч
      P(hx + 1, capTop + 2, headH - 2, 2, hair);
      P(hx + 1, capTop + 4, 2, 7, hair);
      P(hx + headH - 3, capTop + 4, 2, 7, hair);
      P(hx + 2, capTop + 4, 1, 5, hairHi);
      P(hx + headH - 4, capTop + 5, 1, 4, hairLo);
      P(hx + 4, capTop + 2, 4, 1, hairHi);
    } else if (style === 6) {
      // косички
      P(hx + 1, capTop + 2, headH - 2, 2, hair);
      P(hx + 2, capTop + 3, 3, 2, hair);
      P(hx + headH - 5, capTop + 3, 3, 2, hair);
      P(hx - 2, capTop + 5, 3, 8, OUTLINE);
      P(hx - 1, capTop + 6, 2, 7, hair);
      P(hx + headH - 1, capTop + 5, 3, 8, OUTLINE);
      P(hx + headH, capTop + 6, 2, 7, hair);
      P(hx - 1, capTop + 8, 1, 2, hairHi);
      P(hx + headH, capTop + 8, 1, 2, hairHi);
    } else {
      // пучок
      P(hx + 1, capTop + 2, headH - 2, 2, hair);
      P(hx + 2, capTop + 3, headH - 4, 2, hair);
      P(hx + 4, capTop - 3, 4, 4, OUTLINE);
      P(hx + 5, capTop - 2, 2, 3, hair);
      P(hx + 5, capTop - 2, 1, 1, hairHi);
      P(hx + 2, capTop + 4, 2, 1, hairLo);
    }
  };

  styleDraw();

  // боковые пряди у лица
  if (!side) {
    P(hx - 1, capTop + 4, 1, 5, OUTLINE);
    P(hx, capTop + 4, 1, 4, hair);
    P(hx + headH, capTop + 4, 1, 5, OUTLINE);
    P(hx + headH - 1, capTop + 4, 1, 4, hair);
  } else {
    // в профиль волосы уходят назад
    const backX = flip ? hx + headH - 2 : hx;
    P(backX, capTop + 3, 2, 8, hair);
    P(backX, capTop + 9, 2, 2, hairLo);
    P(flip ? hx + headH - 3 : hx + 1, capTop + 2, 2, 3, hair);
  }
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
