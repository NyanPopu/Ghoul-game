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
        const { makeWorld, makePerson, spawnChild, worldRng } = await import('game/model.mjs');
        const { serializeWorld } = await import('game/save.mjs');
        const { killPerson } = await import('game/sim.mjs');
        const world=makeWorld(29); world.year=1820;
        const rng=worldRng(world);
        const origin=makePerson(world,rng,{born:1780,race:'human',region:'oldtown',isPlayer:true});
        spawnChild(world,rng,origin,null,{born:1802,forceRace:'human'});
        world.playerId=origin.id;
        killPerson(world,rng,origin,'Проверка');
        const ghost=[...world.people.values()].find(person=>person.ghostOf===origin.id);
        ghost.isPlayer=true;
        ghost.needs.energy=80;
        world.playerId=ghost.id;
        world.playerDead=false;
        localStorage.setItem(key, serializeWorld(world));
      },key);
      const open = async () => {
        await page.reload();
        await page.locator('#m-continue').click();
        const tab=page.locator('.navbtn[data-tab=activities]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
        await page.locator('#ghost-memorial summary').click();
      };
      await open();
      assert.equal(await page.locator('#memorial-witness option').count(),1);
      await page.locator('#memorial-bind').click();
      const save=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      const player=save.people.find(person=>person.id===save.playerId);
      assert.equal(player.nature.memorial.region,'oldtown');
      assert.equal(player.nature.memorial.since,1820);
      assert.equal(player.needs.energy,72);
      await open();
      assert(await page.locator('#memorial-release').isDisabled());
      assert.match(await page.locator('#ghost-memorial').innerText(),/уже изменено/);
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert(overflow <= 1);
      const heirId=await page.evaluate(async key=>{
        const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
        const {worldRng}=await import('game/model.mjs');
        const {killPerson}=await import('game/sim.mjs');
        const world=deserializeWorld(localStorage.getItem(key));
        const ghost=world.people.get(world.playerId);
        const heir=ghost.nature.memorial.witnessId;
        killPerson(world,worldRng(world),ghost,'Дух растворился');
        localStorage.setItem(key,serializeWorld(world));
        return heir;
      },key);
      await page.reload();
      await page.locator('#m-continue').click();
      await page.locator('[data-heir-play="'+heirId+'"]').click();
      const continued=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      assert.equal(continued.playerId,heirId);
      assert.equal(continued.year,1820);
      console.log(width + 'px: место памяти, родственник и загрузка OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
