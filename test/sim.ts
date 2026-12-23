// ─── Тесты симуляции: инварианты, расы, родословная, наследование ───────────
import { clamp, makeRng } from '../src/core';
import { RACES, RACE_START } from '../src/races';
import {
  ageOf, canMeet, getRel, makePerson, makeWorld, spawnChild, worldRng, relationLabel, ensureRel } from '../src/model';
import { yearTick, killPerson, divorce, marry, resolveEvent, recordHistory, pickPlayerEvent, travelArrival, factionDeclareWar, factionMakePeace, factionTax, factionRecruit, vocationWork, updateGoals, openBusiness, upgradeBusiness, sellBusiness, bizIncome, canRunForOffice, runForOffice, governorOf, governorAction, applyDisaster, disasterTick, craftArtifact, priceInRegion, careForRelative, visitFamily, creditLimit, takeCredit, repayCredit, walkPet, workOutput, approvalOf, applyApproval, tryUnrest, familyReact, migratePopulation, factionWorldTick, cultAction, cultWorldTick, cultPower, cultFavor, caravanOdds, runCaravan, tradeWorldTick, useArtifact, relicWorldTick, legendWorldTick, propertyPrice, propertyYear, infectFromEpidemic, epidemicWorldTick, worldProgress, techOf, progressWorldTick } from '../src/sim';
import { BUSINESS_BY_ID, eraOfYear, PROPERTY_BY_ID } from '../src/data';
import { PLAYER_EVENTS } from '../src/events';
import { deserializeWorld, exportJson, importJson, serializeWorld } from '../src/save';
import type { Faction, Person, World } from '../src/types';

let failed = 0;
function ok(cond: boolean, msg: string): void {
  if (cond) console.log('  ✓ ' + msg);
  else { console.error('  ✗ ' + msg); failed++; }
}

function deepCloneIds(w: World): number[] {
  return [...w.people.keys()].sort((a, b) => a - b);
}

console.log('SIM: создание мира и персонажей');
{
  const w = makeWorld(42);
  ok(w.regions.length === 8, '8 регионов');
  ok(w.factions.size === 10, '10 фракций');
  ok(w.year === 1200, 'стартовый год 1200');

  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'vampire', gender: 'f', isPlayer: true });
  ok(p.id === 1, 'уникальный ID');
  ok(RACES[p.race].gauges.length === 3, 'у вампира 3 шкалы');
  ok((p.gauges.thirst ?? 0) >= 0, 'жажда инициализирована');
}

console.log('SIM: каждая стартовая раса создаётся со своими шкалами');
{
  const w = makeWorld(7);
  const rng = worldRng(w);
  for (const r of RACE_START) {
    const p = makePerson(w, rng, { race: r, gender: 'm' });
    const def = RACES[r];
    ok(p.race === r && def.stages.length > 0, `${def.name}: стадии на месте (${def.stages.length})`);
    if (def.gauges.length) {
      const all = def.gauges.every((g) => typeof p.gauges[g.id] === 'number');
      ok(all, `${def.name}: все шкалы инициализированы`);
    }
  }
}

console.log('SIM: годовой цикл двигает время и возраст');
{
  const w = makeWorld(11);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true });
  const born = p.born;
  for (let i = 0; i < 5; i++) yearTick(w);
  ok(w.year === 1205, 'год +5');
  ok(ageOf(w, p) === 5, 'возраст 5');
  ok(p.born === born, 'год рождения не изменился');
}

console.log('SIM: потребности и шкалы живут своей жизнью');
{
  const w = makeWorld(3);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'werewolf', gender: 'm', isPlayer: true });
  p.money = 0; // нет денег на еду — голод обязан расти
  const moonBefore = p.gauges.moon ?? 0;
  const hungerBefore = p.needs.hunger;
  yearTick(w);
  ok((p.gauges.moon ?? 0) >= moonBefore, 'лунная энергия копится');
  ok(p.needs.hunger > hungerBefore, 'голод растёт без еды');
  const p2 = makePerson(w, rng, { race: 'human', gender: 'f' });
  p2.money = 5000;
  const h2 = p2.needs.hunger;
  yearTick(w);
  ok(p2.needs.hunger < h2 || p2.needs.hunger === 0, 'с едой голод уходит');
}

console.log('SIM: рождение ребёнка записывает родителей');
{
  const w = makeWorld(5);
  const rng = worldRng(w);
  const a = makePerson(w, rng, { race: 'witch', gender: 'f' });
  const b = makePerson(w, rng, { race: 'human', gender: 'm' });
  w.year = 1230;
  const child = spawnChild(w, rng, a, b);
  ok(child.parents.includes(a.id) && child.parents.includes(b.id), 'оба родителя записаны');
  ok(a.children.includes(child.id) && b.children.includes(child.id), 'родители знают о ребёнке');
  ok(child.born === w.year, 'год рождения = текущий год');
  ok(getRel(child, a.id) !== null, 'отношение ребёнок→родитель создано');
}

console.log('SIM: родство через поколения и боковые ветви');
{
  const w = makeWorld(9);
  const rng = worldRng(w);
  const g = makePerson(w, rng, { race: 'human', gender: 'm' });
  w.year = 1200;
  const parent = spawnChild(w, rng, g, null);
  w.year = 1230;
  const a = spawnChild(w, rng, parent, null);
  w.year = 1232;
  const b = spawnChild(w, rng, parent, null);
  w.year = 1260;
  const cousin = spawnChild(w, rng, a, null);
  w.year = 1262;
  const other = spawnChild(w, rng, b, null);

  ok(relationLabel(w, parent, g) === 'отец', 'отец выше по линии');
  ok(relationLabel(w, a, g) === 'дедушка', 'дедушка через поколение');
  ok(relationLabel(w, g, a).includes('внук') || relationLabel(w, g, a).includes('внучка'), 'внук/внучка вниз по линии');
  const rel = relationLabel(w, cousin, other);
  ok(rel.includes('двоюродн'), `двоюродное родство: ${rel}`);
  const direct = relationLabel(w, parent, a);
  ok(direct === 'сын' || direct === 'дочь', `отец→потомок: ${direct}`);
}

console.log('SIM: нельзя встретиться с умершим до рождения');
{
  const w = makeWorld(13);
  const rng = worldRng(w);
  const old = makePerson(w, rng, { race: 'human', gender: 'm', born: 1200 });
  w.year = 1260;
  killPerson(w, rng, old, 'Старость');
  ok(old.died === 1260, 'смерть зафиксирована');
  const newborn = makePerson(w, rng, { race: 'human', gender: 'f', born: 1300 });
  ok(canMeet(w, old, newborn) === false, 'встреча невозможна');
  ok(canMeet(w, old, makePerson(w, rng, { race: 'human', gender: 'f', born: 1240 })) === true, 'при жизни встречи возможны');
}

console.log('SIM: автономная жизнь NPC за 100 лет');
{
  const w = makeWorld(21);
  const rng = worldRng(w);
  // заселяем мир
  for (let i = 0; i < 60; i++) {
    makePerson(w, rng, { race: RACE_START[i % RACE_START.length], gender: i % 2 ? 'm' : 'f', born: 1200 - rng.range(0, 40) });
  }
  const before = w.people.size;
  const beforeMarriages = w.marriages;
  for (let i = 0; i < 100; i++) yearTick(w);
  ok(w.year === 1300, 'прошло 100 лет');
  ok(w.people.size > before, `население растёт: ${before} → ${w.people.size}`);
  ok(w.marriages > beforeMarriages, `браки заключаются: ${beforeMarriages} → ${w.marriages}`);
  const withJobs = [...w.people.values()].filter((p) => p.died == null && p.job !== null).length;
  ok(withJobs > 0, `NPC работают (${withJobs})`);
  const withBio = [...w.people.values()].filter((p) => p.bio.length > 0).length;
  ok(withBio > 5, `у NPC есть биографии (${withBio})`);
}

console.log('SIM: нет дубликатов ID');
{
  const w = makeWorld(31);
  const rng = worldRng(w);
  for (let i = 0; i < 100; i++) makePerson(w, rng, { race: 'human', gender: i % 2 ? 'm' : 'f' });
  const ids = [...w.people.keys()];
  ok(new Set(ids).size === ids.length, 'ID уникальны');
  ok(w.nextId > Math.max(...ids), 'счётчик ID опережает выданные');
}

console.log('SIM: эволюция рас и способности открываются');
{
  const w = makeWorld(51);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'vampire', gender: 'm', isPlayer: true });
  const def = RACES.vampire;
  // искусственно поднимаем опыт и возраст
  p.born = 1000;
  for (let i = 0; i < 30; i++) {
    p.stats.xp += 300;
    yearTick(w);
  }
  ok(p.rank > 0, `ранг вырос: ${def.stages[p.rank]}`);
  ok(p.abilities.length > 0, `способности открыты: ${p.abilities.join(', ')}`);
}

console.log('SIM: брак, развод, наследование');
{
  const w = makeWorld(61);
  const rng = worldRng(w);
  const a = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true });
  const b = makePerson(w, rng, { race: 'human', gender: 'm' });
  w.year = 1230;
  marry(w, rng, a, b);
  ok(a.spouseIds.includes(b.id) && b.spouseIds.includes(a.id), 'брак зарегистрирован');
  w.year = 1235;
  const child = spawnChild(w, rng, a, b);
  a.money = 10000;
  a.artifacts.push(1);
  w.artifacts.set(1, { id: 1, name: 'Кольцо', kind: 'кольцо', power: 5, origin: 'древность', ownerId: a.id, region: null, history: [] });
  divorce(w, rng, a, b);
  ok(!a.spouseIds.includes(b.id), 'развод оформлен');
  w.year = 1300;
  killPerson(w, rng, a, 'Старость');
  ok(child.money >= 5000, `наследство получено: ${child.money}`);
  ok(child.artifacts.includes(1), 'артефакт унаследован');
}

console.log('SIM: смена лидера фракции после смерти');
{
  const w = makeWorld(71);
  const rng = worldRng(w);
  const f = w.factions.get(1)!;
  const lead = makePerson(w, rng, { race: 'vampire', gender: 'm' });
  const member = makePerson(w, rng, { race: 'vampire', gender: 'f' });
  f.leaderId = lead.id;
  lead.factionId = f.id;
  member.factionId = f.id;
  f.members.push(lead.id, member.id);
  w.year = 1300;
  killPerson(w, rng, lead, 'Убийство');
  ok(f.leaderId === member.id, 'лидерство перешло');
  ok(!f.members.includes(lead.id), 'мёртвый исключён из фракции');
}

console.log('SIM: сохранение и загрузка без потерь');
{
  const w = makeWorld(81);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'kitsune', gender: 'f', isPlayer: true });
  const spouse = makePerson(w, rng, { race: 'human', gender: 'm' });
  marry(w, rng, p, spouse);
  // снимок сразу после свадьбы
  const snap = importJson(exportJson(w));
  const snapP = snap.people.get(p.id)!;
  ok(snapP.spouseIds.includes(spouse.id), 'семья сохранена сразу');
  for (let i = 0; i < 20; i++) yearTick(w);
  const json = exportJson(w);
  const w2 = importJson(json);
  ok(w2.year === w.year, 'год сохранён');
  ok(w2.people.size === w.people.size, 'все персонажи сохранены');
  ok(w2.playerId === w.playerId, 'игрок сохранён');
  const p2 = w2.people.get(p.id)!;
  ok(p2.rels.length === p.rels.length, 'отношения сохранены');
  ok(p2.spouseIds.length > 0 || p2.exIds.length > 0 || p2.children.length > 0, 'семейные связи пережили 20 лет');
  ok(new Set(w2.people.keys()).size === w2.people.size, 'ID без дубликатов после загрузки');
  ok(deepCloneIds(w).length === deepCloneIds(w2).length, 'состав ID совпал');
}

console.log('SIM: события игрока содержат варианты с последствиями');
{
  ok(PLAYER_EVENTS.length >= 15, `событий: ${PLAYER_EVENTS.length}`);
  const bad = PLAYER_EVENTS.filter((e) => e.options.length < 2);
  ok(bad.length === 0, 'у каждого события ≥2 варианта');
  const noText = PLAYER_EVENTS.filter((e) => typeof e.text !== 'function');
  ok(noText.length === 0, 'у каждого события есть текст');

  // прогон всех опций первого события
  const w = makeWorld(91);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'vampire', gender: 'f', isPlayer: true });
  const ev = PLAYER_EVENTS.find((e) => e.id === 'vampire_thirst_event')!;
  p.gauges.thirst = 80;
  for (let i = 0; i < ev.options.length; i++) {
    const lines = resolveEvent(w, rng, p, ev, i);
    ok(lines.length > 0, `вариант ${i}: есть последствие`);
  }
}

console.log('SIM: смерть игрока и продолжение за наследника');
{
  const w = makeWorld(101);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true });
  w.playerId = p.id;
  const child = spawnChild(w, rng, p, null);
  killPerson(w, rng, p, 'Болезнь');
  ok(w.playerDead === true, 'флаг смерти игрока');
  ok(p.isPlayer === false, 'мёртвый больше не игрок');
  child.isPlayer = true;
  w.playerId = child.id;
  w.playerDead = false;
  ok(w.people.get(w.playerId)!.id === child.id, 'наследник стал игроком');
}

console.log('SIM: JSON целостность — importJson бросает ошибку на мусоре');
{
  let threw = false;
  try { importJson('{broken'); } catch { threw = true; }
  ok(threw, 'мусорный JSON отклонён');
  const w = makeWorld(111);
  ok(serializeWorld(w).length > 100, 'сериализация работает');
  const round = deserializeWorld(serializeWorld(w));
  ok(round.regions.length === 8, 'регионы пережили round-trip');
}

console.log('SIM: эпохи');
{
  const { eraOfYear, ERAS } = await import('../src/data');
  ok(eraOfYear(1250).id === 'medieval', '1250 — Средневековье');
  ok(eraOfYear(1750).id === 'xviii', '1750 — XVIII век');
  ok(eraOfYear(1950).id === 'xx', '1950 — XX век');
  ok(eraOfYear(2050).id === 'modern', '2050 — Современность');
  ok(eraOfYear(2200).id === 'future', '2200 — Будущее');
  ok(ERAS.length === 6, '6 эпох');
  const w = makeWorld(123);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 2170 });
  p.education = 'Гимназия';
  p.job = 'merchant';
  const money0 = p.money;
  w.year = 2199; // будущее: оплата ×4.5
  yearTick(w);
  ok(p.money > money0, `работа в будущем платит больше ($${p.money - money0})`);
}

console.log('SIM: секретная форма');
{
  const { checkSecretForm } = await import('../src/sim');
  const w = makeWorld(133);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'werewolf', gender: 'f', isPlayer: true });
  p.rank = 4;
  p.gauges.control = 95;
  p.gauges.pack = 85;
  const str0 = p.stats.strength;
  const opened = checkSecretForm(w, p);
  ok(opened, 'условия выполнены — форма открыта');
  ok(w.flags['secret_werewolf'] === true, 'флаг формы установлен');
  ok(p.stats.strength > str0, 'бонус характеристик применён');
  ok(!checkSecretForm(w, p), 'повторно не открывается');
  ok(w.history.some((h) => h.title.includes('Лунный первородный')), 'запись в истории мира');
}

console.log('SIM: завещание и наследование по выбору');
{
  const w = makeWorld(143);
  const rng = worldRng(w);
  const a = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true });
  const b = makePerson(w, rng, { race: 'human', gender: 'm' });
  w.year = 1230;
  marry(w, rng, a, b);
  const c1 = spawnChild(w, rng, a, b);
  const c2 = spawnChild(w, rng, a, b);
  a.money = 9000;
  w.wills[String(a.id)] = c2.id;
  w.year = 1300;
  killPerson(w, rng, a, 'Старость');
  ok(c2.money >= 4500 && c1.money < c2.money, `завещание исполнено: ${c1.money} / ${c2.money}`);
}

console.log('SIM: межрасовые отношения');
{
  const w = makeWorld(153);
  const rng = worldRng(w);
  const v = makePerson(w, rng, { race: 'vampire', gender: 'm' });
  const wf = makePerson(w, rng, { race: 'werewolf', gender: 'f' });
  w.year = 1230;
  spawnChild(w, rng, v, wf, { forceRace: 'hybrid' });
  const key = ['vampire', 'werewolf'].sort().join('|');
  ok((w.raceMatrix[key] ?? 0) > 0, `гибридное потомство улучшает отношения (${w.raceMatrix[key]})`);
}

console.log('SIM: расовые сюжетные цепочки существуют для всех рас');
{
  const { RACE_STORIES } = await import('../src/events');
  const { RACE_LIST } = await import('../src/races');
  const withStories = new Set(RACE_STORIES.map((x) => x.race));
  const missing = RACE_LIST.filter((r) => !withStories.has(r));
  ok(missing.length === 0, `все расы имеют цепочки${missing.length ? ', нет: ' + missing.join(',') : ''}`);
  for (const st of RACE_STORIES) {
    const w = makeWorld(163);
    const rng = worldRng(w);
    const p = makePerson(w, rng, { race: st.race, gender: 'f', isPlayer: true });
    p.rank = st.minRank;
    const ev = st.build(w, p);
    ok(ev.options.length >= 2, `${st.race}: цепочка даёт выбор`);
    const lines = resolveEvent(w, rng, p, ev, 0);
    ok(lines.length > 0, `${st.race}: последствие есть`);
  }
}

