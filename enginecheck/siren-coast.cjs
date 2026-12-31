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
        const { purchaseAsset } = await import('game/assets.mjs');
        const world = makeWorld(29);
        world.year = 1820;
        const hero = makePerson(world, worldRng(world), { born: 1800, race: 'siren', region: 'silvercoast', isPlayer: true });
        hero.needs.energy = 80;
        hero.gauges.waterPower = 70;
        hero.gauges.depth = 30;
        hero.money = 200000;
        world.playerId = hero.id;
        purchaseAsset(world,hero,'s_dome');
        localStorage.setItem(key, serializeWorld(world));
      }, key);
      const open = async () => {
        await page.reload();
        await page.locator('#m-continue').click();
        const tab = page.locator('.navbtn[data-tab=activities]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
        await page.locator('#siren-coast summary').click();
      };
      await open();
      assert.match(await page.locator('#siren-coast').innerText(),/1821 г/);
      assert.match(await page.locator('#siren-coast').innerText(),/восстанавливает 14/);
      await page.locator('[data-siren-dive=shore]').click();
      assert(await page.locator('[data-siren-dive=shore]').isDisabled());
      const save = await page.evaluate(key => JSON.parse(localStorage.getItem(key)),key);
      const player = save.people.find(person => person.id === save.playerId);
      assert.equal(player.gauges.depth,36);
      assert.equal(player.gauges.waterPower,62);
      assert.equal(player.nature.diveYear,1820);
      await open();
      assert.match(await page.locator('#siren-coast').innerText(), /Разведка уже проведена/);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(overflow <= 1);
      console.log(width + 'px: приливы, разведка и загрузка OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
