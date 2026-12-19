# Deleting a Story Room series she won't finish: asks first, removes it, and Cancel keeps it.
from t import *
def W(s): time.sleep(s)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    for phone in (False,True):
        tag='phone ' if phone else 'desk '
        x=P(b,phone); p=x.p; p.add_style_tag(content='#dmHint,#dmFab,#dmPanel{display:none!important}')
        x.ev("location.hash='#story'"); p.wait_for_function("sr.list.length>0&&document.querySelector('#sr .sr-band')"); W(.5)
        n0=x.ev("sr.list.length"); ok(tag+'delete button on each series',p.locator('#sr button',has_text='Delete').count()==n0,n0)
        p.once('dialog',lambda d:d.dismiss()); p.locator('#sr button',has_text='Delete').first.click(); W(.6)
        ok(tag+'cancel keeps it',x.ev("sr.list.length")==n0 and x.ev("DB.story_series.length")==n0)
        msg=[]; p.once('dialog',lambda d:(msg.append(d.message),d.accept())); p.locator('#sr button',has_text='Delete').first.click(); W(1)
        ok(tag+'asks with a warning',msg and "can't be undone" in msg[0],msg)
        ok(tag+'deleted',x.ev("sr.list.length")==n0-1 and x.ev("DB.story_series.length")==n0-1)
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print('ALL PASS' if all(res) else f'{res.count(False)} FAILED')