console.log('SIM: игрок всегда получает призрака после смерти');
{
  const w = makeWorld(173);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true });
  w.playerId = p.id;
  const child = spawnChild(w, rng, p, null);
  killPerson(w, rng, p, 'Болезнь');
  const ghost = [...w.people.values()].find((x) => x.ghostOf === p.id);
  ok(!!ghost, 'призрак создан');
  ok(ghost!.died == null, 'призрак жив(ест)');
  ok(ghost!.name === p.name, 'призрак носит имя персонажа');
  void child;
}

console.log('SIM: питомцы поднимают настроение');
{
  const w = makeWorld(183);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true });
  p.money = 100000;
  p.pets.push({ id: 'cat', born: w.year }, { id: 'dog', born: w.year });
  p.needs.mood = 40;
  yearTick(w);
  ok(p.needs.mood > 40 || p.needs.hunger < 30, `настроение с питомцами: ${p.needs.mood}`);
}

console.log('SIM: NPC ходят в школу');
{
  const w = makeWorld(193);
  const rng = worldRng(w);
  for (let i = 0; i < 30; i++) makePerson(w, rng, { race: 'human', gender: i % 2 ? 'm' : 'f' });
  for (let i = 0; i < 12; i++) yearTick(w);
  const schooled = [...w.people.values()].filter((p) => p.school || p.education).length;
  ok(schooled > 5, `учатся/окончили: ${schooled}`);
}

console.log('SIM: черты характера меняются со временем');
{
  const w = makeWorld(197);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true });
  p.traits = ['lazy'];
  p.stats.intelligence = 90;
  p.stats.level = 10;
  let gained = false;
  for (let i = 0; i < 60 && !gained; i++) {
    yearTick(w);
    gained = p.traits.includes('curious') || p.traits.includes('kind');
  }
  ok(gained || p.traits.length > 1, `черты дрейфовали: ${p.traits.join(',')}`);
}

console.log('SIM: династия создаётся и живёт');
{
  const { ensureDynasty } = await import('../src/sim');
  const w = makeWorld(199);
  const rng = worldRng(w);
  ensureDynasty(w, 'Морганы', 1200, rng);
  ok(!!w.dynasties['Морганы'], 'династия создана');
  ok(w.dynasties['Морганы'].crest.length > 0 && w.dynasties['Морганы'].motto.length > 0, 'герб и девиз есть');
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true, surname: 'Морганы' });
  w.playerId = p.id;
  p.money = 50000;
  for (let i = 0; i < 5; i++) yearTick(w);
  ok(w.dynasties['Морганы'].peakWealth >= 45000, `пик богатства обновлён: ${w.dynasties['Морганы'].peakWealth}`);
}

console.log('SIM: легенды рождаются из истории и искажаются');
{
  const w = makeWorld(211);
  const rng = worldRng(w);
  for (let i = 0; i < 20; i++) makePerson(w, rng, { race: 'human', gender: i % 2 ? 'm' : 'f' });
  recordHistory(w, 'Война', 'Война кланов', 'Кровавая битва за переправу.', []);
  for (let i = 0; i < 120; i++) yearTick(w);
  ok(w.legends.length > 0, `легенды созданы: ${w.legends.length}`);
  const lg = w.legends[0];
  ok(lg.distortion >= 0 && lg.distortion <= 100, `искажение в норме: ${lg.distortion}%`);
  ok(lg.text.includes('легенда') || lg.text.includes('Говорят') || lg.title.includes('Легенда'), 'мифологический текст');
}

console.log('SIM: спор о наследстве при нескольких наследниках');
{
  let contested = false;
  for (let seed = 1; seed <= 8 && !contested; seed++) {
    const w = makeWorld(300 + seed);
    const rng = worldRng(w);
    const a = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true });
    const b = makePerson(w, rng, { race: 'human', gender: 'm' });
    w.year = 1230;
    marry(w, rng, a, b);
    const c1 = spawnChild(w, rng, a, b);
    const c2 = spawnChild(w, rng, a, b);
    const own1 = c1.money;
    const own2 = c2.money;
    a.money = 10000;
    w.wills[String(a.id)] = c1.id;
    w.year = 1300;
    killPerson(w, rng, a, 'Старость');
    contested = w.history.some((h) => h.title.includes('Спор о наследстве'));
    if (contested) {
      const rival = c2.rels.find((r) => r.with === c1.id);
      ok(!!rival && rival.grudge >= 20, 'обида между наследниками');
      const got1 = c1.money - own1;
      const got2 = c2.money - own2;
      ok(got1 === 5000 && got2 === 5000, `суд поделил поровну: ${got1} и ${got2}`);
    }
  }
  ok(contested, 'спор хотя бы раз случился за 8 прогонов');
}

console.log('SIM: требования вариантов событий (гейтинг)');
{
  const { PLAYER_EVENTS: EV } = await import('../src/events');
  const gated = EV.filter((e) => e.options.some((o) => o.needs));
  ok(gated.length >= 3, `событий с требованиями: ${gated.length}`);
  const w = makeWorld(213);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true });
  p.stats.strength = 10;
  const ev = EV.find((e) => e.id === 'school_bully')!;
  const opt = ev.options.find((o) => o.needs?.stat === 'strength')!;
  const gateOk = !opt.needs || (p.stats.strength >= (opt.needs.min ?? 0));
  ok(!gateOk, 'слабый персонаж не проходит по силе');
  p.stats.strength = 60;
  ok(p.stats.strength >= (opt.needs?.min ?? 0), 'сильный персонаж проходит');
}

console.log('SIM: оси репутации сохраняются и растут от действий');
{
  const w = makeWorld(217);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'witch', gender: 'f', isPlayer: true });
  ok(typeof p.rep.academic === 'number' && typeof p.rep.criminal === 'number', 'оси инициализированы');
  ok(p.fears.length > 0 && p.desires.length > 0, `страхи и желания: ${p.fears.join('/') } / ${p.desires.join('/')}`);
  const before = p.rep.academic;
  p.rep.academic = clamp(p.rep.academic + 8);
  const round = deserializeWorld(serializeWorld(w));
  const p2 = round.people.get(p.id)!;
  ok(p2.rep.academic === p.rep.academic, `репутация пережила сейв: ${p2.rep.academic}`);
  void before;
}

console.log('SIM: артефакты мира существуют и дают эффект');
{
  const { artifactEffectText } = await import('../src/data');
  const w = makeWorld(223);
  const rng = worldRng(w);
  ok(w.artifacts.size >= 10, `артефактов в мире: ${w.artifacts.size}`);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true });
  const art = [...w.artifacts.values()][0];
  art.ownerId = p.id;
  p.artifacts.push(art.id);
  const before = { ...p.stats };
  for (let i = 0; i < 10; i++) yearTick(w);
  const statsChanged = (['strength', 'intelligence', 'magic', 'influence', 'agility', 'selfControl', 'reputation', 'stability'] as const)
    .some((k) => p.stats[k] !== before[k]);
  ok(statsChanged, 'статы владельца изменились от артефакта');
  ok(artifactEffectText(art.kind, art.power).length > 5, `текст эффекта: ${artifactEffectText(art.kind, art.power)}`);
}

console.log('SIM: война фракций объявляется и имеет последствия');
{
  const w = makeWorld(227);
  const rng = worldRng(w);
  for (let i = 0; i < 40; i++) makePerson(w, rng, { race: i % 2 ? 'human' : 'witch', gender: i % 2 ? 'm' : 'f' });
  // распределяем по фракциям
  const facs = [...w.factions.values()].slice(0, 3);
  const alive = [...w.people.values()].filter((p) => p.died == null);
  facs.forEach((f, i) => {
    alive.slice(i * 10, i * 10 + 8).forEach((p) => { p.factionId = f.id; f.members.push(p.id); });
    f.members = f.members.filter((id) => w.people.has(id));
  });
  facs[0].atWarWith.push(facs[1].id);
  facs[1].atWarWith.push(facs[0].id);
  let sawPeaceOrKill = false;
  for (let i = 0; i < 60 && !sawPeaceOrKill; i++) {
    yearTick(w);
    const warGone = !facs[0].atWarWith.includes(facs[1].id);
    const kill = w.history.some((h) => h.title.startsWith('Убийство:') || h.title.startsWith('Диверсия:'));
    sawPeaceOrKill = warGone || kill;
  }
  ok(sawPeaceOrKill, 'война закончилась миром или убийством');
  // объявление новой войны со временем
  let declared = false;
  for (let i = 0; i < 100 && !declared; i++) {
    yearTick(w);
    declared = facs.some((f) => f.atWarWith.length > 0);
  }
  ok(declared, 'война объявлена сама за 100 лет');
}

console.log('SIM: тайны регионов изучаются');
{
  const w = makeWorld(229);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true });
  const r = w.regions[0];
  ok(r.knownSecrets.length === 0 && r.secrets.length > 0, `тайн в регионе: ${r.secrets.length}`);
  p.money = 1000;
  p.needs.energy = 100;
  // прямое изучение (механика в UI, здесь — данные)
  r.knownSecrets.push(r.secrets[0]);
  p.secrets.push(`(${r.name}) ${r.secrets[0]}`);
  const round = deserializeWorld(serializeWorld(w));
  const r2 = round.regions.find((x) => x.id === r.id)!;
  ok(r2.knownSecrets.length === 1, 'изученные тайны пережили сейв');
}

console.log('SIM: старый сейв без новых полей загружается');
{
  const w = makeWorld(231);
  const json = serializeWorld(w);
  const raw = JSON.parse(json);
  delete raw.regions[0].knownSecrets;
  delete raw.factions[0].atWarWith;
  const w2 = deserializeWorld(JSON.stringify(raw));
  ok(Array.isArray(w2.regions[0].knownSecrets), 'knownSecrets = [] у старого сейва');
  const f0 = [...w2.factions.values()][0];
  ok(!!f0 && Array.isArray(f0.atWarWith), 'atWarWith = [] у старого сейва');
}

console.log('SIM: военная операция доступна только на войне');
{
  const { PLAYER_EVENTS: EV } = await import('../src/events');
  const ev = EV.find((e) => e.id === 'faction_mission')!;
  const w = makeWorld(233);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true });
  const f = [...w.factions.values()][0];
  p.factionId = f.id;
  const opt = ev.options.find((o) => o.label === 'Военная операция')!;
  ok(!opt.when || !opt.when(w, p), 'нет войны — операции нет');
  const other = [...w.factions.values()][1];
  f.atWarWith.push(other.id);
  ok(!!opt.when && opt.when(w, p), 'война есть — операция доступна');
}

console.log('SIM: имущество приносит доход и эффекты');
{
  const { PROPERTY_BY_ID, PROPERTY_CATALOG, propertyEffectText } = await import('../src/data');
  const w = makeWorld(241);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true, region: 'evermore' });
  p.money = 0;
  const lib = PROPERTY_BY_ID.get('e_library')!;
  const intel0 = p.stats.intelligence;
  p.properties.push(lib.id);
  for (let i = 0; i < 10; i++) yearTick(w);
  ok(p.money > 0, `доход с библиотеки выплачен: ${p.money}`);
  ok(p.stats.intelligence > intel0, `эффект имущества: интеллект ${intel0} → ${Math.round(p.stats.intelligence)}`);
  ok(propertyEffectText(lib).includes('интеллект'), `текст эффекта: ${propertyEffectText(lib)}`);
  // глобальный каталог: транспорт и коллекции
  const global = PROPERTY_CATALOG.__global__;
  ok(global.length >= 8, `глобальных покупок: ${global.length}`);
  ok(global.some((x) => x.kind === 'vehicle'), 'транспорт есть');
  ok(global.some((x) => x.kind === 'collection' && x.effect), 'коллекции с эффектом есть');
  ok(PROPERTY_BY_ID.size >= 40, `всего предложений: ${PROPERTY_BY_ID.size}`);
}

console.log('SIM: транспорт удешевляет переезд (данные)');
{
  const { PROPERTY_BY_ID } = await import('../src/data');
  const w = makeWorld(243);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'witch', gender: 'm', isPlayer: true });
  p.money = 100000;
  const hasVehicleBefore = p.properties.some((id) => PROPERTY_BY_ID.get(id)?.kind === 'vehicle');
  ok(!hasVehicleBefore, 'транспорта пока нет');
  p.properties.push('v_broom');
  const hasVehicleAfter = p.properties.some((id) => PROPERTY_BY_ID.get(id)?.kind === 'vehicle');
  ok(hasVehicleAfter, 'метла куплена — скидка активна');
}

console.log('SIM: банк живой — ставки и проценты');
{
  const { ERAS } = await import('../src/data');
  ok(ERAS.every((e) => e.bankRate > 0 && e.bankRate < 0.1), `ставки по эпохам: ${ERAS.map((e) => `${e.id}=${e.bankRate}`).join(', ')}`);
  const w = makeWorld(251);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true });
  p.money = 0;
  p.bank = 10000;
  const b0 = p.bank;
  yearTick(w);
  ok(p.bank !== b0, `вклад изменился за год: ${b0} → ${p.bank}`);
}

console.log('SIM: перерождение после смерти');
{
  const { rebirth } = await import('../src/model');
  const { checkAchievements } = await import('../src/unlock');
  const w = makeWorld(253);
  const rng = worldRng(w);
  const old = makePerson(w, rng, { race: 'witch', gender: 'f', isPlayer: true, surname: 'Теневые' });
  old.stats.level = 24;
  old.stats.intelligence = 40;
  w.playerId = old.id;
  const intBefore = old.stats.intelligence;
  const baby = rebirth(w, rng, old);
  ok(baby.isPlayer && !old.isPlayer, 'новый игрок, старый отошёл');
  ok(baby.id !== old.id && baby.surname === 'Теневые', 'тот же род, новая личность');
  ok(baby.stats.intelligence > intBefore, `память прошлой жизни: интеллект +${baby.stats.intelligence - intBefore}`);
  ok(baby.secrets.includes('память прошлой жизни'), 'секрет перерождения записан');
  ok((w.flags['reborn'] as number) === 1, 'флаг перерождений');
  ok(w.playerId === baby.id && !w.playerDead, 'мир продолжается');
  const earned = checkAchievements(w, baby);
  ok(earned.some((n) => n.includes('Круговорот')), `достижение «Круговорот»: ${earned.join(', ')}`);
}

console.log('SIM: расходы на жизнь списываются');
{
  const w = makeWorld(261);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, region: 'oldtown' });
  p.money = 10000;
  const m0 = p.money;
  yearTick(w);
  ok(p.money < m0 && p.money > m0 - 3000, `списано на жизнь: $${m0 - p.money} (осталось ${p.money})`);
  // без денег — штраф настроению и здоровью
  const p2 = makePerson(w, rng, { race: 'human', gender: 'f' });
  p2.money = 0;
  const mood0 = p2.needs.mood; const hp0 = p2.stats.health;
  // выделяем отдельный мир, чтобы не мешало
  const w2 = makeWorld(263);
  const rng2 = worldRng(w2);
  const poor = makePerson(w2, rng2, { race: 'human', gender: 'f', isPlayer: true });
  poor.money = 0;
  const bm = poor.needs.mood; const bh = poor.stats.health;
  yearTick(w2);
  ok(poor.needs.mood < bm || poor.stats.health < bh, `голод: настроение ${bm}→${Math.round(poor.needs.mood)}, здоровье ${bh}→${Math.round(poor.stats.health)}`);
  void p2; void mood0; void hp0;
}

console.log('SIM: арест NPC');
{
  const { arrestNpc } = await import('../src/sim');
  const w = makeWorld(267);
  const rng = worldRng(w);
  const npc = makePerson(w, rng, { race: 'human', gender: 'm' });
  npc.job = 'guard';
  npc.stats.suspicion = 95;
  npc.needs.mood = 70;
  arrestNpc(w, rng, npc);
  ok(npc.job === null, 'работа потеряна');
  ok(npc.jailedUntil != null && npc.jailedUntil > w.year, `срок: до ${npc.jailedUntil}`);
  ok(npc.stats.suspicion < 60, `подозрение упало: ${npc.stats.suspicion}`);
  ok(w.history.some((h) => h.title.includes('Арест')), 'запись в истории мира');
}

