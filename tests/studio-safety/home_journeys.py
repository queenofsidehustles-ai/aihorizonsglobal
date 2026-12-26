"""Home for every kind of member: one recommendation, the same words from Dramatina, honest payment text. No real services, no credits."""
from t import *
from datetime import datetime, timedelta, timezone
SH=os.environ.get('SHOTS','/tmp/')
def ago(d=0,h=0,m=0): return (datetime.now(timezone.utc)-timedelta(days=d,hours=h,minutes=m)).isoformat().replace('+00:00','Z')
# The real server always sends its price list with the balance; a paid button refuses to start without it.
PRICES=dict(budget=3,gpt=12,pro=14,veo=23,ready=93,ready_markup=1.5,picture_markup=1.5,video_markup=1.5,per_second={str(n):round(n*8.2*.75+.5) for n in range(4,16)},character=dict(budget=10,gpt=20,pro=35),char_redos=1)
class M(P):
    """pay: 'credits' (no key), 'key' (her own kie.ai key), 'down' (the wallet can't be reached)."""
    def __init__(s,b,phone,db,pay='credits',**k): s.pay=pay; super().__init__(b,phone,db,key=pay=='key',**k); s.p.wait_for_timeout(900)
    def rt(s,r):
        if '/functions/v1/studio-make' in r.request.url:
            a=json.loads(r.request.post_data or '{}').get('action')
            if a=='wallet':
                if s.pay=='down': return r.abort()
                return r.fulfill(status=200,content_type='application/json',body=json.dumps(dict(ok=True,on=True,balance=250,packs=[],history=[],own_key_ok=False,prices=PRICES) if s.pay=='credits' else dict(ok=True,on=False)))
            if a=='free_left': return r.fulfill(status=200,content_type='application/json',body=json.dumps(dict(ok=True,on=False,left=0,total=3)))
        return super().rt(r)
