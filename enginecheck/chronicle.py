"""Вход за наследника, одинаковые имена, смена личности и просмотр более полусотни событий."""
import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from vampire import load,read,overflow,errors
from witchBook import export,person

def tab(page,name):
    item=page.locator('.navbtn[data-tab='+name+']')
    if not item.is_visible():page.locator('#more').click()
    item.click()

def check(page):
    overflow(page)
    text=page.locator('#g-content').text_content()
    assert 'Былое-Имя' not in text and 'Вампир затмения' not in text

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/chromium'),args=['--no-sandbox'])
    old=b.new_page()
    old.goto(Path(os.getenv('SOURCE_HTML','Ghoul-game.html')).resolve().as_uri())
    old.evaluate("""async()=>{
      const {makeWorld,makePerson,spawnChild,worldRng}=await import('game/model.mjs');
      const {serializeWorld}=await import('game/save.mjs');
      const {switchHero}=await import('game/family.mjs');
      const {changeIdentity}=await import('game/vampireIdentity.mjs');
      const w=makeWorld(29);w.year=1996;
      const r=worldRng(w),parent=makePerson(w,r,{isPlayer:true,born:1880,race:'vampire',region:'oldtown'});
      w.playerId=parent.id;parent.name='Былое-Имя';parent.surname='Заря';parent.needs.energy=80;
      const p=spawnChild(w,r,parent,null,{born:1910,forceRace:'human'});
      const q=spawnChild(w,r,parent,null,{born:1911,forceRace:'human'});
      p.name=q.name='Мира';p.surname=q.surname='Заря';
      for(let i=0;i<60;i++)w.history.push({type:'Семья',year:1920+i,title:'Фонарь №'+i,text:'Вечер на реке.',people:[i%2?p.id:q.id]});
      const line='Вечер дома · Былое-Имя Заря и Мира Заря.';
      w.history.push({type:'Семейная встреча',year:1990,people:[parent.id,p.id],title:'Вечер дома',text:line});
      w.history.push({type:'Секрет',year:1991,people:[parent.id],title:'Секретная форма: Вампир затмения',text:'Былое-Имя Заря · история'});
      w.history.push({type:'Семья',year:1992,people:[parent.id],title:'Былое-Имя Заря · запись',text:'Без даты'});
      p.bio.push({year:1990,text:line});w.playerChronicle.push('1990: '+line);
      changeIdentity(w,parent,'Ясен');
      if(!switchHero(w,p.id))throw Error('Смена героя');
      localStorage.otherlife_autosave_v1=serializeWorld(w);
    }""")
    old.reload();old.locator('#m-continue').click()
    raw=export(old)
    old.close()
    first=json.loads(raw);heir=first['playerId'];parent=person(first,heir)['parents'][0]
    sibling=next(i for i in person(first,parent)['children'] if i!=heir)
    for width in [320,390,1280]:
        page=load(b,width,raw)
        page.set_default_timeout(10000)
        before=read(page)
        assert before['history']==first['history'] and before['year']==1996
        for key in ['life','summary','world','family']:
            tab(page,key);check(page)
        page.locator('#f-archive').click()
        check(page)
        assert page.locator('.kin-story').count()==50
        page.locator('[data-chron-page="1"]').click()
        assert 'Фонарь №0' in page.locator('.chronicle').inner_text()
        page.locator('[data-chron-page="-1"]').click()
        page.locator('[data-chron-person]').select_option(str(heir))
        page.locator('[data-chron-start]').fill('1920')
        page.locator('[data-chron-end]').fill('1923')
        assert page.locator('.kin-story').count()==2
        assert 'Фонарь №1' in page.locator('.chronicle').inner_text()
        page.locator('[data-chron-person]').select_option(str(sibling))
        assert 'Фонарь №1' not in page.locator('.chronicle').inner_text()
        assert 'Фонарь №0' in page.locator('.chronicle').inner_text()
        page.locator('.kin-story summary').first.click()
        check(page)
        if os.getenv('SHOT'):page.locator('.chronicle').screenshot(path=f'/tmp/chronicle{width}.png')
        page.locator('[data-chron-start]').fill('1940')
        assert 'Проверь даты' in page.locator('.chronicle').inner_text()
        page.locator('[data-chron-clear]').click()
        assert page.locator('.kin-story').count()==50
        assert read(page)==before
        for _ in range(2):
            page.reload();page.locator('#m-continue').click()
            tab(page,'family');page.locator('#f-archive').click();check(page)
            assert read(page)==before
        print(width,'архив, фильтры, тёзки, неизменность и две загрузки OK',flush=True)
        page.context.close()
    b.close()
    assert not errors,errors
