"""Колония из предыдущей версии мира. Смена героя до ответа, календарь и два сезона."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,switch
from witchBook import export,person
from agenda import go
from moonCircle import advance

def previous(b):
    page=b.new_page()
    page.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    page.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng,getRel}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const w=makeWorld(29);w.year=2020;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1960,race:'arachne',region:'oldtown'});
      w.playerId=p.id;p.rank=3;p.gauges.web=95;p.name='СтароеИмя';
      const q=spawnChild(w,r,p,null,{born:1980,forceRace:'human',region:'oldtown'});
      const d=spawnChild(w,r,q,null,{born:1999,forceRace:'arachne',region:'oldtown'});
      const rel=getRel(q,p.id);rel.trust=95;rel.grudge=0;
      for(const x of [p,q,d]){x.needs.energy=90;x.stats.health=100;x.money=100000;}
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    page.reload();page.locator('#m-continue').click()
    raw=export(page);page.close()
    return raw

def nest(w):return next(r for r in w['regions'] if r['id']=='oldtown').get('colony')
def events(w):return [e for e in w['history'] if 'colony' in e]
def reload(page):
    page.reload();page.locator('#m-continue').click()
def change(page,id):
    page.evaluate('raw=>localStorage.otherlife_autosave_v1=raw',switch(page,id))
    reload(page)

def run():
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    raw=previous(b);first=json.loads(raw)
    owner=first['playerId'];child=person(first,owner)['children'][0]
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        activities(page)
        assert not nest(read(page))
        for power in ['hideNest','buildWeb']:page.locator('[data-ability='+power+']').click()
        box=page.locator('#colony-oldtown')
        box.locator('summary').click()
        box.locator('[data-kin]').select_option(str(child))
        before=read(page);overflow(page)
        box.locator('[data-nest=invite]').click()
        opened=read(page)
        assert nest(opened)['owner']==owner and nest(opened)['keeper']==child
        assert person(before,owner)['needs']['energy']-person(opened,owner)['needs']['energy']==6
        assert person(before,owner)['gauges']['web']==person(opened,owner)['gauges']['web']==50
        if width!=390:change(page,child)
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            reload(page);w=read(page)
            assert w['history']==saved['history'] and w['year']==2020 and w['nextId']==saved['nextId']
            assert nest(w)==nest(opened) and person(w,child)['parents']==[owner]
        advance(page)
        go(page,'Колония под карнизом','#colony-oldtown')
        box=page.locator('#colony-oldtown')
        assert 'СтароеИмя' not in box.inner_text()
        choice='watch' if width==1280 else 'house'
        if width!=390:
            assert not nest(read(page)).get('reply')
            if os.getenv('SHOT'):box.screenshot(path=f'/tmp/colony{width}.png')
            box.locator('[data-nest='+choice+']').click()
        state=read(page)
        assert nest(state)['reply']==dict(year=2021,choice=choice,manual=width!=390)
        for year in [2022,2023,2024,2025]:
            advance(page);state=read(page)
            assert state['year']==year and len(nest(state)['seasons'])==(1 if year<2024 else 2)
            assert len(events(state))==2+len(nest(state)['seasons'])
            assert events(state)[:1]==events(opened)
            reload(page)
            assert nest(read(page))==nest(state) and events(read(page))==events(state)
        activities(page);box.locator('summary').click();overflow(page)
        assert 'Оба сезона прошли' in box.inner_text() and read(page)==state
        print(width,choice,'приглашение, чистый импорт, один ответ, два сезона OK',flush=True)
        page.context.close()
    b.close()
    assert not errors,errors

if __name__=='__main__':run()
