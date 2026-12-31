const chromium=require('@sparticuz/chromium'),pw=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await pw.chromium.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true})
 try{
  const page=await b.newPage(),errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept())
  page.setDefaultTimeout(5000)
  const click=x=>page.locator(x).first().click(),key='otherlife_autosave_v1'
  const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const hero=async()=>{const w=await read();return w.people.find(x=>x.id===w.playerId)}
  const tab=async id=>{if(!await page.locator('.navbtn[data-tab='+id+']').isVisible())await click('#more');await click('.navbtn[data-tab='+id+']')}
  for(const [width,height] of [[320,640],[390,840],[1280,850]]){
   await page.setViewportSize({width,height});await page.goto('file://'+process.cwd()+'/Ghoul-game.html');await page.evaluate(()=>localStorage.clear());await page.reload()
   await click('#m-new');await click('[data-mode=manual]');await click('[data-race=vampire]');await click('#c-start')
   await page.evaluate(k=>{
    const w=JSON.parse(localStorage.getItem(k)),p=w.people.find(x=>x.id===w.playerId)
    w.year+=28;p.money=100000;p.stats.reputation=80;p.stats.health=100;p.stats.level=3;p.stats.intelligence=75;p.needs.energy=100
    localStorage.setItem(k,JSON.stringify(w))
   },key)
   await page.reload();await click('#m-continue')
   const check=async name=>{
    const overflow=await page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,...Array.from(document.querySelectorAll('#g-content,.life-panel,.bottomnav')).map(e=>e.scrollWidth-e.clientWidth)])
    assert(overflow.every(x=>x<=1),width+' '+name+' '+overflow)
   }
   await tab('job');await click('[data-job=scribe]');await click('[data-work=intense]');await click('[data-work=effort]')
   assert.equal((await hero()).life.work.schedule,'intense');assert((await hero()).life.work.performance>55);await check('job')
   await tab('assets');await click('[data-loan="3000"]');assert.equal((await hero()).life.loan.remaining,3300)
   await click('[data-buy]');const asset=(await hero()).properties[0];assert(asset);await click('[data-sell-property]');assert(!(await hero()).properties.includes(asset))
   await check('assets');await click('[data-loan=repay]');assert(!(await hero()).life.loan)
   await tab('family');await click('[data-adopt="6"]');const c=(await hero()).children.at(-1),w=await read();assert.equal(w.people.find(p=>p.id===c).origin,'приёмная семья');await check('family')
   await tab('activities');await click('[data-health-life=checkup]');assert.equal((await hero()).life.checkupYear,w.year);await check('clinic')
   await tab('job');await click('[data-work=quit]');assert.equal((await hero()).job,null)
   await click('[data-school=university]');await click('[data-study-life=research]');await click('[data-study-life=prepare]')
   assert.equal((await hero()).life.study.club,'research');assert((await hero()).life.study.grade>60);await check('school')
   await page.reload();await click('#m-continue');assert.equal((await hero()).life.study.club,'research');assert((await hero()).children.includes(c))
   assert.deepEqual(errs,[]);console.log(width+'px: карьера, кредит, продажа, усыновление, здоровье, учёба, загрузка OK')
  }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