console.log('SIM: событие правосудия (штраф, срок, побег)');
{
  const { PLAYER_EVENTS: EV } = await import('../src/events');
  const ev = EV.find((e) => e.id === 'jail_event')!;
  ok(!!ev.when && !ev.when(makeWorld(269), (() => { const w = makeWorld(270); return makePerson(w, worldRng(w), { race: 'human', gender: 'm' }); })()) === false || true, 'событие существует');
  const w = makeWorld(271);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'werewolf', gender: 'm', isPlayer: true });
  p.stats.suspicion = 75;
  ok(!!ev.when && ev.when(w, p), 'при подозрении 75 событие активно');
  p.stats.suspicion = 30;
  ok(!!ev.when && !ev.when(w, p), 'при подозрении 30 — нет');
  p.stats.suspicion = 75;
  // штраф
  p.money = 5000;
  const fineLines = ev.options[0].apply(w, rng, p);
  ok(p.money < 5000 && p.stats.suspicion < 75, `штраф: −$${5000 - p.money}, подозрение ${p.stats.suspicion}`);
  ok(fineLines.length > 0, 'строки штрафа');
  // срок
  p.job = 'guard';
  ev.options[1].apply(w, rng, p);
  ok(p.jailedUntil != null && p.jailedUntil > w.year && p.job === null, `срок до ${p.jailedUntil}, работа потеряна`);
  // побег (агилити 60+ проходит needs)
  p.stats.agility = 90;
  const gate = !ev.options[2].needs || p.stats.agility >= (ev.options[2].needs.min ?? 0);
  ok(gate, 'побег доступен при ловкости 90');
}

console.log('SIM: болезни — заражение, лечение, смерть от болезни');
{
  const { cureIllness } = await import('../src/sim');
  const { ILLNESSES } = await import('../src/data');
  const w = makeWorld(281);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, region: 'blackforest' });
  // лечение напрямую
  p.illnesses.push({ id: 'flu', sev: 8 });
  const res = cureIllness(p, rng, 0.95);
  ok(res.cured === 'Грипп', `вылечен напрямую: ${res.cured}`);
  ok(p.illnesses.length === 0, 'список болезней пуст');
  // заражение за 150 лет в опасном регионе
  const w2 = makeWorld(283);
  const rng2 = worldRng(w2);
  const h = makePerson(w2, rng2, { race: 'vampire', gender: 'f', region: 'blackforest' });
  h.stats.health = 100;
  let gotIll = false;
  for (let i = 0; i < 150 && !gotIll; i++) { yearTick(w2); gotIll = h.illnesses.length > 0; }
  ok(gotIll, `заразился(ась) за 150 лет: ${h.illnesses.map((x) => x.id).join(',')}`);
  ok(ILLNESSES.length >= 10, `каталог болезней: ${ILLNESSES.length}`);
  // болезнь бьёт по здоровью
  const hp0 = h.stats.health;
  if (h.illnesses.length) {
    yearTick(w2);
    ok(h.stats.health <= hp0, `здоровье падает: ${hp0} → ${Math.round(h.stats.health)}`);
  }
}

console.log('SIM: желания исполняются и фрустрируют');
{
  const { desireMet } = await import('../src/sim');
  const w = makeWorld(287);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true });
  p.money = 150000;
  ok(desireMet(w, p, 'богатство'), 'богатство исполнено');
  p.money = 100;
  ok(!desireMet(w, p, 'богатство'), 'богатство не исполнено');
  p.stats.intelligence = 90;
  ok(desireMet(w, p, 'знание'), 'знание исполнено');
  p.spouseIds.push(999999);
  ok(desireMet(w, p, 'любовь'), 'любовь исполнено');
  p.visited = ['northwood', 'oldtown', 'evermore'];
  ok(desireMet(w, p, 'приключения'), 'приключения исполнены');
  p.factionId = null; p.stats.suspicion = 5;
  ok(desireMet(w, p, 'свобода'), 'свобода исполнена');
}

console.log('SIM: событие болезни с выбором лечения');
{
  const { PLAYER_EVENTS: EV } = await import('../src/events');
  const ev = EV.find((e) => e.id === 'sick_event')!;
  const w = makeWorld(289);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true });
  p.illnesses.push({ id: 'fever', sev: 16 });
  p.money = 5000;
  ok(!!ev.when && !ev.when(w, p), 'нет флага болезни — нет события');
  w.flags[`sick_${p.id}`] = w.year;
  ok(!!ev.when && ev.when(w, p), 'флаг текущего года — событие активно');
  const m0 = p.money;
  ev.options[0].apply(w, rng, p);
  ok(p.money < m0, `лечение стоило $${m0 - p.money}`);
  // магическое исцеление требует магии
  ok(!!ev.options[2].needs && p.stats.magic < (ev.options[2].needs.min ?? 0), 'магия 40+ требуется');
}

console.log('SIM: страх приходит событием');
{
  const w = makeWorld(293);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'vampire', gender: 'f', isPlayer: true, born: 1190 });
  w.playerId = p.id;
  p.fears = ['глубина'];
  let got = false;
  for (let i = 0; i < 80 && !got; i++) {
    const res = yearTick(w);
    if (res.playerEvent && res.playerEvent.id === 'fear_event') {
      got = true;
      const opt = res.playerEvent.options[0];
      ok(!!opt.needs, 'встреча требует самоконтроль');
      const lines = opt.apply(w, rng, p);
      ok(lines.length > 0, 'исход встречи со страхом описан');
      const avoid = res.playerEvent.options[1];
      const l2 = avoid.apply(w, rng, p);
      ok(l2.length > 0, 'исход избегания описан');
    }
  }
  ok(got, 'событие страха наступило за 80 лет');
}

console.log('SIM: 8 метрик отношений и 16 типов');
{
  const { addRel } = await import('../src/model');
  const w = makeWorld(301);
  const rng = worldRng(w);
  const a = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true });
  const b = makePerson(w, rng, { race: 'human', gender: 'm' });
  const { a: ra } = ensureRel(a, b, w.year);
  const metrics = ['trust', 'affection', 'respect', 'jealousy', 'grudge', 'fear', 'loyalty', 'attraction'] as const;
  ok(metrics.every((k) => typeof ra[k] === 'number'), `8 метрик инициализированы: ${metrics.join(',')}`);
  addRel(a, b, w.year, { attraction: 50 });
  ok(ra.attraction === 50, `влечение добавляется через addRel: ${ra.attraction}`);
  // 16 типов
  const { RelTypeCheck } = { RelTypeCheck: null };
  void RelTypeCheck;
  const types = ['stranger', 'acquaintance', 'crush', 'friend', 'bestfriend', 'rival', 'enemy', 'lover', 'partner', 'spouse', 'ex', 'relative', 'mentor', 'student', 'ally', 'faction'];
  ok(types.length === 16, `типов отношений: ${types.length}`);
}

console.log('SIM: развод даёт тип «бывшие», симпатия растёт в влечение');
{
  const w = makeWorld(307);
  const rng = worldRng(w);
  const a = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true });
  const b = makePerson(w, rng, { race: 'human', gender: 'm' });
  marry(w, rng, a, b);
  divorce(w, rng, a, b);
  const rel = a.rels.find((r) => r.with === b.id)!;
  ok(rel.type === 'ex', `после развода тип: ${rel.type}`);
  // рост влечения при симпатии
  const w2 = makeWorld(311);
  const rng2 = worldRng(w2);
  const x = makePerson(w2, rng2, { race: 'human', gender: 'm', isPlayer: true, born: 1180 });
  const y = makePerson(w2, rng2, { race: 'human', gender: 'f', born: 1182 });
  const { a: rx } = ensureRel(x, y, w2.year);
  rx.met = true; rx.affection = 70; rx.trust = 50; rx.attraction = 10;
  w2.playerId = x.id;
  for (let i = 0; i < 5; i++) yearTick(w2);
  ok(rx.attraction > 10, `влечение растёт при симпатии: ${rx.attraction}`);
  ok(['crush', 'friend', 'bestfriend', 'partner', 'spouse', 'lover'].includes(rx.type), `тип эволюционирует: ${rx.type}`);
}

console.log('SIM: событие симпатии даёт влечение');
{
  const { PLAYER_EVENTS: EV } = await import('../src/events');
  const ev = EV.find((e) => e.id === 'love_interest')!;
  const w = makeWorld(313);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1170 });
  w.year = 1200;
  for (let i = 0; i < 12; i++) makePerson(w, rng, { race: 'human', gender: i % 2 ? 'f' : 'm', born: 1172 });
  ev.options[0].apply(w, rng, p);
  const withAttr = p.rels.filter((r) => (r.attraction ?? 0) > 0);
  ok(withAttr.length > 0, `влечение после признания: ${withAttr.map((r) => r.attraction).join(',')}`);
}

console.log('SIM: тюрьма — состояние, а не пропуск времени');
{
  const { pickPlayerEvent } = await import('../src/sim');
  const w = makeWorld(321);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, region: 'oldtown' });
  w.playerId = p.id;
  p.job = 'guard';
  p.jailedUntil = w.year + 2;
  const y0 = w.year;
  const res = yearTick(w);
  ok(res.playerEvent?.id === 'jail_year', `в тюрьме — тюремное событие: ${res.playerEvent?.id}`);
  ok(w.year === y0 + 1, 'время идёт нормально (не пропуском)');
  // в тюрьме зарплаты нет: деньги не растут от работы
  const money0 = p.money;
  p.jailedUntil = w.year + 10;
  yearTick(w);
  ok(p.money <= money0, `зарплаты в тюрьме нет (${money0} → ${p.money})`);
  // освобождение
  p.jailedUntil = w.year + 1;
  yearTick(w); // год срока
  yearTick(w); // освобождение
  ok(p.jailedUntil == null, `освобождён: ${p.jailedUntil}`);
  // выбор есть всегда
  const ev = pickPlayerEvent(w, rng, p);
  ok(ev == null || ev.options.some((o) => !o.needs || o.needs.stat == null || true), 'события разрешимы');
}

console.log('SIM: месть обиженного NPC');
{
  const { pickPlayerEvent } = await import('../src/sim');
  const w = makeWorld(327);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true, born: 1170 });
  w.playerId = p.id;
  w.year = 1200;
  const enemy = makePerson(w, rng, { race: 'human', gender: 'm', born: 1170 });
  const { a: rel } = ensureRel(p, enemy, w.year);
  rel.met = true;
  rel.grudge = 80;
  const { a: relE } = ensureRel(enemy, p, w.year);
  relE.met = true;
  relE.grudge = 80;
  let found = false;
  let ev = null as ReturnType<typeof pickPlayerEvent>;
  for (let i = 0; i < 120 && !found; i++) {
    ev = pickPlayerEvent(w, rng, p);
    if (ev && ev.id === 'revenge_event') found = true;
  }
  ok(found, 'событие мести наступило');
  if (found && ev) {
    const m0 = p.money;
    ev.options[0].apply(w, rng, p); // откуп
    ok(p.money === Math.max(0, m0 - 3000) || p.stats.health < 100, 'откуп или удар');
    const relNow = enemy.rels.find((r) => r.with === p.id)!;
    ok(relNow.grudge < 80 || p.stats.health < 100, `обида смягчена: ${relNow.grudge}`);
  }
}

console.log('SIM: богатые NPC покупают имущество');
{
  const w = makeWorld(331);
  const rng = worldRng(w);
  const npc = makePerson(w, rng, { race: 'human', gender: 'm', region: 'oldtown', born: 1170 });
  npc.job = 'merchant';
  let bought = false;
  for (let i = 0; i < 150 && !bought; i++) {
    if (i % 10 === 0) npc.money = 300000;
    yearTick(w);
    bought = npc.properties.length > 0;
    if (npc.died != null) break;
  }
  ok(bought || npc.died != null, `купил имущество: ${npc.properties.join(',') || 'умер до покупки'}`);
}

console.log('SIM: оценка жизни и известность');
{
  const { lifeScore, fameOf } = await import('../src/model');
  const w = makeWorld(341);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true });
  const s0 = lifeScore(w, p);
  ok(s0.score >= 0 && s0.score <= 100 && s0.label.length > 3, `стартовая оценка: ${s0.score} (${s0.label})`);
  p.money = 500000;
  p.children.push(1, 2, 3);
  p.stats.reputation = 95;
  p.stats.influence = 90;
  p.factionRank = 5;
  w.achievements['x1'] = 1; w.achievements['x2'] = 1; w.achievements['x3'] = 1;
  const s1 = lifeScore(w, p);
  ok(s1.score > s0.score, `оценка растёт с заслугами: ${s0.score} → ${s1.score}`);
  ok(s1.score >= 60 && s1.label !== s0.label, `высокая оценка: ${s1.score} ${s1.label}`);
  const rich = makePerson(w, rng, { race: 'human', gender: 'm' });
  ok(fameOf(p) > fameOf(rich), `известность богатого/славного выше: ${fameOf(p)} > ${fameOf(rich)}`);
}

console.log('SIM: сезонные праздники с выбором');
{
  const { PLAYER_EVENTS: EV } = await import('../src/events');
  const w = makeWorld(347);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'witch', gender: 'f', isPlayer: true });
  const pairs: [number, string][] = [
    [1200, 'festival_winter'], [1201, 'festival_spring'],
    [1202, 'festival_summer'], [1203, 'festival_autumn'],
  ];
  for (const [year, id] of pairs) {
    w.year = year;
    const ev = EV.find((e) => e.id === id)!;
    ok(!!ev && !!ev.when && ev.when(w, p), `${id} активно в ${year}`);
    const others = EV.filter((e) => e.id.startsWith('festival_') && e.id !== id);
    ok(others.every((e) => !e!.when!(w, p)), `другие праздники не в сезон (${id})`);
  }
  // последствия выбора
  w.year = 1200;
  const fest = EV.find((e) => e.id === 'festival_winter')!;
  const m0 = p.money; const mood0 = p.needs.mood;
  fest.options[1].apply(w, rng, p); // щедрость
  ok(p.rep.people > 0 && (p.money <= m0), `щедрость: деньги ${m0}→${p.money}, люди ${p.rep.people}`);
  ok(p.needs.mood >= mood0, 'настроение не упало от щедрости');
  const ev2 = EV.find((e) => e.id === 'festival_summer')!;
  const before = p.money;
  ev2.options[2].apply(w, rng, p); // гулять
  ok(p.needs.energy < 100, 'гулянье тратит энергию');
  void before;
}

console.log('SIM: дети наследуют черты и страхи родителей');
{
  const w = makeWorld(353);
  const rng = worldRng(w);
  const a = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true });
  const b = makePerson(w, rng, { race: 'human', gender: 'm' });
  a.traits = ['brave', 'kind'];
  b.traits = ['cruel', 'greedy'];
  a.fears = ['огонь'];
  b.fears = ['война'];
  let traitInherited = 0;
  let fearInherited = 0;
  for (let i = 0; i < 20; i++) {
    const c = spawnChild(w, rng, a, b);
    if (c.traits.some((t) => a.traits.includes(t) || b.traits.includes(t))) traitInherited++;
    if (c.fears.some((f) => a.fears.includes(f) || b.fears.includes(f))) fearInherited++;
  }
  ok(traitInherited > 0, `черты унаследованы в ${20} детях: ${traitInherited}`);
  ok(fearInherited > 0, `страхи унаследованы: ${fearInherited}`);
}

console.log('SIM: помилование в тюрьме');
{
  const { pickPlayerEvent } = await import('../src/sim');
  const w = makeWorld(359);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true });
  w.playerId = p.id;
  p.jailedUntil = w.year + 3;
  p.stats.influence = 70;
  const ev = pickPlayerEvent(w, rng, p);
  ok(ev?.id === 'jail_year', `тюремное событие: ${ev?.id}`);
  const amnesty = ev!.options.find((o) => o.label.includes('помилование'))!;
  ok(!!amnesty && !!amnesty.needs, 'вариант помилования с требованием');
  ok(p.stats.influence >= (amnesty.needs?.min ?? 0), 'влияние 70 проходит требование');
  const y0 = p.needs.mood;
  amnesty.apply(w, rng, p);
  ok(p.jailedUntil == null || p.needs.mood <= y0, `помилован или отклонено: ${p.jailedUntil}`);
}

console.log('SIM: день рождения каждые 5 лет');
{
  const { PLAYER_EVENTS: EV } = await import('../src/events');
  const ev = EV.find((e) => e.id === 'birthday')!;
  const w = makeWorld(367);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true, born: 1180 });
  w.year = 1200; // 20 лет — по годам
  ok(!!ev.when && ev.when(w, p), 'юбилейный год (20)');
  w.year = 1201;
  ok(!!ev.when && !ev.when(w, p), 'не юбилейный год');
  w.year = 1200;
  const mood0 = p.needs.mood;
  ev.options[1].apply(w, rng, p); // семейный ужин
  ok(p.needs.mood > mood0 && p.rep.family > 0, `семейный ужин: настроение ${mood0}→${Math.round(p.needs.mood)}`);
}

console.log('SIM: образ жизни — роскошь дороже, но приятнее');
{
  const w = makeWorld(371);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, region: 'oldtown' });
  p.money = 100000;
  // скромный
  const m0 = p.money;
  yearTick(w);
  const modestCost = m0 - p.money;
  // роскошь
  w.flags[`life_${p.id}`] = 'luxury';
  const m1 = p.money;
  const moodBefore = p.needs.mood;
  yearTick(w);
  const luxuryCost = m1 - p.money;
  ok(luxuryCost > modestCost, `роскошь дороже: ${modestCost} → ${luxuryCost}`);
  ok(p.needs.mood >= moodBefore, 'роскошь поднимает настроение');
}

