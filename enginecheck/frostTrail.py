"""Проверка старого тайника, двух путей и смены героя. Нужна сборка 1.18.65 или новее."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,finish,switch

def player(w):
    return next(x for x in w['people'] if x['id']==w['playerId'])

def advance(page,year):
    page.locator('#g-year').click()
    page.wait_for_function('year=>JSON.parse(localStorage.otherlife_autosave_v1).year===year',arg=year)
    finish(page)

def trail(page):
    activities(page)
    page.locator('#frost-trail > summary').click()
    overflow(page)

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    raw=old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng,getRel}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {useCache}=await import('game/winterCache.mjs');
      const w=makeWorld(58);w.year=2020;
      const r=worldRng(w),q=makePerson(w,r,{race:'human',born:1972,region:'northwood'});
      const p=spawnChild(w,r,q,null,{born:2000,region:q.location,forceRace:'wendigo'});
      p.isPlayer=true;w.playerId=p.id;
      p.money=500;p.needs.energy=80;p.gauges.hunger=65;p.gauges.essence=50;
      q.traits=['loyal'];q.needs.hunger=30;
      getRel(q,p.id).trust=55;
      useCache(w,p,'store');
      return serializeWorld(w);
    }""")
    old.close()
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        trail(page)
        guide=int(page.locator('#frost-guide').input_value())
        before=read(page)
        assert guide==player(before)['parents'][0]
        page.locator('#frost-ask').click()
        req=read(page)
        assert player(req)['needs']['energy']==player(before)['needs']['energy']-5
        assert player(req)['money']==player(before)['money']
        assert req['nextId']==before['nextId']
        if width==390:
            as_guide=load(b,width,switch(page,guide))
            advance(as_guide,2021)
            tab=as_guide.locator('.navbtn[data-tab=family]')
            if not tab.is_visible():as_guide.locator('#more').click()
            tab.click()
            as_guide.locator('[data-guide-answer=yes]').click()
            assert as_guide.locator('[data-guide-answer]').count()==0
            overflow(as_guide)
            restored=load(b,width,switch(as_guide,req['playerId']))
            as_guide.context.close()
            page.context.close()
            page=restored
        else:
            advance(page,2021)
        trail(page)
        if os.getenv('SHOT') and width==390:page.locator('#frost-trail').screenshot(path='/tmp/frost.png')
        state=read(page)
        choice='breath' if width==1280 else 'meal'
        assert player(state)['nature']['frost']['answer']=='yes'
        page.locator('[data-frost-path='+choice+']').click()
        final=read(page)
        assert player(final)['nature']['frost']['path']==choice
        if choice=='meal':
            assert player(final)['nature']['winterCaches']==[]
            assert player(final)['nature']['cacheUseYear']==2021
            page.locator('#winter-cache > summary').click()
            assert page.locator('#cache-take').is_disabled()
        else:
            assert player(final)['gauges']['essence']==player(state)['gauges']['essence']-16
            assert player(final)['nature']['winterCaches']==player(state)['nature']['winterCaches']
        advance(page,2022)
        trail(page)
        assert 'третья зарубка' in page.locator('#frost-trail').inner_text()
        assert page.locator('[data-frost-path]').count()==0
        after=read(page)
        assert after['year']==2022 and after['playerId']==before['playerId']
        assert after['history'][:len(req['history'])]==req['history']
        assert sum(x.get('frost',{}).get('step')=='learned' for x in after['history'])==1
        page.context.close()
        print(width,choice,'тайник из прошлой сборки и три зимы OK',flush=True)
    b.close()
    assert not errors,errors
