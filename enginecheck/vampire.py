"""Запустить из корня игры, задав CHROMIUM и при необходимости SOURCE_HTML."""
import os, json
from pathlib import Path
from playwright.sync_api import sync_playwright

def activities(page):
    tab=page.locator('.navbtn[data-tab=activities]')
    if not tab.is_visible():
        page.locator('#more').click()
    tab.click()

def read(page):
    return json.loads(page.evaluate('localStorage.otherlife_autosave_v1'))

def load(b,width,raw):
    context=b.new_context(viewport=dict(width=width,height=820))
    page=context.new_page()
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.set_default_timeout(6500)
    page.goto(Path('Ghoul-game.html').resolve().as_uri())
    assert page.evaluate('localStorage.length')==0
    page.locator('#m-settings').click()
    page.locator('#s-open').set_input_files(dict(name='witness.json',mimeType='application/json',buffer=raw.encode()))
    page.locator('#g-year').wait_for()
    return page

def nextyear(page):
    page.locator('#g-year').click()
    page.wait_for_function('JSON.parse(localStorage.otherlife_autosave_v1).year===2021')

def overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth-innerWidth')<=1

def finish(page):
    if page.locator("[data-review-next]").count():
        page.locator("[data-review-next]").click()
    if page.locator('[data-opt]').count():
        page.locator('[data-opt]:enabled').first.click()
        page.locator("#modal [data-close]").first.click()
    page.reload()
    page.locator("#m-continue").click()

def switch(page,who):
    return page.evaluate("""async id=>{
      const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
      const {switchHero}=await import('game/family.mjs');
      const w=deserializeWorld(localStorage.otherlife_autosave_v1);
      if(!switchHero(w,id))throw Error('switch failed');
      return serializeWorld(w);
    }""",who)

errors=[]
def test_witness():
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
        old=b.new_page()
        old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
        raw=old.evaluate("""async()=>{
          const {makeWorld,makePerson,spawnChild,worldRng,addRel}=await import('game/model.mjs');
          const {serializeWorld}=await import('game/save.mjs');
          const {changeIdentity}=await import('game/vampireIdentity.mjs');
          const w=makeWorld(74);w.year=2008;
          const r=worldRng(w),p=makePerson(w,r,{race:'vampire',born:1934,region:'northwood',isPlayer:true});
          w.playerId=p.id;p.name='Староеимя';p.needs.energy=80;
          changeIdentity(w,p,'Ярина');w.year=2020;p.stats.suspicion=60;
          const q=spawnChild(w,r,p,null,{born:1990,forceRace:'human',region:p.location});
          q.traits=['loyal'];addRel(q,p,w.year,{trust:90});addRel(p,q,w.year,{trust:80});
          return serializeWorld(w);
        }""")
        old.close()
        for width in [320,390,1280]:
            page=load(b,width,raw)
            activities(page)
            panel=page.locator('#vampire-identity')
            panel.locator('summary').click()
            assert 'Староеимя' in panel.inner_text()
            assert page.locator('#identity-witness').input_value()==''
            assert panel.evaluate("el=>getComputedStyle(el).backgroundColor")=="rgb(25, 38, 73)"
            page.locator('#identity-witness').select_option(index=1)
            page.locator('#identity-name').fill('Лиора')
            overflow(page)
            page.locator('#identity-rename').click()
            assert '2021' in panel.locator('[data-witness-status]').inner_text()
            overflow(page)
            saved=read(page)
            p=next(x for x in saved['people'] if x['id']==saved['playerId'])
            assert p['stats']['suspicion']==30 and p['name']=='Лиора'
            child=p['children'][0]
            switched=switch(page,child)
            page.reload()
            page.locator('#m-continue').click()
            nextyear(page)
            assert next(x for x in read(page)['people'] if x['id']==p['id'])['nature']['formerNames'][-1]['witness']['result']=='cover'
            finish(page)
            activities(page)
            card=page.locator('[data-hearing-panel]')
            assert 'Клятва ночной стражи' in card.inner_text()
            assert 'Староеимя' not in card.inner_text()
            overflow(page)
            if os.getenv('SHOT') and width==390:card.screenshot(path='/tmp/hearing.png')
            def hero():
                return next(x for x in read(page)['people'] if x['id']==p['id'])
            blood=hero()['gauges']['blood']
            page.locator('[data-hearing=oath]').click()
            assert not card.count()
            page.reload()
            page.locator('#m-continue').click()
            assert hero()['gauges']['blood']==blood-12
            assert hero()['nature']['formerNames'][-1]['witness']['hearing']['end']['verdict']=='oath'
            assert len([e for e in read(page)['history'] if e.get('hearing')])==2
            page.context.close()
            page=load(b,width,switched)
            assert 'Староеимя' not in page.locator('body').inner_text()
            nextyear(page)
            finish(page)
            activities(page)
            assert page.locator('#vampire-identity').count()==0
            assert 'Ярина' not in page.locator('[data-witness-inbox]').inner_text()
            overflow(page)
            page.locator('[data-archive-reply=report]').click()
            assert page.locator('[data-witness-inbox]').count()==0
            page.reload()
            page.locator('#m-continue').click()
            after=read(page)
            assert after['year']==2021 and after['playerId']==child
            assert next(x for x in after['people'] if x['id']==p['id'])['nature']['formerNames'][-1]['witness']['result']=='report'
            assert len([e for e in after['history'] if e['title']=='Свидетель новой жизни'])==2
            assert not page.locator('[data-hearing-panel]').count()
            returned=switch(page,p['id'])
            page.context.close()
            page=load(b,width,returned)
            activities(page)
            assert 'Дело о двух портретах' in page.locator('[data-hearing-panel]').inner_text()
            overflow(page)
            page.locator('[data-hearing=seal]').click()
            assert hero()['nature']['formerNames'][-1]['witness']['hearing']['end']['verdict']=='seal'
            print(width,'Witness, oath, case, clean import and reload OK',flush=True)
            page.context.close()
        b.close()
    assert not errors,errors

