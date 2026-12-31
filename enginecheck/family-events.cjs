const chromium = require('@sparticuz/chromium');
const { chromium: playwright } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await playwright.launch({ executablePath: await chromium.executablePath(), args: chromium.args });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const key = 'otherlife_autosave_v1';
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 820 });
      await page.goto('file://' + process.cwd() + '/Ghoul-game.html');
      await page.evaluate(async key => {
        const { makeWorld, makePerson, spawnChild, worldRng, addRel } = await import('game/model.mjs');
        const { tickFamilyEvents } = await import('game/familyEvents.mjs');
        const { serializeWorld } = await import('game/save.mjs');
        const world = makeWorld(42);
        world.year = 1550;
        world.flags.worldStart = 1530;
        const rng = worldRng(world);
        const parent = makePerson(world, rng, { born: 1510, race: 'vampire', region: 'northwood' });
        const hero = spawnChild(world, rng, parent, null, { born: 1530 });
        hero.isPlayer = true;
        world.playerId = hero.id;
        parent.money = 100;
        parent.needs.energy = 75;
        hero.needs.mood = 65;
        addRel(parent, hero, 1550, { trust: 45 });
        addRel(hero, parent, 1550, { trust: 45 });
        tickFamilyEvents(world, [parent, hero], { next: () => 0, chance: () => true, pick: list => list[0] });
        localStorage.setItem(key, serializeWorld(world));
      }, key);
      await page.reload();
      await page.locator('#m-continue').click();
      await page.locator('.navbtn[data-tab=family]').click();
      const panel = page.locator('[data-family-news]');
      assert.match(await panel.innerText(), /1550 · Семейный юбилей/);
      await panel.locator('summary').click();
      assert.equal(await panel.getAttribute('open'), null);
      await panel.locator('summary').click();
      assert.equal(await panel.locator('.mini').count(), 1);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(overflow <= 1);
      console.log(width + 'px: семейная хроника, сворачивание, загрузка OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
