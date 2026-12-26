# Her eyes decide: every scene picture is shown before a clip is paid for, and a character's three approved angles (desktop and phone). Nothing here reaches a paid service.
from t import *
from drama_w import W
from story4 import db,scenes
import tempfile
from PIL import Image
class F(W):
    def rt(s,r):
        if '/functions/v1/studio-story' in r.request.url:
            b=json.loads(r.request.post_data or '{}')
            if b.get('action')=='face_angle_use': s.calls.append(('studio-story',b)); return r.fulfill(json=dict(ok=True,path=b['face_path']+'-angles-1'))
        return super().rt(r)
    def did(s,a): return [b for f,b in s.calls if b.get('action')==a]
D=tempfile.mkdtemp(); Image.new('RGB',(1500,500),'#cba').save(D+'/wide.png'); Image.new('RGB',(500,500),'#cba').save(D+'/square.png')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '
        def start(view,sc=None):
            x=F(b,phone,db(sc=sc or scenes(4,4)),hash='#story'); p=x.p; p.wait_for_timeout(900)
            x.ev("DB.story_scenes.forEach(q=>q.updated_at=q.updated_at||'2026-12-26T01:00:00Z');0"); x.ev("(async()=>{sr.cur=sr.list[0];sr.ep=1;await srLoadScenes();srGo('%s')})()"%view); p.wait_for_timeout(1200); return x,p
        x,p=start('film'); T=p.wait_for_timeout; want=x.ev("sr.scenes.length")
        film="srFilmAll(sr.cur,srEp(),sr.scenes,{engine:'veo',secs:8},document.querySelector('.sr-foot button')||document.createElement('button'),()=>{});0"
        x.ev(film); p.wait_for_selector('dialog[open]'); t=p.inner_text('dialog[open]'); n=p.locator('dialog[open] img').count()
        ok(tag+'the scene picture and the real faces are shown','Scene 1' in t and 'hair length' in t and n>=2 and 'Nothing is charged' in t,(t,n))
        g=x.ev("(()=>{const d=document.querySelector('dialog[open]').getBoundingClientRect(),y=[...document.querySelectorAll('dialog[open] button')].pop();y.scrollIntoView();const q=y.getBoundingClientRect();return [d.left,d.right,innerWidth,q.bottom,innerHeight,document.querySelector('dialog[open]').scrollWidth-document.querySelector('dialog[open]').clientWidth]})()")
        ok(tag+'it fits, and the yes can be reached',g[0]>=0 and g[1]<=g[2]+1 and g[3]<=g[4]+1 and g[5]<=1,g); p.screenshot(path='/tmp/review_%s.png'%tag.strip())
        ok(tag+'the yes can be read',x.ev("getComputedStyle([...document.querySelectorAll('dialog[open] button')].pop()).backgroundImage")!='none')
        p.locator('dialog[open] button',has_text='Go back').click(); T(500); ok(tag+'Go back: no price, nothing filmed',p.locator('.pay-ov').count()==0 and not x.did('film') and p.locator('dialog[open]').count()==0)
        x.ev(film); p.wait_for_selector('dialog[open]'); p.keyboard.press('Escape'); T(400); ok(tag+'Escape is a no too',p.locator('.pay-ov').count()==0 and not x.did('film'))
        x.ev(film); n=faces_yes(p); ok(tag+'one review shows all scenes, then the price',n==1 and all('Scene '+str(i) in t for i in range(1,want+1)),(n,want)); T(700); p.click('#payGo'); T(2500); f=x.did('film')
        ok(tag+'her yes goes along with that exact picture',len(f)==want and all(q['face_review'].get('approved') is True and q['face_review'].get('path') and q['face_review'].get('version') for q in f),f[:1]); ok(tag+'no page errors, film',not x.errs,x.errs)
        x,p=start('pics')
        def pick(f):
            with p.expect_file_chooser() as c: x.ev("rfBoard(sr.chars.find(c=>c.name==='Kofi Mensah'));0")
            c.value.set_files(D+'/'+f); p.wait_for_timeout(900)
        ok(tag+'the button is there',x.ev("[...document.querySelectorAll('button')].filter(b=>/Kofi Mensah's approved angles/.test(b.textContent)).length")==1)
        pick('square.png'); ok(tag+'a picture that is not three panels is refused',p.locator('dialog[open]').count()==0 and not x.did('face_angle_use'))
        pick('wide.png'); ok(tag+'asks before saving',p.locator('dialog[open]').count()==1 and not x.did('face_angle_use')); p.locator('dialog[open] button',has_text='Go back').click(); p.wait_for_timeout(400); ok(tag+'no means not saved',not x.did('face_angle_use'))
        pick('wide.png'); p.locator('dialog[open] button',has_text='Yes, save').click(); p.wait_for_timeout(900); u=x.did('face_angle_use'); ok(tag+'yes saves them with the face they belong to',len(u)==1 and u[0]['approved'] is True and u[0]['face_path'] and x.ev("!!fcBoard(sr.chars.find(c=>c.name==='Kofi Mensah'))"),u and {k:v for k,v in u[0].items() if k!='image'})
        ok(tag+'no page errors, angles',not x.errs,x.errs); x.ctx.close()
    b.close()
print(sum(res),'of',len(res)) if 'res' in globals() else None