def test_identity_choice():
    """Пункт 4.1. Обе ветви на одном снимке перед проверкой старого портрета."""
    from witchBook import export,person
    from agenda import go
    from moonCircle import advance
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
        old=b.new_page()
        old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
        raw=old.evaluate("""async()=>{
          const {makeWorld,makePerson,spawnChild,worldRng,getRel}=await import('game/model.mjs');
          const {serializeWorld}=await import('game/save.mjs');
          const {changeIdentity}=await import('game/vampireIdentity.mjs');
          const w=makeWorld(74);w.year=2008;
          const r=worldRng(w),p=makePerson(w,r,{race:'vampire',born:1946,region:'northwood',isPlayer:true});
          w.playerId=p.id;p.name='Давнееимя';p.needs.energy=80;
          changeIdentity(w,p,'Ярина');w.year=2020;p.stats.suspicion=60;
          for(const born of [1990,1992]){
            const q=spawnChild(w,r,p,null,{born,forceRace:'human',region:p.location});
            q.name='Мира';q.traits=['loyal'];q.stats.suspicion=27;
            getRel(q,p.id).trust=55;getRel(p,q.id).trust=65;
          }
          for(const a of w.people.values()){a.money=30000;a.stats.health=100;a.needs.energy=80;}
          return serializeWorld(w);
        }""")
        # Снимок прежней версии создаём через её экран игры, включая стартовые лоты рынка.
        old.evaluate("d=>localStorage.otherlife_autosave_v1=d",raw)
        old.reload();old.locator('#m-continue').click()
        raw=export(old)
        old.close()
        start=json.loads(raw);owner=start['playerId'];kin=person(start,owner)['children']
        witness,other=kin
        def letters(w):return [e for e in w['history'] if 'testimony' in e]
        def rel(w,k):return next(r for r in person(w,k)['rels'] if r['with']==owner)
        def confirm(w):
            assert person(w,owner)['children']==kin
            for k in kin:assert person(w,k)['parents']==[owner]
            ids=[p['id'] for p in w['people']]
            assert len(ids)==len(set(ids)) and set([owner,*kin])<=set(ids)
            assert rel(w,witness)['confided'] and not rel(w,other).get('confided')
        for width in [320,390,1280]:
            for stay in [False,True]:
                title='Под своим именем' if stay else 'Свидетель новой жизни'
                key='keptNames' if stay else 'formerNames'
                def record(w):return person(w,owner)['nature'][key][-1]['witness']
                page=load(b,width,raw)
                page.set_default_timeout(12000)
                activities(page)
                panel=page.locator('#vampire-identity')
                panel.locator('summary').click()
                if stay:
                    page.locator('#identity-close').select_option(str(witness))
                    if os.getenv('SHOT'):panel.locator('.identity-vow').screenshot(path=f'/tmp/vow{width}.png')
                    page.locator('#identity-stay').click()
                    assert 'Подозрения заступника +18' in panel.inner_text()
                else:
                    page.locator('#identity-witness').select_option(str(witness))
                    page.locator('#identity-name').fill('Лиора')
                    page.locator('#identity-rename').click()
                overflow(page)
                selected=read(page);a=person(selected,owner)
                assert a['name']==('Ярина' if stay else 'Лиора')
                assert a['stats']['suspicion']==(78 if stay else 30)
                assert a['needs']['energy']==70 and a['nature']['identity']==(2008 if stay else 2020)
                assert len(a['nature']['formerNames'])==(1 if stay else 2)
                assert person(selected,witness)['stats']['suspicion']==(15 if stay else 27)
                assert rel(selected,witness)['trust']==(65 if stay else 55)
                assert record(selected)==dict(id=witness)
                assert len(letters(selected))==1 and selected['nextId']==start['nextId'],(letters(selected),selected['nextId'],start['nextId'])
                assert selected['year']==2020 and panel.locator('#identity-rename').is_disabled()
                confirm(selected)
                go(page,title,'[data-witness-year="2020"]')
                data=export(page);saved=json.loads(data)
                assert saved['history']==selected['history'] and record(saved)==dict(id=witness)
                page.context.close()
                page=load(b,width,data)
                for _ in range(2):
                    page.reload();page.locator('#m-continue').click()
                    w=read(page);confirm(w)
                    assert w['history']==saved['history'] and w['nextId']==start['nextId'] and w['year']==2020
                if width==390:
                    # Самостоятельный ответ при переходе к другому ребёнку.
                    page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,other))
                    page.reload();page.locator('#m-continue').click()
                    activities(page)
                    assert not page.locator('#vampire-identity,[data-witness-inbox]').count()
                    assert 'Давнееимя' not in page.locator('body').inner_text()
                advance(page)
                after=read(page);confirm(after)
                assert record(after)['result']=='cover' and record(after)['resolved']==after['year']==2021
                assert len(letters(after))==2 and after['history'][:len(saved['history'])]==saved['history']
                assert all(e['testimony']==dict(owner=owner,witness=witness,issued=2020) for e in letters(after))
                if width!=390:go(page,title,'[data-witness-year="2020"]')
                else:
                    page.locator('.navbtn[data-tab=family]').click()
                    page.locator('#f-archive').click()
                    box=page.locator('.chronicle')
                    assert 'Личная запись' in box.inner_text()
                    assert all(s not in box.inner_text() for s in [title,'Давнееимя','Свидетель новой жизни'])
                page.reload();page.locator('#m-continue').click()
                assert record(read(page))==record(after)
                advance(page)
                end=read(page);confirm(end)
                assert letters(end)==letters(after) and record(end)==record(after)
                assert end['year']==2022 and end['history'][:len(after['history'])]==after['history']
                page.context.close()
                print(width,title,'экспорт до ответа, чистый импорт, ID, два входа и один результат OK',flush=True)
        b.close()
    assert not errors,errors

if __name__=='__main__':
    test_witness()
    test_identity_choice()