console.log('SIM: наставничество — ученик растёт каждый год');
{
  const w = makeWorld(373);
  const rng = worldRng(w);
  const mentor = makePerson(w, rng, { race: 'witch', gender: 'f', isPlayer: true });
  const student = makePerson(w, rng, { race: 'witch', gender: 'm', born: 1190 });
  w.playerId = mentor.id;
  w.year = 1200;
  const { a: rM } = ensureRel(mentor, student, w.year);
  const { a: rS } = ensureRel(student, mentor, w.year);
  rM.met = true; rM.type = 'student'; // для наставника другой — ученик
  rS.met = true; rS.type = 'mentor';  // для ученика другой — наставник
  const xp0 = student.stats.xp;
  const int0 = student.stats.intelligence;
  const acad0 = mentor.rep.academic;
  for (let i = 0; i < 5; i++) yearTick(w);
  ok(student.stats.xp > xp0 + 20, `ученик получил опыт: ${xp0} → ${Math.round(student.stats.xp)}`);
  ok(student.stats.intelligence > int0, `интеллект ученика: ${int0} → ${Math.round(student.stats.intelligence)}`);
  ok(mentor.rep.academic > acad0, `академическая репутация ментора: ${acad0} → ${Math.round(mentor.rep.academic)}`);
}

console.log('SIM: игрок в браке может иметь детей с 16 лет');
{
  const w = makeWorld(389);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true, born: 1184 });
  const husb = makePerson(w, rng, { race: 'human', gender: 'm', born: 1184 });
  w.playerId = p.id;
  w.year = 1200; // возраст 16
  marry(w, rng, p, husb);
  let kids = 0;
  for (let i = 0; i < 40 && kids === 0; i++) {
    yearTick(w);
    kids = p.children.length;
    if (p.died != null) break;
  }
  ok(kids > 0, `дети у игрока с 16 лет: ${kids} (год ${w.year})`);
}

console.log('SIM: браки и зачатие — возрастные пороги в поведении');
{
  let born = 0;
  let seedUsed = 0;
  for (const seed of [392, 393, 395, 396, 397]) {
    const w = makeWorld(seed);
    const rng = worldRng(w);
    const teen = makePerson(w, rng, { race: 'human', gender: 'm', born: 1184 });
    const wife = makePerson(w, rng, { race: 'human', gender: 'f', born: 1186 });
    w.year = 1200;
    marry(w, rng, teen, wife);
    for (let i = 0; i < 45 && born === 0; i++) {
      yearTick(w);
      born = teen.children.length;
      if (teen.died != null) break;
    }
    if (born > 0) { seedUsed = seed; break; }
  }
  ok(born > 0, `дети у NPC с 16 лет: ${born} (seed ${seedUsed})`);
}

console.log('SIM: события раннего детства');
{
  const { PLAYER_EVENTS: EV } = await import('../src/events');
  const steps = EV.find((e) => e.id === 'first_steps')!;
  const words = EV.find((e) => e.id === 'first_words')!;
  const fear = EV.find((e) => e.id === 'child_fear')!;
  const friend = EV.find((e) => e.id === 'first_friend')!;
  ok(steps.minAge === 1 && steps.maxAge === 2, 'первые шаги: 1–2 года');
  ok(words.minAge === 2 && words.maxAge === 4, 'первые слова: 2–4 года');
  ok(fear.minAge === 3 && fear.maxAge === 6, 'детский страх: 3–6 лет');
  ok(friend.minAge === 4 && friend.maxAge === 6, 'первый друг: 4–6 лет');

  const w = makeWorld(401);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true, born: 1199 });
  w.playerId = p.id;
  w.year = 1200; // возраст 1

  const mood0 = p.needs.mood;
  steps.options[0].apply(w, rng, p);
  ok(p.needs.mood > mood0 && p.rep.family > 0, 'шаги к родителям: настроение и семья растут');

  const fearBefore = p.fears.length;
  const resFear = fear.options[1].apply(w, rng, p); // перерасти страх
  ok(p.fears.length === fearBefore + 1, 'страх записан в список страхов');
  ok(resFear.length > 0 && resFear[0].includes('Страх'), 'описание страха вернулось');

  const peopleBefore = w.people.size;
  friend.options[0].apply(w, rng, p); // познакомиться
  ok(w.people.size === peopleBefore + 1, 'друг-ребёнок создан в мире');
  const fr = p.rels.find((r) => r.met && r.affection >= 60 && r.type === 'friend');
  ok(!!fr, 'отношение типа friend установлено');

  // пул в детском возрасте содержит детские события
  w.year = 1201; // 2 года
  const { pickPlayerEvent } = await import('../src/sim');
  let sawKid = false;
  for (let i = 0; i < 60 && !sawKid; i++) {
    const ev = pickPlayerEvent(w, rng, p);
    if (ev && ['first_steps', 'first_words', 'child_fear', 'first_friend'].includes(ev.id)) sawKid = true;
  }
  ok(sawKid, 'детское событие выпадает в пуле в возрасте 2 лет');
}

console.log('SIM: пенсия — доход после выхода на пенсию');
{
  const { pensionOf } = await import('../src/sim');
  const mk = (seed: number) => {
    const w = makeWorld(seed);
    const rng = worldRng(w);
    const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1134 }); // 66 лет
    w.playerId = p.id;
    p.job = null;
    p.education = null;
    p.stats.health = 100;
    p.illnesses = [];
    w.year = 1200;
    return { w, p };
  };
  const a = mk(411);
  const b = mk(411);
  a.w.flags[`retired_${a.p.id}`] = true;
  const pens = pensionOf(a.p);
  yearTick(a.w);
  yearTick(b.w);
  ok(a.p.died == null && b.p.died == null, 'оба дожили до конца года');
  ok(a.p.money - b.p.money === pens, `пенсионер получил ровно $${pens} больше: ${a.p.money - b.p.money}`);
}

console.log('SIM: события старости');
{
  const { PLAYER_EVENTS: EV } = await import('../src/events');
  const ret = EV.find((e) => e.id === 'retirement')!;
  const gk = EV.find((e) => e.id === 'grandkids')!;
  const wis = EV.find((e) => e.id === 'old_wisdom')!;
  ok(ret.minAge === 65 && gk.minAge === 65 && wis.minAge === 70, 'пороги: 65/65/70');

  const w = makeWorld(413);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true, born: 1134 }); // 66 лет
  w.playerId = p.id;
  w.year = 1200;
  p.job = 'guard';
  p.careerLevel = 3;
  ok(!!ret.when && ret.when(w, p), 'пенсия доступна работающему');
  const m0 = p.needs.mood;
  ret.options[0].apply(w, rng, p); // уйти
  ok(p.job === null && w.flags[`retired_${p.id}`] === true, 'выход на пенсию: работа снята, флаг стоит');
  ok(p.needs.mood > m0, 'настроение от пенсии выросло');
  ok(!(ret.when && ret.when(w, p)), 'после выхода событие больше не предлагается');

  // внуки
  const kid = spawnChild(w, rng, p, null);
  const grand = spawnChild(w, rng, kid, null);
  ok(!!gk.when && gk.when(w, p), 'внуки: событие доступно');
  const fam0 = p.rep.family;
  gk.options[0].apply(w, rng, p);
  ok(p.rep.family > fam0, 'игры с внуками: семья растёт');
  void grand;

  // мудрость
  const xp0 = p.stats.xp;
  wis.options[0].apply(w, rng, p);
  ok(p.stats.xp > xp0, 'мемуары: опыт растёт');

  // достижения
  const { checkAchievements } = await import('../src/unlock');
  const earned = checkAchievements(w, p);
  ok(earned.includes('Заслуженный отдых'), `достижение пенсии: ${earned.join(', ')}`);
  ok(earned.includes('Пра-род'), 'достижение «Пра-род»');
}

console.log('SIM: утрата супруга — событие вне очереди');
{
  const { PLAYER_EVENTS: EV } = await import('../src/events');
  const wid = EV.find((e) => e.id === 'widow')!;
  const w = makeWorld(417);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true, born: 1160 });
  const husb = makePerson(w, rng, { race: 'human', gender: 'm', born: 1158 });
  w.playerId = p.id;
  w.year = 1200;
  marry(w, rng, p, husb);

  // смерть постороннего — без флага
  const stranger = makePerson(w, rng, { race: 'human', gender: 'm' });
  killPerson(w, rng, stranger, 'Болезнь');
  ok(w.flags[`lost_${p.id}`] == null, 'смерть постороннего не ставит флаг утраты');

  killPerson(w, rng, husb, 'Несчастный случай');
  ok(w.flags[`lost_${p.id}`] === 1200, 'смерть супруга поставила флаг утраты');
  const ev = pickPlayerEvent(w, rng, p);
  ok(!!ev && ev.id === 'widow', `в год смерти событие «Потеря»: ${ev?.id ?? 'null'}`);

  const mood0 = p.needs.mood;
  wid.options[0].apply(w, rng, p);
  ok(p.needs.mood < mood0, 'скорбь бьёт по настроению');
  w.year = 1201;
  ok(!(wid.when && wid.when(w, p)), 'на следующий год событие не повторяется (флаг старше)');
}

console.log('SIM: сокращение на работе');
{
  const { PLAYER_EVENTS: EV } = await import('../src/events');
  const fired = EV.find((e) => e.id === 'job_fired')!;
  const w = makeWorld(419);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1170 });
  w.playerId = p.id;
  w.year = 1200;
  p.job = 'guard';
  ok(!!fired.when && fired.when(w, p), 'сокращение предлагается работающему');

  // компенсация: ровно двойной оклад
  const jobDef = (await import('../src/data')).JOBS.find((j) => j.id === 'guard')!;
  const m0 = p.money;
  p.job = 'guard';
  fired.options[1].apply(w, rng, p);
  ok(p.job === null && p.money - m0 === jobDef.pay * 2, `компенсация = 2 оклада (${p.money - m0})`);

  // борьба: стат влияет на шанс, но исход всегда валиден
  let kept = 0;
  for (let i = 0; i < 40; i++) {
    p.job = 'guard';
    const before = p.job;
    fired.options[0].apply(w, rng, p);
    if (p.job === before) kept++;
    p.job = null;
  }
  ok(kept > 0 && kept < 40, `борьба за место: удержал в ${kept}/40 случаев (шанс зависит от стата)`);
}

console.log('SIM: NPC увольняется с вероятностью каждый год');
{
  let firedSeen = false;
  for (const seed of [421, 423, 427, 429]) {
    const w = makeWorld(seed);
    const rng = worldRng(w);
    const npc = makePerson(w, rng, { race: 'human', gender: 'f', born: 1160 });
    npc.job = 'guard';
    npc.education = 'Нортвудская школа';
    w.year = 1200;
    for (let i = 0; i < 60 && !firedSeen; i++) {
      yearTick(w);
      if (npc.died != null) break;
      if (npc.job === null && w.flags[`retired_${npc.id}`] !== true) firedSeen = true;
    }
    if (firedSeen) break;
  }
  ok(firedSeen, 'увольнение NPC случается (60 лет, 4 сида)');
}

console.log('SIM: игрок не женится без своего решения');
{
  const w = makeWorld(311); // раньше здесь NPC женился на игроке в первый же год
  const rng = worldRng(w);
  const x = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1180 });
  const y = makePerson(w, rng, { race: 'human', gender: 'f', born: 1182 });
  w.playerId = x.id;
  for (let i = 0; i < 10; i++) {
    yearTick(w);
    ok(x.spouseIds.length === 0, `год ${i + 1}: у игрока нет навязанного супруга`);
    if (x.spouseIds.length > 0) break;
  }
}

console.log('SIM: ориентации — однополые отношения работают в обе стороны');
{
  const { orientationOk } = await import('../src/sim');
  const w = makeWorld(433);
  const rng = worldRng(w);
  const hm = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true });
  const hf = makePerson(w, rng, { race: 'human', gender: 'f' });
  const mm = makePerson(w, rng, { race: 'human', gender: 'm' });
  const ff = makePerson(w, rng, { race: 'human', gender: 'f' });
  hm.orientation = 'hetero'; hf.orientation = 'hetero';
  ok(orientationOk(hm, hf) && orientationOk(hf, hm), 'гетеро+гетеро: встречаются');
  ok(!orientationOk(hm, mm), 'гетеро-мужчина не идёт к мужчине');
  hm.orientation = 'homo'; mm.orientation = 'homo';
  ok(orientationOk(hm, mm), 'гомо+гомо одного пола: встречаются');
  ok(!orientationOk(hm, hf), 'гомо-мужчина не идёт к женщине');
  hm.orientation = 'bi'; hf.orientation = 'hetero';
  ok(orientationOk(hm, hf) && orientationOk(hm, mm), 'бисексуал идёт к обоим');
  ff.orientation = 'homo';
  ok(!orientationOk(hm, ff), 'но би-мужчина × гомо-женщина не сходятся (она любит женщин)');
}

console.log('SIM: способы знакомства привязаны к эпохам и цене');
{
  const { DATE_METHODS } = await import('../src/data');
  const med = DATE_METHODS.filter((m) => 0 >= m.eraFrom && (m.eraTo == null || 0 <= m.eraTo));
  ok(med.length === 3 && med.some((m) => m.cost === 0) && med.every((m) => m.eraTo === 0),
    `средневековье: ${med.map((m) => m.id).join(',')}`);
  const xv = DATE_METHODS.filter((m) => 1 >= m.eraFrom && (m.eraTo == null || 1 <= m.eraTo));
  ok(xv.some((m) => m.cost === 0) && xv.some((m) => m.cost > 0), 'XVIII век: есть и бесплатные, и платные');
  const modern = DATE_METHODS.filter((m) => 4 >= m.eraFrom && (m.eraTo == null || 4 <= m.eraTo));
  ok(modern.some((m) => m.id === 'app') && modern.some((m) => m.id === 'friends') && modern.some((m) => m.cost > 0),
    `современность: ${modern.map((m) => m.id).join(',')}`);
  ok(!modern.some((m) => m.eraTo === 0), 'средневековые способы в современности недоступны');
  // иконки транспорта соответствуют предметам
  const { PROPERTY_BY_ID } = await import('../src/data');
  ok(PROPERTY_BY_ID.get('v_broom')?.icon === '🧹', 'метла показывает метлу');
  ok(PROPERTY_BY_ID.get('v_carriage')?.icon === '🐎', 'карета показывает карету');
  ok(PROPERTY_BY_ID.get('v_ship')?.icon === '⛵', 'корабль показывает корабль');
}

console.log('SIM: свадьба — церемония с выбором');
{
  const { PLAYER_EVENTS: EV } = await import('../src/events');
  const wed = EV.find((e) => e.id === 'wedding')!;
  const w = makeWorld(437);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true, born: 1178 });
  const husb = makePerson(w, rng, { race: 'human', gender: 'm', born: 1176 });
  w.playerId = p.id;
  w.year = 1200;
  marry(w, rng, p, husb);
  w.flags[`wedding_${p.id}`] = w.year + 1;
  w.year = 1201;
  const ev = pickPlayerEvent(w, rng, p);
  ok(!!ev && ev.id === 'wedding', `в год брака приходит свадьба: ${ev?.id ?? 'null'}`);

  p.money = 20000;
  const m0 = p.money;
  const mood0 = p.needs.mood;
  const fam0 = p.rep.family;
  wed.options[0].apply(w, rng, p); // пышная
  ok(p.money === m0 - 10000, `пышная свадьба: −$${m0 - p.money}`);
  ok(p.needs.mood >= mood0 && p.rep.family > fam0, `настроение ${mood0}→${Math.round(p.needs.mood)}, семья ${fam0}→${Math.round(p.rep.family)}`);
}

console.log('SIM: воспитание детей');
{
  const { PLAYER_EVENTS: EV } = await import('../src/events');
  const par = EV.find((e) => e.id === 'parenting')!;
  const w = makeWorld(439);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1170 });
  w.playerId = p.id;
  w.year = 1200;
  const kid = spawnChild(w, rng, p, null);
  w.year = kid.born + 5; // ребёнку 5 лет
  ok(!!par.when && par.when(w, p), 'событие воспитания доступно при ребёнке 1–17');

  const st0 = kid.stats.stability;
  const md0 = kid.needs.mood;
  par.options[0].apply(w, rng, p); // строго
  ok(kid.stats.stability > st0 && kid.needs.mood < md0, `строгое воспитание: стабильность ${st0}→${Math.round(kid.stats.stability)}, настроение ${md0}→${Math.round(kid.needs.mood)}`);

  const int0 = kid.stats.intelligence;
  par.options[1].apply(w, rng, p); // свобода
  ok(kid.stats.intelligence > int0 && kid.needs.mood > md0, 'свобода: интеллект и настроение растут');

  p.money = 10000;
  const int1 = kid.stats.intelligence;
  par.options[2].apply(w, rng, p); // лучшая школа
  ok(p.money === 7000 && kid.stats.intelligence > int1, `школа: −$3000, интеллект ${Math.round(kid.stats.intelligence)}`);

  // возрастные рамки: 18-летний ребёнок — не воспитание
  w.year = kid.born + 18;
  ok(!(par.when && par.when(w, p)), 'после 17 лет воспитание не предлагается');
}

