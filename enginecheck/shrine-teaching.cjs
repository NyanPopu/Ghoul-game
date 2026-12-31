const chromium = require('@sparticuz/chromium');
const { chromium: playwright } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await playwright.launch({ executablePath: await chromium.executablePath(), args: chromium.args });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const key = 'otherlife_autosave_v1';
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 820 });
      await page.goto('file://' + process.cwd() + '/Ghoul-game.html');
      await page.evaluate(async key => {
        const { makeWorld, makePerson, worldRng, addRel } = await import('game/model.mjs');
        const { serializeWorld } = await import('game/save.mjs');
        const { nature } = await import('game/lineage.mjs');
        const world = makeWorld(29);
        world.year = 1820;
        const rng = worldRng(world);
        const hero = makePerson(world,rng,{born:1780,race:'kitsune',region:'oldtown',isPlayer:true});
        const pupil = makePerson(world,rng,{born:1800,race:'human',region:'oldtown'});
        hero.money = 1000;
        hero.needs.energy = 80;
        hero.gauges.wisdom = 55;
        pupil.needs.energy = 80;
        pupil.stats.selfControl = 50;
        nature(hero).shrine = 2;
        addRel(hero,pupil,world.year,{trust:40});
        addRel(pupil,hero,world.year,{trust:40});
        world.playerId = hero.id;
        localStorage.setItem(key, serializeWorld(world));
      }, key);
      const open = async () => {
        await page.reload();
        await page.locator('#m-continue').click();
        const tab = page.locator('.navbtn[data-tab=activities]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
        await page.locator('#shrine-teaching summary').click();
      };
      await open();
      await page.locator('#shrine-lesson').click();
      const save = await page.evaluate(key => JSON.parse(localStorage.getItem(key)),key);
      const player = save.people.find(person => person.id === save.playerId);
      assert.equal(player.money,880);
      const pupil = save.people.find(p => p.id === player.nature.shrineTeaching.pupils[0].id);
      assert.equal(pupil.stats.selfControl,54);
      assert.match(await page.locator('#shrine-teaching').innerText(),/1\/3/);
      await open();
      assert.match(await page.locator('#shrine-teaching').innerText(), /Урок уже проведён в этом году/);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(overflow <= 1);
      console.log(width + 'px: урок, ученик и загрузка OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
