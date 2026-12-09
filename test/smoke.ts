import { buildWorld, BUILDINGS, INTERIOR_SIZES } from '../src/world';
import { createInitialState } from '../src/game';
import { NPCS, ITEMS, JOBS, QUESTS, SHOPS } from '../src/data';
import { npcDialogue, storyDialogue } from '../src/dialogues';
import type { GameState } from '../src/types';

let errors = 0;
function check(cond: boolean, msg: string) {
  if (!cond) {
    errors++;
    console.log('FAIL:', msg);
  }
}

const world = buildWorld(12345);
console.log('maps:', Object.keys(world.maps).length, 'buildings:', BUILDINGS.length);
check(Object.keys(world.maps).length > 20, 'enough maps');

const city = world.maps.city;
check(city.w === 220 && city.h === 160, 'city size');

// doors
for (const [id, m] of Object.entries(world.maps)) {
  for (const d of m.doors) {
    const target = world.maps[d.to];
    check(!!target, `door ${id} -> ${d.to} exists`);
    if (!target) continue;
    check(d.tx >= 0 && d.tx < target.w && d.ty >= 0 && d.ty < target.h, `door target in bounds ${id}->${d.to} ${d.tx},${d.ty}`);
    check(target.solid[d.ty * target.w + d.tx] === 0, `door target walkable ${id}->${d.to} ${d.tx},${d.ty}`);
  }
}

// city door tiles reachable (tile below walkable)
for (const d of city.doors) {
  if (d.y + 1 < city.h) {
    check(city.solid[(d.y + 1) * city.w + d.x] === 0, `tile below door walkable at ${d.x},${d.y}`);
  }
}

// buildings
for (const b of BUILDINGS) {
  if (b.interior) check(!!world.maps[b.interior], `interior ${b.interior} built for ${b.id}`);
}

// npc schedules
for (const [id, n] of Object.entries(NPCS)) {
  check(n.schedule.length > 0, `npc ${id} schedule`);
  for (const s of n.schedule) {
    check(!!world.maps[s.map], `npc ${id} map ${s.map}`);
    const m = world.maps[s.map];
    if (m) {
      check(s.x >= 0 && s.x < m.w && s.y >= 0 && s.y < m.h, `npc ${id} pos in bounds`);
    }
  }
}

// dialogues
const st = createInitialState('Кайто', 'Мори', 19, {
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
const states: GameState[] = [st];
// alternate states for conditions
const st2 = JSON.parse(JSON.stringify(st)) as GameState;
st2.relations.yuki.met = true;
st2.relations.ren.met = true;
st2.relations.hideo.met = true;
st2.relations.kaede.met = true;
st2.relations.mira.met = true;
st2.relations.sora.met = true;
st2.relations.kaito.met = true;
st2.relations.rei.met = true;
st2.relations.aoi.met = true;
st2.relations.daichi.met = true;
st2.relations.nana.met = true;
st2.relations.gorou.met = true;
st2.flags.sawAlley = true;
st2.flags.ghoulPath = true;
st2.quests.q_shadows = { status: 'active', stage: 1 };
st2.quests.q_truth = { status: 'active', stage: 1 };
states.push(st2);

const statKeys = ['strength', 'intellect', 'charisma', 'observation', 'combat', 'ghoulPower', 'repHuman', 'repGhoul', 'repCCG', 'stress'];
for (const state of states) {
  for (const id of Object.keys(NPCS)) {
    const d = npcDialogue(id, state);
    check(!!d && d.length > 0, `dialogue for ${id}`);
    if (!d) continue;
    for (const node of d) {
      check(typeof node.text === 'string' && node.text.length > 0, `node text ${id}/${node.id}`);
      if (node.next) check(d.some((n) => n.id === node.next), `next exists ${id}/${node.id}->${node.next}`);
      if (node.choices) {
        for (const c of node.choices) {
          if (c.next) check(d.some((n) => n.id === c.next), `choice next exists ${id}/${node.id}->${c.next}`);
          for (const e of c.effects || []) {
            if (e.kind === 'item') check(!!ITEMS[e.id], `item exists ${e.id}`);
            if (e.kind === 'stat') check(statKeys.includes(e.key), `stat key ${e.key}`);
            if (e.kind === 'quest') check(!!QUESTS[e.id], `quest exists ${e.id}`);
            if (e.kind === 'openShop') check(!!SHOPS[e.shop], `shop exists ${e.shop}`);
            if (e.kind === 'openWork') check(!!JOBS[e.job], `job exists ${e.job}`);
          }
        }
      }
    }
  }
}

// story dialogues
for (const id of ['ev_alley', 'ev_warehouse', 'ev_truth', 'ev_boss_intro', 'ev_raid', 'ev_finale', 'ev_secret']) {
  const d = storyDialogue(id, st);
  check(!!d && d.length > 0, `story ${id}`);
  if (!d) continue;
  for (const node of d) {
    if (node.next) check(d.some((n) => n.id === node.next), `story next ${id}/${node.id}->${node.next}`);
    for (const c of node.choices || []) {
      if (c.next) check(d.some((n) => n.id === c.next), `story choice next ${id}/${node.id}->${c.next}`);
    }
  }
}

// interior sizes
for (const [k, [w, h]] of Object.entries(INTERIOR_SIZES)) {
  const m = world.maps[k];
  if (!m) continue;
  check(m.w === w && m.h === h, `interior size ${k}`);
}

// ensure every building door has an interior door back to city
for (const b of BUILDINGS) {
  if (!b.interior) continue;
  const m = world.maps[b.interior];
  const back = m.doors.find((d) => d.to === 'city');
  check(!!back, `interior ${b.interior} has exit`);
}

console.log(errors === 0 ? 'ALL OK' : `${errors} errors`);
process.exit(errors ? 1 : 0);
