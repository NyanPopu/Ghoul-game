"""Сохранённая колония 1.18.99, живая родословная, календарь и судьба веретена."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities
from witchBook import export,person
from agenda import go
from moonCircle import advance
from colony import previous,nest,events,change,reload
from lostLine import inherit

def completed(b):
    page=b.new_page()
    raw=previous(b)
    page.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    page.evaluate("""async raw=>{
      const {worldRng}=await import('game/model.mjs');
      const {serializeWorld,deserializeWorld}=await import('game/save.mjs');
      const {switchHero}=await import('game/family.mjs');
      const {inviteColony,tickColonies}=await import('game/colony.mjs');
      const {cast}=await import('game/powers.mjs');
      const w=deserializeWorld(raw),p=w.people.get(w.playerId),q=w.people.get(p.children[0]),a=w.people.get(q.children[0]);
      const rng=worldRng(w);
      for(const id of ['hideNest','buildWeb'])if(!cast(w,p,id,rng).ok)throw Error(id);
      inviteColony(w,p,p.location,w.year,q.id);
      for(let i=0;i<4;i++){w.year++;tickColonies(w);}
      if(!switchHero(w,a.id))throw Error('Переход');
      a.gauges.web=65;
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""",raw)
    reload(page)
    data=export(page);page.close()
    return data

def run():
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    raw=completed(b);first=json.loads(raw)
    a=first['playerId'];q=person(first,a)['parents'][0];p=person(first,q)['parents'][0]
    assert len(events(first))==4 and not nest(first).get('spindle')
    for width,path in [(320,'fire'),(390,'loss'),(1280,'bridge')]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        activities(page)
        box=page.locator('#colony-oldtown')
        before=read(page);box.locator('summary').click();overflow(page)
        assert 'СтароеИмя' not in box.inner_text() and read(page)==before
        if os.getenv('SHOT'):box.screenshot(path=f'/tmp/spindle{width}.png')
        box.locator('[data-nest=take]').click()
        taken=read(page)
        assert nest(taken)['spindle']==dict(heir=a,taken=2024)
        assert person(taken,a)['gauges']['web']==53
        # При зерне 29 неуправляемый потомок сам уезжает на побережье.
        if path=='loss':inherit(page,a,q)
        else:
            change(page,q)
            if path=='fire':change(page,a)
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            reload(page);w=read(page)
            assert w['history']==saved['history'] and w['year']==2024 and w['nextId']==saved['nextId']
            assert nest(w)==nest(taken) and w['playerId']==(a if path=='fire' else q) and person(w,a)['parents']==[q]
            assert person(w,a)['nature']['silk']['from']==q and person(w,q)['nature']['silk']['from']==p
            assert len({x['id'] for x in w['people']})==len(w['people'])
        advance(page)
        go(page,'Третья нить','#colony-oldtown')
        assert 'knot' not in nest(read(page))['spindle']
        advance(page);state=read(page)
        assert state['year']==2026
        k=nest(state)['spindle']['knot']
        assert k['kind']==path,k
        if path=='bridge':assert person(state,a)['location']==k['at']=='silvercoast' and (k['near'],k['far'])==(6,6)
        elif path=='fire':assert a in k['wards'] and person(state,a)['nature']['ward']==2029
        else:assert person(state,a)['died']==2024 and not k['wards']
        assert {k:v for k,v in nest(state).items() if k!='spindle'}==nest(first)
        assert events(state)[:4]==events(first) and len(events(state))==6
        reload(page);activities(page)
        page.locator('#colony-oldtown > summary').click();overflow(page)
        assert not page.locator('[data-nest=take]').count()
        assert events(read(page))==events(state)
        advance(page);assert events(read(page))==events(state) and nest(read(page))==nest(state)
        print(width,path,'три поколения, JSON, два входа, одна развязка OK',flush=True)
        page.context.close()
    b.close()
    assert not errors,errors

if __name__=='__main__':run()
