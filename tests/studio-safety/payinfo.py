# Dec 20: the pay box shows her balance and what's left after, warns when it's more than she has,
# and coming back from the credit checkout returns her to the screen she was on. No credits used.
import sys; sys.argv=sys.argv[:1]
from t import *
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    for phone in (False,True):
        tag='phone' if phone else 'desktop'
        x=P(b,phone=phone)
        x.ev("()=>{ wal.on=true; wal.pay='credits'; wal.balance=200; window.R=null; payHold({ what:'Tap & Go video', price:'123 credits' }).then(v=>window.R=v); }")
        x.p.wait_for_selector('#payBal'); x.p.wait_for_timeout(120)
        t=x.ev("document.getElementById('payBal').textContent")
        ok(tag+' pay box shows balance and what is left','200 credits' in t and '77 left' in t,t)
        ok(tag+' no short warning when she has enough',x.p.locator('#payShort').count()==0)
        x.p.click('#payNo'); x.p.wait_for_timeout(100)
        ok(tag+' cancel still spends nothing',x.ev("window.R")==False)
        x.ev("()=>{ wal.balance=50; payHold({ what:'Tap & Go video', price:'123 credits' }).then(v=>window.R=v); }")
        x.p.wait_for_selector('#payShort'); ok(tag+' warns when it costs more than she has','more than you have' in x.ev("document.getElementById('payShort').textContent"))
        x.p.click('#payNo')
        x.ev("()=>{ wal.on=false; payHold({ what:'Picture', cents:2 }).then(v=>window.R=v); }"); x.p.wait_for_selector('#payCost')
        ok(tag+' own-key members see no balance row',x.p.locator('#payBal').count()==0); x.p.click('#payNo')
        # back from checkout
        x.ev("()=>{ sessionStorage.dc_back=JSON.stringify({hash:'#ready',at:Date.now()}); location.hash='#home'; route(); }"); x.p.wait_for_timeout(300)
        ok(tag+' back from checkout lands on the same screen',x.ev("location.hash")=='#ready' and x.ev("!document.querySelector('[data-pane=\"ready\"]').hidden"))
        ok(tag+' the return note is used once',x.ev("sessionStorage.dc_back===undefined"))
        x.ev("()=>{ sessionStorage.dc_back=JSON.stringify({hash:'#story',at:Date.now()-7200000}); location.hash='#home'; route(); }"); x.p.wait_for_timeout(200)
        ok(tag+' an old return note is ignored',x.ev("location.hash")=='#home')
        ok(tag+' no page errors',not x.errs,x.errs)
        x.ctx.close()
print(sum(res),'of',len(res))
