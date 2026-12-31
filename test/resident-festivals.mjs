import assert from 'node:assert/strict';
import { getRel, makePerson, makeWorld, worldRng } from '../src/model.mjs';
import { festivalPanel, joinFestival, RESIDENT_FESTIVAL, tickResidentFestivals } from '../src/festivals.mjs';
import { deserializeWorld, serializeWorld } from '../src/save.mjs';
import { yearTick } from '../src/sim.mjs';

function setup(year = 1900) {
  const world = makeWorld(42);
  world.year = year;
  const rng = worldRng(world);
  const people = Array.from({ length: 8 }, (_, index) => {
    const person = makePerson(world,rng,{born:year-25,race:'human',region:'silvercoast',isPlayer:index===0});
    person.money = 200;
    person.needs.energy = 80;
    person.needs.mood = 50;
    return person;
  });
  const [hero, prisoner, dead, poor] = people;
  world.playerId = hero.id;
  prisoner.jailedUntil = year + 1;
  dead.died = year - 1;
  poor.money = 0;
  return { world, people, hero };
}

const { world, people, hero } = setup();
const nextId = world.nextId;
assert.deepEqual(tickResidentFestivals(world, people), ['Местный праздник · Неделя маяков']);
const event = world.history.find(item => item.type === RESIDENT_FESTIVAL);
assert.match(event.title, /Неделя маяков/);
assert(event.people.length >= 2 && event.people.length <= 4);
assert.equal(new Set(event.people).size, event.people.length);
assert(event.people.every(id => people.slice(4).some(person => person.id === id)));
assert.equal(world.nextId, nextId);
assert.equal(world.year, 1900);
assert.equal(hero.money, 200);
assert.equal(hero.needs.energy, 80);
for (const id of event.people) {
  const person = world.people.get(id);
  assert.equal(person.money, 150);
  assert.equal(person.needs.energy, 74);
  assert.equal(person.needs.mood, 57);
  assert.match(person.bio.at(-1).text, /Неделя маяков/);
}
const [first, second] = event.people.map(id => world.people.get(id));
assert.equal(getRel(first, second.id).type, 'acquaintance');
assert(getRel(second, first.id).met);
assert.equal(getRel(hero,first.id), null);
assert.match(festivalPanel(world,hero,value=>value), /Как праздновали жители/);
const restored = deserializeWorld(serializeWorld(world));
assert.deepEqual(tickResidentFestivals(restored,[...restored.people.values()]), []);
assert.deepEqual(restored.history.find(item => item.type === RESIDENT_FESTIVAL), event);
assert.match(joinFestival(restored,restored.people.get(hero.id)), /Неделя маяков/);

const war = setup();
[...war.world.factions.values()].find(faction=>faction.key==='tide').atWarWith = [999];
assert.deepEqual(tickResidentFestivals(war.world,war.people), []);
assert(war.people.slice(4).every(person=>person.money===200));

const historical = setup(1899);
tickResidentFestivals(historical.world, historical.people);
assert.match(historical.world.history.find(item=>item.type===RESIDENT_FESTIVAL).title,/Фонари прилива/);
// Living expenses are paid before the festival in the annual simulation.
for (const person of historical.people.slice(4)) person.money = 10000;
yearTick(historical.world);
assert(historical.world.history.some(item=>item.type===RESIDENT_FESTIVAL&&item.year===1900&&item.title.includes('Неделя маяков')));
console.log('Праздники NPC: календарь, участники, знакомство, расходы, война и сохранение OK');

import {historyText} from '../src/journal.mjs';
{
  const snapshot=structuredClone(event);
  assert.equal(historyText(event,world),event.text);
  const old=first.name;
  first.name='Новая фамильная запись';
  const redacted=historyText(event,world);
  assert(!redacted.includes(old)&&!redacted.includes(first.name));
  assert.deepEqual(event,snapshot);
  first.name=old;
}
