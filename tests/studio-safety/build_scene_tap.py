# Create Content: tapping "Build a scene" when it is already open must bring the tool into view (Dec 28 2026).
from t import *
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    for phone in (False,True):
        tag='phone ' if phone else 'desk '; x=P(b,phone,seed(),hash='#scenes'); p=x.p; p.wait_for_timeout(2500); p.evaluate("()=>{SBL={groups:[],moods:[],captures:[],vibes:[],outfits:[]};sbDraw();}"); p.wait_for_selector('.cc-path',timeout=20000)
        seen="()=>{const r=document.querySelector('.cc-path').getBoundingClientRect();return r.top>0&&r.top<innerHeight*.75}"
        p.evaluate("scrollTo(0,0)"); p.wait_for_timeout(300); before=p.evaluate(seen); p.locator('.pics-sw button',has_text='Build a scene').click(); p.wait_for_timeout(1500)
        ok(tag+'the choices are on screen after the tap',p.evaluate(seen),before)
        p.locator('.cc-path',has_text='I have an idea').click(); p.fill('#ccSeed','He plays chess in a park'); p.evaluate("scrollTo(0,0)"); p.locator('.pics-sw button',has_text='Build a scene').click(); p.wait_for_timeout(1200)
        ok(tag+'a typed idea is kept',p.input_value('#ccSeed')=='He plays chess in a park'); ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print('ALL PASS' if all(res) else 'FAILED')
