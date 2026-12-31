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
    const {hireEmployee,manageEnterprise}=await import('game/enterprise.mjs');
    const w=makeWorld(29);w.year=2020;
    const person=(isPlayer=false)=>makePerson(w,worldRng(w),{born:1980,race:'witch',region:'oldtown',isPlayer});
    const p=person(true),q=person();w.playerId=p.id;p.money=100000;q.needs.energy=80;
    business(w,p,'open');hireEmployee(w,p,p.ventures[0],q.id);
    const d=p.ventures[0].detail;d.supply="manual";d.stock=28;manageEnterprise(w,p,p.ventures[0],"contract");d.order.reserve=true;
    const {spawnChild}=await import("game/model.mjs");
    spawnChild(w,worldRng(w),p,null,{born:2000,region:p.location});
    const second=spawnChild(w,worldRng(w),p,null,{born:1999,region:p.location});
    const {buyCompanion}=await import('game/companions.mjs');
    second.money=10000;
    for(let i=0;i<7;i++)buyCompanion(w,second,'cat');
    buyCompanion(w,p,'dog');buyCompanion(w,p,'raven');
    second.money=0;p.money=1000;p.bank=0;
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=family]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   def primary():return page.locator('[data-primary]').get_attribute('data-primary')
   if not i:
    first=primary()
    before=page.evaluate("localStorage.otherlife_autosave_v1")
    page.locator('[data-act=will]').click()
    choice=page.locator('[data-heir]:not([data-heir="'+first+'"])').first
    assert 'в приют попадут 1' in choice.inner_text()
    search=page.locator('#heir-find')
    search.fill('№'+choice.get_attribute('data-heir'))
    assert page.locator('[data-heir]:visible').count()==1 and choice.is_visible()
    page.locator('#heir-safe').check()
    assert not choice.is_visible() and 'Нет подходящих' in page.locator('#heir-count').inner_text()
    search.fill('')
    assert page.locator('[data-heir]:visible').count()==1
    page.locator('#heir-reset').click()
    assert choice.is_visible() and page.locator('[data-heir]:visible').count()==2
    relation=choice.inner_text().split(' · ')[1]
    search.fill(relation.upper())
    assert choice.is_visible()
    page.locator('#heir-reset').click()
    assert '180' in choice.locator('[data-candidate-food]').inner_text()
    assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
    page.locator('.modalcard [data-close]').last.click()
    assert primary()==first and page.evaluate('localStorage.otherlife_autosave_v1')==before
    page.locator('[data-act=will]').click()
    selected=choice.get_attribute('data-heir')
    choice.click()
   assert primary()==selected
   panel=page.locator('[data-will-pets]')
   panel.locator('summary').click()
   assert 'в приют 1' in panel.inner_text()
   assert panel.locator('[data-placement]').count()==2
   shares=panel.locator('[data-food-share]')
   assert shares.count()==2 and 'Корма хватит всем' in shares.first.inner_text()
   assert 'Не хватает' in shares.last.inner_text() and '180' in shares.last.inner_text()
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
   if i:
    page.locator('[data-act=will]').click()
    page.locator('#will-clear').click()
    assert primary()==first
    assert 'в приют 0' in panel.locator('summary').inner_text()
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()
