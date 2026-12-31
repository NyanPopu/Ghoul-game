const chromium = require('@sparticuz/chromium');
const { chromium: playwright } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await playwright.launch({ executablePath: await chromium.executablePath(), args: chromium.args });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(25000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const key = 'otherlife_autosave_v1';
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 820 });
      await page.goto('file://' + process.cwd() + '/Ghoul-game.html');
      await page.evaluate(async key=>{
        const { makeWorld, makePerson, spawnChild, addRel, worldRng }=await import('game/model.mjs');
        const { serializeWorld }=await import('game/save.mjs');
        const world=makeWorld(29); world.year=1820;
        const rng=worldRng(world);
        const first=makePerson(world,rng,{born:1760,race:'vampire',region:'oldtown'});
        const second=makePerson(world,rng,{born:1760,race:'werewolf',region:'oldtown'});
        const hero=spawnChild(world,rng,first,second,{born:1780,forceRace:'hybrid'});
        hero.isPlayer=true;
        hero.nature.origins=['vampire','werewolf'];
        hero.nature.awake=true;
        hero.gauges.first=30; hero.gauges.second=60; hero.gauges.stabilityG=50;
        hero.needs.energy=80;
        for(const kin of [first,second]){
          kin.needs.energy=80;
          addRel(hero,kin,world.year,{trust:40});
          addRel(kin,hero,world.year,{trust:40});
        }
        world.playerId=hero.id;
        localStorage.setItem(key,serializeWorld(world));
      },key);
      const open=async()=>{
        await page.reload();
        await page.locator('#m-continue').click();
        const tab=page.locator('.navbtn[data-tab=activities]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
        await page.locator('#hybrid-council summary').click();
      };
      await open();
      assert.equal(await page.locator('#council-member-0 option').count(),1);
      const first=Number(await page.locator('#council-member-0').inputValue());
      await page.locator('#council-hold').click();
      const save=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      const hero=save.people.find(person=>person.id===save.playerId);
      assert.equal(hero.gauges.first,42);
      assert.equal(hero.nature.council.firstId,first);
      assert.equal(save.people.find(person=>person.id===first).needs.energy,74);
      await open();
      assert.match(await page.locator('#hybrid-council').innerText(),/уже проведён/);
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert(overflow <= 1);
      console.log(width + 'px: совет, участники и загрузка OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
