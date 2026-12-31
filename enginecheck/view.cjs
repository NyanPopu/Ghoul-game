const chromium=require('@sparticuz/chromium'),pw=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await pw.chromium.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true})
 try{
 const page=await b.newPage()
 const errs=[]
 page.on('pageerror',err=>errs.push(err.message))
 page.on('dialog',d=>d.accept())
 page.setDefaultTimeout(4000)
 for(const [width,height] of [[320,640],[360,800],[1280,850]]){
  await page.setViewportSize({width,height})
  await page.goto('file://'+process.cwd()+'/Ghoul-game.html')
  await page.evaluate(()=>localStorage.clear())
  await page.reload()
  const check=async name=>{
   const size=await page.evaluate(()=>[document.documentElement.scrollWidth,...Array.from(document.querySelectorAll('#g-content,.screen-card,.nature,.bottomnav')).map(e=>e.scrollWidth-e.clientWidth)])
   console.log(width,name,size)
   assert(size[0]<=width&&size.slice(1).every(x=>x<=1))
   await page.screenshot({path:'enginecheck/'+width+name+'.png'})
  }
  await page.click('#m-new')
  await page.click('[data-mode=manual]')
  await page.click('[data-race=vampire]')
  await check('create')
  await page.click('#c-start')
  await check('life')
  await page.click('.nature-link')
  await check('skills')
  await page.click('[data-ability=bloodPower]')
  await page.click('#g-year')
  for(let i=0;i<5;i++){
    const el=page.locator('#modal.show [data-review-next],#modal.show [data-opt]:enabled,#modal.show [data-close]').first()
    if(!await el.isVisible())break
    await el.click()
  }
  const state=await page.evaluate(()=>JSON.parse(localStorage.getItem('otherlife_autosave_v1')))
  assert.equal(state.year,1201)
  await page.reload()
  await page.click('#m-continue')
  await page.waitForSelector('#g-year')
  assert.deepEqual(errs,[])
 }
 }finally{await b.close();console.log('Browser checks complete')}
})().catch(err=>{console.error(err);process.exitCode=1})
