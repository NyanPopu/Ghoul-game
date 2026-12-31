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
      await page.evaluate(async key=>{
        const { makeWorld, makePerson, worldRng }=await import('game/model.mjs');
        const { serializeWorld }=await import('game/save.mjs');
        const world=makeWorld(29); world.year=1820;
        const hero=makePerson(world,worldRng(world),{born:1780,race:'fallen',region:'evermore',isPlayer:true});
        hero.money=500; hero.needs.energy=80;
        hero.gauges.holy=20; hero.gauges.dark=70;
        world.playerId=hero.id;
        localStorage.setItem(key,serializeWorld(world));
      },key);
      const open=async()=>{
        await page.reload();
        await page.locator('#m-continue').click();
        const tab=page.locator('.navbtn[data-tab=activities]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
        await page.locator('#fallen-trials summary').click();
      };
      await open();
      assert(await page.locator('[data-fallen-trial=dark]').isDisabled());
      await page.locator('[data-fallen-trial=light]').click();
      const save=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      const hero=save.people.find(person=>person.id===save.playerId);
      assert.equal(hero.money,280);
      assert.equal(hero.gauges.balance,74);
      assert.equal(hero.nature.fallenTrial.year,1820);
      await open();
      assert(await page.locator('[data-fallen-trial=light]').isDisabled());
      assert.match(await page.locator('#fallen-trials').innerText(),/уже пройдено/);
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert(overflow <= 1);
      console.log(width + 'px: испытание, баланс и загрузка OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
