"""Два разворота гримуара и экспорт после смены героя."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,finish,switch

def person(w,key):return next(p for p in w['people'] if p['id']==key)
def showbook(page):
    if not page.locator('#witch-book').evaluate('e=>e.open'):
        page.locator('#witch-book > summary').click()
    overflow(page)
def export(page):
    tab=page.locator('.navbtn[data-tab=summary]')
    if not tab.is_visible():page.locator('#more').click()
    tab.click()
    with page.expect_download() as downloaded:page.locator('#sum-download').click()
    return downloaded.value.path().read_text()
def run():
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    raw=old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const w=makeWorld(58);w.year=2020;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1980,race:'witch',region:'evermore'});
      w.playerId=p.id;p.gauges.mana=100;p.needs.energy=80;p.stats.health=75;
      spawnChild(w,r,p,null,{born:2011,forceRace:'human',region:p.location});
      return serializeWorld(w);
    }""")
    old.close()
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        start=read(page)
        hero=start['playerId'];child=person(start,hero)['children'][0]
        def current():return person(read(page),hero)
        def book():return current()['nature']['folio']
        first=4 if width==1280 else 0
        for offset in range(2):
            activities(page)
            i=first+offset
            page.locator('#magic-school').select_option(str(i))
            assert not page.locator('[data-write-page]').count()
            page.locator('[data-ability=spell]').click()
            assert book()['trace']==dict(school=i,year=2020+offset)
            page.locator('#magic-school').select_option('2')
            page.reload();page.locator('#m-continue').click()
            activities(page);showbook(page)
            power=current()['needs']['energy']
            page.locator('[data-write-page="'+str(i)+'"]').click()
            assert current()['needs']['energy']==power-6
            assert book()['pages'][-1]==dict(school=i,year=2020+offset)
            assert not page.locator('[data-write-page]').count()
            if offset==0:
                page.locator('#g-year').click()
                page.wait_for_function('JSON.parse(localStorage.otherlife_autosave_v1).year===2021')
                finish(page)
        showbook(page)
        if os.getenv('SHOT') and width==390:page.locator('.folio-pair').first.screenshot(path='/tmp/folio69.png')
        before=current()
        rite='thread' if first==4 else 'garden'
        if rite=='thread':page.locator('#folio-thread').select_option(str(child))
        page.locator('[data-bind-pages='+rite+']').click()
        assert current()['gauges']['mana']==before['gauges']['mana']-12
        if rite=='thread':
            assert person(read(page),child)['nature']['ward']==2025
            assert current()['stats']['health']==before['stats']['health']-5
            page.evaluate("val=>localStorage.otherlife_autosave_v1=val",switch(page,child))
            page.reload();page.locator('#m-continue').click()
        else:
            assert current()['needs']['energy']==min(100,before['needs']['energy']+18)
        previous=read(page)
        data=export(page)
        page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            restored=read(page)
            for k in ('year','playerId','nextId','history'):assert restored.get(k)==previous.get(k),k
            assert restored['year']==2021 and len({p['id'] for p in restored['people']})==len(restored['people'])
            assert current()['gauges']==before['gauges']|{'mana':before['gauges']['mana']-12}
            assert book()==person(previous,hero)['nature']['folio']
            assert book()['rite']['id']==rite
            if rite=='thread':assert person(restored,child)['nature']['ward']==2025
            else:
                activities(page);showbook(page)
                assert not page.locator('[data-bind-pages]').count()
            overflow(page)
        print(width,rite,'OK',flush=True)
        page.context.close()
    b.close()
    assert not errors,errors

if __name__=='__main__':run()
