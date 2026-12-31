const chromium=require('@sparticuz/chromium'),pw=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await pw.chromium.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true})
 try{
  const context=await b.newContext({viewport:{width:360,height:800},isMobile:true,hasTouch:true})
  const page=await context.newPage()
  for(const colorScheme of ['light','dark']){
   await page.emulateMedia({colorScheme})
   await page.goto('file://'+process.cwd()+'/Ghoul-game.html')
   await page.evaluate(()=>localStorage.clear());await page.reload()
   await page.click('#m-new')
   for(const mode of ['random','manual']){
    await page.click('[data-mode='+mode+']')
    const fields=await page.locator('.field select').evaluateAll(e=>e.map(el=>({
     id:el.id,back:getComputedStyle(el).backgroundColor,ink:getComputedStyle(el).color,
     scheme:getComputedStyle(el).colorScheme,height:el.getBoundingClientRect().height,
     opacity:getComputedStyle(el).opacity,disabled:el.disabled,optionBack:getComputedStyle(el.options[0]).backgroundColor
    })))
    assert(fields.length>=2)
    for(const f of fields){
     assert.equal(f.back,'rgb(255, 255, 255)',f.id)
     assert.equal(f.ink,'rgb(31, 41, 51)',f.id)
     assert.equal(f.optionBack,'rgb(255, 255, 255)',f.id)
     assert(f.scheme.includes('only light')||f.scheme.includes('light only'))
     assert(f.height>=44)
     assert.equal(f.opacity,'1')
     assert.equal(f.disabled,false)
    }
    await page.selectOption('#c-region','evermore')
    await page.selectOption('#c-origin','lone')
    assert.equal(await page.locator('#c-region').inputValue(),'evermore')
    assert.equal(await page.locator('#c-origin').inputValue(),'lone')
    console.log(colorScheme,mode,'checked',fields.length,'fields')
   }
   await page.locator('#c-origin').scrollIntoViewIfNeeded()
   await page.screenshot({path:'enginecheck/fields-'+colorScheme+'.png'})
   await page.click('#c-start')
   await page.waitForSelector('.game')
   const hero=await page.evaluate(()=>{
    const w=JSON.parse(localStorage.getItem('otherlife_autosave_v1'));return w.people.find(p=>p.id===w.playerId)
   })
   assert.equal(hero.location,'evermore')
   assert.equal(hero.origin,'сирота')
  }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
