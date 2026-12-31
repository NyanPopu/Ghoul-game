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
        const world = makeWorld(19);
        world.year = 1899;
        world.flags.worldStart = 1875;
        const hero = makePerson(world, worldRng(world), { born: 1875, race: 'human', region: 'northwood', isPlayer: true });
        world.playerId = hero.id;
        hero.stats.level = 3;
        hero.money = 10000;
        localStorage.setItem(key, serializeWorld(world));
      }, key);
      const open = async () => {
        await page.reload();
        await page.locator('#m-continue').click();
        const modal = page.locator('#modal.show');
        for (let i = 0; i < 4 && await modal.isVisible(); i++) {
          await modal.locator('[data-review-next], [data-opt]:not([disabled]), [data-close]').first().click();
        }
        const tab = page.locator('.navbtn[data-tab=job]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
      };
      const save = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
      const player = data => data.people.find(person => person.id === data.playerId);
      await open();
      assert.match(await page.locator('[data-job=postal_dispatcher]').innerText(), /Появится в 1900/);
      await page.locator('[data-job=relay_rider]').click();
      assert.equal(player(await save()).job, 'relay_rider');
      await page.locator('#g-year').click();
      const after = await save();
      assert.equal(after.year, 1900);
      assert.equal(player(after).job, 'postal_dispatcher');
      assert(after.history.some(event => event.type === 'Карьера'));
      await open();
      assert.match(await page.locator('[data-job=relay_rider]').innerText(), /закрылась после 1899/);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(overflow <= 1);
      console.log(width + 'px: найм, переход эпохи и загрузка OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