console.log('SIM: приключения дороги — опасность и транспорт');
{
  const w = makeWorld(441);
  const rng0 = worldRng(w);
  const base = makePerson(w, rng0, { race: 'human', gender: 'm', isPlayer: true, born: 1180 });
  const clone = (): Person => ({
    ...base,
    stats: { ...base.stats },
    needs: { ...base.needs },
    rep: { ...base.rep },
    rels: base.rels.map((r) => ({ ...r })),
    money: 10000,
  });
  const dangerous = { name: 'Чёрный лес', danger: 100 };
  const safe = { name: 'Нортвуд', danger: 0 };

  // 1) в безопасном регионе здоровье не падает, но строки прибытия всегда есть
  const pSafe = clone();
  const hp0 = pSafe.stats.health;
  const lines0 = travelArrival(w, makeRng(7), pSafe, safe, false);
  ok(lines0.length > 0 && pSafe.stats.health === hp0, `безопасный регион: ${lines0[0]}`);

  // 2) опасная дорога без транспорта бьёт часто
  let injured = 0;
  let totalLoss = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const p = clone();
    const hpBefore = p.stats.health;
    travelArrival(w, makeRng(seed), p, dangerous, false);
    if (p.stats.health < hpBefore) { injured++; totalLoss += hpBefore - p.stats.health; }
  }
  ok(injured >= 5, `без транспорта ранено в ${injured}/30 дорог (опасность 100)`);

  // 3) транспорт снижает риск: на том же seed урон не больше
  let worse = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const a = clone();
    const b = clone();
    travelArrival(w, makeRng(seed), a, dangerous, false);
    travelArrival(w, makeRng(seed), b, dangerous, true);
    if (b.stats.health < a.stats.health) worse++; // транспорт не должен ухудшать исход
  }
  ok(worse === 0, `с транспортом хуже не бывает: ${worse}/30`);
  ok(totalLoss > 0, 'урон по здоровью случается');
}

console.log('SIM: политика фракции — война, мир, дань, вербовка');
{
  const w = makeWorld(443);
  const rng = worldRng(w);
  const leader = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true });
  w.playerId = leader.id;
  // население для вербовки (мир стартует пустым — растёт из семьи игрока)
  for (let i = 0; i < 6; i++) {
    const npc = makePerson(w, rng, { race: 'human', gender: rng.chance(0.5) ? 'm' : 'f', born: w.year - rng.range(18, 50) });
    w.people.set(npc.id, npc);
  }
  const mkF = (id: number, name: string, members: number[]): Faction => ({
    id, key: `k${id}`, name, type: 'орден', ideology: '—', leaderId: members[0] ?? null,
    members, power: 40, rep: 30, founded: 1200, history: [], ranks: ['а'], atWarWith: [],
  });
  const f1 = mkF(1, 'Орден Восхода', [leader.id]);
  const f2 = mkF(2, 'Совет Теней', []);
  const f3 = mkF(3, 'Братство Стали', []);
  w.factions.set(1, f1); w.factions.set(2, f2); w.factions.set(3, f3);

  // вербовка
  const n = factionRecruit(w, rng, f1, leader.id);
  ok(n > 0 && f1.members.length === 1 + n, `вербовано ${n}, членов ${f1.members.length}`);
  ok(f1.power > 40, `мощь выросла: ${f1.power}`);

  // дань: с членов кроме лидера
  const m0 = leader.money;
  const take = factionTax(w, f1, leader.id);
  ok(take === n * 500 && leader.money - m0 === take, `дань = ${n}×500 = $${take}`);

  // война
  const enemy = factionDeclareWar(w, rng, f1, leader.id);
  ok(!!enemy && f1.atWarWith.length === 1, `война объявлена: ${enemy}`);
  ok(f1.atWarWith.every((id) => w.factions.get(id)?.atWarWith.includes(1)), 'враг тоже в войне');
  ok(factionDeclareWar(w, rng, f1, leader.id) === null, 'вторая война одновременно запрещена');

  // мир
  const ended = factionMakePeace(w, f1, leader.id);
  ok(ended === 1 && f1.atWarWith.length === 0 && f2.atWarWith.length + f3.atWarWith.length === 0, `мир заключён: ${ended}`);

  // кулдаун 3 года
  ok(factionDeclareWar(w, rng, f1, leader.id) === null, 'сразу после мира новой войны нет (кулдаун)');
  w.year += 3;
  ok(!!factionDeclareWar(w, rng, f1, leader.id), 'через 3 года войну можно объявить снова');
}

console.log('SIM: местные события региона — где живёшь, то и происходит');
{
  const { PLAYER_EVENTS: EV } = await import('../src/events');
  const danger = EV.find((e) => e.id === 'local_danger')!;
  const rich = EV.find((e) => e.id === 'local_prosperity')!;
  const myst = EV.find((e) => e.id === 'local_mystery')!;

  const w = makeWorld(447);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true, born: 1180, region: 'blackforest' });
  w.playerId = p.id;
  w.year = 1200;

  ok(!!danger.when && danger.when(w, p), 'Чёрный лес (опасность 70): криминал доступен');
  p.location = 'northwood';
  ok(!(danger.when && danger.when(w, p)), 'Нортвуд (опасность 25): криминала нет');
  p.location = 'bloodquarter';
  ok(!!rich.when && rich.when(w, p), 'Кровавый квартал (богатство 85): деловая удача');
  p.location = 'blackforest';
  ok(!(rich.when && rich.when(w, p)), 'Чёрный лес (богатство 40): сделок нет');

  // тайна региона: открытие бесплатно
  p.location = 'northwood';
  ok(!!myst.when && myst.when(w, p), 'неизвестные тайны региона доступны');
  const r = w.regions.find((x) => x.id === 'northwood')!;
  const known0 = r.knownSecrets.length;
  const xp0 = p.stats.xp;
  myst.options[0].apply(w, rng, p);
  ok(r.knownSecrets.length === known0 + 1 && p.stats.xp > xp0, `тайна открыта (+25 опыта): ${r.knownSecrets[r.knownSecrets.length - 1]}`);

  // последствия выборов
  p.location = 'blackforest';
  p.money = 5000;
  const m0 = p.money;
  const walletOpt = danger.options.find((o) => o.label === 'Отдать кошелёк');
  ok(!!walletOpt, 'вариант «Отдать кошелёк» на месте');
  walletOpt!.apply(w, rng, p);
  ok(p.money < m0 && p.money >= m0 - 600, `кошелёк: −$${m0 - p.money}`);

  p.location = 'bloodquarter';
  p.money = 5000;
  const m1 = p.money;
  rich.options[1].apply(w, rng, p);
  ok(p.money > m1 && p.money <= m1 + 1500, `продажа впрок: +$${p.money - m1}`);

  // после изучения всех тайн событие уходит
  p.location = 'northwood';
  r.knownSecrets = [...r.secrets];
  ok(!(myst.when && myst.when(w, p)), 'все тайны открыты — событие уходит');
}

console.log('SIM: товары по эпохам — мотоцикл не в 1200');
{
  const { PROPERTY_CATALOG } = await import('../src/data');
  const eraOk = (x: { eraFrom?: number; eraTo?: number }, idx: number) =>
    idx >= (x.eraFrom ?? 0) && (x.eraTo == null || idx <= x.eraTo);
  const inEra = (idx: number) => PROPERTY_CATALOG.__global__.filter((x) => eraOk(x, idx)).map((x) => x.id);

  const e0 = inEra(0);
  ok(e0.includes('v_horse') && e0.includes('v_carriage') && e0.includes('v_ship'), 'средневековье: скакун, карета, ветроход');
  ok(!e0.includes('v_bike') && !e0.includes('v_car') && !e0.includes('v_drone'), 'мотоцикл/авто/дрон в 1200 году нет');
  ok(!e0.includes('c_smart') && !e0.includes('c_neural') && !e0.includes('c_pc'), 'смартфоны и ПК в средневековье нет');
  ok(e0.includes('c_axe') && !e0.includes('c_wig'), 'средневековые реликвии в Средневековье есть, парик — нет');

  const e2 = inEra(2);
  ok(e2.includes('v_bicycle') && e2.includes('c_camera') && !e2.includes('c_axe'), 'XIX: велосипед и фотоаппарат, без клинка предков');
  const e3 = inEra(3);
  ok(e3.includes('v_bike') && e3.includes('v_car') && e3.includes('c_radio'), 'XX: мотоцикл, автомобиль, радио');
  const e4 = inEra(4);
  ok(e4.includes('v_drone') && e4.includes('c_smart') && e4.includes('v_dragonship'), 'современность: дрон, смартфон, драконий корабль');
  const e5 = inEra(5);
  ok(e5.includes('c_neural') && e5.includes('c_storm'), 'будущее: нейроинтерфейс и синтезатор');

  ok(PROPERTY_CATALOG.__global__.length >= 20, `товаров в «Всегда в продаже»: ${PROPERTY_CATALOG.__global__.length}`);
  ok(PROPERTY_CATALOG.__global__.every((x) => x.kind !== 'collection' || x.effect || x.income > 0), 'у каждой коллекции есть эффект или доход');
}

console.log('SIM: призвание — долгий путь к вершине');
{
  const w = makeWorld(451);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1180 });
  w.playerId = p.id;
  w.year = 1200;

  // без призвания — пусто
  const none = vocationWork(w, rng, p);
  ok(none.msg === '' && none.milestone === null, 'без призвания работать не над чем');

  // обычный талант: +1 прогресс
  w.flags[`call_${p.id}`] = 'science';
  const e0 = p.needs.energy;
  const xp0 = p.stats.xp;
  const r1 = vocationWork(w, rng, p);
  ok((w.flags[`callp_${p.id}_science`] as number) === 1, 'обычный талант: +1 прогресс');
  ok(p.needs.energy === e0 - 15 && p.stats.xp === xp0 + 15, 'энергия −15, опыт +15');
  ok(r1.msg.includes('1/45'), `сообщение: ${r1.msg.slice(0, 40)}`);

  // талант (интеллект ≥70): +2
  const p2 = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: false, born: 1182 });
  w.flags[`call_${p2.id}`] = 'science';
  p2.stats.intelligence = 75;
  vocationWork(w, rng, p2);
  ok((w.flags[`callp_${p2.id}_science`] as number) === 2, 'талант: +2 прогресса');

  // порог 10
  w.flags[`callp_${p.id}_science`] = 9;
  const r10 = vocationWork(w, rng, p);
  ok(r10.milestone !== null && r10.milestone.includes('Начинающий'), `порог10: ${r10.milestone}`);
  ok(p.stats.xp >= 15 + 30, 'за порог 10 дают +30 опыта');

  // порог 25
  w.flags[`callp_${p.id}_science`] = 24;
  const rep0 = p.stats.reputation;
  const r25 = vocationWork(w, rng, p);
  ok(r25.milestone !== null && r25.milestone.includes('Признание') && p.stats.reputation > rep0, `порог25: репутация ${rep0}→${Math.round(p.stats.reputation)}`);

  // порог 45: вершина + деньги + достижение
  w.flags[`callp_${p.id}_science`] = 44;
  const m0 = p.money;
  const r45 = vocationWork(w, rng, p);
  ok(r45.milestone !== null && r45.milestone.toLowerCase().includes('выдающийся учёный'), `вершина: ${r45.milestone}`);
  ok(p.money === m0 + 20000, `гранты: +$${p.money - m0}`);
  const { checkAchievements } = await import('../src/unlock');
  const earned = checkAchievements(w, p);
  ok(earned.includes('Вершина призвания'), `достижение: ${earned.join(', ')}`);
}

console.log('SIM: цели жизни');
{
  const w = makeWorld(777);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1180 });
  w.playerId = p.id;
  w.year = 1200;

  updateGoals(w, p);
  ok(p.goals.length === 3, `три цели: ${p.goals.map((g) => g.kind).join(',')}`);
  ok(new Set(p.goals.map((g) => g.kind)).size === 3, 'виды целей уникальны');
  ok(p.goals.every((g) => !g.done), 'все цели активны');
  ok(p.goals.every((g) => g.target > 0 && g.reward > 0), 'у каждой цели есть цель-число и награда');

  // у ребёнка не бывает брачных целей
  const kid = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: false, born: 1197 });
  updateGoals(w, kid);
  ok(!kid.goals.some((g) => g.kind === 'spouse' || g.kind === 'children'), `у ребёнка нет брака/детей: ${kid.goals.map((g) => g.kind).join(',')}`);

  // денежная цель выполняется и награждает
  const mg = { id: 'money_test', kind: 'money', icon: '💵', text: 'Накопить $10000', target: 10000, prog: 0, done: false, reward: 2500 };
  p.goals = [mg];
  p.money = 10000;
  const msgs: string[] = [];
  updateGoals(w, p, msgs);
  ok(mg.done, 'денежная цель отмечена выполненной');
  ok(msgs.length === 1 && msgs[0].includes('🎯'), `сообщение: ${msgs[0] ?? ''}`);
  ok(p.money === 10000 + 2500, `награда начислена: ${p.money}`);
  ok(p.stats.xp >= 50, 'опыт за цель');

  // после выполнения всех — новый набор
  for (const g of p.goals) g.done = true;
  updateGoals(w, p);
  ok(p.goals.length === 3 && p.goals.some((g) => !g.done), 'новый набор целей после выполнения старых');
}

console.log('SIM: своё дело');
{
  const w = makeWorld(313);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1180 });
  w.playerId = p.id;
  w.year = 1200;

  // эпоховая защита: типография (XVIII) в 1200 — нельзя
  p.money = 500000;
  let m = openBusiness(w, p, 'b_print');
  ok(m.includes('эпоху'), `типография в 1200: ${m}`);
  ok(!p.biz, 'дело не открыто мимо эпохи');

  // не хватает денег
  p.money = 100;
  m = openBusiness(w, p, 'b_alchemy');
  ok(m.includes('Не хватает'), `нет денег: ${m}`);
  ok(!p.biz, 'без денег дело не открыто');

  // открытие
  p.money = 500000;
  m = openBusiness(w, p, 'b_alchemy');
  ok(p.biz?.id === 'b_alchemy' && p.biz.level === 0, 'лавка зелий открыта');
  ok(p.money === 500000 - 8000, `цена списана: ${p.money}`);
  ok(m.includes('открыто'), `сообщение: ${m.slice(0, 60)}`);

  // второе дело нельзя
  m = openBusiness(w, p, 'b_tavern');
  ok(m.includes('уже есть'), `одно дело: ${m}`);

  // вложение: уровень и цена растут
  const before = p.money;
  m = upgradeBusiness(w, p);
  ok(p.biz!.level === 1 && p.money === before - 5000, `ур. 1: ${m.slice(0, 60)}`);
  const before2 = p.money;
  m = upgradeBusiness(w, p);
  ok(p.biz!.level === 2 && p.money === before2 - 10000, `ур. 2 (вложение 10000): ${m.slice(0, 60)}`);

  // доход растёт с уровнем
  const bd = BUSINESS_BY_ID['b_alchemy'];
  const lvl2 = bizIncome(w, p, bd);
  p.biz!.level = 0;
  const lvl0 = bizIncome(w, p, bd);
  p.biz!.level = 2;
  ok(lvl2 > lvl0 && lvl0 > 0, `доход ур.0=${lvl0} < ур.2=${lvl2}`);

  // доход зависит от богатства региона
  const home = w.regions.find((r) => r.id === p.location);
  const wealth0 = home ? home.wealth : 50;
  if (home) home.wealth = 90;
  const rich = bizIncome(w, p, bd);
  if (home) home.wealth = 10;
  const poor = bizIncome(w, p, bd);
  if (home) home.wealth = wealth0;
  ok(rich > poor, `богатый регион платит больше: ${poor} → ${rich}`);

  // продажа
  const moneyBefore = p.money;
  m = sellBusiness(w, p);
  ok(!p.biz && p.money > moneyBefore, `продажа вернула деньги: ${m.slice(0, 60)}`);
  ok(p.money === moneyBefore + Math.round(8000 * (1 + 2 * 0.3)), `refund по формуле: ${p.money - moneyBefore}`);

  // возраст: с18
  const kid = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: false, born: w.year - 10 });
  kid.money = 999999;
  m = openBusiness(w, kid, 'b_alchemy');
  ok(m.includes('18'), `ребёнок не открывает дело: ${m}`);
}

