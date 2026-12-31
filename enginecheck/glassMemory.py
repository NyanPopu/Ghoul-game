"""SOURCE_HTML — предыдущая сборка со «Звоном в стекле» (1.18.64 или новее)."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors

def tab(page,name):
    button=page.locator('.navbtn[data-tab='+name+']')
    if not button.is_visible():page.locator('#more').click()
    button.click()

def export(page):
    tab(page,'summary')
    with page.expect_download() as downloaded:
        page.locator('#sum-download').click()
    return downloaded.value.path().read_text()

def player(w):
    return next(x for x in w['people'] if x['id']==w['playerId'])

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng,getRel}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {readVision,giveWarning}=await import('game/bansheeWarning.mjs');
      const {travelArrival,killPerson}=await import('game/sim.mjs');
      const {switchHero}=await import('game/family.mjs');
      const w=makeWorld(29);w.year=2019;
      const r=worldRng(w),p=makePerson(w,r,{race:'banshee',born:1950,region:'blackforest',isPlayer:true});
      w.playerId=p.id;p.name='Старыйпсевдоним';p.needs.energy=80;p.gauges.afterlife=60;p.gauges.sens=60;
      const q=spawnChild(w,r,p,null,{born:1980,forceRace:'human',region:p.location});
      const g=spawnChild(w,r,q,null,{born:2000,forceRace:'human',region:p.location});
      w.wills[q.id]=g.id;g.needs.energy=75;getRel(q,g.id).trust=55;
      if(!readVision(w,p,q.id).includes('колеса'))throw Error('Нет знака');
      giveWarning(w,p,q.id);
      if(!switchHero(w,q.id))throw Error('Нет родителя');
      travelArrival(w,{...r,next:()=>0},q,{name:'Перевал',danger:100},false);
      killPerson(w,r,q,'Проверка');
      if(!switchHero(w,g.id))throw Error('Нет ребёнка');
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    original=json.loads(raw)
    old.close()
    for width in [320,390,1280]:
        page=load(b,width,raw)
        tab(page,'family')
        assert page.locator('[data-glass-choice]').count()==1
        s=read(page)
        assert s['nextId']==original['nextId'] and s['history']==original['history']
        assert s['year']==2019
        overflow(page)
        if os.getenv('SHOT') and width==390:page.locator('[data-glass-panel]').screenshot(path='/tmp/glass.png')
        page.locator('#f-archive').click()
        box=page.locator('[data-glass-archive]')
        box.locator('summary').click()
        assert 'Поездка' in box.inner_text()
        assert 'Старыйпсевдоним' not in box.inner_text() and 'банши' not in box.inner_text().lower()
        assert read(page)==s
        overflow(page)
        page.locator('#f-list').click()
        page.locator('[data-glass-choice]').click()
        after=read(page)
        assert player(after)['needs']['energy']==player(s)['needs']['energy']-6
        assert player(after)['nature']['glass']['learned']==2019
        raw2=export(page)
        page.context.close()
        page=load(b,width,raw2)
        tab(page,'family')
        assert page.locator('[data-glass-choice]').count()==0
        assert 'защита на один случай' in page.locator('[data-glass-panel]').inner_text()
        page.locator('#g-year').click()
        page.wait_for_function('JSON.parse(localStorage.otherlife_autosave_v1).year===2020')
        check=page.evaluate("""async()=>{
          const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
          const {travelArrival}=await import('game/sim.mjs');
          const w=deserializeWorld(localStorage.otherlife_autosave_v1);
          const hazard={next:()=>0,range:n=>n};
          const collide=x=>travelArrival(x,hazard,x.people.get(x.playerId),{name:'Перевал',danger:100},false)[0];
          const once=collide(w),t=deserializeWorld(serializeWorld(w));
          const again=collide(t);
          return [once,again,serializeWorld(t)];
        }""")
        assert 'погас' in check[0] and 'опасна' in check[1]
        final=json.loads(check[2])
        assert final['year']==2020 and final['playerId']==original['playerId']
        assert final['history'][:len(s['history'])]==s['history']
        assert len(set(x['id'] for x in final['people']))==len(final['people'])
        assert sum(x['type']=='Семейная память' for x in final['history'])==2
        assert player(final)['nature']['glass']['spent']==2020
        page.context.close()
        print(width,'Архив и наследник, два импорта в чистом профиле, один расход и одна защита OK')
    b.close()
    assert not errors,errors
