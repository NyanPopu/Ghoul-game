"""Послание в гримуаре, перенос в пустой профиль и ответ родственника."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,switch
from witchBook import export,person,showbook
from agenda import go
from moonCircle import advance

def previous(b):
    page=b.new_page()
    page.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    page.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng,getRel}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {copySpell}=await import('game/witchBook.mjs');
      const {nature,schools}=await import('game/lineage.mjs');
      const {cast}=await import('game/powers.mjs');
      const w=makeWorld(75);w.year=2018;
      const r=worldRng(w),p=makePerson(w,r,{isPlayer:true,born:1970,race:'witch',region:'evermore'});
      w.playerId=p.id;p.rank=5;p.name='СтароеИмя';
      const q=spawnChild(w,r,p,null,{born:1989,forceRace:'human',region:'northwood'});
      for(const i of [8,9]){
        p.needs.energy=80;p.gauges.mana=90;nature(p).school=schools[i];
        if(!cast(w,p,'spell',r).ok)throw Error('Заклинание');
        copySpell(w,p,w.year,i);w.year++;
      }
      p.gauges.mana=100;
      if(!cast(w,p,'familiar',r).ok)throw Error('Призыв');
      p.nature.familiar.trait='Любопытный';p.gauges.mastery=30;
      for(const a of [p,q]){a.needs.energy=80;a.money=20000;a.stats.health=90;}
      getRel(q,p.id).trust=90;getRel(q,p.id).grudge=0;getRel(p,q.id).trust=50;q.stats.intelligence=38;
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    page.reload();page.locator('#m-continue').click()
    raw=export(page);page.close()
    return raw

def run():
  with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    raw=previous(b)
    first=json.loads(raw);owner=first['playerId'];child=person(first,owner)['children'][0]
    def book(w):return person(w,owner)['nature']['folio']
    def mark(w):return book(w)['bookmark']
    def events(w):return [e for e in w['history'] if 'bookmark' in e]
    def knowledge(w):return next(r for r in person(w,child)['rels'] if r['with']==owner).get('confided')
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        activities(page);showbook(page)
        assert not page.locator('[data-bookmark-send]').count()
        page.locator('[data-bind-pages=candle]').click()
        go(page,'Тёплая закладка','#bookmark-send')
        before=read(page)
        assert book(before)['rite']=={'year':2020,'id':'candle'}
        page.locator('#bookmark-target').select_option(str(child))
        if os.getenv('SHOT'):page.locator('#bookmark-send').screenshot(path=f'/tmp/send{width}.png')
        page.locator('[data-bookmark-send]').click()
        sent=read(page)
        assert person(sent,owner)['needs']['energy']==person(before,owner)['needs']['energy']-6
        assert mark(sent)==dict(target=child,year=2020,gift='map')
        assert len(events(sent))==1 and not page.locator('[data-bookmark-send]').count()
        if width!=1280:
            page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,child))
            page.reload();page.locator('#m-continue').click()
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['history']==saved['history'] and w['year']==2020 and w['nextId']==saved['nextId']
            assert book(w)==book(saved)
        advance(page)
        arrival=read(page)
        assert person(arrival,owner)['nature']['familiar']['bond']==35
        assert book(arrival)['pages']==book(first)['pages']
        expected='return' if width==390 else 'keep'
        if width!=1280:
            go(page,'Тёплая закладка','[data-bookmark-from="'+str(owner)+'"]')
            letter=page.locator('.bookmark-mail')
            assert not any(token in letter.inner_text() for token in ['СтароеИмя','фамильяр','ведьм'])
            if os.getenv('SHOT'):letter.screenshot(path=f'/tmp/letter{width}.png')
            page.locator('[data-bookmark-reply='+expected+']').click()
            if width==320:assert person(read(page),child)['stats']['intelligence']==person(arrival,child)['stats']['intelligence']+7
            assert not page.locator('[data-bookmark-reply]').count()
        else:go(page,'Тёплая закладка','#bookmark-send')
        after=read(page)
        assert len(events(after))==2 and mark(after)['end']['kind']==expected
        assert not knowledge(after) and person(after,child)['parents']==[owner]
        assert after['history'][:len(saved['history'])]==saved['history']
        assert mark(after)['end']['auto']==(width==1280)
        overflow(page)
        page.reload();page.locator('#m-continue').click()
        advance(page)
        final=read(page)
        assert final['year']==2022 and mark(final)==mark(after) and events(final)==events(after)
        assert person(final,owner)['nature']['familiar']['bond']==37
        assert len(set(q['id'] for q in final['people']))==len(final['people'])
        if expected=='keep':
            if width==1280:
                page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,child))
                page.reload();page.locator('#m-continue').click()
            reader=page.evaluate("""async()=>{
              const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
              const {spawnChild,getRel,worldRng}=await import('game/model.mjs');
              const w=deserializeWorld(localStorage.otherlife_autosave_v1),p=w.people.get(w.playerId);
              const k=spawnChild(w,worldRng(w),p,null,{born:2008,forceRace:'human',region:'oldtown'});
              Object.assign(getRel(k,p.id),{trust:65,grudge:0});
              localStorage.otherlife_autosave_v1=serializeWorld(w);return k.id
            }""")
            page.reload();page.locator('#m-continue').click()
            box='#folio-note-'+str(owner)
            go(page,'Поля семейной книги',box)
            page.locator('[data-folio-act=write][data-child="'+str(reader)+'"]').click()
            if width==320:
                page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,reader))
                page.reload();page.locator('#m-continue').click()
            data=export(page);saved=json.loads(data);page.context.close();page=load(b,width,data)
            for _ in range(2):
                page.reload();page.locator('#m-continue').click()
                w=read(page)
                assert w['history']==saved['history'] and w['year']==2022 and w['nextId']==saved['nextId']
                assert book(w)['familyNote']==dict(owner=owner,sent=2020,parent=child,child=reader,year=2022)
                assert person(w,reader)['parents']==[child] and person(w,child)['parents']==[owner]
            advance(page)
            go(page,'Поля семейной книги',box)
            assert not any(token in page.locator(box).inner_text() for token in ['СтароеИмя','фамильяр','ведьм'])
            if width==320:page.locator('[data-folio-act=seal]').click()
            overflow(page)
            closed=read(page)
            note=book(closed)['familyNote']
            assert note['end']['kind']==('seal' if width==320 else 'reply'),note
            assert note['end']['auto']==(width==1280)
            page.reload();page.locator('#m-continue').click();advance(page)
            later=read(page)
            assert later['year']==2024 and book(later)['familyNote']==note
            assert mark(later)==mark(after) and events(later)==events(after)
            assert later['history'][:len(saved['history'])]==saved['history']
            assert sum('familyNote' in e for e in later['history'])==2
            assert not knowledge(later)
            if width==1280:
                page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,reader))
                page.reload();page.locator('#m-continue').click()
            go(page,'Второй почерк',box)
            energy=person(read(page),reader)['needs']['energy']
            if width==320:assert not page.locator('[data-folio-act=invite]').count()
            page.locator('[data-folio-act='+('solo' if width==320 else 'invite')+']').click()
            assert person(read(page),reader)['needs']['energy']==energy-6
            if width==1280:
                page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,child))
                page.reload();page.locator('#m-continue').click()
                go(page,'Второй почерк',box)
                page.locator('[data-folio-act=join]').click()
                assert book(read(page))['secondHand']['consent']
            data=export(page);saved=json.loads(data);page.context.close();page=load(b,width,data)
            for _ in range(2):
                page.reload();page.locator('#m-continue').click()
                assert book(read(page))==book(saved) and read(page)['year']==2024
                assert person(read(page),reader)['needs']['energy']==energy-6
                go(page,'Второй почерк',box)
            advance(page)
            done=read(page)
            project=book(done)['secondHand']
            assert project['end']['kind']==('solo' if width==320 else 'apart'),project
            assert project['end']['year']==2025 and project['end']['gain']<=4
            page.reload();page.locator('#m-continue').click()
            advance(page)
            check=read(page)
            assert book(check)['secondHand']==project and book(check)['familyNote']==note
            assert mark(check)==mark(after) and events(check)==events(after)
            assert sum(e['title']=='Второй почерк' for e in check['history'])==2
            assert check['history'][:len(saved['history'])]==saved['history']
        print(width,expected,'одна отправка, год в пути, один ответ, возврат бонуса OK',flush=True)
        page.context.close()
    b.close()
    assert not errors,errors

if __name__=='__main__':run()
