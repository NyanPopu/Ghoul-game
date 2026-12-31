"""Переход из календаря в открытую главу не должен совершать действие."""
import os
from vampire import read,overflow

def go(page,title,selector):
    page.locator('.navbtn[data-tab=life]').click()
    before=read(page)
    section=page.locator('.agenda')
    if not section.evaluate('e=>e.open'):section.locator('summary').click()
    overflow(page)
    assert 'УстаревшееИмя' not in section.inner_text()
    if os.getenv('SHOT') and title=='Пристань без реки' and before['year']==1999:
        section.screenshot(path=f"/tmp/plan{page.viewport_size['width']}.png")
    section.locator('[data-appointment]').filter(has_text=title).first.click()
    page.wait_for_function("""s=>{
      const e=document.activeElement,box=document.querySelector('#g-content');
      if(!e.matches(s)||e.closest('details:not([open])'))return false;
      const a=e.getBoundingClientRect(),b=box.getBoundingClientRect();
      return a.top>=b.top-1&&a.top<b.bottom-16;
    }""",arg=selector)
    overflow(page)
    after=read(page)
    assert before==after, [k for k in before if before[k]!=after.get(k)]
