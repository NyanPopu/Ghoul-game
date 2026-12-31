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
    const {makeWorld,makePerson,worldRng}=await import('game/model.mjs');
    const {serializeWorld}=await import('game/save.mjs');
    const {business}=await import('game/markets.mjs');
    const {purchaseAsset}=await import('game/assets.mjs');
    const {hireEmployee,manageEnterprise}=await import('game/enterprise.mjs');
    const w=makeWorld(29);w.year=2020;
    const person=(isPlayer=false)=>makePerson(w,worldRng(w),{born:1980,race:'witch',region:'oldtown',isPlayer});
    const p=person(true),q=person();w.playerId=p.id;p.money=100000;q.needs.energy=80;
    business(w,p,'open');hireEmployee(w,p,p.ventures[0],q.id);
    p.location='northwood';business(w,p,'open');p.ventures[0].detail.stock=25;
    manageEnterprise(w,p,p.ventures[1],'supply',undefined,'manual');
    manageEnterprise(w,p,p.ventures[1],'order');manageEnterprise(w,p,p.ventures[1],'stock',undefined,'10');
    purchaseAsset(w,p,'v_modern_car');
    p.assetRecords.find(a=>a.catalogId==='v_modern_car').condition=24;
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=assets]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   if not i:
    page.locator('summary').filter(has_text='Доставка между складами').first.click()
    card=page.locator('.enterprise-card').first
    assert 'Предел перевозчика' in card.inner_text()
    assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
    assert card.locator('[data-order-own]').count()==0
    card.locator('[data-freight-repair] button').click()
    assert '25/60' in card.inner_text()
    own=card.locator('[data-order-own]');assert '49.0%' in own.inner_text()
    own.locator('button').click()
   assert '21/60' in page.locator('.enterprise-card').first.inner_text()
   assert '14/60' in page.locator('.enterprise-card').last.inner_text()
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()
