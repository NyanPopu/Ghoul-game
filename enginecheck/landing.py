"""Девять реальных игровых лет с двумя поколениями, смертью, архивом и чистым профилем."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,finish
from witchBook import export,person
from agenda import go

def story(w):return next(r['landing'] for r in w['regions'] if r['id']=='oldtown')
def ledger(w):return [e for e in w['history'] if e.get('landingId')=='oldtown']
def visit(page,archive=False):
    tab=page.locator('.navbtn[data-tab=family]')
    if not tab.is_visible():page.locator('#more').click()
    tab.click()
    page.locator('#f-archive' if archive else '#f-list').click()
    page.locator('[data-landing-home=oldtown] > summary').click()
    overflow(page)
def advance(page,n=1):
    for _ in range(n):
        year=read(page)['year']
        page.locator('#g-year').click()
        page.wait_for_function('year=>JSON.parse(localStorage.otherlife_autosave_v1).year===year+1',arg=year)
        finish(page)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng,getRel}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const w=makeWorld(72);w.year=1997;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1955,race:'human',region:'oldtown'});
      w.playerId=p.id;
      const q=spawnChild(w,r,p,null,{born:1977,forceRace:'human'});
      p.name='УстаревшееИмя';p.stats.health=q.stats.health=100;
      p.money=480;q.money=200;p.needs.energy=q.needs.energy=100;
      getRel(q,p.id).trust=95;
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    old.close()
    first=json.loads(raw);founder=first['playerId'];heir=person(first,founder)['children'][0]
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        visit(page)
        if os.getenv('SHOT'):page.locator('.landing').screenshot(path=f'/tmp/landing{width}.png')
        page.locator('[data-landing=people]').click()
        assert story(read(page))['kin']==heir
        assert person(read(page),founder)['needs']['energy']==90
        advance(page,2)
        go(page,'Пристань без реки','.landing')
        before=read(page)
        assert story(before)['reply']['choice']=='stay',story(before)
        page.locator('[data-landing=chest]' if width==390 else '[data-landing=people]').click()
        assert person(read(page),founder)['needs']['energy']==person(before,founder)['needs']['energy']-8
        page.evaluate("""async id=>{
          const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
          const {worldRng}=await import('game/model.mjs');
          const {killPerson}=await import('game/sim.mjs');
          const {switchHero}=await import('game/family.mjs');
          const w=deserializeWorld(localStorage.otherlife_autosave_v1),p=w.people.get(w.playerId);
          p.name='НовоеИмя';killPerson(w,worldRng(w),p,'Проверка');
          if(!switchHero(w,id))throw Error('Смена героя');
          localStorage.otherlife_autosave_v1=serializeWorld(w);
        }""",heir)
        page.reload();page.locator('#m-continue').click()
        advance(page,4);visit(page)
        assert read(page)['year']==2003
        if width==320:
            page.locator('[data-landing=extra]').click()
            assert story(read(page))['extra']['by']==heir
            assert not page.locator('[data-landing=extra]').count()
        advance(page,2)
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['playerId']==heir and w['year']==2005 and saved['nextId']==w['nextId']
            assert saved['history']==w['history'] and story(w)==story(saved)
            visit(page,True)
            assert not page.locator('[data-landing]').count()
            assert 'УстаревшееИмя' not in page.locator('.landing').inner_text()
            assert story(read(page))==story(saved)
        advance(page)
        end=read(page)
        assert story(end)['end']['kind']=={320:'both',390:'archive',1280:'rescue'}[width]
        assert end['year']==2006 and ledger(end)[:-1]==ledger(saved) and len(ledger(end))==len(ledger(saved))+1
        assert len({p['id'] for p in end['people']})==len(end['people'])
        assert person(end,heir)['parents']==[founder]
        go(page,'Пристань без реки','.landing')
        assert 'Возвращение воды' in page.locator('.landing').inner_text()
        assert not page.locator('[data-landing]').count()
        advance(page)
        assert ledger(read(page))==ledger(end) and story(read(page))==story(end)
        page.context.close()
        print(width,'новая эпоха, смена героя и профиля, архив и один разлив OK',flush=True)
    b.close()
    assert not errors,errors
