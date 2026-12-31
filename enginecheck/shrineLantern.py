"""Родственник обучен в 1.18.72. Фактический экспорт, два входа и один итог в следующем году."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from agenda import go
from vampire import load,read,overflow,errors,activities,finish
from witchBook import export,person

def lantern(w,key):return person(w,key)['nature']['lantern']
def reports(w):return [h for h in w['history'] if h['title']=='Огни возвращения']
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng,getRel}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {teachAtShrine}=await import('game/shrineTeaching.mjs');
      const w=makeWorld(29);w.year=1820;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1720,race:'kitsune',region:'oldtown'});
      w.playerId=p.id;
      const q=spawnChild(w,r,p,null,{born:1780,forceRace:'human'});
      const child=spawnChild(w,r,q,null,{born:1814,forceRace:'human'});
      p.money=1000;p.needs.energy=80;p.stats.stability=45;p.rank=3;p.gauges.tails=9;
      p.gauges.wisdom=55;p.gauges.spirit=75;p.nature.shrine=2;
      q.name='ИмяИзСтаройЗаписи';q.needs.energy=80;q.stats.stability=40;child.stats.stability=30;child.needs.mood=60;
      getRel(q,p.id).trust=55;
      for(let i=0;i<3;i++){if(i)w.year++;teachAtShrine(w,p,q.id);}
      q.name='Выпускник';
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    old.close()
    first=json.loads(raw);mentor=first['playerId'];pupil=person(first,mentor)['children'][0]
    child=person(first,pupil)['children'][0]
    lessons=person(first,mentor)['nature']['shrineTeaching']
    assert lessons['pupils'][0]['years']==[1820,1821,1822]
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        assert 'ИмяИзСтаройЗаписи' not in page.locator('.diary').inner_text()
        assert read(page)['playerChronicle']==first['playerChronicle']
        activities(page);page.locator('#shrine-teaching > summary').click()
        overflow(page)
        page.locator('#lantern-pupil').select_option(str(pupil))
        page.locator('[data-lantern=light]').click()
        paid=read(page)
        assert person(paid,mentor)['gauges']['spirit']==45 and person(paid,mentor)['money']==person(first,mentor)['money']
        assert person(paid,mentor)['nature']['shrineTeaching']==lessons
        assert lantern(paid,pupil)==dict(teacher=mentor,graduation=1822,lit=1822,tails=9,uses=[])
        assert not page.locator('[data-lantern=light]').count()
        page.evaluate("""async away=>{
          const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
          const {worldRng}=await import('game/model.mjs');
          const {killPerson}=await import('game/sim.mjs');
          const {relocateWithWarning}=await import('game/bansheeWarning.mjs');
          const {switchHero}=await import('game/family.mjs');
          const w=deserializeWorld(localStorage.otherlife_autosave_v1),p=w.people.get(w.playerId);
          if(away)killPerson(w,worldRng(w),p,'Проверка');
          if(!switchHero(w,p.children[0]))throw Error('Смена героя');
          if(away)relocateWithWarning(w.people.get(w.playerId),'northwood');
          localStorage.otherlife_autosave_v1=serializeWorld(w);
        }""",width!=390)
        page.reload();page.locator('#m-continue').click()
        data=export(page);saved=json.loads(data)
        page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['playerId']==pupil and w['year']==1822 and saved['nextId']==w['nextId']
            assert saved['history']==w['history'] and not reports(w)
            assert lantern(w,pupil)==lantern(paid,pupil)
            assert person(w,mentor)['nature']['shrineTeaching']==lessons
            go(page,'Огни возвращения','#lantern')
            assert not page.locator('[data-lantern=home],[data-lantern=share]').count()
        page.locator('#g-year').click()
        page.wait_for_function('JSON.parse(localStorage.otherlife_autosave_v1).year===1823')
        finish(page);activities(page)
        arrival=read(page)
        assert len(reports(arrival))==1 and lantern(arrival,pupil)['arrival']=='given'
        assert arrival['history'][:len(saved['history'])]==saved['history']
        assert person(arrival,pupil)['parents']==[mentor] and person(arrival,child)['parents']==[pupil]
        assert len({p['id'] for p in arrival['people']})==len(arrival['people'])
        overflow(page)
        if width==390:
            page.locator('#lantern-family').select_option(str(child))
            if os.getenv('SHOT'):page.locator('#lantern').screenshot(path='/tmp/shrine73.png')
            page.locator('[data-lantern=share]').click()
            assert person(read(page),child)['stats']['stability']==min(100,person(arrival,child)['stats']['stability']+10)
        else:
            page.locator('[data-lantern=home]').click()
            assert person(read(page),pupil)['location']=='oldtown'
        used=read(page)
        assert person(used,pupil)['money']==person(arrival,pupil)['money']
        assert len(lantern(used,pupil)['uses'])==1 and 'data-lantern' not in page.locator('#lantern').inner_html()
        page.reload();page.locator('#m-continue').click()
        assert reports(read(page))==reports(arrival)
        assert lantern(read(page),pupil)==lantern(used,pupil)
        assert person(read(page),mentor)['nature']['shrineTeaching']==lessons
        print(width,'три урока, смена героя, две загрузки, один подарок и один огонь OK',flush=True)
        page.context.close()
    b.close()
    assert not errors,errors
