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
    business(w,p,'open');for(let i=0;i<6;i++)person();
    p.location='northwood';business(w,p,'open');p.ventures[0].detail.stock=25;
    manageEnterprise(w,p,p.ventures[0],'contract');
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=assets]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   if not i:
    select=page.locator('.hiring select').first
    assert select.locator('option').count()>=6
    before=page.evaluate('localStorage.otherlife_autosave_v1')
    quote=page.locator('[data-hire-compare]').first
    quote.locator('summary').click()
    assert quote.locator('[data-hire-role]').count()==3
    assert quote.locator('[data-hire-contract]').count()==3
    assert '2022' in quote.inner_text() and 'Деньги владельца' in quote.inner_text()
    chosen=select.select_option(index=5)[0]
    assert quote.locator('[data-hire-role=manager]').is_visible()
    pair=page.locator('[data-worker-panel]').first
    pair.locator('summary').click()
    pair.locator('[data-pair-role]').select_option('manager')
    other=pair.locator('[data-pair-id]').input_value()
    assert chosen!=other and '2022' in pair.inner_text()
    assert select.input_value()==chosen
    assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
    pair.locator('summary').click()
    assert select.input_value()==chosen
    pair.locator('summary').click()
    pair.locator('[data-use-worker]').click()
    assert select.input_value()==other
    pair.locator('[data-use-worker]').click()
    assert select.input_value()==chosen
    assert page.evaluate('localStorage.otherlife_autosave_v1')==before
    assert 'Логистика' in page.locator('.candidate-info').first.inner_text()
    assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
    page.locator('[data-enterprise="0:hire:'+chosen+':manager"]').click()
   panel=page.locator('[data-role-preview="'+chosen+'"]')
   assert panel.locator('[data-role-contract]').count()==0
   saved=page.evaluate('localStorage.otherlife_autosave_v1')
   panel.locator('summary').click()
   panel.locator('[data-role-contract]').first.wait_for(timeout=3500)
   assert panel.locator('[data-role-contract]').count()==2
   assert '2022 г.' in panel.inner_text() and 'Изменение денег владельца' in panel.inner_text()
   assert page.evaluate('localStorage.otherlife_autosave_v1')==saved
   assert page.locator('[data-enterprise="0:logistics:'+chosen+':"]').count()==1
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()