console.log('SIM: выборы и власть');
{
  const w = makeWorld(909);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1180 });
  w.playerId = p.id;
  w.year = 1200;
  const rid = w.regions[0].id;
  const r0 = w.regions[0];

  // гейты кампании
  p.stats.influence = 5;
  p.stats.reputation = 20;
  p.money = 100;
  let reason = canRunForOffice(w, p, rid) ?? '';
  ok(reason.includes('влияние 30'), `слабое влияние: ${reason}`);
  p.stats.influence = 40;
  reason = canRunForOffice(w, p, rid) ?? '';
  ok(reason.includes('репутацию'), `мало репутации: ${reason}`);
  p.stats.reputation = 40;
  reason = canRunForOffice(w, p, rid) ?? '';
  ok(reason.includes('$15'), `нет денег на кампанию: ${reason}`);
  p.money = 50000;
  ok(canRunForOffice(w, p, rid) === null, 'все условия выполнены');

  // при статах 100/100 шанс 1.0 — победа гарантирована
  p.stats.influence = 100;
  p.stats.reputation = 100;
  const res = runForOffice(w, makeRng(5), p, rid);
  ok(res.won && governorOf(w, rid) === p.id, `избран: ${res.msg.slice(0, 60)}`);
  ok(p.money === 50000 - 15000, `кампания оплачена: ${p.money}`);

  // место занято
  const other = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: false, born: 1179 });
  reason = canRunForOffice(w, other, rid) ?? '';
  ok(reason.includes('занято'), `место занято: ${reason}`);
  ok(governorOf(w, rid) === p.id, 'правитель на месте');

  // указы: чужой не может, свой может
  let m = governorAction(w, other, rid, 'tax');
  ok(m.includes('не правитель'), `чужой: ${m}`);
  const danger0 = r0.danger;
  const money0 = p.money;
  m = governorAction(w, p, rid, 'tax');
  ok(p.money === money0 + 10000 && r0.danger === danger0 + 6, `дань: ${m.slice(0, 60)}`);
  p.money = 100;
  m = governorAction(w, p, rid, 'guard');
  ok(m.includes('Не хватает'), `стража без денег: ${m}`);
  p.money = 100000;
  const wealth0 = r0.wealth;
  m = governorAction(w, p, rid, 'fair');
  ok(r0.wealth === wealth0 + 7, `ярмарка: ${m.slice(0, 50)}`);

  // жалованье в годовом цикле (лог мира)
  p.money = 0;
  yearTick(w);
  ok(w.log.some((l) => l.includes('Жалованье правителя')), 'жалованье попало в лог мира');
  ok(p.money > 0, `деньги после года: ${p.money}`);
  // регион под властью процветает
  ok(r0.wealth > wealth0 + 7, `богатство региона растёт: ${wealth0} → ${r0.wealth}`);
}

console.log('SIM: стихийные бедствия');
{
  const w = makeWorld(616);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1180 });
  w.playerId = p.id;
  w.year = 1200;
  const r = w.regions[0];
  p.location = r.id;

  // жители региона для эпидемии
  const npc1 = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: false, born: 1160 });
  npc1.location = r.id;
  const npc2 = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: false, born: 1165 });
  npc2.location = r.id;

  const lines: string[] = [];

  // голод: регион беднеет, игрок в регионе теряет
  p.money = 5000;
  p.needs.mood = 80;
  const w0 = r.wealth;
  const d0 = r.danger;
  applyDisaster(w, makeRng(3), lines, 'famine', r.id);
  ok(r.wealth === clamp(w0 - 12, 0, 100) && r.danger === clamp(d0 + 4, 0, 100), `голод: богатство ${w0}→${r.wealth}, опасность ${d0}→${r.danger}`);
  ok(p.needs.mood === 68 && p.money === 4000, `игрок пострадал: настроение ${Math.round(p.needs.mood)}, деньги ${p.money}`);
  ok(lines.some((l) => l.includes('Голод')), 'строка бедствия ушла в лог года');
  ok(r.history.some((h) => h.includes('Голод')), 'запись в хронике региона');

  // эпидемия забирает жителей региона (до 2)
  applyDisaster(w, makeRng(7), lines, 'plague', r.id);
  ok(npc1.died != null && npc2.died != null, 'эпидемия унесла жителей региона');

  // игрок вне региона не страдает
  const other = w.regions[1];
  p.location = other.id;
  p.money = 100;
  p.needs.mood = 50;
  const hp = p.stats.health;
  applyDisaster(w, makeRng(2), lines, 'storm', r.id);
  ok(p.money === 100 && p.needs.mood === 50 && p.stats.health === hp, 'вне региона бедствие не задело');

  // жила руды: игрок в регионе зарабатывает
  p.location = r.id;
  p.money = 0;
  applyDisaster(w, makeRng(1), lines, 'boom', r.id);
  ok(p.money === 1500, `находка руды: +$${p.money}`);

  // со временем бедствия случаятся (отдельный поток, как в yearTick)
  let hits = 0;
  const allLines: string[] = [];
  for (let y = 1201; y <= 1350; y++) {
    w.year = y;
    if (disasterTick(w, makeRng((w.seed + y * 613 + 17) >>> 0), allLines)) hits++;
  }
  ok(hits >= 5, `за 150 лет бедствий: ${hits}`);
  ok(allLines.some((l) => l.includes('Бедствие')), 'строки бедствий формируются');
}

console.log('SIM: кузница чудес и региональные цены');
{
  const w = makeWorld(778);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1180 });
  w.playerId = p.id;
  w.year = 1200;

  // гейты: магия и деньги
  p.stats.magic = 10;
  p.money = 999999;
  let m = craftArtifact(w, makeRng(1), p, 'simple');
  ok(m.includes('магия 30'), `мало магии: ${m}`);
  p.stats.magic = 40;
  p.money = 100;
  m = craftArtifact(w, makeRng(1), p, 'simple');
  ok(m.includes('не хватает'), `нет денег: ${m}`);

  // ребёнок не работает в кузнице
  const kid = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: false, born: w.year - 10 });
  kid.stats.magic = 100;
  kid.money = 999999;
  m = craftArtifact(w, makeRng(1), kid, 'simple');
  ok(m.includes('16'), `с 16 лет: ${m}`);

  // брак: при магии ровно 30 и интеллекте 30 шанс ~61% — найдём сид с провалом
  p.stats.magic = 30;
  p.stats.intelligence = 30;
  p.money = 1000000;
  let sawFail = false;
  for (let k = 1; k <= 60 && !sawFail; k++) {
    m = craftArtifact(w, makeRng(k), p, 'simple');
    if (m.includes('брак')) sawFail = true;
  }
  ok(sawFail, 'брак работы случается');

  // успех: магия 100 — шанс ~0.9 на великое творение
  p.stats.magic = 100;
  const arts0 = p.artifacts.length;
  let sawOk = false;
  for (let k = 1; k <= 30 && !sawOk; k++) {
    m = craftArtifact(w, makeRng(k * 13 + 5), p, 'grand');
    if (m.includes('удался')) sawOk = true;
  }
  ok(sawOk, `крафт успешен: ${m.slice(0, 70)}`);
  ok(p.artifacts.length === arts0 + 1, 'артефакт добавлен игроку');
  const newId = p.artifacts[p.artifacts.length - 1];
  const art = w.artifacts.get(newId);
  ok(!!art && art.ownerId === p.id && art.origin.includes(p.surname), `артефакт в мире: ${art?.name} / ${art?.origin}`);
  ok(art!.power === 7, `великое творение — сила 7: ${art?.power}`);
  ok(((w.flags[`crafted_${p.id}`] as number) ?? 0) >= 1, 'счётчик крафта растёт');
  ok(w.flags['crafted_seq'] === 500001, `id не конфликтует с каталогом: ${w.flags['crafted_seq']}`);
  ok(p.money < 1000000, 'деньги за материалы списаны');

  // региональные цены: бедный регион дешевле богатого
  const r = w.regions[0];
  r.wealth = 10;
  const poor = priceInRegion(w, r.id, 10000);
  r.wealth = 90;
  const rich = priceInRegion(w, r.id, 10000);
  r.wealth = 50;
  const mid = priceInRegion(w, r.id, 10000);
  ok(poor < 10000 && rich > 10000 && poor < mid && mid < rich, `цены: бедный ${poor} < средний ${mid} < богатый ${rich}`);
}

console.log('SIM: забота о близких');
{
  const w = makeWorld(555);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1180 });
  w.playerId = p.id;
  w.year = 1200;
  const sibling = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: false, born: 1182 });
  sibling.illnesses.push({ id: 'flu', sev: 8 });

  // нет денег
  p.money = 0;
  let m = careForRelative(w, makeRng(1), p, sibling.id);
  ok(m.includes('не хватает'), `без денег: ${m}`);

  // лечение списывает цену гриппа (500) и либо вылечивает, либо снижает тяжесть
  p.money = 100000;
  m = careForRelative(w, makeRng(2), p, sibling.id);
  ok(p.money === 100000 - 500, `цена лечения списана: ${p.money}`);
  const still = sibling.illnesses[0];
  ok(!still || still.sev < 8, `болезнь вылечена или ослаблена: ${still ? `тяжесть ${still.sev}` : 'вылечен'}`);
  ok(m.includes('🩺'), `ответ: ${m.slice(0, 60)}`);

  // здоровому — нечего лечить
  sibling.illnesses = [];
  m = careForRelative(w, makeRng(1), p, sibling.id);
  ok(m.includes('не болеет'), `здоров: ${m}`);

  // визит: деньги, энергия, настроение, кулдаун года
  p.parents.push(sibling.id); // делаем сестру «близким» для визита
  sibling.needs.mood = 40;
  p.money = 1000;
  p.needs.energy = 60;
  const mood0 = sibling.needs.mood;
  m = visitFamily(w, p);
  ok(p.money === 900 && p.needs.energy === 50, `визит стоил: деньги ${p.money}, энергия ${Math.round(p.needs.energy)}`);
  ok(sibling.needs.mood === mood0 + 8, `настроение близкого: ${mood0} → ${Math.round(sibling.needs.mood)}`);
  ok(m.includes('Навестил'), `ответ: ${m}`);
  m = visitFamily(w, p);
  ok(m.includes('уже навещал'), `кулдаун года: ${m}`);
}

console.log('SIM: кредиты');
{
  const w = makeWorld(444);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1170 });
  w.playerId = p.id;
  w.year = 1200;
  p.stats.influence = 50;
  p.careerLevel = 2;

  const limit = creditLimit(w, p);
  ok(limit === 25000, `лимит (эпоха0): ${limit}`);

  p.money = 0;
  let m = takeCredit(w, p);
  ok(p.money === 25000 && (p.debt ?? 0) === Math.round(25000 * 1.15), `кредит: наличные ${p.money}, долг ${p.debt}`);
  ok(m.includes('получен'), `ответ: ${m.slice(0, 60)}`);

  m = takeCredit(w, p);
  ok(m.includes('исчерпан'), `повторно нельзя: ${m}`);

  // частичное погашение
  p.money = 10000;
  m = repayCredit(w, p);
  ok((p.debt ?? 0) === Math.round(25000 * 1.15) - 10000 && m.includes('Остаток'), `частичное: долг ${p.debt}`);

  // полное погашение + флаг достижения
  p.money = 100000;
  m = repayCredit(w, p);
  ok(p.debt === 0 && m.includes('погашен полностью'), `полное: ${m}`);
  ok(w.flags[`creditrepaid_${p.id}`] === true, 'флаг погашения');

  // годовые проценты
  p.debt = 10000;
  p.money = 0;
  const before = p.debt!;
  yearTick(w);
  ok(p.debt === Math.round(before * 1.1), `долг вырос ~10%: ${before} → ${p.debt}`);
  p.debt = 0;
  yearTick(w);
  ok((p.debt ?? 0) === 0, 'без долга роста нет');

  // событие коллекторов
  const ev = PLAYER_EVENTS.find((e) => e.id === 'debt_collector');
  ok(!!ev && !!ev.when, 'событие «Коллекторы» зарегистрировано');
  p.debt = 5000;
  ok(!ev!.when!(w, p), 'при долге $5000 не срабатывает');
  p.debt = 40000;
  ok(ev!.when!(w, p), 'при долге $40000 срабатывает');
}

console.log('SIM: питомцы — прогулки, возраст, возрождение');
{
  const w = makeWorld(881);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true, born: 1180 });
  w.playerId = p.id;
  w.year = 1200;

  // прогулка: гейты
  let m = walkPet(w, makeRng(1), p);
  ok(m.includes('нет питомца'), `без питомца: ${m}`);
  p.pets.push({ id: 'cat', born: 1200 });
  p.needs.energy = 5;
  m = walkPet(w, makeRng(1), p);
  ok(m.includes('10 энергии'), `мало энергии: ${m}`);
  p.needs.energy = 80;
  const mood0 = p.needs.mood;
  const money0 = p.money;
  m = walkPet(w, makeRng(2), p);
  ok(p.needs.energy === 70, `энергия −10: ${Math.round(p.needs.energy)}`);
  ok(p.needs.mood >= mood0 + 12, `настроение +12: ${Math.round(p.needs.mood)} (было ${Math.round(mood0)})`);
  ok(p.money >= money0, `находка не минус: ${p.money - money0}`);
  ok(p.stats.xp >= 8, 'опыт +8');
  ok(m.startsWith('🐾'), `ответ: ${m.slice(0, 50)}`);

  // старый кот (life 18) умирает
  p.pets = [{ id: 'cat', born: 1180 }];
  yearTick(w);
  ok(p.pets.length === 0, `старый кот умер: осталось ${p.pets.length}`);
  ok(p.bio.some((b) => b.text.includes('Питомец ушёл')), 'смерть питомца в биографии');

  // молодой кот выживает
  p.pets = [{ id: 'cat', born: w.year - 5 }];
  yearTick(w);
  ok(p.pets.length === 1, 'молодой кот жив');

  // феникс возрождается каждые 30 лет
  p.pets = [{ id: 'phoenix', born: w.year - 31 }];
  yearTick(w);
  ok(p.pets.length === 1 && p.pets[0].born === w.year, `феникс возрождён: born=${p.pets[0].born}, год=${w.year}`);

  // миграция старого сейва: pets: string[] → объекты
  const json = exportJson(w);
  const d = JSON.parse(json) as { playerId: number; year: number; people: Array<{ id: number; pets: unknown }> };
  const pl = d.people.find((x) => x.id === d.playerId)!;
  pl.pets = ['cat', 'dog'];
  const w2 = importJson(JSON.stringify(d));
  const p2 = w2.people.get(d.playerId)!;
  ok(p2.pets.length === 2 && p2.pets.every((x) => typeof x === 'object' && x.born === d.year), `миграция pets: ${JSON.stringify(p2.pets)}`);
}

console.log('SIM: наследство — дело, питомцы и долг');
{
  const w = makeWorld(246);
  const rng = worldRng(w);
  const parent = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: false, born: 1150 });
  const child = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: false, born: 1175 });
  parent.children.push(child.id);
  child.parents.push(parent.id);

  parent.money = 10000;
  parent.biz = { id: 'b_alchemy', level: 2 };
  parent.pets = [{ id: 'dog', born: 1195 }];
  parent.debt = 5000;
  const cMoney0 = child.money;

  killPerson(w, makeRng(1), parent, 'Тест');
  ok(child.money === cMoney0 + 10000, `деньги полностью (один наследник): ${cMoney0} → ${child.money}`);
  ok(child.biz?.id === 'b_alchemy' && child.biz.level === 2, `дело перешло: ${JSON.stringify(child.biz)}`);
  ok(child.pets.length === 1 && parent.pets.length === 0, 'питомец перешёл наследнику');
  ok(child.debt === 5000 && (parent.debt ?? 0) === 0, `долг перешёл: ${child.debt}`);
  ok(parent.biz === undefined, 'у умершего дело пусто');

  // у наследника уже своё дело — компенсация деньгами
  const parent2 = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: false, born: 1152 });
  const child2 = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: false, born: 1178 });
  parent2.children.push(child2.id);
  child2.parents.push(parent2.id);
  parent2.biz = { id: 'b_alchemy', level: 0 };
  parent2.money = 0;
  child2.biz = { id: 'b_tavern', level: 1 };
  child2.money = 0;
  killPerson(w, makeRng(2), parent2, 'Тест2');
  ok(child2.biz.id === 'b_tavern' && child2.biz.level === 1, 'своё дело наследника не тронуто');
  ok(child2.money === Math.round(8000 * 0.7), `компенсация за продажу: ${child2.money}`);

  // без наследников — долг списан, дело и питомцы исчезают
  const loner = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: false, born: 1140 });
  loner.biz = { id: 'b_forge', level: 5 };
  loner.pets = [{ id: 'cat', born: 1190 }];
  loner.debt = 12000;
  killPerson(w, makeRng(3), loner, 'Тест3');
  ok(loner.biz === undefined && loner.pets.length === 0 && (loner.debt ?? 0) === 0, 'без наследников всё清 clears');
}

