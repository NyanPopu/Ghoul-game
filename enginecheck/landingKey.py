"""Переход между традициями, передача ключа, переименование и выбор хранителя."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,finish,switch
from witchBook import export,person
from agenda import go

def site(w):return next(r for r in w['regions'] if r['id']=='silvercoast')
def record(w):return site(w)['landingKey']
def ledger(w):return [e for e in w['history'] if e.get('keyRegion')=='silvercoast']
def visit(page,name='world'):
    tab=page.locator('.navbtn[data-tab='+name+']')
    if not tab.is_visible():page.locator('#more').click()
    tab.click()
    if name=='family':page.locator('#f-archive').click()
    overflow(page)
def advance(page):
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
      const {landingAction,tickLandings}=await import('game/landing.mjs');
      const w=makeWorld(72);w.year=1889;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1840,race:'human',region:'silvercoast'});
      w.playerId=p.id;
      const q=spawnChild(w,r,p,null,{born:1860,forceRace:'human'});
      p.stats.health=q.stats.health=100;
      p.money=300;q.money=200;p.needs.energy=q.needs.energy=100;
      getRel(q,p.id).trust=getRel(p,q.id).trust=95;
      landingAction(w,p,p.location,1889,'chest',q.id);
      for(let i=0;i<10;i++){
        w.year++;tickLandings(w,[]);
        if(w.year===1891)landingAction(w,p,p.location,w.year,'chest');
      }
      q.name='ЗабытоеИмя';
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
        assert not page.locator('[data-landing-key]').count()
        page.locator('#festival-join').click()
        assert page.locator('#festival-join').is_disabled()
        assert person(read(page),founder)['money']==270
        page.locator('[data-landing-key=give]').click()
        assert record(read(page))['guest']==heir
        assert person(read(page),founder)['money']==270
        if width!=320:
            page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,heir))
            page.reload();page.locator('#m-continue').click()
            visit(page)
            if os.getenv('SHOT'):page.locator('.wharf-key').screenshot(path=f'/tmp/key{width}.png')
            page.locator('[data-landing-key=home]' if width==390 else '[data-landing-key=back]').click()
            assert not page.locator('[data-landing-key]').count()
        page.evaluate("""id=>{
          const s=JSON.parse(localStorage.otherlife_autosave_v1);
          s.people.find(p=>p.id===id).name='НовоеИмя';
          localStorage.otherlife_autosave_v1=JSON.stringify(s);
        }""",heir)
        page.reload();page.locator('#m-continue').click()
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['playerId']==saved['playerId'] and w['year']==1899 and saved['nextId']==w['nextId']
            assert saved['history']==w['history'] and record(w)==record(saved)
            assert person(w,founder)['money']==270
            visit(page,'family')
            assert not page.locator('[data-landing-key]').count()
            assert 'ЗабытоеИмя' not in page.locator('.wharf-key').inner_text()
            assert 'ЗабытоеИмя' not in ''.join(page.locator('.kin-story').all_text_contents())
        advance(page)
        end=read(page)
        assert record(end)['result']['kind']=={320:'show',390:'home',1280:'back'}[width],record(end)
        assert site(end)['landing']==site(first)['landing']
        assert end['year']==1900 and ledger(end)[:-1]==ledger(saved) and len(ledger(end))==2
        go(page,'Ключ от пристани','.wharf-key')
        assert 'Фонари прилива' in page.locator('.wharf-key').inner_text()
        assert 'Неделя маяков' in page.locator('[data-festival-panel]').inner_text()
        assert not page.locator('[data-landing-key]').count()
        advance(page)
        assert ledger(read(page))==ledger(end) and record(read(page))==record(end)
        page.context.close()
        print(width,'плата один раз, встреча, 1899–1900, решение и архив OK',flush=True)
    b.close()
    assert not errors,errors
