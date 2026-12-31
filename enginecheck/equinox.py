"""Два поручения за двух фей, выбор жителями, третий герой и годовой итог из скачанного JSON."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,finish,switch
from witchBook import export,person
from agenda import go

def book(w):return next(f['equinox'] for f in w['factions'] if f['key']=='court')
def case(w):return book(w)['petition']
def news(w):return [e for e in w['history'] if e.get('equinoxId')==book(w)['court']]
def visit(page):
    activities(page)
    page.locator('#fairy-orders > summary').click()
    overflow(page)
def advance(page):
    year=read(page)['year']
    page.locator('#g-year').click()
    page.wait_for_function('year=>JSON.parse(localStorage.otherlife_autosave_v1).year===year+1',arg=year)
    finish(page)
def take(page,who):
    page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,who))
    page.reload();page.locator('#m-continue').click()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const w=makeWorld(29);w.year=1820;
      const r=worldRng(w),a=makePerson(w,r,{isPlayer:true,born:1760,race:'fairy',region:'evermore'});
      w.playerId=a.id;
      const p=spawnChild(w,r,a,null,{born:1780,region:'underground',forceRace:'fairy'});
      const c=spawnChild(w,r,p,null,{born:1800,forceRace:'fairy'});
      const q=makePerson(w,r,{born:1790,race:'human',region:'underground'});
      for(const x of [a,p,c,q]){
        x.stats.health=x.stats.stability=98;x.money=650;x.needs.energy=95;x.stats.influence=50;
        if(x!==q){x.nature.court=x===a?'Светлый':'Тёмный';x.gauges.courtRep=64;x.gauges.fairyDust=x.gauges.nature=90;}
      }
      a.name='СтароеИмя';q.rep.people=98;
      w.regions.find(x=>x.id==='evermore').danger=89;
      const site=w.regions.find(x=>x.id==='underground');site.danger=10;site.wealth=17;
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    old.close()
    first=json.loads(raw);founder=first['playerId'];writer=person(first,founder)['children'][0]
    heir=person(first,writer)['children'][0]
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        visit(page);page.locator('#fairy-order').click()
        assert len(book(read(page))['marks'])==1
        assert not page.locator('[data-equinox]').count()
        take(page,writer);visit(page);page.locator('#fairy-order').click()
        before=read(page)
        assert [m['worker'] for m in book(before)['marks']]==[founder,writer]
        page.locator('[data-equinox=fair]').click()
        assert person(before,writer)['gauges']['fairyDust']-person(read(page),writer)['gauges']['fairyDust']==12
        assert not page.locator('[data-equinox]').count()
        advance(page)
        vote=case(read(page))['votes'][0]
        assert vote['pick']=='grove'
        take(page,heir);advance(page);go(page,'Три весны','#fairy-orders')
        w=read(page)
        assert [v['pick'] for v in case(w)['votes']]==['grove','fair'],case(w)
        assert 'СтароеИмя' not in page.locator('.equinox').inner_text()
        if os.getenv('SHOT'):page.locator('.equinox').screenshot(path=f'/tmp/court{width}.png')
        if width!=390:
            page.locator('[data-equinox=bridge]').click()
            assert not page.locator('[data-equinox]').count()
            assert person(read(page),heir)['gauges']['fairyDust']==person(w,heir)['gauges']['fairyDust']-22
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['playerId']==heir and w['year']==1822 and saved['nextId']==w['nextId']
            assert saved['history']==w['history'] and book(w)==book(saved)
            visit(page)
            assert bool(page.locator('[data-equinox=bridge]').count())==(width==390)
        advance(page)
        end=read(page);result=case(end)['result']
        assert result['year']==1823 and case(end)['votes'][0]==vote
        assert len(news(end))==len(news(saved))+1 and news(end)[:-1]==news(saved)
        assert len({p['id'] for p in end['people']})==len(end['people'])
        assert result['sites'][0]['richer']==(0 if width==390 else 4)
        visit(page);assert not page.locator('[data-equinox=bridge]').count()
        advance(page)
        assert news(read(page))==news(end) and book(read(page))==book(end)
        visit(page)
        plan='walls' if width==390 else 'lanterns'
        box=page.locator('.equinox')
        assert box.locator('[data-equinox='+plan+']').count(),box.inner_text()
        box.locator('[data-equinox='+plan+']').click()
        opened=read(page)
        assert book(opened)['road']==dict(year=1824,by=heir,plan=plan)
        assert case(opened)==case(end)
        take(page,writer)
        raw2=export(page);saved2=json.loads(raw2);page.context.close()
        page=load(b,width,raw2)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            state=read(page)
            assert state['nextId']==saved2['nextId'] and state['year']==1824
            assert state['history']==saved2['history'] and book(state)==book(opened)
            assert writer in person(state,heir)['parents']
        advance(page);go(page,'Обратная дорога','#fairy-orders')
        assert 'СтароеИмя' not in page.locator('.equinox').inner_text()
        seats=book(read(page))['road']['roll']
        assert len(seats)==2
        advance(page);advance(page)
        final=read(page)
        assert len(book(final)['road']['gains'])==2 and case(final)==case(end)
        assert news(final)[:len(news(end))]==news(end) and len(news(final))==len(news(end))+3
        page.reload();page.locator('#m-continue').click();advance(page)
        assert news(read(page))==news(final) and book(read(page))==book(final)
        print(width,plan,'обратная дорога OK',flush=True)
        page.context.close()
        print(width,'два двора, три поколения, мост, два входа и один итог OK')
    b.close()
    assert not errors,errors
