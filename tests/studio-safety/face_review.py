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
        # A person the check called wrong, or never looked at, needs her yes by name (Dec 26).
        x,p=start('film'); x.looks={1:[dict(name='Kofi Mensah',why='no',text="Kofi Mensah doesn't look like the real one: less gray hair.")],2:[dict(name='Kofi Mensah',why='unchecked',text="Kofi Mensah hasn't been checked in this picture.")]}
        x.ev(film); p.wait_for_selector('dialog[open]'); yes=p.locator('dialog[open] button',has_text='Yes, use'); box=p.locator('dialog[open] input[type=checkbox]')
        ok(tag+'wrong or unchecked: the yes is off',yes.is_disabled() and box.count()==2 and "doesn't look like" in p.inner_text('dialog[open]')); box.nth(0).check(); ok(tag+'one tick is not enough',yes.is_disabled()); box.nth(1).check(); ok(tag+'ticked by name: the yes is on',yes.is_enabled())
        box.nth(1).uncheck(); ok(tag+'unticking turns it off again',yes.is_disabled()); box.nth(1).check(); ok(tag+'the box fits the screen',x.ev("(()=>{const d=document.querySelector('dialog[open]');return d.scrollWidth<=d.clientWidth+1})()"))
        ok(tag+'nothing paid or filmed yet',not x.did('film') and p.locator('.pay-ov').count()==0); yes.click(); p.wait_for_selector('.pay-ov'); T(700); p.click('#payGo'); T(2500); f=x.did('film')
        ok(tag+'the names go along with the yes',[q['face_review'].get('people') for q in f if q['scene'] in (1,2)]==[['Kofi Mensah']]*2,[q.get('face_review') for q in f][:2]); ok(tag+'no page errors, ticks',not x.errs,x.errs)
        # Filming needs twice the price free for each clip being made. She hears it before her yes, not after (Dec 26: 40 credits, price 23, refused).
        x,p=start('film'); h=lambda bal,n: x.ev("(()=>{Object.assign(wal,{on:true,pay:'credits',balance:%d,prices:{veo:23,video_markup:1.5,per_second:{5:9}}});walSeen=()=>{};srFilmAll(sr.cur,srEp(),sr.scenes.slice(0,%d),{engine:'veo',secs:8},document.createElement('button'),()=>{});return 0})()"%(bal,n))
        h(40,1); faces_yes(p); pb=p.inner_text('.pay-box'); ok(tag+'40 credits: told 46 must be free, cannot start','46 must be free' in pb and p.locator('#payGo').is_disabled(),pb); T(6500); ok(tag+'and it never starts by itself',p.locator('.pay-ov').count()==1 and not x.did('film')); p.click('#payNo'); T(400)
        h(46,1); faces_yes(p); ok(tag+'46 credits: it can start',p.locator('#payGo').is_enabled() and 'must be free' not in p.inner_text('.pay-box') and '46' in p.inner_text('#payReserve')); p.click('#payNo'); T(400)
        n=x.ev('sr.scenes.length'); need=23*(n+min(n,3)); h(need-1,n); faces_yes(p); ok(tag+'the whole episode counts the clips made together',p.locator('#payGo').is_disabled() and str(need) in p.inner_text('#payReserveShort'),(n,need)); p.click('#payNo'); T(400); ok(tag+'no page errors, reserve',not x.errs,x.errs)
        # Fix character appearance: the price comes after the free look, the old picture stays unless she says yes.
        x,p=start('pics'); n0=len(x.calls)
        x.ev("(()=>{const N=512,P=(im)=>{const h=new Float32Array(N*N),f=new Float32Array(N*N);for(let y=0;y<N;y++)for(let q=0;q<N;q++){const i=y*N+q;if(q>150&&q<360&&y>100&&y<200)h[i]=1;else if(q>170&&q<340&&y>=200&&y<400)f[i]=1;}return {hair:h,face:f};};cfParts=async c=>P(c);cfSeg=Promise.resolve(1);const c=document.createElement('canvas');c.width=c.height=1024;const g=c.getContext('2d');g.fillStyle='#777';g.fillRect(0,0,1024,1024);const u=c.toDataURL();window.__im=u;{const O=Image,D=Object.getOwnPropertyDescriptor(HTMLImageElement.prototype,'src');window.Image=function(){const i=new O();Object.defineProperty(i,'src',{set(){D.set.call(i,u);},get(){return D.get.call(i);}});return i;};}fcAsset=async s=>({picture_path:s.picture_path,updated_at:'v'});fcFind=async(x,s)=>({faces:[{name:window.__none?'Nobody':'Kofi Mensah',view:'front',box:[300,200,700,800]}]});const o=ssCall;ssCall=async b=>{(window.__c=window.__c||[]).push(b);if(b.action==='fix_start')return {ok:true,job_id:b.job_id};if(b.action==='fix_check')return {status:'done',url:u};if(b.action==='fix_use')return window.__stale?{error:'changed'}:{ok:true};return o(b);};return 0})()")
        fixes="(window.__c||[]).filter(b=>/^fix_/.test(b.action))"; opn="cfOpen(sr.cur,1,sr.scenes.find(s=>fcPeople(sr.cur,s).some(c=>c.name==='Kofi Mensah')),'Kofi Mensah');0"
        ok(tag+'the button is on the picture page',p.locator('button',has_text='Fix character appearance').count()>=1)
        x.ev("window.__none=1;0"); x.ev(opn); p.locator('#cfBox button',has_text='Fix Kofi').click(); T(700); ok(tag+'not found: no price, nothing sent',p.locator('.pay-ov').count()==0 and x.ev(fixes+'.length')==0 and 'Nothing was charged' in p.inner_text('#cfBox')); x.ev("window.__none=0;0")
        p.locator('#cfBox button',has_text='Fix Kofi').click(); p.wait_for_selector('.pay-ov'); T(700); p.click('#payNo'); T(500); ok(tag+'Cancel spends nothing',x.ev(fixes+'.length')==0)
        p.locator('#cfBox button',has_text='Fix Kofi').click(); p.wait_for_selector('.pay-ov'); T(700); p.click('#payGo'); p.wait_for_selector('#cfAfter',timeout=15000); st=x.ev(fixes+"[0]")
        ok(tag+'hair is the first choice and only the cut-out is sent',st['part']=='hair' and st['crop'].startswith('data:image/jpeg') and st['picture_path'],{k:str(v)[:40] for k,v in st.items()}); ok(tag+'approved, before and after are shown',p.locator('#cfBox figure').count()==3); p.screenshot(path='/tmp/fix_%s.png'%tag.strip())
        ok(tag+'nothing is saved before her yes',x.ev(fixes+".filter(b=>b.action==='fix_use').length")==0 and x.ev("(()=>{const d=document.querySelector('#cfBox');return d.scrollWidth<=d.clientWidth+1})()")); p.locator('#cfBox button',has_text='Keep the old one').click(); T(300); ok(tag+'Keep the old one: closed, nothing saved',p.locator('#cfBox').count()==0 and x.ev(fixes+".filter(b=>b.action==='fix_use').length")==0)
        x.ev(opn); p.locator('#cfBox button',has_text='Fix Kofi').click(); p.wait_for_selector('.pay-ov'); T(700); p.click('#payGo'); p.wait_for_selector('#cfAfter',timeout=15000); p.keyboard.press('Escape'); T(300); x.ev(opn); ok(tag+'closed early: the fix is kept, no second price',p.locator('#cfBox button',has_text='See it').count()==1); p.locator('#cfBox button',has_text='See it').click(); p.wait_for_selector('#cfAfter',timeout=15000)
        p.locator('#cfBox button',has_text='Use this one').click(); T(900); ok(tag+'Use this one saves it once',x.ev(fixes+".filter(b=>b.action==='fix_use').length")==1 and x.ev(fixes+".filter(b=>b.action==='fix_start').length")==2); ok(tag+'no page errors, fix',not x.errs,x.errs)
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
