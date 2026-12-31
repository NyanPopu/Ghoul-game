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
    const {killPerson,yearTick}=await import("game/sim.mjs");
    const {switchHero}=await import("game/family.mjs");
    const h=spawnChild(w,worldRng(w),p,null,{born:2000,region:p.location});w.wills[p.id]=h.id;
    yearTick(w);w.pending=null;h.job=null;h.school=null;h.location=p.location;
    hireEmployee(w,p,p.ventures[0],h.id,'manager');person();person();killPerson(w,worldRng(w),p,"Проверка");if(!switchHero(w,h.id))throw Error("Нет наследника");
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=assets]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   panel=page.locator('[data-lineage]')
   panel.locator(':scope > summary').click()
   team=panel.locator('[data-handover-team]')
   team.locator('summary').click(timeout=3000)
   assert '1 из 1' in team.inner_text() and 'та же должность' in team.inner_text()
   assert panel.locator('[data-holder]').count()==2
   assert '14 ед.' in panel.inner_text() and '2021 г.' in panel.inner_text()
   assert "Следующая партия" in panel.inner_text() and "2022 г." in panel.inner_text()
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  page.evaluate("""async()=>{
    const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
    const {settleEnterprise,manageEnterprise}=await import('game/enterprise.mjs');
    const w=deserializeWorld(localStorage.otherlife_autosave_v1),p=w.people.get(w.playerId),v=p.ventures[0];
    w.year++;settleEnterprise(w,p,v);
    manageEnterprise(w,p,v,'contract');
    for(let i=0;i<2;i++){w.year++;settleEnterprise(w,p,v)}
    const {buyCompanion}=await import('game/companions.mjs');
    const {purchaseAsset,manageAsset}=await import('game/assets.mjs');
    buyCompanion(w,p,'dog');purchaseAsset(w,p,'v_modern_car');
    manageAsset(w,p,p.assetRecords[0].id+':care');
    localStorage.otherlife_autosave_v1=serializeWorld(w);
  }""")
  page.reload()
  page.locator('#m-continue').click()
  if not tab.is_visible():page.locator('#more').click()
  tab.click()
  before=page.evaluate("localStorage.otherlife_autosave_v1")
  select=page.locator('[data-order-filter]')
  select.select_option('4',timeout=4000)
  row=page.locator('.contract-archive:visible')
  assert row.count()==1 and '28/28' in page.locator('[data-archive-total]:visible').inner_text()
  row.locator('summary').click()
  assert 'Годы передачи дела' in row.inner_text() and '2021' in row.inner_text()
  assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  select.select_option('0')
  assert row.count()==2 and before==page.evaluate("localStorage.otherlife_autosave_v1")
  slot=page.locator('[data-inherited-position]')
  assert 'Управляющий' in slot.inner_text(timeout=3000) and '1 → 0' in slot.inner_text()
  forecast=page.locator('[data-role-preview]')
  forecast.locator('summary').click(timeout=4000)
  assert forecast.locator('[data-role-option]').count()==2
  assert 'До прежнего состава останется 0' in forecast.locator('[data-role-option=manager]').inner_text()
  assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  assert page.locator('[data-pair-role]').input_value()=='manager'
  page.locator('[data-hire-compare] summary').click()
  assert page.locator('[data-hire-role=manager] [data-cover-role]').is_visible()
  assert page.evaluate('localStorage.otherlife_autosave_v1')==before
  panel=page.locator('[data-replace]')
  panel.locator('summary').click(timeout=4000)
  picker=panel.locator('[data-external]')
  household=panel.locator('[data-home-impact]')
  assert 'Покупка корма' in household.inner_text(timeout=4000)
  assert 'Обслуживание' in household.inner_text()
  base=panel.locator('[data-unchanged]')
  base.locator('summary').click(timeout=4000)
  assert 'С учётом ухода' in base.inner_text() and 'Смена роли' in base.inner_text()
  assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  floor=panel.locator('[data-replace-floor]')
  lines=panel.locator('[data-minimum]')
  floor.fill('-1')
  assert 'целую сумму' in lines.first.inner_text()
  floor.fill(str(int(lines.first.get_attribute('data-minimum'))+1))
  assert 'не хватает' in lines.first.inner_text()
  floor.fill('0')
  assert 'Запас сохранится' in lines.first.inner_text()
  floor.fill('999999')
  chosen=picker.select_option(index=1)[0]
  assert 'не хватает' in lines.last.inner_text() and floor.input_value()=='999999'
  assert base.locator('p').first.is_visible()
  assert chosen in panel.locator('[data-appoint=hire]').inner_text()
  assert panel.locator('[data-appoint=role]').is_visible()
  assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  assert page.evaluate('localStorage.otherlife_autosave_v1')==before
  panel.locator('[data-appoint=hire]').click()
  assert 'Численность восстановлена' in slot.inner_text()
  assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  worker=forecast.first.get_attribute('data-role-preview')
  def assign(role):page.locator('[data-enterprise="0:role:'+worker+':'+role+'"]').click(timeout=4000)
  assign('manager')
  assert '1 → 2' in slot.inner_text()
  assign('production')
  assert '1 → 1' in slot.inner_text()
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()
