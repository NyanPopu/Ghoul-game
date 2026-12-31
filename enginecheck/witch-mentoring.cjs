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
        const { makeWorld, makePerson, worldRng, addRel } = await import('game/model.mjs');
        const { serializeWorld } = await import('game/save.mjs');
        const world = makeWorld(29);
        world.year = 1820;
        const rng = worldRng(world);
        const hero = makePerson(world,rng,{born:1800,race:'witch',region:'evermore',isPlayer:true});
        const mentor = makePerson(world,rng,{born:1770,race:'witch',region:'evermore'});
        hero.money = 1000;
        hero.needs.energy = 80;
        hero.gauges.covenRep = 40;
        mentor.money = 0;
        mentor.rank = 2;
        mentor.gauges.covenRep = 60;
        addRel(hero,mentor,world.year,{trust:40});
        addRel(mentor,hero,world.year,{trust:60});
        world.playerId = hero.id;
        localStorage.setItem(key, serializeWorld(world));
      }, key);
      const open = async () => {
        await page.reload();
        await page.locator('#m-continue').click();
        const tab = page.locator('.navbtn[data-tab=activities]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
        await page.locator('#witch-mentoring summary').click();
      };
      await open();
      assert.equal(await page.locator('#witch-mentor').count(),0);
      const before=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      const mentor=before.people.find(x=>x.id!==before.playerId&&x.gauges.covenRep===60&&x.rank===2);
      const relations=page.locator('.navbtn[data-tab=relations]');
      if(!await relations.isVisible())await page.locator('#more').click();
      await relations.click();
      await page.locator('[data-person="'+mentor.id+'"]').first().click();
      await page.locator('[data-talk=secret]').click();
      await open();
      assert.equal(await page.locator('#witch-mentor').inputValue(),String(mentor.id));
      await page.locator('#witch-lesson').click();
      const save = await page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
      const pupil = save.people.find(person => person.id === save.playerId);
      assert.equal(pupil.money, 820);
      const mentorId = pupil.nature.mentoring.courses[0].lessons[0].mentorId;
      assert.equal(save.people.find(person => person.id === mentorId).money,180);
      assert.match(await page.locator('#witch-mentoring summary').innerText(),/1\/3/);
      await open();
      assert.match(await page.locator('#witch-mentoring').innerText(), /Урок уже пройден в этом году/);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert(overflow <= 1);
      console.log(width + 'px: наставничество, оплата и загрузка OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
