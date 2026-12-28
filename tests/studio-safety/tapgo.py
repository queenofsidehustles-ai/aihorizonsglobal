# Tap & Go: every template loads, fills its prompt, stars HER character in HER outfit, and changes each tap. No credits used.
import sys,os,re,glob
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from t import *
NAMES='Simone|Amara|Ann|Efua|Princess|Carmen|Kelli|Mikayla|Nova|Nikki|Mimi|Zola|Alex|Shiloh|Darnell|Malik|Khalid|Nana|Kojo|Bri|Jaia|Monica|Leila|Zayd|Sloane|Adrian|Daniel|Marcus|Freda'
db=seed(); db['characters']+=[C('m1','Kofi',lock='A man in his 30s. Brown skin.')]; db['stylist_hidden']=[]; db['stylist_cards']=[]; db['my_products']=[dict(id='pr1',title='Serum',image_path='x',created_at='2026-12-01')]
db['shoot_list'].append(dict(id='v1',user_id='u1',title='Coffee Run',category='Ready-made videos',character_id='c9',picture_path='p',video_path='v/1.mp4',scene='s',created_at='2026-12-16T00:00:00Z'))
src=open(os.path.join(ROOT,'hq/ready/data.js')).read(); mine=sorted(set(re.findall(r'"m:([0-9a-f]{8})"',src)))
db['drop_samples']=[dict(look=f'mine:{i}:{k}',kind=k,path=f'https://x.test/{i}.{k}',collection='Tap & Go examples') for i in mine for k in ('image','video')]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome') if os.path.exists('/usr/bin/google-chrome') else p.chromium.launch()
    for ph in (False,True):
        g=P(b,phone=ph,db=json.loads(json.dumps(db)),hash='#drops',ls={'dc_ready_want':'c9'}); q=g.p; tag='phone ' if ph else 'desk '
        q.wait_for_selector('.rd-card',timeout=15000); ok(tag+'old link lands on Tap & Go',q.evaluate('location.hash')=='#ready',q.evaluate('location.hash'))
        n=q.evaluate('READY.list.length'); assert q.locator('.rd-card').count()==3
        q.click('[data-group="all"]')
        while q.get_by_text('Show more templates ↓').count(): q.get_by_text('Show more templates ↓').click()
        cards=q.locator('.rd-card').count(); ok(tag+f'all {n} cards available',cards==n,cards)
        if not ph:
            bad=q.evaluate('''NAMES=>{ const R=READY,bad=[],ids=new Set(),ts=new Set(),re=new RegExp("\\\\b("+NAMES+")\\\\b"); R.list.forEach(m=>{ const no=x=>bad.push(m.id+": "+x);
              if(ids.has(m.id)||ts.has(m.t.toLowerCase())) no("twice"); ids.add(m.id); ts.add(m.t.toLowerCase()); if(!R.cats.some(c=>c[0]===m.c)) no("category");
              if(m.settings.length<3||m.settings.length>6) no("settings"); ["time","light","cam","mood"].forEach(k=>{ const o=readyMix.opts(m,k); if(o.length<3||o.length>6||o.some(z=>!z)) no(k); });
              if(m.shots.length!==4||m.ends.length<3) no("shots"); [...m.shots,...m.ends].forEach(s=>{ if(s.length>260) no("long shot"); }); if(re.test([...m.settings,...m.shots,...m.ends,m.d||""].join(" "))) no("a name: "+re.exec([...m.settings,...m.shots,...m.ends,m.d||""].join(" "))[0]);
              if(!m.looks&&!m.wear) no("nothing to wear"); const X=n=>Math.max(...readyMix.opts(m,n).map(z=>z.length));
              for(const c of [{id:"t1",lock:"A woman."},{id:"t2",lock:"A man."}]){ if(c.id==="t2"&&m.w) continue; for(let i=0;i<40;i++){ const x=readyMix.tapMix(m,c), s=readyMix.scene(m,x); if(/[{}]|undefined/.test(s)||s.length>400) { no("prompt "+s.length+" "+s.slice(0,80)); break; } if(readyMix.kinds(m,c).some((K,j)=>!K||!K[x.looks[j].n])) { no("outfit"); break; } } }
              (m.ex||[]).forEach(e=>{ if(!/^[vimr]:/.test(e)) no("example "+e); }); }); return bad; }''',NAMES)
            ok('every template fills its prompt, no leftover names',not bad,bad[:12])
            files=[('hq/drops/vid/%s.mp4','v'),('hq/media/ready/t/v-%s.jpg','v'),('hq/drops/img/%s.jpg','i'),('hq/media/ready/%s.mp4','r'),('hq/media/ready/%s.jpg','r'),('hq/media/ready/t/%s.jpg','m')]
            miss=[f%e for f,k in files for e in re.findall(r'"%s:([\w-]+)"'%k,src) if e not in('name','1234abcd') and not os.path.exists(os.path.join(ROOT,f%e))]; ok('every example file is there',not miss,miss[:5])
            left=[x for d in ('vid','img') for x in os.listdir(os.path.join(ROOT,'hq/drops',d)) if not re.search(r'"[vi]:%s"'%re.escape(x.rsplit('.',1)[0]),src)]; ok('every old scene picture and video is used, except the two with her twin',sorted(left)==['hairmist.mp4','projector.mp4'],left)
            same=q.evaluate('''()=>{ const c={id:"t9",lock:"A woman."}; let same=0,seen=new Set(); for(const m of READY.list){ let was=""; for(let i=0;i<200;i++){ const s=readyMix.scene(m,readyMix.tapMix(m,c))+readyMix.mixOf(m,c).end; if(s===was) same++; was=s; if(m.id==="coffee-run") seen.add(s); } } return [same,seen.size]; }''')
            ok('never the same twice in a row (200 taps on each)',same[0]==0 and same[1]>100,same)
        # categories
        for button in q.locator('.tg-group').all():
            button.click()
            assert q.locator('.tg-group[aria-expanded=true]').count()==1
            assert 1<=q.locator('.rd-card').count()<=6
        q.wait_for_timeout(700); ok(tag+'Recently created starts closed',q.evaluate("[...document.querySelectorAll('.rd-show')].some(x=>/Recently created/.test(x.textContent)&&!x.hidden&&!x.open)"))
        ok(tag+'no sideways scroll',q.evaluate('document.documentElement.scrollWidth<=innerWidth+1'))
        # tap templates: what is sent to the video maker is her character, her outfit, a filled-in scene
        q.evaluate('''()=>{ window.SENT=[]; payHold=async()=>true; const real=mkCall; mkRun=async(a,say)=>{ SENT.push(JSON.parse(JSON.stringify(a))); const id="j"+SENT.length; if(a.onjob) a.onjob(id); return { url:"data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>", job_id:id, shoot_id:"v1" }; }; mkCall=async a=>a.action==="credit"?{ok:true,credits:999}:a.action==="ready_faces"?{ok:false}:{ok:true}; }''')
        for who,ids in (('c9',['walk-in-closet','holiday-glam','black-tie-gala','paris-morning','signature-scent','brunch-is-over']),('m1',['black-tie-gala','gym-day'])):
            q.evaluate("w=>{ localStorage.setItem('dc_ready_want',w); location.hash='#home'; }",who); q.wait_for_timeout(150); q.evaluate("location.hash='#ready'"); q.wait_for_selector('.rd-card')
            for i in ids:
                if i=='holiday-glam' and not q.evaluate('id=>READY.list.some(m=>m.id===id)',i):
                    print(tag+'SKIP holiday-glam (seasonal template absent)'); continue
                q.evaluate("location.hash='#ready'"); q.wait_for_selector('.rd-grid .rd-card'); q.wait_for_timeout(250); q.evaluate("SENT=[]")
                q.fill('.rd-find',q.evaluate('id=>READY.list.find(m=>m.id===id).t',i))
                q.evaluate("i=>document.querySelector(`.rd-card[href='#ready/${i}']`).click()",i); q.wait_for_selector('.rd-go'); q.wait_for_timeout(350)
                if i=='walk-in-closet': # she picks an outfit from the Closet
                    q.evaluate("[...document.querySelectorAll('.rd-look button')].find(b=>/Shop the Closet/.test(b.textContent)).click()"); q.wait_for_selector('.rd-cl'); q.evaluate("document.querySelector('.rd-cl').click()"); q.wait_for_timeout(300); cl=q.evaluate("Object.keys(localStorage).filter(k=>/dc_ready_.*c9_walk-in-closet/.test(k)).map(k=>JSON.parse(localStorage[k]).looks[0].cl)[0]")
                q.evaluate("document.querySelector('.rd-go').click()"); q.wait_for_function("SENT.length>=1"); q.wait_for_function("/Film it/.test((document.querySelector('.rd-go')||{}).textContent||'')")
                q.evaluate("document.querySelector('.rd-go').click()"); q.wait_for_function("SENT.some(a=>a.mode==='ready')",timeout=8000); s=q.evaluate('SENT'); f=[a for a in s if a['mode']=='ready'][0]; o=[a for a in s if a['mode']=='outfit']
                good=f['character_id']==who and all(a['character_id']==who for a in o) and f['looks']==['j%d'%(k+1) for k in range(len(o))] and '{' not in f['place'] and 'Filmed' in f['place'] and len(f['shots'])==5 and not re.search(r'\b(%s)\b'%NAMES,f['place']+' '.join(f['shots']))
                if i=='walk-in-closet': good=good and bool(cl) and o[0].get('outfit_image','').startswith('data:image')
                ok(tag+f'{i} stars {who} in the chosen outfit',good,f); q.wait_for_timeout(250)
                ok(tag+f'{i} finished video shows',q.locator('.rd-done video').count()==1)
        # the same card three times
        L=[]
        for _ in range(3):
            q.evaluate("location.hash='#ready'"); q.wait_for_selector('.rd-grid .rd-card'); q.wait_for_timeout(200); q.fill('.rd-find','coffee run'); q.evaluate("document.querySelector(`.rd-card[href='#ready/coffee-run']`).click()"); q.wait_for_selector('.rd-mix',state='attached'); q.wait_for_timeout(200)
            q.click('.tg-random')
            L.append(q.evaluate("[...document.querySelectorAll('.rd-step p')].map(x=>x.textContent).join(' ')"))
        ok(tag+'three mixes, three different videos',len(set(L))==3,L)
        # examples
        q.evaluate("location.hash='#ready/podcast-day'"); q.wait_for_function("/Podcast Day/.test((document.querySelector('.rd-head h1')||{}).textContent||'')"); q.wait_for_selector('.rd-head .rd-tile'); q.wait_for_function("[...document.querySelectorAll('summary')].some(x=>/examples/.test(x.textContent))"); q.evaluate("[...document.querySelectorAll('summary')].find(x=>/examples/.test(x.textContent)).click()"); q.wait_for_timeout(300)
        ok(tag+'more examples open',q.locator('.rd-more .rd-row .rd-tile').count()==5,q.locator('.rd-more .rd-row .rd-tile').count())
        # saving a video gives her the video, from both places
        q.evaluate("()=>{ window.SV=[]; saveFile=async(k,u,t,vid)=>{ SV.push([t,vid]); }; location.hash='#ready'; }"); q.locator('.rd-show summary',has_text='Recently created').click(); q.wait_for_selector('.rd-show .rd-own'); q.evaluate("document.querySelector('.rd-show .rd-own').click()"); ok(tag+'Tap & Go row saves the video',q.evaluate('SV.length===1&&SV[0][1]===true'),q.evaluate('SV'))
        q.evaluate("()=>{ SV=[]; const h=document.createElement('div'); h.append(mcFig({id:'zz1',title:'T',category:'Ready-made videos',picture_path:'a',video_path:'b'},{cost:{},who:null,pre:'q',ver:'',reload(){}})); window.FB=[...h.querySelectorAll('button[data-save]')]; FB[0].click(); FB[1].click(); }"); ok(tag+'My creations offers the video first',q.evaluate("FB[0].textContent.includes('Save video')&&SV[0][1]===true&&FB[1].textContent==='Picture only'&&SV[1][1]===false"),q.evaluate('SV'))
        q.evaluate("location.hash='#creations'"); q.wait_for_timeout(900); ok(tag+'My creations opens',q.is_visible('[data-pane=creations]') and 'Coffee Run' in q.inner_text('[data-pane=creations]'))
        q.evaluate("location.hash='#scenes'"); q.wait_for_timeout(700); ok(tag+'Make pictures has no Ready-Made Scenes',q.is_visible('[data-pane=scenes]') and 'Ready-Made' not in q.inner_text('body'))
        ok(tag+'no page errors',not g.errs,g.errs[:3])
        if os.environ.get('SHOT'): q.evaluate("location.hash='#ready'"); q.wait_for_selector('.rd-card'); q.wait_for_timeout(1500); q.screenshot(path=os.environ['SHOT']+('-phone' if ph else '-desk')+'.png',full_page=True)
    b.close()
print(sum(res),'/',len(res))

