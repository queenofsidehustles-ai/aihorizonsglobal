# Public demo (/demo/) and sales page (/faceless/): Dec 20 stabilization fixes. No network, no credits.
import threading,http.server,functools,os,sys
from playwright.sync_api import sync_playwright
ROOT=os.environ.get('SITE',os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')))
class Hd(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Hd,directory=ROOT)); threading.Thread(target=srv.serve_forever,daemon=True).start()
B=f'http://127.0.0.1:{srv.server_port}'
res=[]
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x if not c else '',flush=True)
def page(b,w,path,broken_video=False):
    c=b.new_context(viewport=dict(width=w,height=820)); p=c.new_page(); errs=[]; p.on('pageerror',lambda e:errs.append(str(e)))
    def rt(r):
        u=r.request.url
        if broken_video and u.endswith('.mp4'): return r.fulfill(status=404,body='')
        return r.continue_() if u.startswith(B) else r.abort()
    c.route('**/*',rt); p.goto(B+path); p.wait_for_timeout(400); return c,p,errs
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    for w,tag in ((1280,'desktop'),(375,'phone')):
        c,p,errs=page(b,w,'/demo/#closet')
        sel=lambda: p.evaluate("[...document.querySelectorAll('#cGrid .tile')].findIndex(t=>t.getAttribute('aria-pressed')==='true')")
        ok(tag+' closet starts on an open outfit',sel()==0)
        p.locator('#cGrid .tile[data-i="3"]').click(force=True); p.wait_for_timeout(150)
        ok(tag+' tapping a locked outfit keeps the last pick',sel()==0)
        ok(tag+' locked outfit says members only',p.locator('#cGrid .tile[data-i="3"]').get_attribute('aria-disabled')=='true')
        p.locator('#cGrid .tile[data-i="1"]').focus(); p.keyboard.press('Enter'); p.wait_for_timeout(150)
        ok(tag+' Enter picks an outfit',sel()==1)
        p.locator('#cGrid .tile[data-i="0"]').focus(); p.keyboard.press(' '); p.wait_for_timeout(150)
        ok(tag+' Space picks an outfit',sel()==0)
        ok(tag+' focus stays on the outfit',p.evaluate("document.activeElement.dataset.i")=='0')
        p.locator('#cGrid .tile[data-i="4"]').focus(); p.keyboard.press('Enter'); p.wait_for_timeout(150)
        ok(tag+' Enter on a locked outfit keeps the pick',sel()==0)
        # Story Room
        p.evaluate("location.hash='#story'"); p.wait_for_timeout(200)
        for where in ('Beach villa','The city at night','Rooftop brunch'):
            for eps,n in (('3 episodes',3),('5 episodes',5)):
                for genre in ('Friendship drama','Romance','Boss life'):
                    p.locator('[data-group="where"] .chip',has_text=where).click(); p.locator('[data-group="eps"] .chip',has_text=eps).click(); p.locator('[data-group="genre"] .chip',has_text=genre).click()
                    p.evaluate("window.setTimeout=((s)=>(f,ms,...a)=>s(f,Math.min(ms||0,5),...a))(window.setTimeout)") if False else None
                    p.locator('#stGo').click(); p.wait_for_selector('#stOut .ep',timeout=8000)
                    txt=p.inner_text('#stOut').lower(); count=p.locator('#stOut .ep').count()
                    good=count==n and where.lower() in txt and (where=='Rooftop brunch' or 'rooftop brunch, and' not in txt) and 'ready-made sample' in txt
                    if not good or genre=='Friendship drama': ok(f'{tag} story {genre}/{where}/{n}',good,(count,txt[:160]))
        # Nia notice before customizing
        p.evaluate("location.hash='#builder'"); p.wait_for_timeout(150)
        ok(tag+' Nia explained before customizing',p.locator('#niaNote').is_visible() and 'nia' in p.inner_text('#niaNote').lower())
        ok(tag+' no page errors',not errs,errs)
        c.close()
        # Video that won't load
        c,p,errs=page(b,w,'/demo/#ready',broken_video=True)
        p.locator('[data-play="0"]').click(); p.wait_for_selector('#vMsg:not([hidden])',timeout=8000)
        ok(tag+' broken clip shows a friendly message','didn' in p.inner_text('#vMsg'))
        ok(tag+' broken clip has Try again and Close',p.locator('#vRetry').count()==1 and p.locator('#vShut').count()==1)
        p.locator('#vShut').click(); p.wait_for_timeout(100)
        ok(tag+' Close shuts the player',p.locator('#vModal').is_hidden())
        ok(tag+' no page errors with a broken clip',not errs,errs)
        c.close()
    # Sales page: no sideways scrolling at any common width, price tables fit
    for w in (320,360,375,390,414,768,1024,1440):
        c,p,errs=page(b,w,'/faceless/')
        sw=p.evaluate("[document.documentElement.scrollWidth,document.documentElement.clientWidth]")
        tabs=p.evaluate("[...document.querySelectorAll('.ctab')].every(t=>t.scrollWidth<=t.clientWidth+1)")
        ok(f'sales page {w}px: no sideways scroll',sw[0]<=sw[1],sw); ok(f'sales page {w}px: price tables fit',tabs)
        c.close()
print(sum(res),'of',len(res))
if not all(res): sys.exit(1)
