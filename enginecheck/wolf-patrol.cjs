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
        const { makeWorld, makePerson, addRel, getRel, worldRng } = await import('game/model.mjs');
        const { serializeWorld } = await import('game/save.mjs');
        const world=makeWorld(29); world.year=1820;
        const rng=worldRng(world);
        const hero=makePerson(world,rng,{born:1780,race:'werewolf',region:'oldtown',isPlayer:true});
        const friend=makePerson(world,rng,{born:1790,race:'werewolf',region:'oldtown'});
        for (const person of [hero,friend]) {
          person.gauges.pack=50;
          person.gauges.control=80;
          person.needs.energy=80;
        }
        addRel(hero,friend,world.year,{trust:40});
        addRel(friend,hero,world.year,{trust:40});
        getRel(hero,friend.id).confided=true;
        getRel(friend,hero.id).confided=true;
        hero.children.push(friend.id);friend.parents.push(hero.id);
        friend.gauges.control=48;
        world.playerId=hero.id;
        localStorage.setItem(key,serializeWorld(world));
      },key);
      const open=async()=>{
        await page.reload();
        await page.locator('#m-continue').click();
        const tab=page.locator('.navbtn[data-tab=activities]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
        await page.locator('#patrol-panel summary').click();
      };
      await open();
      assert.equal(await page.locator('#patrol-month option').count(),12);
      const before=await page.evaluate(key=>localStorage.getItem(key),key);
      await page.evaluate(key=>{
        const w=JSON.parse(localStorage.getItem(key));
        w.people.forEach(p=>p.gauges.control=80);
        localStorage.setItem(key,JSON.stringify(w));
      },key);
      await open();
      await page.locator('#patrol-month').selectOption('2');
      await page.locator('#wolf-patrol').click();
      const standard=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      const old=standard.people.find(p=>p.id===standard.playerId);
      assert.equal(old.nature.patrol.month,2);
      assert.equal(old.nature.patrol.mentorId,undefined);
      await page.evaluate(([key,before])=>localStorage.setItem(key,before),[key,before]);
      await open();
      const month=await page.locator('#patrol-month option').evaluateAll(options=>options.findIndex(o=>Number(o.textContent.match(/луна (\d+)/)[1])>=75));
      await page.locator('#patrol-month').selectOption(String(month));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)<=1);
      await page.locator('#wolf-guide').click();
      const save=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      const player=save.people.find(person=>person.id===save.playerId);
      assert.equal(player.nature.patrol.month,month);assert.equal(player.nature.patrol.mentorId,player.id);assert.equal(player.needs.energy,56);
      assert.equal(save.year,1820);
      assert.equal(save.people.find(person=>person.id===player.nature.patrol.partnerId).nature.patrol.partnerId,player.id);
      await open();
      assert.match(await page.locator('#patrol-panel').innerText(),/уже состоялся/);
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert(overflow <= 1);
      console.log(width + 'px: месяц, напарник и загрузка OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
