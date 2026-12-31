"""Вожак из 1.18.86 → совет → смена героя и единственная реакция."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,switch
from witchBook import export,person
from agenda import go
from moonCircle import oldsave,advance,group,entry

def pledge(w):return group(w)['pledges'][-1]
def history(w):return [e for e in w['history'] if 'pledge' in e]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    patrol=oldsave(b)
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    old.evaluate("""async raw=>{
      const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
      const {circleAction,tickCircles}=await import('game/moonCircle.mjs');
      const w=deserializeWorld(raw),p=w.people.get(w.playerId);
      circleAction(w,p,p.factionId,w.year,'voice');
      w.year++;tickCircles(w,[]);
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""",patrol)
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    old.close()
    first=json.loads(raw);owner=first['playerId'];peer=person(first,owner)['children'][0]
    assert entry(first)['result']['kind']=='alpha'
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        advance(page)
        issued=read(page)
        assert pledge(issued)['wish']=='ally' and len(history(issued))==1,pledge(issued)
        go(page,'Слово дозорного','#pack-pledge')
        if os.getenv('SHOT'):page.locator('#pack-pledge').screenshot(path=f'/tmp/pledge{width}.png')
        page.locator('[data-pledge-place]').click()
        overflow(page)
        assert read(page)==issued
        page.locator('[data-policy=ally]').click()
        paid=read(page)
        assert person(paid,owner)['money']==person(issued,owner)['money']-1500
        assert group(paid)['treasury']==group(issued)['treasury']
        assert pledge(paid)['policy']['target']==pledge(issued)['target']
        assert group(paid)['decision']==1822
        if width!=390:
            page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,peer))
            page.reload();page.locator('#m-continue').click()
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['history']==saved['history'] and w['year']==1822 and saved['nextId']==w['nextId']
            assert person(w,owner)['money']==person(paid,owner)['money'] and entry(w)==entry(first)
            go(page,'Слово дозорного','#pack-pledge')
            assert not page.locator('[data-pledge-place]').count()
        advance(page)
        end=read(page)
        assert len(history(end))==2 and pledge(end)['end']==dict(year=1823,kind='kept')
        assert end['history'][:len(saved['history'])]==saved['history']
        assert person(end,peer)['parents']==[owner]
        assert len({p['id'] for p in end['people']})==len(end['people'])
        go(page,'Слово дозорного','#pack-pledge')
        advance(page)
        assert history(read(page))==history(end) and pledge(read(page))==pledge(end)
        page.context.close()
        print(width,'совет, одна оплата, два входа и один ответ OK',flush=True)
    b.close()
    assert not errors,errors
