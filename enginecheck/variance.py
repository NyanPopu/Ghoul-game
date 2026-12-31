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
    const {manageEnterprise}=await import('game/enterprise.mjs');
    const {procurement,settleEnterprise}=await import('game/enterprise.mjs');
    const v=p.ventures[0];
    for(let i=0;i<6;i++){
      manageEnterprise(w,p,v,'contract');
      manageEnterprise(w,p,v,'baseline',v.detail.order.id,procurement(w,p,v).find(r=>r.current).key);
      if(i===5){v.detail.supply="manual";v.detail.stock=0;q.location="northwood"}
      for(let j=0;j<2;j++){w.year++;settleEnterprise(w,p,v)}
    }
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=assets]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   assert page.locator('.contract-archive').count()==5
   assert '112/140' in page.locator('[data-archive-total]:visible').inner_text()
   select=page.locator("[data-order-filter]")
   select.select_option('4')
   assert page.locator('.contract-archive:visible').count()==0
   assert 'Таких договоров нет' in page.locator('[data-archive-total]:visible').inner_text()
   for value in ["1","2","3","0"]:
    select.select_option(value)
    assert page.locator(".contract-archive:visible").count()==(5 if value=="0" else 1)
    assert page.locator("[data-archive-total]:visible").count()==1
   for n in [0,4]:
    item=page.locator('.contract-archive').nth(n)
    item.locator('summary').click()
    assert item.locator('[data-baseline]').inner_text().count('план → факт')==2
    assert item.locator('[data-contract-total]').is_visible()
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()
