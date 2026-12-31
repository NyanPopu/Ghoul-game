"""Два исходных профиля и перенос открытого дела преемником в пустое хранилище."""
from pathlib import Path
import os,json
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors,activities,finish

def player(w):return next(x for x in w['people'] if x['id']==w['playerId'])
def group(w,k):return next(x for x in w['factions'] if x['key']==k)
def tab(page,name):
    button=page.locator('.navbtn[data-tab='+name+']')
    if not button.is_visible():page.locator('#more').click()
    button.click()
def export(page):
    tab(page,'summary')
    with page.expect_download() as downloaded:page.locator('#sum-download').click()
    return downloaded.value.path().read_text()

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {join,council}=await import('game/territories.mjs');
      const w=makeWorld(127);w.year=2020;
      const r=worldRng(w),by=key=>[...w.factions.values()].find(f=>f.key===key);
      const a=by('academy'),b=by('tide'),coast=w.regions.find(x=>x.id==='silvercoast');
      const p=makePerson(w,r,{isPlayer:true,race:'demon',born:1970,region:'underground'});w.playerId=p.id;
      const child=spawnChild(w,r,p,null,{born:2000,region:p.location,forceRace:'human'});
      w.wills[p.id]=child.id;
      p.name='ПосредникБезИмени';p.gauges.authority=40;p.gauges.demonPower=50;p.stats.influence=60;
      p.stats.suspicion=30;p.money=17111;
      const lord=makePerson(w,r,{born:1980,race:'human',region:'evermore'});
      const lady=makePerson(w,r,{born:1980,race:'human',region:'silvercoast'});
      lord.traits=['honest'];lady.traits=['kind'];lord.name='Тайноепрошлое';
      join(w,lord,a);join(w,lady,b);
      a.power=b.power=54;a.treasury=5000;
      council(w,lord,coast,'claim');
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    # Дипломатические кнопки с ID двора не должны разрешить уголовное дело.
    separate=old.evaluate("""async raw=>{
      const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
      const {openCase}=await import('game/justice.mjs');
      const w=deserializeWorld(raw);
      openCase(w,w.people.get(w.playerId),'theft',65);
      return serializeWorld(w);
    }""",raw)
    old.close()
    casepage=load(b,390,separate)
    activities(casepage)
    casepage.locator('#ink-court > summary').click()
    casepage.locator('[data-ink=pledge]').click()
    assert player(read(casepage))['justice']==player(json.loads(separate))['justice']
    assert group(read(casepage),'infernal')['ink']['proposal']=='pledge'
    casepage.context.close()
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(12000)
        activities(page)
        page.locator('#ink-court > summary').click()
        overflow(page)
        before=read(page)
        choice='open' if width==1280 else 'pledge'
        if os.getenv('SHOT') and width==390:page.locator('.ink-vote').screenshot(path='/tmp/ink.png')
        page.locator('[data-ink='+choice+']').click()
        submitted=read(page)
        assert page.locator('[data-ink]').count()==0
        assert player(submitted)['gauges']['demonPower']==player(before)['gauges']['demonPower']-15
        assert player(submitted)['money']==player(before)['money']
        assert group(submitted,'infernal')['ink']['proposal']==choice
        if width==390:
            page.evaluate("""async()=>{
              const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
              const {killPerson}=await import('game/sim.mjs');
              const {worldRng}=await import('game/model.mjs');
              const {switchHero}=await import('game/family.mjs');
              const w=deserializeWorld(localStorage.otherlife_autosave_v1),p=w.people.get(w.playerId);
              killPerson(w,worldRng(w),p,'Проверка');
              if(!switchHero(w,p.children[0]))throw Error('Переход не удался');
              localStorage.otherlife_autosave_v1=serializeWorld(w);
            }""")
        page.reload();page.locator('#m-continue').click()
        data=export(page)
        start=json.loads(data)
        assert group(start,'infernal')['ink']==group(submitted,'infernal')['ink']
        page.context.close()
        page=load(b,width,data)
        assert read(page)['year']==2020 and start['nextId']==read(page)['nextId']
        page.locator('#g-year').click()
        page.wait_for_function('JSON.parse(localStorage.otherlife_autosave_v1).year===2021')
        finish(page)
        final=read(page)
        assert final['year']==2021 and final['playerId']==start['playerId']
        assert len({x['id'] for x in final['people']})==len(final['people'])
        assert final['history'][:len(start['history'])]==start['history']
        assert group(final,'infernal')['ink']['result']['kind']=='approved'
        assert group(final,'academy')['id'] not in group(final,'tide')['atWarWith']
        assert not next(x for x in final['regions'] if x['id']=='silvercoast').get('claim')
        tab(page,'relations')
        notice=page.locator('[data-ink-notice]').inner_text()
        assert '2023' in notice and 'ПосредникБезИмени' not in notice and 'Тайноепрошлое' not in notice
        overflow(page)
        page.reload();page.locator('#m-continue').click()
        assert group(read(page),'infernal')['ink']==group(final,'infernal')['ink']
        assert sum(x.get('ink',{}).get('step')=='approved' for x in read(page)['history'])==1
        # Второй и третий годы действующей защиты. Тот же JSON и тот же наследник.
        from moonCircle import advance
        from agenda import go
        peace=group(final,'infernal')['ink']
        advance(page)
        go(page,'На полях договора','#ink-margin')
        box=page.locator('#ink-margin')
        assert 'ПосредникБезИмени' not in box.inner_text() and 'Тайноепрошлое' not in box.inner_text()
        if os.getenv('SHOT'):box.screenshot(path=f'/tmp/margin{width}.png')
        actor=read(page)
        page.locator('[data-margin='+('public' if width==1280 else 'private')+']').click()
        sent=read(page)
        assert not page.locator('[data-margin]').count()
        assert player(sent)['needs']['energy']==player(actor)['needs']['energy']-6
        assert player(sent)['money']==player(actor)['money']
        def letters(w):return group(w,'infernal')['margins']
        assert len(letters(sent))==1 and letters(sent)[0]['author']==actor['playerId']
        assert (actor['playerId']!=peace['broker'])==(width==390)
        data=export(page);saved=json.loads(data);page.context.close()
        page=load(b,width,data)
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            w=read(page)
            assert w['history']==saved['history'] and w['year']==2022 and w['nextId']==saved['nextId']
            assert letters(w)==letters(sent) and group(w,'infernal')['ink']==peace
            go(page,'На полях договора','#ink-margin')
        advance(page)
        result=read(page)
        assert letters(result)[0]['end']['year']==2023
        assert result['history'][:len(saved['history'])]==saved['history']
        assert sum('margin' in e for e in result['history'])==2
        assert group(result,'infernal')['ink']==peace
        go(page,'На полях договора','#ink-margin')
        page.reload();page.locator('#m-continue').click()
        advance(page)
        later=read(page)
        assert letters(later)==letters(result)
        assert sum('margin' in e for e in later['history'])==2
        assert len(set(p['id'] for p in later['people']))==len(later['people'])
        marks=letters(later)[0]['end']['marks']
        print(width,[m['score'] for m in marks],flush=True)
        if all(m['score']>=55 for m in marks):
            host=page.evaluate("""async()=>{
              const {deserializeWorld,serializeWorld}=await import('game/save.mjs');
              const {makePerson,worldRng}=await import('game/model.mjs');
              const {switchHero}=await import('game/family.mjs');
              const w=deserializeWorld(localStorage.otherlife_autosave_v1);
              const a=w.people.get([...w.factions.values()].find(x=>x.key==='infernal').ink.broker),p=w.people.get(a.children[0]);
              if(w.playerId!==p.id&&!switchHero(w,p.id))throw Error('Переход');
              p.location='silvercoast';p.needs.energy=80;
              const q=makePerson(w,worldRng(w),{race:'human',gender:'f',born:1990,region:p.location});
              q.rep.people=100;q.stats.stability=q.needs.mood=95;
              const site=w.regions.find(x=>x.id===p.location);
              site.factionKey='tide';site.guard=50;site.danger=25;
              localStorage.otherlife_autosave_v1=serializeWorld(w);return p.id
            }""")
            page.reload();page.locator('#m-continue').click();activities(page)
            page.locator('#ink-margin > summary').click()
            overflow(page)
            way='patrol' if width==320 else 'shelter'
            page.locator('[data-gate-way='+way+']').click()
            assert player(read(page))['needs']['energy']==74
            if width!=390:
                from vampire import switch
                page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,peace['broker']))
                page.reload();page.locator('#m-continue').click()
            data=export(page);saved=json.loads(data);page.context.close()
            page=load(b,width,data)
            for _ in range(2):
                page.reload();page.locator('#m-continue').click()
                go(page,'День открытых ворот','#gate-2020')
                w=read(page)
                assert w['history']==saved['history'] and w['year']==2024 and w['nextId']==saved['nextId']
                assert host in next(x for x in w['people'] if x['id']==peace['broker'])['children']
            advance(page)
            gate=lambda w:group(w,'infernal')['gateDays'][0]
            done=read(page)
            assert gate(done)['vote']['year']==2025 and gate(done)['vote']['gain']>0,gate(done)
            assert gate(done)['host']==host and gate(done)['way']==way
            if width!=320:
                if width==1280:
                    page.evaluate("d=>localStorage.otherlife_autosave_v1=d",switch(page,host))
                    page.reload();page.locator('#m-continue').click()
                go(page,'Ключ от дома','#gate-2020')
                energy=player(read(page))['needs']['energy']
                reply='visit' if width==390 else 'note'
                page.locator('[data-key-reply='+reply+']').click(timeout=4000)
                assert player(read(page))['needs']['energy']==energy-6
                data=export(page);page.context.close();page=load(b,width,data)
                go(page,'Ключ от дома','#gate-2020')
                assert read(page)['year']==2025 and gate(read(page))==gate(done)
            page.reload();page.locator('#m-continue').click()
            advance(page)
            final=read(page)
            assert gate(final)==gate(done) and letters(final)==letters(result)
            assert sum('gateDay' in e for e in final['history'])==2
            key=group(final,'infernal')['gateLetters'][0]
            assert key['auto']==(width==320) and key['answer']['year']==2026,key
            if width!=320:assert key['reply']==reply and key['answer']['gain']>0,key
            page.reload();page.locator('#m-continue').click();advance(page)
            assert group(read(page),'infernal')['gateLetters']==[key]
            assert sum('gateKey' in e for e in read(page)['history'])==1
        overflow(page)
        page.context.close()
        print(width,choice,'перенос дела, защита региона, письмо и однократное решение OK',flush=True)
    b.close()
    assert not errors,errors
