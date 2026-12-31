"""Два читателя и передача семейного тома в чистый профиль."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,finish
from witchBook import export,person

def book(w):return person(w,w['playerId'])['nature']['memoryVolumes'][0]
def archive(page):
    activities(page)
    page.locator('#memory-archive > summary').click()
    overflow(page)
    text=page.locator('#memory-archive').inner_text()
    assert 'ИмяОснователя' not in text and 'ЗабытоеИмя' not in text
def handover(page):
    page.evaluate("""async()=>{
      const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
      const {worldRng}=await import('game/model.mjs');
      const {killPerson}=await import('game/sim.mjs');
      const {switchHero}=await import('game/family.mjs');
      const w=deserializeWorld(localStorage.otherlife_autosave_v1),p=w.people.get(w.playerId);
      w.wills[p.id]=p.children[0];killPerson(w,worldRng(w),p,'Проверка');
      if(!switchHero(w,p.children[0]))throw Error('Смена героя');
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    page.reload();page.locator('#m-continue').click()
    return export(page)

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng,getRel}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {cast}=await import('game/powers.mjs');
      const {useVolume}=await import('game/lichArchive.mjs');
      const w=makeWorld(61);w.year=2020;
      const r=worldRng(w);
      const a=makePerson(w,r,{born:1800,isPlayer:true,race:'lich',region:'oldtown'});
      a.name='ИмяОснователя';w.playerId=a.id;a.rank=2;a.gauges.necroPower=100;
      const b=spawnChild(w,r,a,null,{born:1965,forceRace:'human'});
      const c=spawnChild(w,r,b,null,{born:1988,forceRace:'human'});
      const d=spawnChild(w,r,c,null,{born:2004,forceRace:'human'});
      for(const p of [b,c,d]){p.needs.energy=80;p.stats.stability=40;p.needs.mood=40;p.stats.intelligence=50;}
      for(const [u,v] of [[b,c],[c,d]]){getRel(u,v.id).trust=55;getRel(v,u.id).trust=55;}
      a.bio.push({year:w.year,text:'Урок у святилища · наставник ЗабытоеИмя. Обучение завершено.'});
      cast(w,a,'soulStore',r);useVolume(w,a,a.nature.memoryVolumes[0].id,'family');
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    old.reload();old.locator('#m-continue').click()
    raw=handover(old)
    old.close()
    original=book(json.loads(raw))
    for width in [320,390,1280]:
        page=load(b,width,raw)
        first='voice' if width==320 else 'place'
        second='place' if first=='voice' else 'voice'
        start=read(page);reader=start['playerId']
        archive(page)
        if os.getenv('SHOT') and width==390:page.locator('.book-margin').screenshot(path='/tmp/margin74.png')
        assert read(page)==start
        page.locator('[data-annotate='+first+']').click()
        firstNote=read(page)
        assert person(firstNote,reader)['needs']['energy']==person(start,reader)['needs']['energy']-8
        assert not page.locator('[data-annotate]').count()
        data=handover(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click();archive(page)
            checked=read(page)
            assert saved['history']==checked['history'] and saved['nextId']==checked['nextId']
            assert saved['playerId']==checked['playerId'] and saved['year']==checked['year']==2020
            assert book(checked)==book(firstNote)
            assert not page.locator('[data-annotate='+first+']').count()
            assert len({p['id'] for p in checked['people']})==len(checked['people'])
        page.locator('[data-annotate='+second+']').click()
        end=read(page);volume=book(end)
        assert all(volume[k]==v for k,v in original.items())
        assert len(volume['margins'])==2 and volume['margins'][0]==book(firstNote)['margins'][0]
        assert end['history'][:len(saved['history'])]==saved['history']
        assert len([e for e in end['history'] if e['title'].startswith('Два почерка')])==2
        assert not page.locator('[data-annotate]').count()
        data=handover(page);page.context.close()
        page=load(b,width,data)
        archive(page)
        assert book(read(page))==volume
        assert not page.locator('[data-annotate]').count()
        page.locator('#g-year').click()
        page.wait_for_function('JSON.parse(localStorage.otherlife_autosave_v1).year===2021')
        finish(page);assert book(read(page))==volume
        assert len([e for e in read(page)['history'] if e['title'].startswith('Два почерка')])==2
        print(width,first,second,'четыре поколения и одна развязка OK',flush=True)
        page.context.close()
    b.close();assert not errors,errors
