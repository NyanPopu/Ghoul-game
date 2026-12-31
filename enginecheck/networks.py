from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
 page=b.new_page()
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(5000)
 for width,born in [(320,2007),(390,2007),(1280,2007),(1280,1970)]:
  page.set_viewport_size(dict(width=width,height=820))
  page.goto(Path('Ghoul-game.html').resolve().as_uri())
  page.evaluate("""async(born)=>{
    const {makeWorld,makePerson,worldRng,spawnChild,addRel}=await import('game/model.mjs');
    const {serializeWorld}=await import('game/save.mjs');
    const {buyCompanion}=await import('game/companions.mjs');
    const w=makeWorld(74);w.year=2020;
    const rng=worldRng(w),p=makePerson(w,rng,{race:'witch',born,region:'northwood',isPlayer:true});
    w.playerId=p.id;p.money=300000;
    p.needs.energy=100;
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""",born)
  def tab(name):
   item=page.locator('.navbtn[data-tab='+name+']')
   if not item.is_visible():page.locator('#more').click()
   item.click()
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab('activities')
   if born==2007:assert page.locator('[data-publicity]').count()==3
   for network in ['yt','ig','tt']:
    button=page.locator('[data-publicity=post-'+network+']')
    if i==0:button.click()
    assert button.is_disabled()
   assert 'YouTube' in page.locator('[data-networks]').inner_text()
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
   if born==2007:continue
   tab('assets')
   car=page.locator('[data-buy=v_auto_m5]')
   if i==0:car.click()
   assert car.count()==0
   assert 'BMW M5' in page.locator('.asset-card').first.inner_text()
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  print(width,2020-born,'OK',flush=True)
 assert not errors,errors
 b.close()
