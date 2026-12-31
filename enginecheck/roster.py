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
    const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
    const {addRel}=await import('game/model.mjs');
    const {serializeWorld:save}=await import('game/save.mjs');
    const w=makeWorld(29);w.year=2020;
    const pupil=isPlayer=>makePerson(w,worldRng(w),{born:2008,race:'human',region:'northwood',isPlayer});
    const p=pupil(true),q=pupil(false);w.playerId=p.id;
    p.school=q.school='town_school';p.needs.energy=q.needs.energy=80;
    addRel(p,q,w.year,{});addRel(q,p,w.year,{});
    localStorage.setItem('otherlife_autosave_v1',save(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   tab=page.locator('.navbtn[data-tab=job]')
   if not tab.is_visible():page.locator('#more').click()
   tab.click()
   if i:assert '66/100' in page.locator('[data-study-result]').inner_text()
   page.locator('[data-roster] summary').click()
   page.locator('[data-roster] [data-person]').first.click()
   if not i:page.locator('#study-pair').click()
   assert page.locator('#study-pair').is_disabled()
   assert 'через год' in page.locator('#pair-info').inner_text()
   assert page.locator('#pair-info').evaluate('el=>el.scrollWidth-el.clientWidth')<=1
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()
