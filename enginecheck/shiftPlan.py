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
    const d=p.ventures[0].detail;d.supply="manual";d.stock=1;
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=assets]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   shift=page.locator('[data-enterprise*=":shift:"]')
   train=page.locator('[data-enterprise*=":train:"]')
   if not i:
    page.locator('[data-shift-report=team] summary').click()
    assert 'Прибыль' in page.locator('[data-shift-report=team]').inner_text()
    page.once('dialog',lambda dialog:dialog.accept())
    page.locator('[data-enterprise*=":planShifts:"]').click()
    train.click()
   assert 'Вернуть' in shift.inner_text()
   assert train.is_disabled()
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
   assert page.evaluate("""()=>{let w=JSON.parse(localStorage.otherlife_autosave_v1),p=w.people.find(x=>x.id===w.playerId),q=w.people.find(x=>x.employment);return q.tradeSkill.level===1&&q.needs.energy===72&&p.ventures[0].detail.staff[0].shift==='short'}""")
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()
