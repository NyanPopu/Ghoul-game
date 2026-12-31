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
        const world = makeWorld(29);
        world.year = 1820;
        const hero = makePerson(world, worldRng(world), { born: 1760, race: 'vampire', region: 'northwood', isPlayer: true });
        hero.name = 'Ярина';
        hero.needs.energy = 80;
        hero.stats.suspicion = 70;
        world.playerId = hero.id;
        localStorage.setItem(key, serializeWorld(world));
      }, key);
      const open = async () => {
        await page.reload();
        await page.locator('#m-continue').click();
        const tab = page.locator('.navbtn[data-tab=activities]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
        await page.locator('#vampire-identity summary').click();
      };
      const save = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
      await open();
      const before = await save();
      await page.locator('#identity-name').fill('Лиора');
      await page.locator('#identity-rename').click();
      const after = await save();
      assert.equal(after.playerId, before.playerId);
      assert.equal(after.year, before.year);
      const hero = after.people.find(person => person.id === after.playerId);
      assert.equal(hero.name, 'Лиора');
      assert.equal(hero.stats.suspicion, 40);
      assert.match(await page.locator('#vampire-identity').innerText(), /1820 г. · Ярина/);
      await open();
      assert(await page.locator('#identity-rename').isDisabled());
      assert.match(await page.locator('#vampire-identity').innerText(), /1832 г\./);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(overflow <= 1);
      console.log(width + 'px: личина, прежнее имя и загрузка OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
