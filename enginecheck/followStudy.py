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
    const {studyPair}=await import('game/life.mjs');
    const {yearTick}=await import('game/sim.mjs');
    studyPair(w,p,q.id);yearTick(w);w.pending=null;
    localStorage.setItem('otherlife_autosave_v1',save(w));
  }""")
  for i in range(2):
   page.reload()
   page.locator('#m-continue').click()
   assert 'Год спустя' in page.locator('body').inner_text()
   assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1
  print(width,'OK',flush=True)
 assert not errors,errors
 b.close()
