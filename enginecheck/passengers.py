from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
 page=b.new_page()
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(30000)
 for width in [320,390,1280]:
  page.set_viewport_size(dict(width=width,height=820))
  page.goto(Path('Ghoul-game.html').resolve().as_uri())
  page.evaluate("""async()=>{
    const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
    const {serializeWorld}=await import('game/save.mjs');
    const {business}=await import('game/markets.mjs');
    const {purchaseAsset}=await import('game/assets.mjs');
    const {hireEmployee}=await import('game/enterprise.mjs');
    const w=makeWorld(29);w.year=2020;
    const person=(isPlayer=false)=>makePerson(w,worldRng(w),{born:1980,race:'witch',region:'oldtown',isPlayer});
    const p=person(true),q=person();w.playerId=p.id;p.money=100000;q.needs.energy=80;
    business(w,p,'open');hireEmployee(w,p,p.ventures[0],q.id,'manager');
    p.location='northwood';business(w,p,'open');p.ventures[0].detail.stock=25;
    spawnChild(w,worldRng(w),q,null,{born:2012,region:q.location});
    purchaseAsset(w,p,'v_city_bike');purchaseAsset(w,p,'v_modern_car');
    q.rels.find(r=>r.with===p.id).trust=90;
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=assets]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   if not i:
    page.locator('.transfer summary').first.click()
    assert 'Доплата за детей' in page.locator('.transfer').first.inner_text()
    assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
    options=page.locator('[data-enterprise*=":transfer:"]')
    assert options.nth(1).is_disabled()
    options.nth(2).click()
   assert page.evaluate('JSON.parse(localStorage.otherlife_autosave_v1).people.find(p=>p.born===2012).location')=='northwood'
   assert page.locator('.enterprise-card').last.locator('[data-enterprise*=":transfer:"]').first.is_disabled()
   assert page.evaluate('JSON.parse(localStorage.otherlife_autosave_v1).people.find(p=>p.isPlayer).assetRecords.map(a=>a.journeys)')==[0,1]
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()