def pic(i,d=1,**k): return dict(dict(id=i,user_id='u1',title='Beach',category='Scene Builder',character_id='c1',picture_path='pp',video_path=None,created_at=ago(d)),**k)
def tap(i,d=1): return pic(i,d,category='Ready-made videos',title='Coffee Run',video_path='vv')
def db(**k): return dict(dict(seed(),characters=[C('c1','Ama',updated_at=ago(30))],shoot_list=[],make_jobs=[],member_goals=[],my_products=[],video_plans=[],story_series=[],story_scenes=[],story_jobs=[],viral_wholes=[]),**k)
OFF={'dc_first_v1_u1_mode':'studio'}; ASK={'dc_first_v1_u1_mode':'active','dc_first_v1_u1_chosen':'1'}; NEW={'dc_first_v1_u1_intro':''}; G=lambda g:[dict(user_id='u1',goal=g,words=None)]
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
            tip,act=drama(x); shown=card(x) or x.p.inner_text('#homeArrive'); ok(T+name+': Dramatina says the same as the page',(tip in shown or 'star' in tip and 'star' in shown) and act.replace(' →','') in shown,(tip,act,shown[:300]))
        def end(x,name,shot=True):
            ok(T+name+': nothing sideways',x.ev("document.documentElement.scrollWidth-innerWidth")<=1); ok(T+name+': nothing started, no errors',not x.starts() and not x.errs,x.errs)
            if shot: x.p.evaluate("scrollTo(0,0)"); x.p.screenshot(path=SH+'home-'+T.strip()+'-'+name.replace(' ','-')+'.png',full_page=False)
            x.ctx.close()
        # ---- new members
        x=M(b,phone,db(characters=[]),ls=NEW); a=x.p.locator('#homeArrive'); g=a.inner_text()
        ok(T+'first visit: one main button, avatar first, bring-in second',a.is_visible() and a.locator('.hm-gold').count()==1 and a.locator('.hm-gold').inner_text()=='Create my avatar' and a.locator('.hm-line').inner_text()=='Bring in an avatar I have' and not x.p.locator('#homeNext').is_visible(),g)
        ok(T+'first visit: the main button is on the first screen',x.ev("document.querySelector('#arriveMake').getBoundingClientRect().bottom")<(700 if phone else 800))
        ok(T+'first visit: one heading, says where she is',x.ev("[...document.querySelectorAll('[data-pane=home] h1')].filter(e=>e.getClientRects().length).map(e=>e.textContent).join('|')").startswith('Welcome to your studio'))
        ok(T+'first visit: no video opens by itself, nothing says key or kie.ai',x.p.locator('#firstVid').count()==0 and KIE not in g and 'key' not in g.lower(),g)
        ok(T+'first visit: Ann and a man, both loaded and described',x.ev("[...document.querySelectorAll('.hm-cast img')].map(i=>[i.naturalWidth>0,!!i.alt].join()).join('|')")=='true,true|true,true' and x.p.locator('.hm-cast img[src$="hero-man.jpg"]').is_visible() and x.p.locator('.hm-cast img[src$="hero-ann.jpg"]').is_visible())
        ok(T+'first visit: the portraits never run behind the words',x.ev("(()=>{const h=$('homeHi').getBoundingClientRect();return [...document.querySelectorAll('.hm-cast img')].every(i=>{const r=i.getBoundingClientRect();return r.bottom<=h.top+1||r.left>=h.right-1})})()"))
        q=x.p.locator('#goalAsk'); ok(T+'first visit: the focus question is there, optional, four answers and Skip',q.is_visible() and 'Optional' in q.inner_text() and q.locator('[data-goal]').count()==4 and q.locator('button',has_text='Skip').is_visible())
        ok(T+'first visit: the other tools are open to her',x.p.locator('#homeMain .door:visible').count()==3 and x.p.locator('#homeMore').is_visible()); same(x,'first visit'); end(x,'first visit')
        x=M(b,phone,db(characters=[]),ls=NEW); x.p.locator('#arriveMake').click(); x.p.wait_for_timeout(700); ok(T+'first visit: Create my avatar opens the builder, with no guide pushed on her',x.ev("curPane")=='builder' and not x.p.locator('#firstBar').is_visible()); x.ev("location.hash='#home'"); x.p.wait_for_timeout(900); ok(T+'first visit: still the welcome when she comes straight back',x.p.locator('#homeArrive').is_visible())
        x.p.locator('#arriveBring').click(); x.p.wait_for_timeout(900); ok(T+'first visit: Bring in opens the import box',x.ev("curPane==='builder' && $('cbBring').open")); end(x,'first visit doors',False)
        x=M(b,phone,db(characters=[]),ls=NEW); x.p.locator('#goalAsk button',has_text='Skip').click(); x.p.wait_for_timeout(700); ok(T+'Skip: the question goes, the welcome stays',not x.p.locator('#goalAsk').is_visible() and x.p.locator('#homeArrive').is_visible() and x.ev("DB.member_goals.length")==0); x.p.reload(); x.p.wait_for_timeout(1700); ok(T+'Skip: still gone after a refresh',x.p.locator('#homeArrive').is_visible() and not x.p.locator('#goalAsk').is_visible()); end(x,'skip',False)
        x=M(b,phone,db(characters=[]),ls=NEW); x.p.locator('#goalAsk [data-goal=business]').click(); x.p.wait_for_timeout(900); a1=not x.p.locator('#goalAsk').is_visible() and x.p.locator('#homeArrive').is_visible() and x.ev("DB.member_goals.length===1&&DB.member_goals[0].goal==='business'") and 'Saved' in x.p.inner_text('#toast'); x.p.reload(); x.p.wait_for_timeout(1700); ok(T+'answered: saved, the question goes at once and stays gone',a1 and not x.p.locator('#goalAsk').is_visible(),a1); x.p.locator('#profBtn').click(); x.p.wait_for_timeout(300); ok(T+'answered: it is in Profile','A business' in x.p.inner_text('#homeFocus')); end(x,'answered',False)
        x=M(b,phone,db(characters=[])); ok(T+'second visit, no avatar: one suggestion, no question','Good to see you again' in card(x) and 'Start with your avatar' in card(x) and 'Bring in an avatar I have' in card(x) and not x.p.locator('#homeArrive').is_visible() and not x.p.locator('#goalAsk').is_visible(),card(x)); same(x,'no avatar'); end(x,'no avatar')
        x=M(b,phone,db()); ok(T+'avatar ready: a picture first, Tap & Go second','Ama is ready' in card(x) and 'Make a picture with Ama' in card(x) and 'Pick a Tap & Go video' in card(x),card(x)); same(x,'avatar ready'); end(x,'avatar ready')
        x=M(b,phone,db(characters=[]),pay='down',ls=NEW); g=x.p.inner_text('#homeArrive'); ok(T+'wallet unreachable: no payment claim',KIE not in g and 'credits' not in g.lower(),g); end(x,'wallet down',False)
        # the first picture, and "Make this one move"
        x=M(b,phone,db(shoot_list=[pic('p1')])); ok(T+'first picture: shown as finished, a video is a choice','Your first picture is ready' in card(x) and 'Make another picture' in card(x) and 'Make this one move' in card(x) and not x.p.locator('#goalAsk').is_visible(),card(x)); same(x,'first picture'); end(x,'first picture')
        x=M(b,phone,db(shoot_list=[pic('new',1),pic('old',2),pic('older',30,video_path='v')])); x.calls.clear(); x.p.locator('#homeAlt').click(); x.p.wait_for_timeout(1900)
        ok(T+'Make this one move: that exact picture opens, with its video choices',x.ev("location.hash==='#cast/c1' && !!document.querySelector('#cf-new details.mv[open]') && !document.querySelector('#cf-old details.mv[open]')"))
        ok(T+'Make this one move: nothing is started or charged',not x.starts() and not [1 for f,bb in x.calls if bb.get('action') in ('start','film','buy')],x.calls); end(x,'move this one',False)
        for cat,extra in (('Saved from ChatGPT',{}),('My uploads',{})):
            solo=[pic('solo',1,character_id=None,category=cat,title='Mine'),pic('other',2,character_id=None,category=cat,title='Other')]
            x=M(b,phone,db(shoot_list=solo)); x.calls.clear(); x.ev("homeGo({go:'move',id:'solo',who:null},null)"); x.p.wait_for_timeout(2200); ok(T+f'Make this one move, no avatar ({cat}): that exact picture, its video choices open',x.ev("location.hash==='#creations' && !!document.querySelector('#mc-solo details.mv[open] details.mv-quick[open]') && !document.querySelector('#mc-other details.mv[open]') && $('mc-solo').getBoundingClientRect().top<innerHeight"),x.ev("location.hash+($('mc-solo')||{}).innerHTML"))
            ok(T+f'no avatar ({cat}): nothing started',not x.starts()); end(x,'move '+cat,False)
        x=M(b,phone,db(shoot_list=[pic('solo',1,character_id=None,category='Saved from ChatGPT')])); ok(T+'a saved ChatGPT picture with no avatar gets the offer','Make this one move' in card(x),card(x)); x.p.locator('#homeAlt').click(); x.p.wait_for_timeout(2000); x.calls.clear(); x.p.locator('#mc-solo .mv-quick button:visible').first.click(); x.p.wait_for_timeout(700); ok(T+'choosing a clip still asks before paying',not x.starts() and x.p.locator('.pay-ov').is_visible()); end(x,'no avatar pay',False)
        # the four steps, only when she asks
        x=M(b,phone,db(shoot_list=[pic('p1')]),ls=ASK); g=x.p.inner_text('#firstExperience'); ok(T+'the guide she asked for: a video is a choice',"can stay a picture" in g and 'Make another picture' in g and 'if you like' in g and KIE not in g,g); end(x,'guide picture',False)
        x=M(b,phone,db(characters=[]),ls=NEW); x.p.locator('#homeArrive [data-guide]').click(); x.p.wait_for_timeout(900); gd=x.p.locator('#firstExperience'); s1=gd.is_visible() and 'Step 1 of 4' in gd.inner_text()
        x.p.reload(); x.p.wait_for_timeout(1700); s2=gd.is_visible() and 'Step 1 of 4' in gd.inner_text(); x.ev("location.hash='#builder'"); x.p.wait_for_timeout(900); bar=x.p.locator('#firstBar'); s3=bar.is_visible() and 'Step 1 of 4' in bar.inner_text(); x.p.reload(); x.p.wait_for_timeout(1700); s4=x.ev("curPane")=='builder' and bar.is_visible() and 'Step 1 of 4' in bar.inner_text()
        x.ev("(()=>{DB.characters.push({id:'n1',user_id:'u1',name:'Zara',lock:'A woman.',status:'kept',sheet_path:'s',face_path:'f',created_at:'2026-12-17',updated_at:'2026-12-17T00:00:00Z'});keepDB();location.hash='#community'})()"); x.p.wait_for_timeout(600); x.ev("location.hash='#home'"); x.p.wait_for_timeout(1200); s5=gd.is_visible() and 'Step 2 of 4' in gd.inner_text(); x.p.reload(); x.p.wait_for_timeout(1700); s6=gd.is_visible() and 'Step 2 of 4' in gd.inner_text()
        ok(T+'the guide she chose: stays through refresh, another page, and moves on with her work',all((s1,s2,s3,s4,s5,s6)),(s1,s2,s3,s4,s5,s6)); gd.locator('button',has_text='Explore the studio').click(); x.p.wait_for_timeout(900); x.p.reload(); x.p.wait_for_timeout(1700); ok(T+'left the guide: it stays closed after a refresh',not gd.is_visible() and 'Zara is ready' in card(x),card(x)); end(x,'guide resume',False)
        x=M(b,phone,db(),ls={'dc_first_v1_u1_mode':'active'}); ok(T+'an old guide she never asked for no longer takes over',not x.p.locator('#firstExperience').is_visible() and 'Ama is ready' in card(x)); end(x,'old guide',False)
        x=M(b,phone,db(characters=[C('c1','Ama',status='draft',sheet_path=None,face_path=None)],make_jobs=[dict(id='j1',user_id='u1',character_id='c1',mode='try_on',status='working',created_at=ago(m=2),updated_at=ago(m=2),made_at=None,shoot_id=None,changes=None,source_path=None,result_path=None)])); ok(T+'her picture is being made, wait',"It's being made" in card(x) and "See how it's going" in card(x),card(x)); same(x,'busy'); end(x,'busy',False)
        # ---- picture-only creators
        x=M(b,phone,db(shoot_list=[pic('p1'),pic('p2',2),pic('p3',3)]),ls=OFF); ok(T+'three pictures: suggests a picture, not a video','Make your next picture' in card(x),card(x)); x.p.locator('#homeGo').click(); x.p.wait_for_timeout(500); ok(T+'three pictures: opens Make pictures',x.ev("location.hash+sbS.mode")=='#scenesscene'); end(x,'three pictures',False)
        x=M(b,phone,db(shoot_list=[pic('u%d'%i,i,category='My uploads') for i in (1,2,3)])); ok(T+'uploads only: not counted as creations, no question yet','Make a picture with Ama' in card(x) and not x.p.locator('#goalAsk').is_visible(),card(x)); end(x,'uploads only',False)
        # ---- product creators
        prod=dict(id='p1',user_id='u1',title='Perfume',image_path='ph',created_at=ago(h=2))
        x=M(b,phone,db(shoot_list=[tap('v1',3)],my_products=[prod],member_goals=G('brands')),ls=OFF); ok(T+'new product: show it off','Show off Perfume' in card(x),card(x)); same(x,'new product'); x.p.locator('#homeGo').click(); x.p.wait_for_timeout(900); ok(T+'new product: opens with that product picked',x.ev("location.hash+'|'+sbS.mode+'|'+ugc.pid")=='#scenes|ugc|p1'); end(x,'new product')
        x=M(b,phone,db(shoot_list=[tap('v1',3)],my_products=[prod],member_goals=G('brands')),ls=OFF); end(x,'product card')
        x=M(b,phone,db(shoot_list=[pic('p1')],member_goals=G('brands')),ls=OFF); ok(T+'goal is brands, no product yet: add one','Add something to promote' in card(x),card(x)); end(x,'brands goal',False)
        # ---- finished talking ads and podcasts
        x=M(b,phone,db(video_plans=[AD])); ok(T+'only a finished talking ad: counts as finished work',x.ev("homeRec.made")==1 and 'Welcome back' in card(x),card(x)); end(x,'talking ad only',False)
        x=M(b,phone,db(video_plans=[AD]),ls=ASK); ok(T+'talking ad: the guide sees her finished video','Step 4 of 4' in x.p.inner_text('#firstExperience')); end(x,'talking ad guide',False)
        draft=lambda at:json.dumps(dict(mode='ugc',id='p1',star='c1',label='Perfume',**({'at':at} if at else {}))); ms=lambda d=0,h=0:int((datetime.now(timezone.utc)-timedelta(days=d,hours=h)).timestamp()*1000)
        x=M(b,phone,db(my_products=[prod],shoot_list=[tap('v1',3)]),ls={**OFF,'dc_last_plan_v1_u1':draft(ms(h=1))}); ok(T+'product draft: continue it','Continue your Perfume video' in card(x) and 'Continue my video' in card(x),card(x)); same(x,'product draft')
        # finish it for real: the draft state clears only when the record is there
        x.p.locator('#homeGo').click(); x.p.wait_for_timeout(1200); r=x.ev("(async()=>{ const k=projectSlot(), had=!!localStorage.getItem(k); const no=await clipSaved('nope'); projectDone('ugc',ugc); saveProductDraft(); const gone=!localStorage.getItem(k), kept=!!readDraft('p1'), done=ugc.done; ugc.done=false; saveProductDraft(); const back=!!lastProject()&&!!lastProject().at; return {had,no,gone,kept,done,back} })()")
        ok(T+'finished: draft stops being offered, its plan is kept, a new change brings it back',r==dict(had=True,no=False,gone=True,kept=True,done=True,back=True),r); end(x,'product draft',False)
        # finished is decided by the project's own picture, through the page's real save and draft records
        HA,HB='aaaaaaaa-1111-4111-8111-111111111111','bbbbbbbb-2222-4222-8222-222222222222'
        mine={**OFF,'dc_last_plan_v1_u1':draft(ms(h=1)),json.dumps(['product-video-v1','u1','c1','p1'],separators=(',',':')):json.dumps(dict(pid='p1',pname='Perfume',photo='ph',plan=dict(talk='pieces'),hero=dict(shoot_id=HA)))}
        heroes=[pic(HA,0,title='Talking ad · hero picture',category='UGC Brief',video_path='vv',created_at=ago(m=50)),pic(HB,0,title='Talking ad · hero picture',category='UGC Brief',video_path='vv',created_at=ago(m=30))]
        x=M(b,phone,db(my_products=[prod],shoot_list=heroes),ls=mine)
        save="async h=>{ await reelSave({url:'data:video/mp4;base64,AAAA',ext:'mp4'},'Talking ad · Ama','talk','c1',h); location.hash='#cast'; await new Promise(r=>setTimeout(r,300)); location.hash='#home'; await new Promise(r=>setTimeout(r,900)); return homeRec.made }"
        n=x.p.evaluate(save,HB); ok(T+'another product video finished, same character: the draft is still offered','Continue my video' in card(x),card(x)); ok(T+'saved with its own picture id',x.ev("DB.video_plans[0].ref").endswith(HB))
        n=x.p.evaluate(save,HA); ok(T+'its own video finished: no longer offered','Continue my video' not in card(x),card(x)); ok(T+'two ads minutes apart count as two',n==2,n); end(x,'project ids',False)
        podslot=lambda begun:{**OFF,'dc_last_plan_v1_u1':json.dumps(dict(mode='podcast',star='c1',label='Podcast · Ama',at=ms(),picture=dict(shoot_id=HA),draft=dict(topic='New topic',begun=begun,plan=dict(takes=[1,2]))))}
        old=dict(AD,id='vo',ref='podcast-1-'+HA,title='Podcast reel · Ama',created_at=ago(2),updated_at=ago(2))
        x=M(b,phone,db(shoot_list=[pic(HA,3,category='Podcast reel',video_path='vv')],video_plans=[old]),ls=podslot(ms(h=1))); ok(T+'new podcast from a picture already filmed: still offered','Continue your podcast with Ama' in card(x),card(x)); x.p.evaluate("async h=>{ await reelSave({url:'data:video/mp4;base64,AAAA',ext:'mp4'},'Podcast reel · Ama','podcast','c1',h); location.hash='#cast'; await new Promise(r=>setTimeout(r,300)); location.hash='#home'; await new Promise(r=>setTimeout(r,900)) }",HA); ok(T+'and its own video finishes it','Continue your podcast' not in card(x),card(x)); end(x,'podcast again',False)
        stale=dict(id='jl',user_id='u1',character_id='c1',mode='outfit',status='working',created_at=ago(h=3),updated_at=ago(h=3),made_at=None,shoot_id=None,changes=None,source_path=None,result_path=None)
        look=lambda at:{**OFF,'dc_last_u1':json.dumps(dict(c='c1',n='Ama',m='coffee-run',t='Coffee Run',at=at)),'dc_ready_u1_c1_coffee-run':json.dumps(dict(looks=[dict(job='jl')]))}
        x=M(b,phone,db(make_jobs=[stale]),ls=look(ms())); ok(T+'Tap & Go look stuck for 3 hours, opened just now: not called being made',"it's being made" not in card(x).lower() and 'Coffee Run' in card(x),card(x)); end(x,'stale look',False)
        x=M(b,phone,db(make_jobs=[dict(stale,created_at=ago(m=2),updated_at=ago(m=2))]),ls=look(ms())); ok(T+'Tap & Go look started 2 minutes ago: being made',"It's being made" in card(x),card(x)); end(x,'live look',False)
        x=M(b,phone,db(shoot_list=[tap('v1',3)]),ls={**OFF,'dc_last_plan_v1_u1':draft(None)}); ok(T+'old draft with no date: not pushed','Continue' not in card(x),card(x)); end(x,'undated draft',False)
        # ---- returning members
        half=lambda d:C('c2','Bead Test',status='draft',sheet_path=None,face_path='f',updated_at=ago(d),created_at=ago(d))
        x=M(b,phone,db(characters=[C('c1','Ama',updated_at=ago(30)),half(6)],shoot_list=[tap('v1',3),tap('v2',4)]),ls=OFF); ok(T+'returning: an abandoned test character is not pushed','Bead Test' not in card(x),card(x))
        ok(T+'returning: four main choices, each says what it does',[t for t in x.p.locator('#homeMain .door b').all_inner_texts()]==['Create an Avatar','Tap & Go','Product Video','Create Content'] and all(len(t)>20 for t in x.p.locator('#homeMain .door>span').all_inner_texts()) and x.p.locator('#homeMain .door>span').first.is_visible())
        x.p.locator('#homeMore>summary').click(); ok(T+'returning: every other area is one tap away',x.ev("[...document.querySelectorAll('#homeMore .door')].map(a=>a.getAttribute('href')||Object.keys(a.dataset)[0])")==['#ready/style','#creations','createPodcast','#story','#myproducts','#products','#dckit','setview']); same(x,'returning'); end(x,'returning')
        x=M(b,phone,db(characters=[C('c1','Ama',updated_at=ago(30)),half(1)],shoot_list=[tap('v1',3)],story_series=[dict(id='s9',user_id='u1',title='Accra Nights',status='written',choices={},cast_list=[],episodes=[dict(n=1),dict(n=2)],updated_at=ago(2))]),ls=OFF)
        ok(T+'recent unfinished character: continue','Bead Test' in card(x),card(x)); x.p.locator('#homeNext .hn-hide').click(); x.p.wait_for_timeout(700)
        ok(T+'dismissed: the next project shows, nothing is deleted','Accra Nights' in card(x) and x.ev("DB.characters.some(c=>c.name==='Bead Test')"),card(x)); same(x,'dismissed')
        x.p.locator('#toast button',has_text='Undo').click(); x.p.wait_for_timeout(700); ok(T+'undo brings it back','Bead Test' in card(x)); x.p.locator('#homeNext .hn-hide').click(); x.p.wait_for_timeout(500); x.p.reload(); x.p.wait_for_timeout(1700); ok(T+'still dismissed after a refresh','Accra Nights' in card(x),card(x))
        x.ev("DB.characters.find(c=>c.name==='Bead Test').updated_at=new Date().toISOString();location.hash='#cast'"); x.p.wait_for_timeout(500); x.ev("location.hash='#home'"); x.p.wait_for_timeout(900); ok(T+'worked on again: it comes back','Bead Test' in card(x),card(x)); end(x,'dismissed',False)
        job=lambda s,m:dict(id='j9',user_id='u1',character_id='c1',mode='scene',status=s,created_at=ago(m=m),updated_at=ago(m=m),made_at=None,shoot_id=None,changes=None,source_path=None,result_path=None)
        for s,m,want in (('working',3,True),('working',180,False),('failed',3,False),('done',3,False)):
            x=M(b,phone,db(make_jobs=[job(s,m)],shoot_list=[tap('v1',3)]),ls=OFF); ok(T+f'job {s}, {m} minutes old: '+('shown first' if want else 'ignored'),("See how it's going" in card(x))==want,card(x)); end(x,f'job {s} {m}',False)
        # ---- the goal question and Change my focus
        def prof(x): x.p.locator('#profBtn').click(); x.p.wait_for_timeout(300)
        x=M(b,phone,db(shoot_list=[pic('p1')]),ls=OFF); ok(T+'after the first visit the question is not on Home',not x.p.locator('#goalAsk').is_visible() and 'focus' not in x.p.inner_text('#homeDc').lower()); prof(x); q=x.p.locator('#profSheet #goalAsk')
        ok(T+'Profile: name, business, focus, credits, dark mode, sign out',all(x.p.locator(i).is_visible() for i in ('#myName','#myBiz','#saveMe','#homeFocus','#profCredits','#profDark','#profOut')) and 'Not chosen' in x.p.inner_text('#homeFocus') and '250 credits' in x.p.inner_text('#profCredits') and 'see the cost' in x.p.inner_text('#profSheet')); x.p.screenshot(path=SH+'home-'+T.strip()+'-profile.png')
        x.p.locator('#goalChange').click(); x.p.wait_for_timeout(200); q.locator('[data-goal=brands]').click(); x.p.wait_for_timeout(500); q.locator('button',has_text='No thanks').click(); x.p.wait_for_timeout(700); ok(T+'Profile: focus saved and shown','Brands' in x.p.inner_text('#homeFocus')); x.p.locator('#profX').click(); x.p.wait_for_timeout(900)
        ok(T+'answer changes the suggestion','Add something to promote' in card(x),card(x)); prof(x); x.p.locator('#goalChange').click(); x.p.wait_for_timeout(200); q.locator('[data-goal=page]').click(); x.p.wait_for_timeout(500); q.locator('button',has_text='No thanks').click(); x.p.wait_for_timeout(500); x.p.keyboard.press('Escape'); x.p.wait_for_timeout(900)
        ok(T+'Change my focus: one answer, updated',x.ev("DB.member_goals.length===1&&DB.member_goals[0].goal==='page'") and 'Add something' not in card(x),card(x))
        prof(x); x.p.locator('#myName').fill('Gigi'); x.p.locator('#saveMe').click(); x.p.wait_for_timeout(400); ok(T+'Profile: name saves, and says so on top',x.ev("DB.members[0].first_name")=='Gigi' and x.p.locator('#toast').is_visible() and x.ev("(()=>{const r=$('toast').getBoundingClientRect();return $('toast').contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))})()")); x.p.locator('#profDark').click(); ok(T+'Profile: dark mode',x.ev("document.documentElement.classList.contains('dk')")); ok(T+'dark mode: the gold button stays gold',x.ev("getComputedStyle(document.querySelector('#homeGo')).backgroundImage+getComputedStyle(document.querySelector('#homeGo')).backgroundColor")=='nonergb(230, 195, 126)'); x.p.locator('#profX').click(); x.p.wait_for_timeout(700); x.p.evaluate("scrollTo(0,0)"); x.p.screenshot(path=SH+'home-'+T.strip()+'-dark.png'); ok(T+'the greeting uses the new name','Gigi' in card(x),card(x))
        x.ev("location.hash='#community'"); x.p.wait_for_timeout(600); ok(T+'other pages keep their side column',x.ev("!!document.querySelector('.side #profPanel') && !!document.querySelector('.side #rulesPanel')") and x.p.locator('#myName').is_visible()); end(x,'focus',False)
        # ---- data that can't be loaded
        for f in (['shoot_list'],['characters'],['shoot_list','characters','video_plans','make_jobs','my_products','story_series','story_scenes','story_jobs','viral_wholes','member_goals']):
            x=M(b,phone,db(shoot_list=[tap('v1',3)]),fail=f,ls=OFF); tip,_=drama(x); ok(T+f'{len(f)} list(s) down ({f[0]}): normal Home, no guess',card(x)=='' and x.p.locator('#homeMain').is_visible() and "couldn't check your saved work" in tip,(card(x),tip)); end(x,'down '+str(len(f))+f[0],False)
        x=M(b,phone,db(shoot_list=[tap('v1',3)]),fail=['member_goals','my_products','story_series','video_plans'],ls=OFF); ok(T+'small lists down: still one suggestion, no question','Tap & Go' in card(x) and not x.p.locator('#goalAsk').is_visible(),card(x)); end(x,'small lists down',False)
        # ---- layout
        x=M(b,phone,db(shoot_list=[tap('v1',3)],member_goals=G('page')),ls={**OFF}); x.p.wait_for_timeout(1500)
        ok(T+'no tip bubble repeating the card',not x.p.locator('#dmHint').is_visible() and 'Dramatina suggests'.lower() in card(x).lower())
        for w in ((320,375,390,430,768) if phone else (1100,1280,1440,1920)):
            x.p.set_viewport_size(dict(width=w,height=844 if phone else 800)); x.p.wait_for_timeout(500); x.ev("scrollTo(0,0)")
            if not phone:
                hit="(()=>{const R=e=>e.getBoundingClientRect(),v=e=>e&&e.getClientRects().length,L=['#dmFab','#dmHint'].map(q=>document.querySelector(q)).filter(v),S=[...document.querySelectorAll('.hm-card .btn,.hm-card h1,#homeMore>summary')].filter(v);return L.some(a=>S.some(b=>{a=a.getBoundingClientRect?a:a;const p=R(a),q=R(b);return p.left<q.right-1&&p.right>q.left+1&&p.top<q.bottom-1&&p.bottom>q.top+1}))})()"
                top=x.ev(hit); x.ev("scrollTo(0,9999)"); x.p.wait_for_timeout(200); ok(T+f'{w}: Dramatina covers no button or heading, top or scrolled',not top and not x.ev(hit)); x.ev("scrollTo(0,0)")
            ok(T+f'{w}: header controls all inside the bar',x.ev("(()=>{const t=document.querySelector('.top').getBoundingClientRect();return [...document.querySelectorAll('.top button,.top .hi')].filter(e=>e.getClientRects().length).every(e=>{const r=e.getBoundingClientRect();return r.left>=t.left-1&&r.right<=t.right+1})})()") and x.p.locator('#profBtn').is_visible() and x.ev("document.documentElement.scrollWidth-innerWidth")<=1)
            if phone and w<700:
                ok(T+f'{w}: header is one short bar',x.ev("document.querySelector('.top').offsetHeight")<100,x.ev("document.querySelector('.top').offsetHeight")); ok(T+f'{w}: main button on the first screen, not covered',x.ev("(()=>{const r=$('homeGo').getBoundingClientRect(),e=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.bottom<innerHeight-100&&$('homeGo').contains(e)})()"))
        for w in ((320,375,390,430) if phone else ()):
            x.p.set_viewport_size(dict(width=w,height=844)); x.p.wait_for_timeout(300); x.ev("scrollTo(0,0);$('homeMore').open=true")
            ok(T+f'{w}: Dramatina is named, tall enough to tap, and sits on the menu',x.ev("(()=>{const f=$('dmFab'),r=f.getBoundingClientRect(),m=$('dcBar').getBoundingClientRect();return f.innerText.replace(/\\s+/g,' ').includes('Ask Dramatina')&&parseFloat(getComputedStyle(f).fontSize)>=14&&r.height>=44&&r.bottom<=m.top+2&&m.top-r.bottom<14})()"))
            bad=x.p.evaluate("async()=>{const out=[];for(const e of document.querySelectorAll('[data-pane=home] a,[data-pane=home] button,[data-pane=home] summary')){if(!e.getClientRects().length||e.closest('#agentBox'))continue;e.scrollIntoView({block:'center'});await new Promise(r=>requestAnimationFrame(r));const r=e.getBoundingClientRect(),h=document.elementFromPoint(r.left+r.width/2,Math.min(r.top+r.height/2,innerHeight-1));if(!e.contains(h)&&h!==e)out.push(e.textContent.trim().slice(0,30))}scrollTo(0,0);return out}"); ok(T+f'{w}: every control on Home can be reached, none stays covered',not bad,bad)
        for w in ((900,901,940,980) if phone else ()):
            x.p.set_viewport_size(dict(width=w,height=900)); x.p.wait_for_timeout(300); ok(T+f'{w}: there is always a menu on the first screen',x.ev("['nav','dcBar'].some(i=>{const r=$(i).getBoundingClientRect();return r.height>20&&r.bottom>0&&r.top<innerHeight-20})"))
        if phone:
            x.p.set_viewport_size(dict(width=390,height=844)); x.ev("isHost=true;$('hostNav').hidden=$('affNav').hidden=false"); x.p.locator('#dcBar [data-sheet=more]').click(); x.p.wait_for_timeout(300)
            menu=set(x.ev("[...document.querySelectorAll('#nav a.dcnav:not([hidden]),#nav a.dcextra,#nav a[href=\"#community\"],#nav a[href=\"#help\"],#nav a[href=\"#store\"],#nav a[href=\"#host\"],#nav a[href=\"/partners/\"]')].map(a=>a.getAttribute('href'))")); here=set(x.ev("[...document.querySelectorAll('#dcBar a,#studioSheet a')].filter(a=>!a.hidden).map(a=>a.getAttribute('href'))"))
            ok(T+'every place in the top menu is in the bottom bar',menu<=here,menu-here); x.p.locator('#moreLinks [data-profile]').click(); x.p.wait_for_timeout(400); ok(T+'More: Profile opens',x.p.locator('#profSheet #myName').is_visible()); x.p.locator('#profX').click()
        else:
            x.p.set_viewport_size(dict(width=1280,height=800)); x.ev("location.hash='#community'"); x.p.wait_for_timeout(700); ok(T+'other pages keep Dramatina under the side column',x.ev("$('dmLane').parentElement.className")=='side'); x.ev("location.hash='#home'"); x.p.wait_for_timeout(700); ok(T+'Home: she sits in the corner',x.ev("$('dmLane').parentElement.id")=='main' and x.p.locator('#dmFab').is_visible())
        end(x,'layout')
    b.close()
print(sum(res),'of',len(res))