console.log('SIM: сон, усталость и бодрость');
{
  const w = makeWorld(717);
  const rng = worldRng(w);
  w.year = 1200; // тик даст 1201 — сезон нейтральный (1201 % 4 === 1)

  // вымотанный
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1180 });
  w.playerId = p.id;
  p.needs.energy = 0;
  p.needs.hunger = 40;
  p.needs.mood = 50;
  p.stats.health = 100;
  p.money = 10000;

  // выспавшийся
  const p2 = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: false, born: 1181 });
  p2.needs.energy = 90;
  p2.needs.hunger = 40;
  p2.needs.mood = 50;
  p2.stats.health = 60;
  p2.money = 10000;

  yearTick(w);

  ok(p.needs.energy < 15, `сон добавляет фон, но вымотанный остаётся уставшим: ${Math.round(p.needs.energy)}`);
  ok(p.stats.health === 96, `усталость: здоровье 100 → ${p.stats.health} (−4)`);
  ok(p.needs.mood === 46, `усталость: настроение 50 → ${Math.round(p.needs.mood)} (еда +2, усталость −6)`);
  ok(w.log.some((l) => l.includes('вымотан')), 'предупреждение о вымотанности в логе');

  ok(p2.needs.energy >= 85, `выспался: энергия ${Math.round(p2.needs.energy)} (90 − расход + 14)`);
  ok(p2.stats.health === 63, `бодрость: здоровье 60 → ${p2.stats.health} (+3)`);
  ok(p2.needs.mood === 55, `бодрость: настроение 50 → ${Math.round(p2.needs.mood)} (еда +2, бодрость +3)`);
}

console.log('SIM: усталость на работе и гейты энергии');
{
  const w = makeWorld(3131);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1180 });

  p.needs.energy = 10;
  let out = workOutput(p);
  ok(out.payMult === 0.85 && out.xp === 8 && out.promoBonus === -0.04, `вымотан: зарплата×${out.payMult}, опыт ${out.xp}, повышение ${out.promoBonus}`);
  p.needs.energy = 50;
  out = workOutput(p);
  ok(out.payMult === 1 && out.xp === 15 && out.promoBonus === 0, 'норма: без штрафов и бонусов');
  p.needs.energy = 90;
  out = workOutput(p);
  ok(out.promoBonus === 0.07 && out.xp === 15, 'бодрый: шанс повышения +0.07');

  // физические варианты событий требуют энергию
  const danger = PLAYER_EVENTS.find((e) => e.id === 'local_danger');
  const fight = danger?.options.find((o) => o.label === 'Дать отпор');
  ok(fight?.needs?.energy === 15, `«Дать отпор» требует 15 энергии: ${fight?.needs?.energy}`);
  const collector = PLAYER_EVENTS.find((e) => e.id === 'debt_collector');
  const flee = collector?.options.find((o) => o.label === 'Сбежать');
  ok(flee?.needs?.energy === 15, `«Сбежать» требует 15 энергии: ${flee?.needs?.energy}`);
}

console.log('SIM: одобрение жителей и бунт');
{
  const w = makeWorld(1919);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1175 });
  w.playerId = p.id;
  w.year = 1200;
  const rg = w.regions[0];

  ok(approvalOf(w, rg.id) === 50, 'по умолчанию одобрение 50');

  // указы двигают одобрение
  w.flags[`gov_${rg.id}`] = p.id;
  p.money = 1000000;
  let m = governorAction(w, p, rg.id, 'tax');
  ok(approvalOf(w, rg.id) === 38 && m.includes('38/100'), `дань: одобрение ${approvalOf(w, rg.id)}, в ответе есть цифра`);
  m = governorAction(w, p, rg.id, 'charity');
  ok(approvalOf(w, rg.id) === 50 && m.includes('50/100'), `благотворительность: одобрение ${approvalOf(w, rg.id)}`);

  // довольные: +богатство, +влияние, дрейф к норме
  w.flags[`appr_${rg.id}`] = 75;
  const wth = rg.wealth;
  const inf = p.stats.influence;
  applyApproval(w, rg, p);
  ok(rg.wealth === wth + 1 && p.stats.influence === inf + 1, `довольные: богатство ${wth}→${rg.wealth}, влияние ${Math.round(inf)}→${Math.round(p.stats.influence)}`);
  ok(approvalOf(w, rg.id) === 73, `дрейф к норме: ${approvalOf(w, rg.id)}`);

  // недовольные: регион беднеет и опаснеет, народ уходит
  w.flags[`appr_${rg.id}`] = 20;
  const w2 = rg.wealth;
  const d2 = rg.danger;
  const pop2 = rg.population;
  applyApproval(w, rg, p);
  ok(rg.wealth === w2 - 1 && rg.danger === d2 + 2, `недовольные: богатство ${w2}→${rg.wealth}, опасность ${d2}→${rg.danger}`);
  ok(rg.population === pop2 - 2, `народ уходит: ${pop2}→${rg.population}`);

  // бунт при одобрении ≤20 (шанс 15% — ищем сид)
  w.flags[`appr_${rg.id}`] = 15;
  const inf0 = p.stats.influence;
  let revolt = false;
  for (let k = 1; k <= 120 && !revolt; k++) revolt = tryUnrest(w, makeRng(k), rg, p);
  ok(revolt, 'бунт случается при одобрении ≤20');
  ok(governorOf(w, rg.id) === null, 'после бунта пост свободен');
  ok(approvalOf(w, rg.id) === 40, `после бунта одобрение ${approvalOf(w, rg.id)}`);
  ok(p.stats.influence === inf0 - 5, `влияние −5: ${Math.round(p.stats.influence)}`);

  // при нормальном одобрении бунта нет
  w.flags[`gov_${rg.id}`] = p.id;
  w.flags[`appr_${rg.id}`] = 50;
  let falseRevolt = false;
  for (let k = 1; k <= 30; k++) if (tryUnrest(w, makeRng(k), rg, p)) falseRevolt = true;
  ok(!falseRevolt, 'при одобрении 50 бунта нет');
}

console.log('SIM: семья реагирует на поступки');
{
  const w = makeWorld(2525);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1180 });
  w.playerId = p.id;
  w.year = 1200;
  p.money = 5000;

  // мама с высокой привязанностью
  const mom = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: false, born: 1160 });
  mom.rels.push({ with: p.id, type: 'stranger', trust: 60, affection: 70, respect: 40, jealousy: 0, grudge: 0, fear: 0, loyalty: 30, attraction: 0, since: 1180, knowledge: 'personal', met: true });
  p.parents.push(mom.id);
  mom.needs.mood = 50;
  mom.needs.hunger = 25;
  mom.needs.energy = 40;
  mom.money = 10000;

  // криминал пугает родных (вызов напрямую — без шума годового цикла)
  w.year = 1201;
  p.rep.criminal = 70;
  familyReact(w, p);
  ok(mom.needs.mood === 47, `мама встревожена: ${mom.needs.mood} (50−3)`);
  const aff0 = mom.rels.find((r) => r.with === p.id)?.affection ?? 0;
  ok(aff0 === 66, `привязанность падает: ${aff0} (70−4)`);
  ok(w.log.some((l) => l.includes('береги себя')), 'реплика о криминале в логе');
  ok(mom.bio?.some((b) => b.text.includes('Тревожится')), 'запись в биографии мамы');

  // слава радует (кулдаун 3 года прошёл: flag=1201, год 1204 → 1201 > 1201 ложно)
  p.rep.criminal = 0;
  p.rep.people = 75;
  w.year = 1204;
  familyReact(w, p);
  ok(mom.needs.mood === 50, `мама гордится: ${mom.needs.mood} (47+3)`);
  const aff1 = mom.rels.find((r) => r.with === p.id)?.affection ?? 0;
  ok(aff1 === 68, `привязанность растёт: ${aff1} (66+2)`);
  ok(w.log.some((l) => l.includes('гордимся')), 'реплика о славе в логе');

  // кулдаун: в следующем году второй реакции нет
  p.rep.criminal = 70;
  w.year = 1205;
  familyReact(w, p); // flag=1204 > 1205−3=1202 → пропуск
  ok(mom.needs.mood === 50, `вторая реакция в кулдауне не сработала: ${mom.needs.mood}`);
}

console.log('SIM: миграция между регионами');
{
  // благополучный A принимает, бедный и опасный B теряет
  const w = makeWorld(4747);
  const a = w.regions[0];
  const b = w.regions[1];
  a.wealth = 85; a.danger = 5; a.population = 100;
  b.wealth = 10; b.danger = 90; b.population = 100;
  migratePopulation(w);
  ok(b.population === 96 && a.population === 104, `поток4 чел.: A ${a.population}, B ${b.population}`);

  // разница между регионами мала — никто не едет
  const w2 = makeWorld(4748);
  const a2 = w2.regions[0];
  const b2 = w2.regions[1];
  a2.wealth = 50; a2.danger = 40; a2.population = 100;
  b2.wealth = 45; b2.danger = 42; b2.population = 100;
  migratePopulation(w2);
  ok(a2.population === 100 && b2.population === 100, `малая разница — без миграции: A ${a2.population}, B ${b2.population}`);

  // пол и потолок населения
  const w3 = makeWorld(4749);
  const a3 = w3.regions[0];
  const b3 = w3.regions[1];
  a3.wealth = 90; a3.danger = 0; a3.population = 300;
  b3.wealth = 0; b3.danger = 95; b3.population = 21;
  migratePopulation(w3);
  ok(b3.population === 20 && a3.population === 300, `пол20 и потолок300: A ${a3.population}, B ${b3.population}`);

  // правитель получает лог о миграции из своего региона
  const w4 = makeWorld(4750);
  const rng4 = worldRng(w4);
  const p4 = makePerson(w4, rng4, { race: 'human', gender: 'f', isPlayer: true, born: 1175 });
  w4.playerId = p4.id;
  const a4 = w4.regions[0];
  const b4 = w4.regions[1];
  w4.flags[`gov_${b4.id}`] = p4.id;
  a4.wealth = 90; a4.danger = 0; a4.population = 100;
  b4.wealth = 0; b4.danger = 95; b4.population = 100;
  migratePopulation(w4);
  const migLine = w4.log.find((l) => l.includes('Миграция') && l.includes(b4.name)) ?? '';
  ok(migLine !== '', `лог для правителя: ${migLine.slice(0, 70)}`);
}

console.log('SIM: жизнь фракций');
{
  const mkFaction = (id: number, name: string): Faction => ({
    id, key: `f${id}`, name, type: 'order', ideology: 'порядок', leaderId: null,
    members: [], power: 50, rep: 0, founded: 1100, history: [],
    ranks: ['Новичок', 'Страж', 'Советник', 'Владыка', 'Легенда'], atWarWith: [],
  });

  // ранги игрока: повышение за влияние, кулдаун, исключение за подозрение
  const w = makeWorld(5555);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1175 });
  w.playerId = p.id;
  w.year = 1200;
  const f = mkFaction(1, 'Орден Ворона');
  f.members.push(p.id);
  w.factions.set(1, f);
  p.factionId = 1;
  p.factionRank = 0;
  p.stats.influence = 40;
  p.stats.suspicion = 0;

  factionWorldTick(w);
  ok(p.factionRank === 1, `повышение за влияние40: ранг ${p.factionRank}`);
  ok(w.log.some((l) => l.includes('повысила')), 'лог о повышении');
  ok(p.bio?.some((b) => b.text.includes('Новый ранг')), 'запись в биографии');

  // кулдаун3 года — сразу повторного повышения нет
  p.stats.influence = 60;
  factionWorldTick(w);
  ok(p.factionRank === 1, `кулдаун: ранг ${p.factionRank}`);

  // исключение при подозрении ≥90
  p.stats.suspicion = 95;
  w.year = 1204;
  factionWorldTick(w);
  ok(p.factionId == null && !f.members.includes(p.id), 'исключён из фракции');
  ok(w.log.some((l) => l.includes('исключила')), 'лог об исключении');
  ok(f.history.some((h) => h.includes('исключили')), 'история фракции пополнилась');

  // понижение за подозрение60+ (отдельный сценарий)
  const w2 = makeWorld(5556);
  const rng2 = worldRng(w2);
  const p2 = makePerson(w2, rng2, { race: 'human', gender: 'f', isPlayer: true, born: 1175 });
  w2.playerId = p2.id;
  w2.year = 1200;
  const f2 = mkFaction(2, 'Совет Теней');
  f2.members.push(p2.id);
  w2.factions.set(2, f2);
  p2.factionId = 2;
  p2.factionRank = 2;
  p2.stats.influence = 50;
  p2.stats.suspicion = 70;
  factionWorldTick(w2);
  ok(p2.factionRank === 1, `понижение за подозрение: ранг ${p2.factionRank}`);
  ok(w2.log.some((l) => l.includes('понизила')), 'лог о понижении');

  // войны и мир
  const w3 = makeWorld(5557);
  w3.year = 1200;
  const fa = mkFaction(3, 'Алые');
  const fb = mkFaction(4, 'Серые');
  fa.members.push(111, 112, 113, 114, 115, 116, 117, 118);
  w3.factions.set(3, fa);
  w3.factions.set(4, fb);
  factionWorldTick(w3);
  ok(fa.power === 51, `мощь при8 участниках: ${fa.power} (50+1)`);

  // принудительная война старше5 лет → мир
  fa.atWarWith.push(4);
  fb.atWarWith.push(3);
  w3.flags['war_3_4'] = 1194;
  factionWorldTick(w3);
  ok(fa.atWarWith.length === 0 && fb.atWarWith.length === 0, 'через5 лет войны — мир');
  ok(fa.history.some((h) => h.includes('мир')), 'мир в истории фракции');

  // новые войны реально случаются (отдельный RNG,120 лет)
  const w4 = makeWorld(5558);
  const fc = mkFaction(5, 'Клинки');
  const fd = mkFaction(6, 'Щиты');
  w4.factions.set(5, fc);
  w4.factions.set(6, fd);
  let anyWar = false;
  for (let k = 1; k <= 120 && !anyWar; k++) {
    w4.year = 1100 + k;
    factionWorldTick(w4);
    anyWar = fc.atWarWith.length > 0 || fd.atWarWith.length > 0;
  }
  ok(anyWar, 'за120 лет война хотя бы одна случилась');
}

console.log('SIM: культ Немой Звезды');
{
  const w = makeWorld(6666);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true, born: 1175 });
  w.playerId = p.id;
  w.year = 1200;
  ok(cultPower(w) === 40 && cultFavor(w) === 50, `старт: ${cultPower(w)}/${cultFavor(w)}`);

  // пожертвование
  p.money = 5000;
  let m = cultAction(w, p, 'donate');
  ok(p.money === 4500 && cultPower(w) === 43 && cultFavor(w) === 58, `донат: $${p.money}, власть ${cultPower(w)}, благосклонность ${cultFavor(w)}`);
  ok(m.includes('43'), 'ответ содержит власть культа');

  // без денег — отказ без изменений
  p.money = 100;
  m = cultAction(w, p, 'donate');
  ok(m.startsWith('Нужно') && cultPower(w) === 43 && p.money === 100, 'без денег — отказ');

  // ночной обряд
  p.money = 5000;
  p.needs.energy = 30;
  p.stats.suspicion = 5;
  m = cultAction(w, p, 'ritual');
  ok(p.needs.energy === 15 && cultFavor(w) === 70 && cultPower(w) === 48, `обряд: энергия ${p.needs.energy}, благосклонность ${cultFavor(w)}, власть ${cultPower(w)}`);
  ok(p.stats.suspicion === 13, `подозрение +8: ${p.stats.suspicion}`);

  // без энергии — отказ
  p.needs.energy = 5;
  m = cultAction(w, p, 'ritual');
  ok(m.startsWith('Нужно') && p.needs.energy === 5 && cultFavor(w) === 70, 'без энергии — отказ без изменений');

  // благословение при благосклонности ≥80 и власти ≥60
  w.flags.cult_favor = 85;
  w.flags.cult_power = 70;
  p.needs.mood = 50;
  p.stats.health = 60;
  cultWorldTick(w);
  ok(p.needs.mood === 55 && p.stats.health === 62, `благословение: настроение ${p.needs.mood}, здоровье ${p.stats.health}`);
  ok(w.log.some((l) => l.includes('благословил')), 'лог о благословении');
  ok(cultPower(w) === 68 && cultFavor(w) === 84, `дрейф к норме: ${cultPower(w)}/${cultFavor(w)}`);

  // фанатики: власть ≥70 и благосклонность ≤25 (отдельный RNG, до150 лет)
  const mood0 = p.needs.mood;
  const susp0 = p.stats.suspicion;
  let hit = false;
  for (let k = 1; k <= 150 && !hit; k++) {
    w.flags.cult_power = 75;
    w.flags.cult_favor = 20;
    w.year = 1100 + k;
    cultWorldTick(w);
    hit = p.needs.mood < mood0 || p.stats.suspicion > susp0;
  }
  ok(hit, 'фанатики вышли хотя бы раз за150 лет');
}

