const chromium=require('@sparticuz/chromium'),pw=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await pw.chromium.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true})
 try{
 const page=await b.newPage(),errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.type()==='prompt'?d.accept('Семейная реликвия'):d.accept())
 page.setDefaultTimeout(7500)
 const key='otherlife_autosave_v1',click=x=>page.locator(x).first().click(),read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key),hero=async()=>{const w=await read();return w.people.find(x=>x.id===w.playerId)},tab=async id=>{if(!await page.locator('.navbtn[data-tab='+id+']').isVisible())await click('#more');await click('.navbtn[data-tab='+id+']')}
 for(const [width,height,year,vehicle] of [[320,640,1500,'v_broom'],[390,840,2024,'v_modern_car'],[1280,850,2150,'v_portal']]){
 await page.setViewportSize({width,height});await page.goto('file://'+process.cwd()+'/Ghoul-game.html');await page.evaluate(()=>localStorage.clear());await page.reload()
 await click('#m-new');await click('[data-mode=manual]');await click('[data-race=vampire]');await page.locator('#c-year').fill(String(year));await page.locator('#c-origin').selectOption('family');await click('#c-start')
 await page.evaluate(k=>{const w=JSON.parse(localStorage.getItem(k)),p=w.people.find(x=>x.id===w.playerId);w.year+=20;p.money=100000000;p.needs.energy=100;p.stats.health=100;p.stats.intelligence=40;localStorage.setItem(k,JSON.stringify(w))},key)
 await page.reload();await click('#m-continue');await tab('activities')
 const check=async label=>{const arr=await page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,...Array.from(document.querySelectorAll('#g-content,.every-card,.asset-card,.bottomnav,.modalcard')).map(e=>e.scrollWidth-e.clientWidth)]);assert(arr.every(x=>x<=1),width+' '+label+' '+arr)}
 assert.equal(await page.locator('[data-daily=cinema]').count(),year>=1900?1:0)
 assert.equal(await page.locator('[data-daily=games]').count(),year>=1980?1:0)
 await page.locator('#daily-search').fill('Почитать')
 assert(await page.locator('[data-daily=read]').isVisible());assert(!await page.locator('[data-daily=haircut]').isVisible())
 await click('[data-daily=read]');assert.equal((await hero()).stats.intelligence,43);assert(await page.locator('[data-daily=read]').isDisabled());assert.equal(await page.locator('#daily-search').inputValue(),'Почитать')
 await page.locator('#daily-search').fill('');await page.locator('#daily-filter').selectOption('Внешность');assert(!await page.locator('[data-daily=read]').isVisible())
 const outfit=await page.locator('[data-daily-choice=outfit]').inputValue()
 await click('[data-daily=outfit]');assert.equal((await hero()).everyday.clothes,outfit);await check('appearance')
 await page.locator('#daily-filter').selectOption('');await tab('family')
 const p=await hero(),w=await read(),parent=w.people.find(q=>q.id===p.parents[0]);assert(parent)
 await click('[data-person="'+parent.id+'"]');await click('.every-social > summary');await click('[data-daily-social=birthday]');assert((await hero()).everyday.used.includes('birthday:'+parent.id));await check('social');await click('#modal [data-close]')
 await tab('assets');await click('[data-buy='+vehicle+']');const item=(await hero()).assetRecords.find(a=>a.catalogId===vehicle&&a.status==='owned');assert(item)
 await click('[data-asset-name="'+item.id+'"]');assert.equal((await hero()).assetRecords.find(a=>a.id===item.id).nickname,'Семейная реликвия')
 await page.locator('#every-search').fill('Семейная реликвия');assert(await page.locator('.asset-card').filter({hasText:'Семейная реликвия'}).isVisible());await check('inventory');await page.locator('#every-search').fill('')
 await tab('family');await click('[data-person="'+parent.id+'"]');await click('.every-social > summary');await page.locator('#daily-gift-choice').selectOption(String(item.id));await click('#daily-gift')
 const after=await read();assert.equal(after.people.flatMap(x=>x.assetRecords??[]).filter(a=>a.id===item.id).length,1);assert(after.people.find(x=>x.id===parent.id).assetRecords.some(a=>a.id===item.id&&a.nickname==='Семейная реликвия'));await click('#modal [data-close]')
 await tab('activities');await click('[data-act=pets]');await click('[data-pet=dog]');const id=(await hero()).companions[0].id
 for(const act of ['feed','walk','play']){await click('[data-pet-care="'+id+':'+act+'"]');assert.equal((await hero()).companions[0][act+'Year'],year+20)}
 await page.reload();await click('#m-continue');assert.equal((await hero()).everyday.clothes,outfit);assert.equal((await hero()).companions[0].playYear,year+20);await tab('assets');await check('reload');assert.deepEqual(errs,[])
 console.log(width+'px / '+year+': эпоха, поиск, занятия, семья, подарок, питомец, загрузка OK')
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
