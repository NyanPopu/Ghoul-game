import { AudioEngine, Input } from './core';
import { UI } from './ui';
import type { Game } from './game';
import { drawWorld, type RenderView } from './render';
import { isGhoul } from './data';
import './style.css';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;
ctx.imageSmoothingEnabled = false;
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const input = new Input(canvas);
const audio = new AudioEngine();
(window as any).__bitghoul_input = input;
(window as any).__bitghoul_audio = audio;

const ui = new UI(document.getElementById('ui') as HTMLElement);
ui.showMainMenu();

const unlock = () => {
  audio.ensure();
  audio.applyVolumes();
};
window.addEventListener('pointerdown', unlock);
window.addEventListener('keydown', unlock);

function buildView(g: Game): RenderView {
  const s = g.state;
  return {
    map: g.map,
    camX: g.cam.x,
    camY: g.cam.y,
    player: s.player,
    moving: g.moving,
    walkT: g.walkT,
    dir: s.player.dir,
    attacking: g.attacking,
    attackAnim: g.attackAnim,
    kagune: s.ghoul,
    mask: s.equipment.mask && isGhoul(s),
    ghoulEyes: isGhoul(s) && (g.isNight || g.combatActive || g.attacking > 0),
    npcs: g.npcs,
    enemies: g.enemies,
    particles: g.particles,
    floats: g.floats,
    projectiles: g.projectiles,
    time: g.frame,
    night: g.nightFactor,
    rain: g.rain,
    lightning: g.lightning,
    shake: g.shake,
    indoor: g.isIndoor,
    mapName: g.map.name,
    shieldT: g.shieldT,
    speedBoostT: g.speedBoostT,
    invulnT: g.invulnT,
  };
}

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const g = ui.game;
  if (g) {
    if (g.dialogue) {
      if (input.hit('interact')) ui.dialogueAdvance();
    } else if (ui.panelOpen) {
      if (input.hit('menu') || input.hit('inventory') || input.hit('phone') || input.hit('journal') || input.hit('map')) ui.closePanel();
    }
    g.update(dt);
    ui.update(dt);
    drawWorld(ctx, buildView(g));
  } else {
    ctx.fillStyle = '#07080d';
    ctx.fillRect(0, 0, 960, 540);
  }
  input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
