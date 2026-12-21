# Dec 21: the Tap & Go look card shows her face on a picked Closet outfit (free preview); the ChatGPT look buttons are hidden.
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from t import *
db=seed(); db['stylist_hidden']=[]; db['stylist_cards']=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome') if os.path.exists('/usr/bin/google-chrome') else p.chromium.launch()
    g=P(b,db=json.loads(json.dumps(db)),hash='#ready',ls={'dc_ready_want':'c9'}); q=g.p
    q.wait_for_selector('.rd-card'); q.evaluate("document.querySelector(`.rd-card[href='#ready/coffee-run']`).click()"); q.wait_for_selector('.rd-go'); q.wait_for_timeout(400)
    g.ev("(()=>{ const k=Object.keys(localStorage).find(k=>k.startsWith('dc_ready_'))||''; })()")
    # pick the first Closet outfit for look 1 through the page's own state
    q.locator('.rd-look button',has_text='Shop the Closet').first.click(); q.wait_for_timeout(800)
    q.locator('.rd-cl').first.click(); q.wait_for_timeout(800)
    back=q.locator('button',has_text='Use this look').count() or q.locator('button',has_text='Use it').count()
    if back: (q.locator('button',has_text='Use this look').first if q.locator('button',has_text='Use this look').count() else q.locator('button',has_text='Use it').first).click(); q.wait_for_timeout(800)
    ok('look card: no pasted-face preview',q.locator('.rd-look em',has_text='Free preview').count()==0, q.locator('.rd-look').first.text_content()[:200])
    q.locator('.rd-look button',has_text='Make this look free in ChatGPT').first.click(); q.wait_for_selector('.vc-box textarea'); q.wait_for_timeout(600)
    t=q.locator('.vc-box').text_content()
    ok('ChatGPT steps: save the outfit picture',q.locator('.vc-box a',has_text='Save outfit picture').count()==1)
    ok('ChatGPT steps: say where each picture comes from',('Add photos & files' in t) and ('Add Space files' not in t) and q.locator('.vc-box a',has_text="sheet").count()==1 and ('Save it to Dream Cast' in t),t[:300])
    ok('ChatGPT: no automatic send',q.locator('.vc-box button',has_text='Send to ChatGPT').count()==0)
    ok('no page errors',not g.errs,g.errs[:3])
