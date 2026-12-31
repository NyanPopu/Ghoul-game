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
      const game='file://' + process.cwd() + '/Ghoul-game.html';
      const source=process.env.SOURCE_HTML?require('node:url').pathToFileURL(process.env.SOURCE_HTML).href:game;
      await page.goto(source);
      await page.evaluate(async key=>{
        const { makeWorld, makePerson, addRel, worldRng }=await import('game/model.mjs');
        const { serializeWorld }=await import('game/save.mjs');
        const world=makeWorld(29); world.year=1820;
        const rng=worldRng(world);
        const hero=makePerson(world,rng,{born:1780,race:'banshee',region:'blackforest',isPlayer:true});
        const {spawnChild,getRel}=await import('game/model.mjs');
        const friend=spawnChild(world,rng,hero,null,{born:1800,forceRace:'human',region:hero.location});
        hero.gauges.voice=50;
        hero.gauges.afterlife=40;
        hero.stats.suspicion=60;
        friend.traits=['stubborn'];
        hero.gauges.sens=60;
        hero.needs.energy=80;
        addRel(hero,friend,world.year,{trust:40});
        addRel(friend,hero,world.year,{trust:40});
        getRel(friend,hero.id).trust=42;
        world.playerId=hero.id;
        localStorage.setItem(key,serializeWorld(world));
      },key);
      const initial=await page.evaluate(key=>localStorage.getItem(key),key);
      await page.goto(game);
      const reset=async()=>page.evaluate(([k,s])=>localStorage.setItem(k,s),[key,initial]);
      await reset();
      const saved=async()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
      const open=async()=>{
        await page.reload();
        await page.locator('#m-continue').click();
        const tab=page.locator('.navbtn[data-tab=activities]');
        if (!await tab.isVisible()) await page.locator('#more').click();
        await tab.click();
        await page.locator('#banshee-warning > summary').click();
      };
      await open();
      assert.equal(await page.locator('#warning-target option').count(),1);
      const target=Number(await page.locator('#warning-target').inputValue());
      await page.locator('#warn-resident').click();
      const save=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
      assert.equal(save.people.find(person=>person.id===target).nature.warning.sourceId,save.playerId);
      assert.equal(save.people.find(person=>person.id===save.playerId).gauges.sens,42);
      await open();
      assert.match(await page.locator('#banshee-warning').innerText(),/уже дано/);
      const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
      assert(overflow <= 1);
      await reset();await open();
      await page.locator('#read-vision').click();
      const vision=page.locator('[data-vision-year="1820"]');
      assert.match(await vision.innerText(),/колеса/);
      await open();
      await vision.locator('[data-vision=check]').click();
      assert.match(await vision.innerText(),/Проверка/);
      assert((await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth))<=1);
      if(width===390&&process.env.SHOT)await vision.screenshot({path:'/tmp/vision.png'});
      await page.locator('#warn-resident').click();
      await open();
      const state=await saved(),actor=state.people.find(p=>p.id===state.playerId);
      assert.equal(actor.gauges.voice,38);assert.equal(actor.gauges.afterlife,32);
      assert.equal(actor.gauges.sens,42);assert.equal(actor.needs.energy,72);
      assert.equal(actor.nature.visions[0].reaction,'trust');
      await page.evaluate(async k=>{
        const {serializeWorld,deserializeWorld}=await import('game/save.mjs');
        const {travelArrival}=await import('game/sim.mjs');
        const {worldRng}=await import('game/model.mjs');
        const {switchHero}=await import('game/family.mjs');
        const w=deserializeWorld(localStorage.getItem(k)),id=w.playerId;
        if(!switchHero(w,w.people.get(id).children[0]))throw Error('Не удалось перейти к родному');
        travelArrival(w,{...worldRng(w),next:()=>0},w.people.get(w.playerId),{name:'Перевал',danger:100},false);
        if(!switchHero(w,id))throw Error('Не удалось вернуться');
        localStorage.setItem(k,serializeWorld(w));
      },key);
      await open();
      assert.match(await vision.innerText(),/Знак сбылся/);
      const after=await saved();
      assert.equal(after.history.filter(h=>h.title==='Предупреждение сработало').length,1);
      assert.equal(after.year,1820);assert.equal(after.playerId,state.playerId);
      await reset();await open();
      await page.locator('#read-vision').click();
      await page.locator('[data-vision=quiet]').click();
      await open();
      const calm=await saved(),seer=calm.people.find(p=>p.id===calm.playerId);
      assert.equal(seer.stats.suspicion,55);assert.equal(seer.needs.energy,80);
      assert.equal(calm.people.find(p=>p.id===target).nature.warning,undefined);
      assert.equal(await page.locator('#warn-resident').count(),0);
      console.log(width + 'px: предупреждение, проверка, молчание, смена героя и защита OK');
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
