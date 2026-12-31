"""Дети продолжают игру. Напев из места памяти проходит через две загрузки и новый профиль."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,finish,switch
from witchBook import export,person
from agenda import go

def reports(w):return [e for e in w['history'] if e['title']=='Окно на рассвете']
def visit(page):
    activities(page)
    page.locator('#dawn > summary').click()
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
      const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {killPerson}=await import('game/sim.mjs');
      const {switchHero}=await import('game/family.mjs');
      const w=makeWorld(29);w.year=1880;
      const r=worldRng(w),a=makePerson(w,r,{isPlayer:true,born:1820,race:'human',region:'oldtown'});
      w.playerId=a.id;
      const p=spawnChild(w,r,a,null,{born:1850,forceRace:'human'});
      const c=spawnChild(w,r,p,null,{born:1870,forceRace:'human'});
      killPerson(w,r,a,'Проверка');
      const g=[...w.people.values()].find(q=>q.ghostOf===a.id);
      if(!switchHero(w,p.id))throw Error('Наследник');
      p.stats.health=c.stats.health=g.stats.health=100;
      p.money=c.money=g.money=300;g.needs.energy=80;g.name='СтароеИмя';
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    old.close()
    first=json.loads(raw);witness=first['playerId'];child=person(first,witness)['children'][0]
    spirit=next(p['id'] for p in first['people'] if p.get('ghostOf'))
    def row(w):return person(w,spirit)['nature']['dawns'][0]
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        visit(page)
        page.locator('[data-dawn=invite]').click()
        assert person(read(page),spirit)['needs']['energy']==72
        assert not page.locator('[data-dawn=invite]').count()
        advance(page)
        go(page,'Окно на рассвете','[data-window-owner]')
        assert not row(read(page)).get('reply')
        assert 'СтароеИмя' not in page.locator('#dawn').inner_text()
        if os.getenv('SHOT') and not reports(read(page)):page.locator('#dawn').screenshot(path=f'/tmp/dawn{width}.png')
        song=width!=390
        page.locator('[data-dawn=song]' if song else '[data-dawn=light]').click()
        after=read(page)
        assert row(after)['reply'].get('child')==(child if song else None)
        assert not page.locator('[data-dawn]').count()
        if song:
            page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,child))
            page.reload();page.locator('#m-continue').click()
        data=export(page);saved=json.loads(data)
        page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['playerId']==(child if song else witness) and w['year']==1881 and saved['nextId']==w['nextId']
            assert saved['history']==w['history'] and not reports(w) and row(w)==row(after)
            visit(page)
            assert not page.locator('[data-dawn]').count()
        advance(page)
        end=read(page)
        assert row(end)['end']==dict(kind='heard',region='oldtown',year=1882)
        assert reports(end)[0]['people']==[spirit,witness]+([child] if song else [])
        assert len(reports(end))==1 and end['history'][:len(saved['history'])]==saved['history']
        assert len({p['id'] for p in end['people']})==len(end['people'])
        visit(page)
        assert 'Ответ получен' in page.locator('#dawn').inner_text()
        assert 'СтароеИмя' not in page.locator('#dawn').inner_text()
        if os.getenv('SHOT') and not reports(read(page)):page.locator('#dawn').screenshot(path=f'/tmp/dawn{width}.png')
        advance(page)
        assert reports(read(page))==reports(end) and row(read(page))==row(end)
        advance(page)
        assert read(page)['year']==1884
        # Задаём сравнимые шкалы перед выбором. Привязка, адресат и прежняя история — игровые.
        page.evaluate("""async ([spirit,width])=>{
          const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
          const {relocateWithWarning}=await import('game/bansheeWarning.mjs');
          const w=deserializeWorld(localStorage.otherlife_autosave_v1);
          const g=w.people.get(spirit),p=w.people.get(w.playerId);
          p.needs.energy=60;
          if(p.location!=='oldtown')relocateWithWarning(p,'oldtown');
          g.gauges.anchor=width===1280?25:60;
          g.gauges.calm=width===320?25:80;
          g.gauges.ether=80;
          localStorage.otherlife_autosave_v1=serializeWorld(w);
        }""",[spirit,width])
        page.reload();page.locator('#m-continue').click()
        prior=read(page);visit(page)
        box=page.locator('#dawn')
        assert 'Последняя просьба' in box.inner_text() and read(page)==prior
        assert 'СтароеИмя' not in box.inner_text()
        if os.getenv('SHOT'):box.screenshot(path=f'/tmp/request{width}.png')
        wish='peace' if width==390 else 'hold'
        box.locator('[data-dawn='+wish+']').click()
        sent=read(page)
        assert row(sent)['letter']==dict(by=sent['playerId'],year=1884,wish=wish)
        assert person(sent,sent['playerId'])['needs']['energy']==54
        if song:
            page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,witness))
            page.reload();page.locator('#m-continue').click()
        rawLetter=export(page);savedLetter=json.loads(rawLetter)
        page.context.close()
        page=load(b,width,rawLetter)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['year']==1884 and w['nextId']==savedLetter['nextId'] and w['history']==savedLetter['history']
            assert w['playerId']==witness and person(w,child)['parents']==[witness] and row(w)==row(sent)
        go(page,'Последняя просьба','[data-letter]')
        advance(page)
        final=read(page);result=row(final)['letter']['reply']
        assert result['year']==1885 and result['answer']=={320:'stayed',390:'parted',1280:'declined'}[width],result
        assert result['gain']=={320:12,390:8,1280:0}[width],result
        assert bool(person(final,spirit)['nature'].get('memorial'))==(width!=390)
        assert row(final)['end']==row(end)['end'] and reports(final)==reports(end)
        def letters(w):return [e for e in w['history'] if e['title']=='Последняя просьба']
        assert len(letters(final))==1 and letters(final)[0]['people']==reports(end)[0]['people']
        page.reload();page.locator('#m-continue').click()
        visit(page);assert 'СтароеИмя' not in page.locator('#dawn').inner_text()
        assert not page.locator('[data-dawn=hold]').count()
        advance(page)
        assert letters(read(page))==letters(final) and row(read(page))==row(final)
        print(width,result,'письмо, переход к родителю, чистый импорт и один ответ OK',flush=True)
        page.context.close()
        print(width,'семейное окно, JSON, два входа и один ответ OK')
    b.close()
    assert not errors,errors
