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
        const { grantAsset } = await import('game/assets.mjs');
        const world = makeWorld(29);
        world.year = 1820;
        const hero = makePerson(world,worldRng(world),{born:1780,race:'dragon',region:'oldtown',isPlayer:true});
        hero.nature.hoard = 7000;
        hero.nature.element = 'Свет';
        world.playerId = hero.id;
        grantAsset(world,hero,'hoard');
        localStorage.setItem(key, serializeWorld(world));
      },key);
      const open = async () => {
        await page.reload();
        await page.locator('#m-continue').click();
        const tab = page.locator('.navbtn[data-tab=activities]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
        await page.locator('#dragon-lair summary').click();
      };
      await open();
      assert.match(await page.locator('#dragon-lair').innerText(),/Свет/);
      await page.locator('[data-build-lair]').click();
      const save = await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      const player = save.people.find(person=>person.id===save.playerId);
      assert.equal(player.nature.hoard,1000);
      assert.equal(player.assetRecords[0].lairProject.region,'oldtown');
      assert.equal(player.assetRecords[0].lairProject.started,1820);
      await open();
      assert.match(await page.locator('#dragon-lair').innerText(),/Работы 0.2/);
      assert.equal(await page.locator('[data-build-lair]').count(),0);
      const overflow = await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert(overflow <= 1);
      console.log(width + 'px: проект логова, вклад и загрузка OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
