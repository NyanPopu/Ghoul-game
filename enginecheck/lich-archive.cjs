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
        const { makeWorld, makePerson, worldRng } = await import('game/model.mjs');
        const { serializeWorld } = await import('game/save.mjs');
        const { cast } = await import('game/powers.mjs');
        const world = makeWorld(29);
        world.year = 1820;
        const rng = worldRng(world);
        const hero = makePerson(world,rng,{born:1780,race:'lich',region:'oldtown',isPlayer:true});
        hero.rank = 2;
        hero.gauges.necroPower = 100;
        hero.gauges.anchor = 20;
        hero.needs.energy = 80;
        world.playerId = hero.id;
        cast(world,hero,'soulStore',rng);
        localStorage.setItem(key, serializeWorld(world));
      }, key);
      const open = async () => {
        await page.reload();
        await page.locator('#m-continue').click();
        const tab = page.locator('.navbtn[data-tab=activities]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
        await page.locator('#memory-archive summary').click();
      };
      await open();
      assert.match(await page.locator('#memory-archive').innerText(),/1820 г/);
      await page.locator('[data-memory-family]').click();
      assert.equal(await page.locator('[data-memory-restore]').count(),0);
      await page.locator('[data-memory-family]').click();
      await page.locator('[data-memory-restore]').click();
      const save = await page.evaluate(key => JSON.parse(localStorage.getItem(key)),key);
      const player = save.people.find(person => person.id === save.playerId);
      assert.equal(player.gauges.anchor,55);
      assert.equal(player.nature.memoryVolumes[0].spentYear,1820);
      await open();
      assert.match(await page.locator('#memory-archive').innerText(), /израсходован/);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(overflow <= 1);
      console.log(width + 'px: архив, якорь и загрузка OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
