// Headless: длинный прогон мира без UI
import { mulberry32 } from '../src/core';
import { newWorld } from '../src/model';
import { prehistory, yearTick, populationOf, alivePeople } from '../src/sim';
import { createPlayer, playerYear, continueAsHeir, heirsOf, availableActions } from '../src/player';

const t0 = Date.now();
const w = newWorld(12345, 'Тестовый мир');
console.log('мир создан за', Date.now() - t0, 'мс; людей', w.people.size);
prehistory(w, 900, mulberry32(777));
console.log('предыстория 900 лет:', Date.now() - t0, 'мс; год', w.year, 'население', populationOf(w), 'история', w.history.length, 'легенды', w.legends.length, 'семьи', w.families.size, 'орг', w.orgs.size, 'артефакты', w.artifacts.size);

const p = createPlayer(w, mulberry32(99), { name: 'Тест', surname: 'Игроков', gender: 'm', species: 'human', origin: 'middle', settlement: 'karasu' });
console.log('игрок id', p.id, 'возраст', w.year - p.born, 'деньги', p.money);

let years = 0;
const used = new Set<string>();
while (p.alive && years < 120) {
  // два случайных действия в год, как сделал бы игрок
  const rngA = mulberry32(w.year * 7 + 3);
  for (let k = 0; k < 2; k++) {
    const acts = availableActions(w, p);
    if (acts.length) {
      const a = acts[Math.floor(rngA.next() * acts.length)];
      used.add(a.id);
      a.run(w, rngA, p);
    }
  }
  yearTick(w, mulberry32(w.year));
  playerYear(w, mulberry32(w.year + 1));
  years++;
  if (years % 20 === 0) console.log(`год ${w.year}: возраст ${w.year - p.born}, здоровье ${Math.round(p.stats.health)}, денег ${p.money}, связей ${p.rels.length}, детей ${p.children.length}`);
}
console.log('прожито лет:', years, 'жив:', p.alive, 'причина:', p.causeOfDeath);
const heirs = heirsOf(w, p);
console.log('наследников:', heirs.length);
if (heirs.length) {
  const h = continueAsHeir(w, mulberry32(5));
  console.log('наследник:', h?.name, 'игрок id', w.playerId);
}
console.log('использовано действий:', used.size, 'из 29');
console.log('история:', w.history.length, 'легенд:', w.legends.length, 'войн:', w.wars.length);
console.log('SIM ALL OK');
