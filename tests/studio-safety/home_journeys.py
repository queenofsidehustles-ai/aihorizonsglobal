"""Home for every kind of member: one recommendation, the same words from Dramatina, honest payment text. No real services, no credits."""
from t import *
from datetime import datetime, timedelta, timezone
SH=os.environ.get('SHOTS','/tmp/')
def ago(d=0,h=0,m=0): return (datetime.now(timezone.utc)-timedelta(days=d,hours=h,minutes=m)).isoformat().replace('+00:00','Z')
class M(P):
    """pay: 'credits' (no key), 'key' (her own kie.ai key), 'down' (the wallet can't be reached)."""
    def __init__(s,b,phone,db,pay='credits',**k): s.pay=pay; super().__init__(b,phone,db,key=pay=='key',**k); s.p.wait_for_timeout(900)
    def rt(s,r):
        if '/functions/v1/studio-make' in r.request.url:
            a=json.loads(r.request.post_data or '{}').get('action')
            if a=='wallet':
                if s.pay=='down': return r.abort()
                return r.fulfill(status=200,content_type='application/json',body=json.dumps(dict(ok=True,on=True,balance=250,packs=[],history=[],own_key_ok=False) if s.pay=='credits' else dict(ok=True,on=False)))
            if a=='free_left': return r.fulfill(status=200,content_type='application/json',body=json.dumps(dict(ok=True,on=False,left=0,total=3)))
        return super().rt(r)
