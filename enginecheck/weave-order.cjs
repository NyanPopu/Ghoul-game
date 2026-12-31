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
        const { makeWorld, makePerson, addRel, worldRng }=await import('game/model.mjs');
        const { serializeWorld }=await import('game/save.mjs');
        const world=makeWorld(29); world.year=1820;
        const rng=worldRng(world);
        const hero=makePerson(world,rng,{born:1780,race:'arachne',region:'oldtown',isPlayer:true});
        const client=makePerson(world,rng,{born:1790,race:'human',region:'oldtown'});
        hero.money=500; client.money=1000; hero.needs.energy=80; hero.gauges.web=60;
        hero.nature.haven=['oldtown'];
        addRel(hero,client,world.year,{trust:40});
        addRel(client,hero,world.year,{trust:40});
        world.playerId=hero.id;
        localStorage.setItem(key,serializeWorld(world));
      },key);
      const open=async()=>{
        await page.reload();
        await page.locator('#m-continue').click();
        const tab=page.locator('.navbtn[data-tab=activities]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
        await page.locator('#weave-shop summary').click();
      };
      await open();
      const clientId=Number(await page.locator('#weave-client').inputValue());
      await page.locator('#weave-open').click();
      assert(await page.locator('#weave-finish').isDisabled());
      await page.evaluate(key=>{
        const item=JSON.parse(localStorage.getItem(key));
        item.year++;
        localStorage.setItem(key,JSON.stringify(item));
      },key);
      await open();
      await page.locator('#weave-finish').click();
      const save=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      const hero=save.people.find(person=>person.id===save.playerId);
      assert.equal(hero.money,920);
      assert.equal(hero.gauges.web,42);
      assert.equal(save.people.find(person=>person.id===clientId).money,580);
      assert.equal(hero.nature.weaveOrder,undefined);
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert(overflow <= 1);
      console.log(width + 'px: заказ, срок и оплата OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
