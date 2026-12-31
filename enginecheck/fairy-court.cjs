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
        const hero = makePerson(world,worldRng(world),{born:1790,race:'fairy',region:'evermore',isPlayer:true});
        hero.nature.court = 'Светлый';
        hero.gauges.courtRep = 40;
        hero.gauges.nature = 70;
        hero.money = 1000;
        hero.needs.energy = 80;
        world.playerId = hero.id;
        localStorage.setItem(key, serializeWorld(world));
      },key);
      const open = async () => {
        await page.reload();
        await page.locator('#m-continue').click();
        const tab = page.locator('.navbtn[data-tab=activities]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
        await page.locator('#fairy-orders summary').click();
      };
      await open();
      assert.match(await page.locator('#fairy-orders').innerText(),/Очистить источник Эвермора/);
      await page.locator('#fairy-order').click();
      const save = await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      const player = save.people.find(person=>person.id===save.playerId);
      assert.equal(player.money,850);
      assert.equal(player.nature.courtOrderYear,1820);
      assert.equal(save.history.at(-1).title,'Очистить источник Эвермора');
      await open();
      assert(await page.locator('#fairy-order').isDisabled());
      assert.match(await page.locator('#fairy-orders').innerText(),/уже выполнено/);
      const overflow = await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert(overflow <= 1);
      console.log(width + 'px: поручение, стоимость и загрузка OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
