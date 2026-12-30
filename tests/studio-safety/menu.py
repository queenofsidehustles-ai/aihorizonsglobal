# Menu order (side menu, top buttons, phone bar), and the Connect ChatGPT & Claude page.
from t import *
SH=os.environ.get('SHOTS','/tmp/')
MENU=['Home','My keys','My cast','Tap & Go videos','Create Content','My creations','Story Room','Trends','My Products','Community & Classroom','Help desk','Classroom','Connect ChatGPT & Claude','Add-on store']
import re
clean=lambda a:[re.sub(r'\s+',' ',x).strip() for x in a]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '; W=lambda s:p.wait_for_timeout(s*1000)
        db=dict(seed(),member_goals=[dict(user_id='u1',goal='page')],dreamcast_keys=[],kit_resources=[dict(slug='dreamcast_installer',title='Dream Cast Installer',kind='prompt',body='PASTE ME',sort=1),dict(slug='installer',title='Team',kind='prompt',body='x',sort=2)])
        x=P(b,phone,db); p=x.p; W(.5)
        if phone: ok(tag+'Home: the bottom bar is the only menu',not p.locator('#nav').is_visible() and p.locator('#dcBar').is_visible()); x.ev("location.hash='#community'"); W(.5)
        names=x.ev("[...document.querySelectorAll('#nav a')].filter(a=>a.offsetParent).map(a=>{const c=a.cloneNode(true);c.querySelectorAll('.ic,small').forEach(e=>e.remove());return c.textContent.trim()})"); ok(tag+'side menu order',names==MENU,names)
        p.screenshot(path=SH+tag.strip()+'-menu.png'); x.ev("location.hash='#home'"); W(.6)
        if phone:
            ok(tag+'Home shortcuts above the test banner',x.ev("document.querySelector('#dcBar').getBoundingClientRect().bottom<=innerHeight-20"))
            x.ev("toast('Welcome back')")
            ok(tag+'message clears Dramatina',x.ev("$('toast').getBoundingClientRect().bottom<=$('dmFab').getBoundingClientRect().top"))
        x.ev("location.hash='#cast'"); W(.6); t=x.ev("[...document.querySelectorAll('[data-pane=cast] [data-tabs] a')].map(a=>a.querySelector('span').firstChild.textContent)"); ok(tag+'top buttons: same order, Story Room last',t==['My cast','Tap & Go videos','Create Content','My creations','Story Room'],t); p.screenshot(path=SH+tag.strip()+'-tabs.png')
        t=x.ev("[...document.querySelectorAll('#dcBar [data-v]')].map(a=>a.dataset.sheet||a.hash)"); ok(tag+'bottom bar order',t==['#home','#cast','create','#creations','more'],t)
        p.click('#dcBar [data-sheet=more]')
        ok(tag+'secondary shortcuts available',p.locator('#moreLinks :is(a,button):visible').count()==10)
        p.keyboard.press('Escape')
        ok(tag+'menu dismisses',not p.locator('#studioSheet').is_visible())
        x.ev("location.hash='#connect'"); W(.8); ok(tag+'connect page: two closed boxes',p.locator('.cn-box:visible').count()==2 and p.locator('.cn-box[open]').count()==0); p.screenshot(path=SH+tag.strip()+'-connect.png')
        p.locator('#dcChatGPT summary').first.click(); W(.3); ok(tag+'ChatGPT setup is here and wired',p.locator('#dcShow').is_visible() and x.ev("typeof $('dcShow').onclick==='function'"))
        p.locator('#dcSkip').click(); W(.6); ok(tag+'Start without it goes to the character page',x.ev("location.hash")=='#builder')
        x.ev("$('cbTryConnect').onclick(new Event('click'))"); W(.9); ok(tag+'Need your link goes to the connect page',x.ev("location.hash")=='#dckit' and p.locator('#dcSetup').is_visible())
        p.locator('#dcClaude summary').first.click(); W(.3); ok(tag+'Claude installer is here',p.locator('button',has_text='Copy the Molew Studio Installer').is_visible())
        x.ev("location.hash='#home'"); W(.4); t=x.ev("[...document.querySelectorAll('#homeMain .door,#homeMore .door')].map(a=>a.getAttribute('href')||Object.keys(a.dataset)[0])"); ok(tag+'Home cards order',t==['#builder','#ready','productStudio','#scenes','#ready/style','#creations','createPodcast','#story','#myproducts','#products','#dckit','setview'],t); ok(tag+'AI Team card is hidden from members',not x.p.evaluate("document.getElementById('tileTeam').checkVisibility()") and x.ev("$('tileTeam').hidden"))
        x.ev("isHost=true") # the business side is for hosts only while BIZ_HIDDEN is on (business_hidden.py checks members)
        x.ev("viewSet('biz',true)"); W(.3); t=x.ev("[...document.querySelectorAll('#nav a')].filter(a=>a.offsetParent).map(a=>a.getAttribute('href'))"); ok(tag+'business side: no studio items',t==['#home','#team','#kit','#community','#help','#store'],t)
        x.ev("viewSet('both',true)"); W(.3); t=clean(x.ev("[...document.querySelectorAll('#nav .navlbl')].map(e=>e.textContent)")); ok(tag+'both sides: headings stay with their items',t==['Create','Ideas & products','SOS HQ · run my business','Help & extras'],t)
        x.ev("viewSet('dc',true)"); x.ev("isHost=false"); txt=p.content(); ok(tag+'no step numbers left',not re.search(r'[1-4] · (My cast|Make pictures|My creations|Story Room)',txt))
        if phone:
            x.ev("location.hash='#classroom'"); W(.5)
            ok('Lessons under More',x.ev("[...document.querySelectorAll('#dcBar .on')].map(a=>a.dataset.sheet)")==['more'])
            for width in (320,375,390):
                p.set_viewport_size(dict(width=width,height=844)); W(.2)
                ok(f'{width}px shortcuts fit',x.ev("""[...document.querySelectorAll('#dcBar [data-v]')].every(a=>{
                    const r=a.getBoundingClientRect();
                    return r.width>0 && r.left>=0 && r.right<=innerWidth && a.scrollWidth<=a.clientWidth+1
                })"""))
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
