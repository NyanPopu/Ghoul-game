const chromium=require('@sparticuz/chromium'),pw=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await pw.chromium.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true})
 try{
 const page=await b.newPage()
 const errs=[]
 page.on('pageerror',err=>errs.push(err.message))
 page.on('dialog',d=>d.accept())
 page.setDefaultTimeout(5000)
 const click=x=>page.locator(x).first().click()
 const key='otherlife_autosave_v1'
 const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
 const hero=async()=>{const w=await read();return w.people.find(x=>x.id===w.playerId)}
 const tab=async id=>{if(!await page.locator('.navbtn[data-tab='+id+']').isVisible())await click('#more');await click('.navbtn[data-tab='+id+']')}
 for(const [width,height] of [[320,640],[390,840],[1280,850]]){
  await page.setViewportSize({width,height})
  await page.goto('file://'+process.cwd()+'/Ghoul-game.html')
  await page.evaluate(()=>localStorage.clear());await page.reload()
  await click('#m-new');await click('[data-mode=manual]');await click('[data-race=vampire]')
  await click('#c-start')
  await page.evaluate(k=>{
   const w=JSON.parse(localStorage.getItem(k)),p=w.people.find(x=>x.id===w.playerId)
   w.year+=20;p.money=100000;p.stats.magic=50;p.stats.level=3;p.stats.intelligence=70;p.needs.energy=100
   localStorage.setItem(k,JSON.stringify(w))
  },key)
  await page.reload();await click('#m-continue');await tab('world')
  assert.equal(await page.locator('.pin').count(),8)
  const check=async name=>{
   await page.screenshot({path:'enginecheck/'+width+name+'.png'})
   const overflow=await page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,...Array.from(document.querySelectorAll('#g-content,.modalcard,.commerce,.district,.bottomnav')).map(e=>e.scrollWidth-e.clientWidth)])
   console.log(width,name,overflow)
   assert(overflow.every(x=>x<=1))
  }
  await check('map')
  await click('.pin[data-region=northwood]');await check('district');await click('[data-commission]')
  assert((await hero()).money>100000)
  await click('.pin[data-region=evermore]');await click('[data-visit]');assert.equal((await hero()).location,'northwood')
  await click('.pin[data-region=evermore]');await click('[data-move]');assert.equal((await hero()).location,'evermore')
  await click('.pin[data-region=evermore]');await click('[data-owner]');await click('[data-join]')
  await click('.pin[data-region=northwood]');await click('[data-policy=ally]')
  assert((await read()).factions.some(f=>f.allies?.length))
  await tab('job');await click('[data-school=evermore]');assert.equal((await hero()).school,'evermore')
  await click('[data-course=study]');assert.equal((await hero()).stats.magic,57)
  await tab('assets');await click('[data-biz=open]');await click('[data-biz=grow_0]');assert.equal((await hero()).ventures[0].level,2)
  await page.reload();await click('#m-continue');assert.equal((await hero()).ventures[0].level,2)
  await tab('assets');await click('[data-biz=sell_0]');assert.equal((await hero()).ventures.length,0)
  assert.deepEqual(errs,[])
 }
 console.log('Atlas Chromium OK')
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
