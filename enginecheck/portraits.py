from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import activities,overflow,read,errors,load
from witchBook import export,person
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
 for width,gender in [(320,'m'),(390,'f'),(1280,'m')]:
  page=b.new_page(viewport=dict(width=width,height=820))
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.set_default_timeout(12000)
  page.goto(Path('Ghoul-game.html').resolve().as_uri())
  page.locator('#m-new').click()
  page.locator('[data-mode=manual]').click()
  page.locator('#c-name').fill('Лис')
  page.locator('[data-face=eyes]').select_option('3')
  for sex in ['f','m',gender]:
   page.locator('#c-gender').select_option(sex)
   assert page.locator('#preview svg').get_attribute('data-sex')==sex
   assert page.locator('#beard-row').is_visible()==(sex=='m')
   assert page.locator('[data-face=eyes]').input_value()=='3'
   assert page.locator('#c-name').input_value()=='Лис'
   style=page.locator('[data-face=style]')
   assert style.locator('option').first.inner_text()==('Полубокс' if sex=='m' else 'Пикси')
   style.select_option('1')
   if sex=='m':page.locator('[data-face=beard]').select_option('2')
   overflow(page)
  page.locator('#c-start').click()
  page.locator('#g-avatar svg').wait_for()
  initial=read(page);hero=initial['playerId']
  assert person(initial,hero)['gender']==gender
  assert not page.locator('#g-avatar [data-beard]').count()
  page.evaluate("""async()=>{
    const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
    const w=deserializeWorld(localStorage.otherlife_autosave_v1);
    const p=w.people.get(w.playerId);
    p.born=w.year-22;p.money=1000;p.needs.energy=100;
    localStorage.otherlife_autosave_v1=serializeWorld(w);
  }""")
  page.reload();page.locator('#m-continue').click()
  assert page.locator('#g-avatar [data-beard]').count()==int(gender=='m')
  activities(page)
  select=page.locator('[data-daily-choice=haircut]')
  select.select_option(index=3)
  page.locator('[data-daily=haircut]').click()
  assert person(read(page),hero)['everyday']['hair']==('Короткие кудри' if gender=='m' else 'Волнистый каскад')
  before=page.locator('#g-avatar').inner_html()
  raw=export(page);page.context.close()
  page=load(b,width,raw)
  assert page.locator('#g-avatar').inner_html()==before
  overflow(page)
  print(width,gender,'редактор, возраст, смена стрижки и JSON OK',flush=True)
  page.context.close()
 if os.getenv('SOURCE_HTML'):
  old=b.new_page()
  old.goto(Path(os.environ['SOURCE_HTML']).resolve().as_uri())
  old.evaluate("""async()=>{
    const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
    const {activity}=await import('game/everyday.mjs');
    const {serializeWorld}=await import('game/save.mjs');
    const w=makeWorld(29);w.year=2020;
    const r=worldRng(w),p=makePerson(w,r,{gender:'m',race:'human',born:1960,region:'oldtown',isPlayer:true});
    w.playerId=p.id;p.money=500;p.needs.energy=80;
    const q=makePerson(w,r,{gender:'f',race:'human',born:1962,region:'oldtown'});
    spawnChild(w,r,p,q,{born:1986,forceRace:'human'});
    activity(w,p,'haircut','Косы');
    localStorage.otherlife_autosave_v1=serializeWorld(w);
  }""")
  old.reload();old.locator('#m-continue').click()
  text=export(old);old.close()
  before=json.loads(text);page=load(b,390,text);after=read(page)
  assert before['year']==after['year'] and before['nextId']==after['nextId']
  for p in before['people']:
   q=person(after,p['id'])
   for key in ['gender','face','children','parents','everyday']:assert q.get(key)==p.get(key)
  assert person(after,after['playerId'])['everyday']['hair']=='Косы'
  assert page.evaluate("""async()=>{
    const {deserializeWorld}=await import('game/save.mjs');
    const {face,portrait}=await import('game/portrait.mjs');
    const w=deserializeWorld(localStorage.otherlife_autosave_v1);
    return face(w.people.get(w.playerId)).style===2&&[...w.people.values()].every(p=>
      portrait(p,w.year).includes('data-sex="'+p.gender+'"'));
  }""")
  page.context.close()
  print('1.18.101 → 1.18.102 семья, стрижка, время и ID сохранены',flush=True)
 b.close()
 assert not errors,errors
