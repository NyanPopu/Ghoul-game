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
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=assets]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   panel=page.locator('[data-procurement]')
   panel.locator('summary').first.click()
   assert panel.locator('.depot').count()==4
   floor=panel.locator("[data-cash-floor]")
   floor.fill("10000000")
   assert "0 из 4" in panel.locator("[data-cash-count]").inner_text()
   assert panel.get_by_text("До запаса не хватает",exact=False).count()==4
   floor.fill("-1")
   assert "Введите" in panel.locator("[data-cash-count]").inner_text()
   floor.fill("100")
   assert "4 из 4" in panel.locator("[data-cash-count]").inner_text()
   for goal in ["profit","delivery"]:
    panel.locator("[data-priority]").select_option(goal)
    best=panel.locator("[data-best]:visible")
    assert best.count()==1 and best.get_attribute("data-best")==goal
    assert best.get_attribute("data-index")==panel.locator("[data-option]").first.get_attribute("data-option")
    assert page.evaluate("document.documentElement.scrollWidth-innerWidth")<=1
   if i==0:
    button=panel.locator('[data-enterprise*=":procure::2_"]')
    page.once('dialog',lambda dialog:dialog.dismiss())
    button.click()
    assert 'снимет резерв' in panel.inner_text()
    page.once('dialog',lambda dialog:dialog.accept())
    button.click()
   assert 'Авто без лимита · выбран' in panel.inner_text()
   assert 'снимет резерв' not in panel.inner_text()
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()