def pic(i,d=1,**k): return dict(dict(id=i,user_id='u1',title='Beach',category='Scene Builder',character_id='c1',picture_path='pp',video_path=None,created_at=ago(d)),**k)
def tap(i,d=1): return pic(i,d,category='Ready-made videos',title='Coffee Run',video_path='vv')
def db(**k): return dict(dict(seed(),characters=[C('c1','Ama',updated_at=ago(30))],shoot_list=[],make_jobs=[],member_goals=[],my_products=[],video_plans=[],story_series=[],story_scenes=[],story_jobs=[],viral_wholes=[]),**k)
OFF={'dc_first_v1_u1_mode':'studio'}; G=lambda g:[dict(user_id='u1',goal=g,words=None)]
AD=dict(id='vp1',user_id='u1',kind='reel',ref='talk-1',title='Talking ad · Ama',character_id='c1',video_path='u1/reels/talk-1.mp4',created_at=ago(1),updated_at=ago(1))
KIE='kie.ai'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        T='phone ' if phone else 'desktop '
        def card(x): return x.p.inner_text('#homeNext') if x.p.locator('#homeNext').is_visible() else ''
        def drama(x):
            x.p.locator('#dmFab').click(); x.p.wait_for_timeout(300); a=(x.p.inner_text('#dmHomeTip'),x.p.inner_text('#dmHomeAct')); x.p.locator('#dmPanel .dm-x').click(); x.p.wait_for_timeout(500); return a
        def same(x,name):
            tip,act=drama(x); shown=card(x) or x.p.inner_text('#firstExperience'); ok(T+name+': Dramatina says the same as the page',tip in shown and act in shown,(tip,act,shown[:300]))
        def end(x,name,shot=True):
            ok(T+name+': nothing sideways',x.ev("document.documentElement.scrollWidth-innerWidth")<=1); ok(T+name+': nothing started, no errors',not x.starts() and not x.errs,x.errs)
            if shot: x.p.evaluate("scrollTo(0,0)"); x.p.screenshot(path=SH+'home-'+T.strip()+'-'+name.replace(' ','-')+'.png',full_page=False)
            x.ctx.close()
        # ---- new members
        x=M(b,phone,db(characters=[])); g=x.p.inner_text('#firstExperience')
        ok(T+'new credits member: told about credits, never a key or kie.ai','Dream Cast credits' in g and '250' in g and KIE not in g and 'key' not in g.lower(),g)
        ok(T+'new member: one main button, no second question, no project menu',x.p.locator('#firstExperience .first-actions .btn:not(.ghost)').count()==1 and not x.p.locator('#goalAsk').is_visible() and x.p.locator('#firstExperience button',has_text='Start a new project').count()==0)
        ok(T+'new credits member: no empty setup box',not x.p.locator('#homeSetup').is_visible()); same(x,'new member'); end(x,'new member')
        x=M(b,phone,db(characters=[]),pay='key'); g=x.p.inner_text('#firstExperience'); ok(T+'own-key member: told she pays kie.ai directly','your own kie.ai key' in g and 'pay kie.ai directly' in g and 'credits' not in g,g); end(x,'own-key member',False)
        x=M(b,phone,db(characters=[]),pay='down'); g=x.p.inner_text('#firstExperience'); ok(T+'wallet unreachable: no payment claim at all',KIE not in g and 'credits' not in g.lower(),g); end(x,'wallet down',False)
        x=M(b,phone,db(shoot_list=[pic('p1')]),ls={'dc_first_v1_u1_mode':'active'}); g=x.p.inner_text('#firstExperience')
        ok(T+'one picture in the guide: a video is a choice',"can stay a picture" in g and 'Make another picture' in g and 'if you like' in g and KIE not in g,g)
        ok(T+'first finished picture: the goal question appears, optional',x.p.locator('#goalAsk').is_visible() and 'Optional' in x.p.inner_text('#goalAsk') or 'OPTIONAL' in x.p.inner_text('#goalAsk')); same(x,'one picture'); end(x,'one picture')
        x=M(b,phone,db(characters=[C('c1','Ama',status='draft',sheet_path=None,face_path=None)],make_jobs=[dict(id='j1',user_id='u1',character_id='c1',mode='try_on',status='working',created_at=ago(m=2),updated_at=ago(m=2),made_at=None,shoot_id=None,changes=None,source_path=None,result_path=None)])); g=x.p.inner_text('#firstExperience'); ok(T+'guide: her picture is being made, wait',"it's being made" in g and "See how it's going" in g,g); same(x,'guide busy'); end(x,'guide busy',False)
        # ---- picture-only creators
        x=M(b,phone,db(shoot_list=[pic('p1'),pic('p2',2)]),ls={'dc_first_v1_u1_mode':'active'}); ok(T+'two pictures, no video: the video guide steps aside',not x.p.locator('#firstExperience').is_visible() and 'Make another picture' in card(x),card(x)); same(x,'picture maker'); x.p.locator('#firstResume').click(); x.p.wait_for_timeout(700); ok(T+'picture maker: the guide still opens when she asks',x.p.locator('#firstExperience').is_visible()); x.p.reload(); x.p.wait_for_timeout(1600); ok(T+'picture maker: and stays open',x.p.locator('#firstExperience').is_visible()); end(x,'picture maker',False)
        x=M(b,phone,db(shoot_list=[pic('p1'),pic('p2',2),pic('p3',3)]),ls=OFF); ok(T+'three pictures: suggests a picture, not a video','Make your next picture' in card(x),card(x)); x.p.locator('#homeGo').click(); x.p.wait_for_timeout(500); ok(T+'three pictures: opens Make pictures',x.ev("location.hash+sbS.mode")=='#scenesscene'); end(x,'three pictures',False)
        x=M(b,phone,db(shoot_list=[pic('u%d'%i,i,category='My uploads') for i in (1,2,3)])); ok(T+'uploads only: not counted as creations, no question yet','Make a picture with Ama' in card(x) and not x.p.locator('#goalAsk').is_visible() and not x.p.locator('#homeFocus').is_visible(),card(x)); end(x,'uploads only',False)
        # ---- product creators
        prod=dict(id='p1',user_id='u1',title='Perfume',image_path='ph',created_at=ago(h=2))
        x=M(b,phone,db(shoot_list=[tap('v1',3)],my_products=[prod],member_goals=G('brands')),ls=OFF); ok(T+'new product: show it off','Show off Perfume' in card(x),card(x)); same(x,'new product'); x.p.locator('#homeGo').click(); x.p.wait_for_timeout(900); ok(T+'new product: opens with that product picked',x.ev("location.hash+'|'+sbS.mode+'|'+ugc.pid")=='#scenes|ugc|p1'); end(x,'new product')
        x=M(b,phone,db(shoot_list=[tap('v1',3)],my_products=[prod],member_goals=G('brands')),ls=OFF); end(x,'product card')
        x=M(b,phone,db(shoot_list=[pic('p1')],member_goals=G('brands')),ls=OFF); ok(T+'goal is brands, no product yet: add one','Add something to promote' in card(x),card(x)); end(x,'brands goal',False)
        # ---- finished talking ads and podcasts
        x=M(b,phone,db(video_plans=[AD])); ok(T+'only a finished talking ad: counts as finished work',not x.p.locator('#firstExperience').is_visible() and x.ev("homeRec.made")==1 and x.p.locator('#goalAsk').is_visible(),card(x)); end(x,'talking ad only',False)
        x=M(b,phone,db(video_plans=[AD]),ls={'dc_first_v1_u1_mode':'active'}); ok(T+'talking ad: the guide sees her finished video','Step 4 of 4' in x.p.inner_text('#firstExperience')); end(x,'talking ad guide',False)
        draft=lambda at:json.dumps(dict(mode='ugc',id='p1',star='c1',label='Perfume',**({'at':at} if at else {}))); ms=lambda d=0,h=0:int((datetime.now(timezone.utc)-timedelta(days=d,hours=h)).timestamp()*1000)
        x=M(b,phone,db(my_products=[prod],shoot_list=[tap('v1',3)]),ls={**OFF,'dc_last_plan_v1_u1':draft(ms(h=1))}); ok(T+'product draft: continue it','Product video · Perfume' in card(x) and 'Continue product video' in card(x),card(x)); same(x,'product draft')
        # finish it for real: the draft state clears only when the record is there
        x.p.locator('#homeGo').click(); x.p.wait_for_timeout(1200); r=x.ev("(async()=>{ const k=projectSlot(), had=!!localStorage.getItem(k); const no=await clipSaved('nope'); projectDone('ugc',ugc); saveProductDraft(); const gone=!localStorage.getItem(k), kept=!!readDraft('p1'), done=ugc.done; ugc.done=false; saveProductDraft(); const back=!!lastProject()&&!!lastProject().at; return {had,no,gone,kept,done,back} })()")
        ok(T+'finished: draft stops being offered, its plan is kept, a new change brings it back',r==dict(had=True,no=False,gone=True,kept=True,done=True,back=True),r); end(x,'product draft',False)
        # finished is decided by the project's own picture, through the page's real save and draft records
        HA,HB='aaaaaaaa-1111-4111-8111-111111111111','bbbbbbbb-2222-4222-8222-222222222222'
        mine={**OFF,'dc_last_plan_v1_u1':draft(ms(h=1)),json.dumps(['product-video-v1','u1','c1','p1'],separators=(',',':')):json.dumps(dict(pid='p1',pname='Perfume',photo='ph',plan=dict(talk='pieces'),hero=dict(shoot_id=HA)))}
        heroes=[pic(HA,0,title='Talking ad · hero picture',category='UGC Brief',video_path='vv',created_at=ago(m=50)),pic(HB,0,title='Talking ad · hero picture',category='UGC Brief',video_path='vv',created_at=ago(m=30))]
        x=M(b,phone,db(my_products=[prod],shoot_list=heroes),ls=mine)
        save="async h=>{ await reelSave({url:'data:video/mp4;base64,AAAA',ext:'mp4'},'Talking ad · Ama','talk','c1',h); location.hash='#cast'; await new Promise(r=>setTimeout(r,300)); location.hash='#home'; await new Promise(r=>setTimeout(r,900)); return homeRec.made }"
        n=x.p.evaluate(save,HB); ok(T+'another product video finished, same character: the draft is still offered','Continue product video' in card(x),card(x)); ok(T+'saved with its own picture id',x.ev("DB.video_plans[0].ref").endswith(HB))
        n=x.p.evaluate(save,HA); ok(T+'its own video finished: no longer offered','Continue product video' not in card(x),card(x)); ok(T+'two ads minutes apart count as two',n==2,n); end(x,'project ids',False)
        stale=dict(id='jl',user_id='u1',character_id='c1',mode='outfit',status='working',created_at=ago(h=3),updated_at=ago(h=3),made_at=None,shoot_id=None,changes=None,source_path=None,result_path=None)
        look=lambda at:{**OFF,'dc_last_u1':json.dumps(dict(c='c1',n='Ama',m='coffee-run',t='Coffee Run',at=at)),'dc_ready_u1_c1_coffee-run':json.dumps(dict(looks=[dict(job='jl')]))}
        x=M(b,phone,db(make_jobs=[stale]),ls=look(ms())); ok(T+'Tap & Go look stuck for 3 hours, opened just now: not called being made',"it's being made" not in card(x).lower() and 'Coffee Run' in card(x),card(x)); end(x,'stale look',False)
        x=M(b,phone,db(make_jobs=[dict(stale,created_at=ago(m=2),updated_at=ago(m=2))]),ls=look(ms())); ok(T+'Tap & Go look started 2 minutes ago: being made',"It's being made" in card(x),card(x)); end(x,'live look',False)
        x=M(b,phone,db(shoot_list=[tap('v1',3)]),ls={**OFF,'dc_last_plan_v1_u1':draft(None)}); ok(T+'old draft with no date: not pushed','Continue' not in card(x),card(x)); end(x,'undated draft',False)
        # ---- returning members
        half=lambda d:C('c2','Bead Test',status='draft',sheet_path=None,face_path='f',updated_at=ago(d),created_at=ago(d))
        x=M(b,phone,db(characters=[C('c1','Ama',updated_at=ago(30)),half(6)],shoot_list=[tap('v1',3),tap('v2',4)]),ls=OFF); ok(T+'returning: an abandoned test character is not pushed','Bead Test' not in card(x),card(x))
        ok(T+'returning: three main choices, each says what it does',x.p.locator('#homeMain .door').count()==3 and all(len(t)>20 for t in x.p.locator('#homeMain .door>span').all_inner_texts()) and x.p.locator('#homeMain .door>span').first.is_visible())
        x.p.locator('#homeMore>summary').click(); ok(T+'returning: every other area is one tap away',x.ev("[...document.querySelectorAll('#homeMore .door')].map(a=>a.getAttribute('href')||Object.keys(a.dataset)[0])")==['#builder','#ready/style','#creations','createPodcast','#story','#myproducts','#products','#dckit']); same(x,'returning'); end(x,'returning')
        x=M(b,phone,db(characters=[C('c1','Ama',updated_at=ago(30)),half(1)],shoot_list=[tap('v1',3)],story_series=[dict(id='s9',user_id='u1',title='Accra Nights',status='written',choices={},cast_list=[],episodes=[dict(n=1),dict(n=2)],updated_at=ago(2))]),ls=OFF)
        ok(T+'recent unfinished character: continue','Bead Test' in card(x),card(x)); x.p.locator('#homeNext .hn-hide').click(); x.p.wait_for_timeout(700)
        ok(T+'dismissed: the next project shows, nothing is deleted','Accra Nights' in card(x) and x.ev("DB.characters.some(c=>c.name==='Bead Test')"),card(x)); same(x,'dismissed')
        x.p.locator('#toast button',has_text='Undo').click(); x.p.wait_for_timeout(700); ok(T+'undo brings it back','Bead Test' in card(x)); x.p.locator('#homeNext .hn-hide').click(); x.p.wait_for_timeout(500); x.p.reload(); x.p.wait_for_timeout(1700); ok(T+'still dismissed after a refresh','Accra Nights' in card(x),card(x))
        x.ev("DB.characters.find(c=>c.name==='Bead Test').updated_at=new Date().toISOString();location.hash='#cast'"); x.p.wait_for_timeout(500); x.ev("location.hash='#home'"); x.p.wait_for_timeout(900); ok(T+'worked on again: it comes back','Bead Test' in card(x),card(x)); end(x,'dismissed',False)
        job=lambda s,m:dict(id='j9',user_id='u1',character_id='c1',mode='scene',status=s,created_at=ago(m=m),updated_at=ago(m=m),made_at=None,shoot_id=None,changes=None,source_path=None,result_path=None)
        for s,m,want in (('working',3,True),('working',180,False),('failed',3,False),('done',3,False)):
            x=M(b,phone,db(make_jobs=[job(s,m)],shoot_list=[tap('v1',3)]),ls=OFF); ok(T+f'job {s}, {m} minutes old: '+('shown first' if want else 'ignored'),("See how it's going" in card(x))==want,card(x)); end(x,f'job {s} {m}',False)
        # ---- the goal question and Change my focus
        x=M(b,phone,db(shoot_list=[pic('p1')]),ls=OFF); q=x.p.locator('#goalAsk'); q.locator('[data-goal=brands]').click(); x.p.wait_for_timeout(500); q.locator('button',has_text='No thanks').click(); x.p.wait_for_timeout(800)
        ok(T+'answer changes the suggestion','Add something to promote' in card(x) and 'Your focus: Brands' in x.p.inner_text('#homeFocus'),card(x)); x.p.locator('#goalChange').click(); x.p.wait_for_timeout(200); q.locator('[data-goal=page]').click(); x.p.wait_for_timeout(500); q.locator('button',has_text='No thanks').click(); x.p.wait_for_timeout(700)
        ok(T+'Change my focus: one answer, updated',x.ev("DB.member_goals.length===1&&DB.member_goals[0].goal==='page'") and 'My own page' in x.p.inner_text('#homeFocus') and 'Add something' not in card(x),card(x)); end(x,'focus')
        x=M(b,phone,db(shoot_list=[pic('p1')]),ls=OFF); x.p.locator('#goalAsk .hn-hide').click(); x.p.wait_for_timeout(500); x.p.reload(); x.p.wait_for_timeout(1500); ok(T+'Not now: not asked again, still offered quietly',not x.p.locator('#goalAsk').is_visible() and 'Choose my focus' in x.p.inner_text('#homeFocus')); end(x,'not now',False)
        # ---- data that can't be loaded
        for f in (['shoot_list'],['characters'],['shoot_list','characters','video_plans','make_jobs','my_products','story_series','story_scenes','story_jobs','viral_wholes','member_goals']):
            x=M(b,phone,db(shoot_list=[tap('v1',3)]),fail=f,ls=OFF); tip,_=drama(x); ok(T+f'{len(f)} list(s) down ({f[0]}): normal Home, no guess',card(x)=='' and x.p.locator('#homeMain').is_visible() and "couldn't check your saved work" in tip,(card(x),tip)); end(x,'down '+str(len(f))+f[0],False)
        x=M(b,phone,db(shoot_list=[tap('v1',3)]),fail=['member_goals','my_products','story_series','video_plans'],ls=OFF); ok(T+'small lists down: still one suggestion, no question','Tap & Go' in card(x) and not x.p.locator('#goalAsk').is_visible(),card(x)); end(x,'small lists down',False)
        # ---- layout
        x=M(b,phone,db(shoot_list=[tap('v1',3)],member_goals=G('page')),ls={**OFF}); x.p.wait_for_timeout(1500)
        ok(T+'no tip bubble repeating the card',not x.p.locator('#dmHint').is_visible() and 'Dramatina suggests'.lower() in card(x).lower())
        ok(T+'Dream Cast wording in the side box','Your team' not in x.p.inner_text('.side') and 'see the cost' in x.p.inner_text('.side'))
        for w in ((320,375,390,430,768) if phone else (1100,1280,1440,1920)):
            x.p.set_viewport_size(dict(width=w,height=844 if phone else 800)); x.p.wait_for_timeout(500); x.ev("scrollTo(0,0)")
            if not phone:
                hit="(()=>{const R=e=>e.getBoundingClientRect(),v=e=>e&&e.getClientRects().length,L=['#dmFab','#dmHint'].map(q=>document.querySelector(q)).filter(v),S=[...document.querySelectorAll('.side .panel,#homeDc .door,#homeNext')].filter(v);return L.some(a=>S.some(b=>{a=a.getBoundingClientRect?a:a;const p=R(a),q=R(b);return p.left<q.right-1&&p.right>q.left+1&&p.top<q.bottom-1&&p.bottom>q.top+1}))})()"
                top=x.ev(hit); x.ev("scrollTo(0,9999)"); x.p.wait_for_timeout(200); ok(T+f'{w}: Dramatina covers nothing, top or scrolled',not top and not x.ev(hit)); x.ev("scrollTo(0,0)")
            ok(T+f'{w}: header controls all inside the bar',x.ev("(()=>{const t=document.querySelector('.top').getBoundingClientRect();return [...document.querySelectorAll('.top button,.top .hi')].filter(e=>e.getClientRects().length).every(e=>{const r=e.getBoundingClientRect();return r.left>=t.left-1&&r.right<=t.right+1})})()") and x.p.locator('#signOut').is_visible() and x.ev("document.documentElement.scrollWidth-innerWidth")<=1)
            if phone and 375<=w<700: ok(T+f'{w}: header is two rows, not three',x.ev("Math.round(document.querySelector('#signOut').getBoundingClientRect().top-document.querySelector('#walChip').getBoundingClientRect().top)")<12)
        if not phone:
            x.p.set_viewport_size(dict(width=1280,height=800)); x.ev("location.hash='#scenes'"); x.p.wait_for_timeout(700); ok(T+'other pages keep her where she was',x.ev("$('dmLane').parentElement.id")=='main'); x.ev("location.hash='#home'"); x.p.wait_for_timeout(500); ok(T+'and back under the profile on Home',x.ev("$('dmLane').parentElement.className")=='side')
        end(x,'layout')
    b.close()
print(sum(res),'of',len(res))
