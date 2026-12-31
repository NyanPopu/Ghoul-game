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
        const { makeWorld, makePerson, worldRng } = await import('game/model.mjs');
        const { tickResidentFestivals } = await import('game/festivals.mjs');
        const { serializeWorld } = await import('game/save.mjs');
        const world = makeWorld(42);
        world.year = 1900;
        world.flags.worldStart = 1880;
        const hero = makePerson(world, worldRng(world), { born: 1880, race: 'human', region: 'silvercoast', isPlayer: true });
        world.playerId = hero.id;
        hero.money = 100;
        hero.needs.energy = 75;
        const npc = Array.from({ length: 5 }, (_, index) => {
          const person = makePerson(world, worldRng(world), { born: 1875, race: 'human', region: 'silvercoast' });
          person.name = 'Житель ' + (index + 1);
          person.money = 100;
          person.needs.energy = 80;
          return person;
        });
        tickResidentFestivals(world, npc);
        localStorage.setItem(key, serializeWorld(world));
      }, key);
      const open = async () => {
        await page.reload();
        await page.locator('#m-continue').click();
        const tab = page.locator('.navbtn[data-tab=world]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
      };
      await open();
      assert.match(await page.locator('[data-festival-panel]').innerText(), /Неделя маяков/);
      const report = page.locator('[data-resident-festivals]');
      await report.locator('summary').click();
      assert.match(await report.innerText(), /1900 г. · Серебряное побережье · Неделя маяков/);
      assert.match(await report.innerText(), /Участники · Житель/);
      await page.locator('#festival-join').click();
      assert(await page.locator('#festival-join').isDisabled());
      const save = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
      assert.equal(save.people.find(person => person.id === save.playerId).money, 50);
      assert(save.history.some(event => event.title === 'Неделя маяков'));
      assert(save.history.some(event => event.type === 'Традиции жителей' && !event.people.includes(save.playerId)));
      await open();
      assert(await page.locator('#festival-join').isDisabled());
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(overflow <= 1);
      console.log(width + 'px: праздник NPC, визит игрока и загрузка OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
