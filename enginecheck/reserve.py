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
    const {hireEmployee}=await import('game/enterprise.mjs');
    const w=makeWorld(29);w.year=2020;
    const person=(isPlayer=false)=>makePerson(w,worldRng(w),{born:1980,race:'witch',region:'oldtown',isPlayer});
    const p=person(true),q=person();w.playerId=p.id;p.money=100000;q.needs.energy=80;
    business(w,p,'open');hireEmployee(w,p,p.ventures[0],q.id);
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(3):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=assets]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   if i==0:
    page.locator('[data-enterprise*=":contract:"]').click()
    page.locator('[data-enterprise$=":manual"]').click()
    page.locator('[data-enterprise*=":cover:"]').click()
    reserve=page.locator('[data-enterprise*=":reserve:"]')
    reserve.click()
    assert 'Снять резерв' in reserve.inner_text()
    assert '14/14' in page.locator('.order-stock').inner_text()
    assert '28 ед.' in page.locator('.enterprise-card').inner_text()
   if i==1:
    assert page.locator('[data-enterprise*=":reserve:"]').count()==0
    assert '2022' in page.locator('.contract-status').inner_text()
    assert '14/14' in page.locator('.enterprise-card').inner_text()
   if i==2:
    page.locator('.contract-archive summary').click()
    assert page.locator('.contract-archive').inner_text().count('14/14')==2
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
   if i<2:
    page.evaluate("""async()=>{
      const {serializeWorld,deserializeWorld}=await import('game/save.mjs');
      const {yearTick}=await import('game/sim.mjs');
      const w=deserializeWorld(localStorage.otherlife_autosave_v1);
      yearTick(w);localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()
