const chromium=require('@sparticuz/chromium'),pw=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
 const b=await pw.chromium.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:true})
 try{
  const page=await b.newPage(),errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>d.accept())
  page.setDefaultTimeout(5000);const key='otherlife_autosave_v1'
  const click=x=>page.locator(x).first().click(),read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const hero=async()=>{const w=await read();return w.people.find(x=>x.id===w.playerId)}
  const assets=async()=>{if(!await page.locator('.navbtn[data-tab=assets]').isVisible())await click('#more');await click('.navbtn[data-tab=assets]')}
  for(const [width,height,year] of [[320,640,1450],[390,840,2000],[1280,850,2150]]){
   await page.setViewportSize({width,height});await page.goto('file://'+process.cwd()+'/Ghoul-game.html');await page.evaluate(()=>localStorage.clear());await page.reload()
   await click('#m-new');await click('[data-mode=manual]');await click('[data-race=vampire]');
   await page.locator('#c-year').fill(String(year));await click('#c-start')
   await page.evaluate(k=>{const w=JSON.parse(localStorage.getItem(k)),p=w.people.find(x=>x.id===w.playerId);p.money=1000000;p.stats.health=100;p.needs.energy=100;localStorage.setItem(k,JSON.stringify(w))},key)
   await page.reload();await click('#m-continue');await assets();
   const exists=async id=>await page.locator('[data-buy='+id+']').count()>0;
   assert.equal((await read()).year,year);
   assert.equal(await exists('v_broom'),year<1800);assert.equal(await exists('v_carriage'),year<1900);
   assert.equal(await exists('v_modern_car'),year>=2000&&year<=2149);assert.equal(await exists('v_portal'),year>=2150);
   assert.equal(await exists('v_electric'),year>=2010);assert.equal(await exists('c_smart'),year>=2007&&year<=2099)
   const id=year<1800?'v_broom':year<2100?'v_modern_car':'v_portal';await click('[data-buy='+id+']');
   let a=(await hero()).assetRecords.find(x=>x.catalogId===id);assert.equal(a.madeYear,year);assert.equal(a.condition,100)
   await click('[data-asset-action="'+a.id+':store"]');assert((await hero()).assetRecords.find(x=>x.id===a.id).stored);
   const widths=await page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,...Array.from(document.querySelectorAll('#g-content,.asset-card,.asset-controls,.bottomnav')).map(e=>e.scrollWidth-e.clientWidth)])
   assert(widths.every(x=>x<=1),width+' '+widths)
   await click('#g-year');
   for(let i=0;i<5;i++){
    const modal=page.locator('#modal.show');if(!await modal.isVisible())break;
    const btn=modal.locator('[data-review-next], [data-opt]:not([disabled]), [data-close]').first();await btn.click();
   }
   await page.locator('#modal.show').waitFor({state:'hidden'});
   assert.equal((await read()).year,year+1)
   await assets();
   a=(await hero()).assetRecords.find(x=>x.id===a.id);assert(a.condition<100);assert(a.stored)
   await click('[data-asset-action="'+a.id+':repair"]');assert.equal((await hero()).assetRecords.find(x=>x.id===a.id).condition,100)
   await page.reload();await click('#m-continue');await assets()
   assert.equal((await hero()).assetRecords.find(x=>x.id===a.id).madeYear,year)
   await click('[data-sell-property="'+a.id+'"]')
   assert.equal((await hero()).assetRecords.find(x=>x.id===a.id).status,'sold');assert(!(await hero()).properties.includes(id));assert.deepEqual(errs,[])
   console.log(width+'px · '+year+': календарь, покупка, хранение, год, ремонт, сохранение, продажа OK')
  }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
