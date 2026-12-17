# The Create button under the character card, words for women and men, and Dramatina on the character page and in Tap & Go.
from t import *
SH=os.environ.get('SHOTS','/tmp/')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '; W=lambda s:p.wait_for_timeout(s*1000); hint=lambda:p.inner_text('#dmHint .dm-txt') if p.locator('#dmHint').is_visible() else ''
        db=lambda **k:dict(dict(seed(),member_goals=[dict(user_id='u1',goal='page')],characters=[],make_jobs=[],shoot_list=[]),**k)
        x=P(b,phone,db()); p=x.p; x.ev("location.hash='#builder'"); W(2); c=p.locator('#cbCreate')
        g=x.ev("(()=>{const a=$('cbId').getBoundingClientRect(),b=$('cbCreate').getBoundingClientRect();return [b.top-a.bottom,b.left>=a.left-2]})()"); ok(tag+'Create sits right under the card',c.is_visible() and 0<=g[0]<40 and g[1],g)
        ok(tag+'price is shown with it','You see the price' in p.inner_text('#cbCreateSay')); ok(tag+'Dramatina: name first','name' in hint(),hint())
        c.click(); W(.5); ok(tag+'no name: asks for one, makes nothing',not x.starts() and x.ev("document.activeElement.id")=='cbName')
        p.fill('#cbName','Marcus'); W(3.2); ok(tag+'button says the name',c.inner_text()=='✨ Create Marcus'); ok(tag+'Dramatina: then Create','Create' in hint(),hint())
        p.locator('#cbGenderRow button',has_text='Man').last.click(); W(.3); ok(tag+'Woman or man is in part A and the card follows','Man,' in p.inner_text('#cbIdDl'),p.inner_text('#cbIdDl')); p.evaluate("window.scrollTo(0,$('cbId').getBoundingClientRect().top+scrollY-110)"); W(.6); p.screenshot(path=SH+tag.strip()+'-create.png')
        c.click(); p.wait_for_selector('.pay-ov'); t=p.inner_text('.pay-box'); ok(tag+'one tap: price and Cancel first','Marcus' in t and '¢' in t,t); p.click('#payNo'); W(.4)
        ok(tag+'cancel: nothing made, look kept',not x.starts() and x.ev("DB.characters.length===1&&DB.characters[0].status==='draft'")); ok(tag+'can tap again',c.is_enabled() and p.locator('#cbMakeGo').is_visible())
        ok(tag+'saved as a man',x.ev("isMan(DB.characters[0].lock)"))
        c.click(); p.wait_for_selector('.pay-ov'); W(.8); p.click('#payGo'); p.wait_for_selector('#cbMakeOut:not([hidden])',timeout=30000); W(1.5); ok(tag+'picture is made once and shown',len(x.starts())==1 and x.starts()[0]['mode']=='try_on' and p.locator('#cbMakeImg').is_visible(),x.starts())
        ok(tag+'Dramatina: then the sheet','character sheet' in hint(),hint()); p.screenshot(path=SH+tag.strip()+'-created.png')
        txt=x.ev("document.querySelector('[data-pane=builder]').innerText"); import re; ok(tag+'no her or she on the character page',not re.search(r'\b([Hh]er|[Ss]he)\b',txt),re.findall(r'.{25}\b(?:[Hh]er|[Ss]he)\b.{15}',txt)[:5]); ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
        x=P(b,phone,db(),key=False); p=x.p; x.ev("location.hash='#builder'"); W(1); x.ev("freeP.on=true;freeP.left=3;keysState();cbCreateDraw()"); ok(tag+'free pictures are named','3 free pictures' in p.inner_text('#cbCreateSay'))
        p.fill('#cbName','Ama'); p.click('#cbCreate'); p.wait_for_selector('.pay-ov'); ok(tag+'free: says it is free','Free' in p.inner_text('.pay-box')); p.click('#payNo'); x.ev("freeP.on=false;freeP.left=0;0"); W(.3); p.click('#cbCreate'); p.wait_for_selector('.vc-ov'); ok(tag+'no key, none free: look kept, key box opens',not x.starts() and x.ev("DB.characters.length")==1); x.ctx.close()
        x=P(b,phone,db()); p=x.p; x.ev("location.hash='#ready'"); W(3.5); ok(tag+'Tap & Go, nobody yet: Dramatina says make a character','First you need a character' in hint(),hint()); x.ctx.close()
        x=P(b,phone,dict(seed(),member_goals=[dict(user_id='u1',goal='page')])); p=x.p; x.ev("location.hash='#ready'"); W(3.5); ok(tag+'Tap & Go list: pick a video','Tap any card' in hint(),hint()); p.screenshot(path=SH+tag.strip()+'-tg1.png')
        x.ev("location.hash='#ready/coffee-run'"); W(3.5); ok(tag+'Tap & Go video: see the look first','See the outfit first' in hint(),hint()); p.screenshot(path=SH+tag.strip()+'-tg2.png'); x.ev("location.hash='#ready/style'"); W(3); ok(tag+'Closet: tap an outfit','outfit' in hint(),hint()); ok(tag+'no page errors in Tap & Go',not x.errs,x.errs); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
