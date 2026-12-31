from playwright.sync_api import sync_playwright
from pathlib import Path
import os
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
 page=b.new_page()
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.set_default_timeout(5000)
 for width,born in [(320,1980),(390,1980),(1280,1980)]:
  page.set_viewport_size(dict(width=width,height=820))
  page.goto(Path('Ghoul-game.html').resolve().as_uri())
  page.evaluate("""async(born)=>{
    const {makeWorld,makePerson,worldRng,spawnChild,addRel}=await import('game/model.mjs');
    const {serializeWorld}=await import('game/save.mjs');
    const {buyCompanion}=await import('game/companions.mjs');
    const w=makeWorld(74);w.year=2020;
    const rng=worldRng(w),p=makePerson(w,rng,{race:'witch',born,region:'northwood',isPlayer:true});
    w.playerId=p.id;p.money=300000;
    p.needs.energy=100;p.stats.influence=100;p.stats.reputation=100;p.stats.intelligence=100;p.certificates=["university"];
    localStorage.setItem('otherlife_autosave_v1',serializeWorld(w));
  }""",born)
  def tab(name):
   item=page.locator('.navbtn[data-tab='+name+']')
   if not item.is_visible():page.locator('#more').click()
   item.click()
  page.reload()
  page.locator('#m-continue').click()
  tab('job')
  page.locator('[data-career=resume]').click()
  page.locator('[data-sector]').select_option('med')
  search=page.locator('[data-job-search]')
  search.fill('хирург')
  page.locator('[data-vacancies] button').first.click()
  assert page.locator('[data-apply]').count()==1
  page.locator('[data-sector]').select_option('shop')
  search.fill('Кассир')
  page.locator('[data-apply]').first.click()
  page.locator('[data-meet-team]').click()
  assert page.locator('[data-team] [data-person]').count()==2
  page.locator('[data-career=task]').click()
  assert page.locator('[data-career=task]').is_disabled()
  page.locator('[data-career=night]').click()
  assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  page.reload()
  page.locator('#m-continue').click()
  tab('job')
  assert page.locator('[data-team] [data-person]').count()==2
  assert 'Ночь' in page.locator('[data-desk]').inner_text()
  assert page.locator('[data-career=task]').is_disabled()
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()
