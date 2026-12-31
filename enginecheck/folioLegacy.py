"""Школа из 1.18.69, выбор страницы, смерть автора и год NPC после чистого импорта."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,finish,switch
from witchBook import showbook,export,person

def change(page,who):
    data=switch(page,who)
    page.evaluate("d=>localStorage.otherlife_autosave_v1=d",data)
    page.reload();page.locator('#m-continue').click()

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    raw=old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {switchHero}=await import('game/family.mjs');
      const {cast}=await import('game/powers.mjs');
      const {schools}=await import('game/lineage.mjs');
      const {killPerson}=await import('game/sim.mjs');
      const {copySpell}=await import('game/witchBook.mjs');
      const w=makeWorld(61);w.year=1990;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1932,race:'witch',region:'evermore'});
      w.playerId=p.id;p.name='Скрытоеимя';
      const q=spawnChild(w,r,p,null,{born:1972,forceRace:'human'});
      function write(a,school){
        a.gauges.mana=90;a.needs.energy=80;a.nature.school=schools[school];
        if(!cast(w,a,'spell',r).ok)throw Error('spell');
        copySpell(w,a,w.year,school);w.year++;
      }
      write(p,1);write(p,3);killPerson(w,r,p,'Старость');
      if(!switchHero(w,q.id))throw Error('switch');
      w.year=2000;
      const child=spawnChild(w,r,q,null,{born:2000,forceRace:'witch'});
      if(!switchHero(w,child.id))throw Error('switch');
      w.year=2019;write(child,0);
      child.gauges.mana=90;child.needs.energy=80;
      return serializeWorld(w);
    }""")
    old.evaluate("data=>localStorage.otherlife_autosave_v1=data",raw)
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    old.close()
    source=json.loads(raw);hero=source['playerId'];parent=person(source,hero)['parents'][0]
    author=person(source,parent)['parents'][0]
    def folio(w,who=hero):return person(w,who)['nature']['folio']
    def reports(w):return [e for e in w['history'] if e['title']=='Строки под пеплом']
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        activities(page);pre=read(page);showbook(page)
        panel=page.locator('.folio-study')
        assert 'Скрытоеимя' not in panel.inner_html()
        assert '1990' not in panel.inner_html()
        quote=page.locator('#folio-quote').inner_text()
        page.locator('#folio-school').select_option('3')
        assert page.locator('#folio-quote').inner_text()!=quote
        if width!=320:page.locator('#folio-school').select_option('1')
        if os.getenv('SHOT') and width==390:panel.screenshot(path='/tmp/page70.png')
        assert read(page)==pre
        page.locator('[data-study-page]').click()
        selected=3 if width==320 else 1
        submitted=read(page)
        assert not page.locator('[data-study-page]').count()
        assert folio(submitted)['study']==dict(author=author,written=1991 if selected==3 else 1990,school=selected,start=2020)
        assert person(submitted,hero)['gauges']['mana']==82 and person(submitted,hero)['needs']['energy']==72
        assert submitted['year']==2020 and submitted['nextId']==source['nextId']
        if width!=1280:change(page,parent)
        data=export(page);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            saved=read(page)
            assert saved['playerId']==(parent if width!=1280 else hero)
            assert saved['year']==2020 and saved['nextId']==source['nextId']
            assert saved['history']==source['history'] and not reports(saved)
            assert folio(saved)==folio(submitted)
            assert person(saved,hero)['gauges']['mana']==82 and person(saved,hero)['needs']['energy']==72
        page.locator('#g-year').click()
        page.wait_for_function('JSON.parse(localStorage.otherlife_autosave_v1).year===2021')
        finish(page)
        if width!=1280:change(page,hero)
        activities(page);showbook(page);result=read(page)
        assert result['year']==2021 and len(reports(result))==1 and reports(result)[0]['people']==[hero]
        assert result['history'][:len(source['history'])]==source['history']
        assert folio(result,author)==folio(source,author)
        assert folio(result)['pages']==folio(submitted)['pages']+[dict(school=selected,year=2021)]
        assert person(result,hero)['parents']==[parent] and person(result,parent)['parents']==[author]
        assert len({p['id'] for p in result['people']})==len(result['people'])
        assert not page.locator('[data-study-page]').count()
        assert 'Скрытоеимя' not in page.locator('#witch-book').inner_text()
        if selected==1:
            before=person(result,hero)['gauges']['mana']
            page.locator('[data-bind-pages=garden]').click()
            assert person(read(page),hero)['gauges']['mana']==before-9
        page.reload();page.locator('#m-continue').click()
        assert len(reports(read(page)))==1 and len(folio(read(page))['pages'])==2
        overflow(page);page.context.close()
        print(width,'семейная расшифровка, смена героя и импорт OK',flush=True)
    b.close()
    assert not errors,errors
