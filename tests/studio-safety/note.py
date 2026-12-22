# The short note from Monica on Home: shows, one tap puts it away, stays away after coming back.
from t import *
SH=os.environ.get('SHOTS','/tmp/')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '; W=lambda s:p.wait_for_timeout(s*1000)
        x=P(b,phone,dict(seed())); p=x.p; W(.8); n=p.locator('#studioNote')
        x.ev("location.hash='#home'"); W(1); ok(tag+'note shows on Home',n.is_visible()); x.ev("window.scrollTo(0,0)"); W(4); p.screenshot(path=SH+tag.strip()+'-note.png')
        ok(tag+'group link',p.locator('#studioNote a').get_attribute('href')=='https://www.skool.com/ai-creators-with-monica-4229/about')
        ov=x.ev("document.documentElement.scrollWidth-innerWidth"); ok(tag+'no sideways scroll',ov<=1,ov)
        p.locator('#studioNoteOk').click(); W(.3); ok(tag+'Got it puts it away',not n.is_visible())
        x.ev("location.hash='#cast'"); W(.5); x.ev("location.hash='#home'"); W(.6); ok(tag+'stays away on the next visit to Home',not n.is_visible())
        p.reload(); p.wait_for_selector('#app:not([hidden])'); W(1); x.ev("location.hash='#home'"); W(.6); ok(tag+'stays away after logging back in',not n.is_visible())
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
