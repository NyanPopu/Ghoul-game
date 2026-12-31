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
        const hero=makePerson(world,worldRng(world),{born:1780,race:'demon',region:'underground',isPlayer:true});
        hero.money=10000;
        hero.nature.duties=[{party:'Двор Бездны',due:1823,price:5000,benefit:8000}];
        world.playerId=hero.id;
        localStorage.setItem(key,serializeWorld(world));
      },key);
      const open=async()=>{
        await page.reload();
        await page.locator('#m-continue').click();
        const tab=page.locator('.navbtn[data-tab=activities]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
        await page.locator('#court-debt summary').click();
      };
      await open();
      await page.locator('[data-court-debt=defer]').click();
      const save=()=>page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      const after=await save();
      const hero=after.people.find(person=>person.id===after.playerId);
      assert.equal(hero.nature.duties[0].due,1825);
      assert.equal(hero.money,9500);
      await open();
      assert(await page.locator('[data-court-debt=defer]').isDisabled());
      await page.locator('[data-court-debt=pay]').click();
      const paid=await save();
      assert.equal(paid.people.find(person=>person.id===paid.playerId).money,4500);
      assert.equal(paid.factions.find(group=>group.key==='infernal').treasury,7500);
      assert.equal(await page.locator('#court-debt').count(),0);
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert(overflow <= 1);
      console.log(width + 'px: отсрочка, оплата и загрузка OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