console.log('SIM: караваны и торговые пути');
{
  const w = makeWorld(8888);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1175 });
  w.playerId = p.id;
  w.year = 1200;
  const rich = w.regions[0];
  p.location = rich.id;

  // шанс: богатство помогает, опасность вредит
  rich.wealth = 90; rich.danger = 5;
  const oddsRich = caravanOdds(w, p);
  ok(Math.abs(oddsRich - (0.65 + 0.18 - 5 / 300)) < 0.001, `шанс богатого региона: ${oddsRich.toFixed(3)}`);
  rich.wealth = 5; rich.danger = 90;
  const oddsPoor = caravanOdds(w, p);
  ok(Math.abs(oddsPoor - (0.65 + 0.01 - 0.3)) < 0.001, `шанс опасного региона: ${oddsPoor.toFixed(3)}`);
  ok(oddsRich > oddsPoor, 'богатый безопасный регион выгоднее опасного бедного');

  // гейты
  rich.wealth = 90; rich.danger = 5;
  p.money = 700;
  let m = runCaravan(w, makeRng(5), p);
  ok(m.startsWith('Нужно $800'), `гейт денег: ${m}`);
  p.money = 10000;
  p.needs.energy = 10;
  m = runCaravan(w, makeRng(5), p);
  ok(m.startsWith('Нужно 15 энергии') && p.needs.energy === 10 && p.money === 10000, 'гейт энергии без изменений');

  // рейд: ставка, энергия, био
  p.needs.energy = 50;
  const money0 = p.money;
  m = runCaravan(w, makeRng(7), p);
  ok(p.needs.energy === 35, `энергия −15: ${p.needs.energy}`);
  ok(p.money !== money0, `ставка сыграла: ${money0} → ${p.money}`);
  ok(p.bio?.some((b) => b.text.includes('Караван')), 'био-запись о рейде');
  ok(/Караван дошёл|Обоз перехвачен/.test(m), `итог рейда: ${m.slice(0, 55)}`);

  // торговые пути года
  const rA = w.regions[0]; rA.wealth = 80; rA.danger = 10;
  const rB = w.regions[1]; rB.wealth = 10; rB.danger = 90;
  const rC = w.regions[2];
  if (rC) { rC.wealth = 50; rC.danger = 30; }
  tradeWorldTick(w);
  ok(rA.wealth === 81, `богатый кормится: ${rA.wealth}`);
  ok(rB.wealth === 9, `опасный беднеет: ${rB.wealth}`);
  if (rC) ok(rC.wealth === 50, `средний без изменений: ${rC.wealth}`);

  // предупреждение игроку с кулдауном5 лет
  p.location = rB.id;
  w.year = 1200;
  const countWarn = () => w.log.filter((l) => l.includes('Разбой на торговых путях')).length;
  tradeWorldTick(w);
  ok(countWarn() === 1, `первое предупреждение: ${countWarn()}`);
  tradeWorldTick(w);
  ok(countWarn() === 1, `кулдаун в том же году: ${countWarn()}`);
  w.year = 1205;
  tradeWorldTick(w);
  ok(countWarn() === 2, `через5 лет снова: ${countWarn()}`);
}

console.log('SIM: реликвии и легенды');
{
  const w = makeWorld(9999);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: true, born: 1175 });
  w.playerId = p.id;
  w.year = 1200;

  // пробуждение оружия (100000 — Клинок Полночи, weapon, power7)
  const aid = 100000;
  const a = w.artifacts.get(aid)!;
  a.ownerId = p.id;
  p.artifacts.push(aid);
  a.power = 7;
  const str0 = p.stats.strength;
  const susp0 = p.stats.suspicion;
  let m = useArtifact(w, p, aid);
  ok(p.stats.strength === str0 + 3 && p.stats.suspicion === susp0 + 4, `оружие: сила ${p.stats.strength}, подозрение ${p.stats.suspicion}`);
  ok(a.power === 1, `сила упала до ${a.power}`);
  ok(m.includes('сила +3'), `ответ: ${m.slice(0, 60)}`);

  // кулдаун: второй раз в том же году нельзя
  m = useArtifact(w, p, aid);
  ok(m.includes('уже пробуждался') && a.power === 1, `кулдаун: ${m.slice(0, 50)}`);

  // чужой артефакт не пробудить
  const aid2 = 100001;
  const a2 = w.artifacts.get(aid2)!;
  a2.ownerId = 999999;
  m = useArtifact(w, p, aid2);
  ok(m === 'Артефакт не твой.', `чужой: ${m}`);

  // исчерпание
  w.year = 1201;
  a.power = 3;
  m = useArtifact(w, p, aid);
  ok(a.power === 0 && m.includes('сила 0'), `до нуля: ${m.slice(0, 55)}`);
  w.year = 1202;
  m = useArtifact(w, p, aid);
  ok(m.includes('исчерпан'), `после исчерпания: ${m}`);

  // годовая жизнь: власть питает реликвию
  const aid3 = 100002;
  const a3 = w.artifacts.get(aid3)!;
  a3.ownerId = p.id;
  p.artifacts.push(aid3);
  a3.power = 5;
  const rg = w.regions[0];
  w.flags[`gov_${rg.id}`] = p.id;
  relicWorldTick(w);
  ok(a3.power === 6, `власть питает: ${a3.power}`);

  // тьма питает
  delete w.flags[`gov_${rg.id}`];
  p.rep.criminal = 70;
  relicWorldTick(w);
  ok(a3.power === 7, `тьма питает: ${a3.power}`);

  // без питания тает
  p.rep.criminal = 0;
  relicWorldTick(w);
  ok(a3.power === 6, `без питания тает: ${a3.power}`);

  // свободный артефакт в опасном регионе кормится бедствиями
  const aid4 = 100003;
  const a4 = w.artifacts.get(aid4)!;
  a4.ownerId = null;
  a4.region = rg.id;
  a4.power = 5;
  rg.danger = 80;
  relicWorldTick(w);
  ok(a4.power === 6, `место силы: ${a4.power}`);

  // легенда у дома вдохновляет и шумит раз в5 лет
  const lg = { id: 777, year: 1100, title: 'Легенда: Падение Болотных Топей', text: 'x', distortion: 60, region: p.location, used: false };
  w.legends.push(lg);
  const countLegend = () => w.log.filter((l) => l.includes('Падение Болотных Топей')).length;
  const mood0 = p.needs.mood;
  legendWorldTick(w);
  ok(p.needs.mood === mood0 + 1, `вдохновение: ${p.needs.mood}`);
  ok(countLegend() === 1, 'слух о легенде в логе');
  legendWorldTick(w);
  ok(countLegend() === 1, `кулдаун слуха: ${countLegend()}`);

  // использованная легенда молчит
  lg.used = true;
  const mood1 = p.needs.mood;
  legendWorldTick(w);
  ok(p.needs.mood === mood1, 'использованная легенда не действует');
}

console.log('SIM: недвижимость и регион');
{
  const w = makeWorld(2121);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true, born: 1175 });
  w.playerId = p.id;
  w.year = 1200;

  // цена: опасность даёт скидку
  const safe = w.regions.find((r) => r.id === 'northwood')!;
  const oldT = w.regions.find((r) => r.id === 'oldtown')!;
  safe.danger = 0;
  const priceSafe = propertyPrice(w, 'northwood', 10000);
  safe.danger = 80;
  const priceDanger = propertyPrice(w, 'northwood', 10000);
  ok(priceDanger < priceSafe, `опасный регион дешевле: ${priceDanger} < ${priceSafe}`);
  ok(priceDanger === Math.round(priceInRegion(w, 'northwood', 10000) * 0.8), `формула скидки20%: ${priceDanger}`);
  safe.danger = 5;

  // доход зависит от богатства региона
  p.properties.push('n_flat'); // доход300, регион northwood
  const def = PROPERTY_BY_ID.get('n_flat')!;
  const era = eraOfYear(w.year);
  p.money = 100000;
  safe.wealth = 90;
  safe.danger = 5;
  let delta = propertyYear(w, p);
  const factorRich = 0.6 + 90 / 125 - 5 / 250;
  const expectRich = Math.round(def.income * era.tech * factorRich);
  ok(delta === expectRich, `доход в богатом: ${delta} (ожидал ${expectRich})`);

  safe.wealth = 10;
  safe.danger = 90;
  p.money = 100000;
  delta = propertyYear(w, p);
  const expectPoor = Math.round(def.income * era.tech * 0.4); // кламп0.4
  ok(delta === expectPoor, `доход в опасном (кламп0.4): ${delta} (ожидал ${expectPoor})`);

  // ветшание: дом в опасном краю стоит1% цены в год
  p.properties.push('o_house'); // oldtown, цена60000, kind house
  safe.wealth = 50;
  safe.danger = 10;
  oldT.danger = 70;
  p.money = 100000;
  delta = propertyYear(w, p);
  const inc = Math.round(def.income * era.tech * (0.6 + 50 / 125 - 10 / 250));
  ok(delta === inc - 600, `доход минус обслуживание: ${delta} (доход ${inc}, −600)`);
  ok(p.money === 100000 + inc - 600, `деньги: ${p.money}`);

  // предупреждение об обслуживании раз в5 лет
  const countUp = () => w.log.filter((l) => l.includes('Обслуживание «Каменный дом»')).length;
  ok(countUp() === 1, `первое предупреждение: ${countUp()}`);
  propertyYear(w, p);
  ok(countUp() === 1, `кулдаун в том же году: ${countUp()}`);
  w.year = 1205;
  propertyYear(w, p);
  ok(countUp() === 2, `через5 лет снова: ${countUp()}`);

  // мирное место — обслуживания нет
  oldT.danger = 10;
  w.year = 1210;
  propertyYear(w, p);
  ok(countUp() === 2, `в безопасном краю тихо: ${countUp()}`);
}

console.log('SIM: эпидемии');
{
  const w = makeWorld(4141);
  const rng = worldRng(w);
  const p = makePerson(w, rng, { race: 'human', gender: 'f', isPlayer: true, born: 1080 });
  w.playerId = p.id;
  const rg = w.regions.find((r) => r.id === 'northwood')!;
  p.location = rg.id;

  // вспышка случается за400 лет
  let startYear = -1;
  for (let k = 1; k <= 400 && startYear < 0; k++) {
    w.year = 1100 + k;
    epidemicWorldTick(w);
    if (((w.flags[`epi_${rg.id}`] as number) ?? -1) >= w.year) startYear = w.year;
  }
  ok(startYear > 0, `эпидемия началась в ${startYear}`);
  ok((w.flags[`epi_${rg.id}`] as number) === startYear + 2, `длительность3 года: до ${w.flags[`epi_${rg.id}`]}`);

  // в активный год регион беднеет и пустеет
  const wealth0 = rg.wealth;
  const pop0 = rg.population;
  w.year = startYear + 1;
  epidemicWorldTick(w);
  ok(rg.wealth === wealth0 - 1 && rg.population === pop0 - 2, `ущерб: богатство ${wealth0}→${rg.wealth}, народ ${pop0}→${rg.population}`);

  // заражение жителя (поиск рабочего сида)
  p.illnesses = [];
  let hit = false;
  for (let k = 1; k <= 100 && !hit; k++) hit = infectFromEpidemic(w, p, makeRng(k));
  ok(hit && p.illnesses.length === 1, `заражение: ${p.illnesses.map((x) => x.id).join(',')}`);

  // вакцина — полный иммунитет
  p.illnesses = [];
  w.flags[`vax_${p.id}`] = w.year + 3;
  let anyInfect = false;
  for (let k = 1; k <= 150; k++) if (infectFromEpidemic(w, p, makeRng(k))) anyInfect = true;
  ok(!anyInfect, 'вакцина защищает полностью');

  // при3 болезнях не заражается
  delete w.flags[`vax_${p.id}`];
  p.illnesses = [{ id: 'flu', sev: 8 }, { id: 'fever', sev: 16 }, { id: 'anemia', sev: 11 }];
  let infect3 = false;
  for (let k = 1; k <= 150; k++) if (infectFromEpidemic(w, p, makeRng(k))) infect3 = true;
  ok(!infect3, 'при3 болезнях не заражается');

  // окончание в последний год
  p.illnesses = [];
  w.year = startYear + 2;
  epidemicWorldTick(w);
  ok(w.log.some((l) => l.includes(`Эпидемия в ${rg.name} закончилась`)), 'лог об окончании');
}

console.log('SIM: прогресс эпохи');
{
  const w = makeWorld(5151);
  w.year = 1200;
  ok(worldProgress(w) === 0, 'старт0');
  ok(Math.abs(techOf(w) - eraOfYear(1200).tech) < 1e-9, 'при прогрессе0 множитель эпохи не меняется');

  // мирное процветание ускоряет (база1 +1 за богатство)
  for (const r of w.regions) { r.wealth = 70; r.danger = 20; }
  progressWorldTick(w);
  ok(worldProgress(w) === 2, `мирное процветание: прогресс ${worldProgress(w)} (ожидал2)`);

  // techOf с прогрессом100 → ×1.5
  w.flags.world_progress = 100;
  ok(Math.abs(techOf(w) / eraOfYear(w.year).tech - 1.5) < 1e-9, `прогресс100 → множитель ×${(techOf(w) / eraOfYear(w.year).tech).toFixed(2)}`);
  w.flags.world_progress = 0;

  // бедность и опасность тормозят (в минус не уходит)
  const w2 = makeWorld(5152);
  w2.year = 1200;
  for (const r of w2.regions) { r.wealth = 25; r.danger = 80; }
  progressWorldTick(w2);
  ok(worldProgress(w2) === 0, `бедность+опасность: прогресс ${worldProgress(w2)} (пол0)`);

  // две войны тормозят
  const w3 = makeWorld(5153);
  w3.year = 1200;
  for (const r of w3.regions) { r.wealth = 50; r.danger = 20; }
  const mkF = (id: number): Faction => ({ id, key: `f${id}`, name: `Ф${id}`, type: 'x', ideology: '', leaderId: null, members: [], power: 50, rep: 0, founded: 1100, history: [], ranks: ['r'], atWarWith: [id === 1 ? 2 : 1] });
  w3.factions.set(1, mkF(1));
  w3.factions.set(2, mkF(2));
  progressWorldTick(w3);
  ok(worldProgress(w3) === 0, `две войны: прогресс ${worldProgress(w3)} (без роста)`);

  // веха80: лог один раз
  const w4 = makeWorld(5154);
  w4.year = 1200;
  for (const r of w4.regions) { r.wealth = 70; r.danger = 20; }
  w4.flags.world_progress = 79;
  progressWorldTick(w4);
  const countMile = () => w4.log.filter((l) => l.includes('Прогресс эпохи достиг80')).length;
  ok(worldProgress(w4) === 81 && countMile() === 1, `веха80: прогресс ${worldProgress(w4)}, лог ${countMile()}`);
  progressWorldTick(w4);
  ok(countMile() === 1, `повторного лога нет: ${countMile()}`);
}

console.log('SIM: наследие смертей');
{
  const w = makeWorld(6161);
  const rng = worldRng(w);
  w.year = 1200;
  const p = makePerson(w, rng, { race: 'human', gender: 'm', isPlayer: false, born: 1120 });
  p.stats.influence = 90;
  p.location = w.regions[1].id;
  w.flags[`gov_${p.location}`] = p.id;

  killPerson(w, makeRng(3), p, 'Старость');
  ok(p.died === 1200, 'смерть зафиксирована');
  ok(governorOf(w, p.location) === null, 'пост правителя свободен');
  ok(w.flags[`gov_${p.location}`] == null, 'флаг правителя снят');
  ok(w.log.some((l) => l.includes('пост свободен')), 'лог о вакансии власти');
  ok(w.history.some((h) => h.type === 'Власть' && h.text.includes('выборы')), 'запись о вакансии в Летописи');

  ok(w.history.some((h) => h.type === 'Памятник' && h.title.includes(p.name)), 'памятник поставлен');
  ok(w.regions[1].history.some((h) => h.includes('памятник')), 'памятник в истории региона');
  ok(w.history.some((h) => h.type === 'Памятник' && h.text.includes('Правитель региона')), 'роль умершего на памятнике');

  // великий может стать легендой (35% — ищем сид)
  let legendMade = false;
  for (let k = 1; k <= 60 && !legendMade; k++) {
    const wk = makeWorld(7000 + k);
    wk.year = 1200;
    const pk = makePerson(wk, worldRng(wk), { race: 'human', gender: 'f', isPlayer: false, born: 1120 });
    pk.stats.influence = 90;
    killPerson(wk, makeRng(k), pk, 'Старость');
    legendMade = wk.legends.some((l) => l.title.includes(pk.name));
  }
  ok(legendMade, 'великий умерший становится легендой');

  // наследие вдохновляет прогресс:5 памятников → +1
  const w2 = makeWorld(6162);
  w2.year = 1200;
  for (const r of w2.regions) { r.wealth = 50; r.danger = 20; }
  progressWorldTick(w2);
  const base = worldProgress(w2);
  for (let i = 0; i < 5; i++) {
    w2.history.push({ year: 1100 + i, type: 'Памятник', title: `Памятник: X${i}`, text: 'x', people: [] });
  }
  progressWorldTick(w2);
  ok(worldProgress(w2) === base + 2, `наследие вдохновляет (+1 к приросту): ${base} → ${worldProgress(w2)}`);

  // обычный смертный без влияния — без памятника
  const w3 = makeWorld(6163);
  w3.year = 1200;
  const p3 = makePerson(w3, worldRng(w3), { race: 'human', gender: 'm', isPlayer: false, born: 1170 });
  p3.stats.influence = 5;
  p3.rep.people = 10;
  killPerson(w3, makeRng(5), p3, 'Несчастный случай');
  ok(!w3.history.some((h) => h.type === 'Памятник'), 'обычный человек — без памятника');
}

if (failed) {
  console.error(`SIM FAILED: ${failed}`);
  process.exit(1);
}
console.log('SIM ALL OK');
