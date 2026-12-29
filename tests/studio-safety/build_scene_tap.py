# Create Content: "Build a scene" looked like a dead button (Dec 28 2026). The new front door is the tool itself, so there is no such button; the choices must be easy to reach and a typed idea kept.
from t import *
LIB=open(os.path.join(ROOT,'supabase-functions/builder/builder.json')).read()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        tag='phone ' if phone else 'desk '; x=P(b,phone,seed(),hash='#scenes',ls={'dc_guide_off':'1'}); p=x.p; p.wait_for_function('()=>SBL||(sbWhy&&!sbBusy)',timeout=20000); x.ev("sbWhy='';SBL="+LIB+";sbDraw();0"); p.wait_for_selector('.cc-path'); p.wait_for_timeout(400); p.evaluate("scrollTo(0,0)"); p.wait_for_timeout(200)
        ok(tag+'no Build a scene button that seems to do nothing',p.locator('.pics-sw button:visible',has_text='Build a scene').count()==0)
        y=p.evaluate("document.querySelector('.cc-path').getBoundingClientRect().top/innerHeight"); ok(tag+'the first choice is on the first screen',0<y<1,round(y,2))
        p.locator('.cc-path',has_text='Create My Own').click(); p.fill('#ccOwnIdea','He plays chess in a park'); p.locator('button',has_text='Use my idea').click(); p.wait_for_timeout(600)
        ok(tag+'a typed idea is kept','He plays chess in a park' in [t.input_value() for t in p.locator('#sbBox textarea').all()]); ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print('ALL PASS' if all(res) else 'FAILED')
