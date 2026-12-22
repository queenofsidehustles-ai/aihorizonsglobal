# The guided first experience on Home: who sees it, the four steps, the bar on other pages, keys, failures.
from t import *
SH=os.environ.get('SHOTS','/tmp/')
def lum(h):
    c=[int(h[i:i+2],16)/255 for i in (0,2,4)]; c=[x/12.92 if x<=.03928 else ((x+.055)/1.055)**2.4 for x in c]; return .2126*c[0]+.7152*c[1]+.0722*c[2]
def ratio(a,b): a,b=lum(a),lum(b); return (max(a,b)+.05)/(min(a,b)+.05)
def hexof(rgb): return ''.join('%02x'%int(v) for v in rgb.replace('rgba(','').replace('rgb(','').replace(')','').split(',')[:3])
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '; W=lambda s:p.wait_for_timeout(s*1000)
        base=lambda **k:dict(seed(),**dict(dict(characters=[],shoot_list=[],make_jobs=[],member_goals=[dict(user_id='u1',goal='page')]),**k))
        G='#firstExperience'
        # 1. brand-new member
        x=P(b,phone,base(),key=False,ls={'dc_first_v1_u1_intro':''}); p=x.p; W(.8)
        ok(tag+'new member: guide shows step 1',p.locator(G).is_visible() and 'Step 1 of 4' in p.inner_text(G))
        p.wait_for_selector('#firstVid video',timeout=5000); vs=x.ev("[document.querySelectorAll('#firstVid video').length,(document.querySelector('#firstVid video')||{}).getAttribute?document.querySelector('#firstVid video').getAttribute('src'):'']"); ok(tag+'new member: how-to video pops up once',vs[0]==1 and bool(vs[1]),vs)
        p.locator('#firstVid button',has_text="Got it").click(); W(.3); ok(tag+'video closes',p.locator('#firstVid').count()==0)
        x.ev("location.hash='#cast'"); W(.3); x.ev("location.hash='#home'"); W(.8); ok(tag+'video does not pop up again',p.locator('#firstVid').count()==0)
        p.locator(G+' .first-watch').click(); W(.3); ok(tag+'Watch how plays it again',p.locator('#firstVid video').count()==1)
        p.keyboard.press('Escape'); W(.2); ok(tag+'Escape closes it',p.locator('#firstVid').count()==0)
        x.ev("location.hash='#builder'"); W(.8); p.locator('#dmFab').click(); W(.4); ok(tag+'Dramatina offers the video',p.locator('#dmFirstVid').is_visible())
        p.locator('#dmFirstVid').click(); W(.3); ok(tag+'Dramatina plays it',p.locator('#firstVid video').count()==1 and p.locator('#dmPanel').is_hidden())
        p.keyboard.press('Escape'); W(.2); x.ev("location.hash='#home'"); W(.8)
        ok(tag+'new member: one clear first button',p.locator(G+' .first-actions .btn:not(.ghost)').count()==1 and 'Create my first character' in p.locator(G+' .first-actions .btn:not(.ghost)').inner_text())
        ok(tag+'new member: rest of Home tucked away',not p.locator('#keysStart').is_visible() and not p.locator('#homeMain').is_visible())
        ov=x.ev("document.documentElement.scrollWidth-innerWidth"); ok(tag+'no sideways scroll',ov<=1,ov)
        bg=x.ev("getComputedStyle(document.querySelector('#firstExperience .first-step.now .first-num')).backgroundColor"); fg=x.ev("getComputedStyle(document.querySelector('#firstExperience .first-step.now .first-num')).color")
        r=ratio(hexof(bg),hexof(fg)); ok(tag+'current step number readable (4.5:1)',r>=4.5,(bg,fg,r))
        p.screenshot(path=SH+tag.strip()+'-guide-new.png',full_page=True)
        x.ev("location.hash='#builder'"); W(.8); bar=p.locator('#firstBar')
        ok(tag+'builder: guided bar with a way back',bar.is_visible() and 'Step 1 of 4' in bar.inner_text() and bar.locator('button',has_text='Back to my guide').is_visible(),bar.inner_text() if bar.is_visible() else 'hidden')
        x.ev("DB.characters.push({id:'n1',user_id:'u1',name:'Zara',lock:'A woman.',status:'kept',sheet_path:'s/n1',face_path:'f/n1',created_at:'2026-12-17',updated_at:'2026-12-17T00:00:00Z'});keepDB()")
        x.ev("firstBar()"); W(.6)
        ok(tag+'builder: bar says the step is done and what is next','Step done' in bar.inner_text() and 'first scene' in bar.inner_text(),bar.inner_text())
        W(3.5); ok(tag+'builder: old hint does not send her to Tap & Go',not p.locator('#dmHint').is_visible() or 'Tap & Go' not in p.inner_text('#dmHint'))
        bar.locator('button').click(); W(.8)
        ok(tag+'back on Home: step 2, scene','Step 2 of 4' in p.inner_text(G) and p.locator(G+' button',has_text='Create my first scene').is_visible())
        p.reload(); p.wait_for_selector('#app:not([hidden])'); W(.9)
        ok(tag+'after reload: still on step 2','Step 2 of 4' in p.inner_text(G))
        x.ev("DB.shoot_list.push({id:'q1',user_id:'u1',title:'Beach',category:'x',character_id:'n1',picture_path:'pp',video_path:null,created_at:'2026-12-17T01:00:00Z'});keepDB()"); x.ev("location.hash='#cast'"); W(.3); x.ev("location.hash='#home'"); W(.9)
        ok(tag+'step 3 without a key: key button comes first',p.locator(G+' .first-actions .btn').first.inner_text().startswith('🔑') and p.locator(G+' button',has_text='Turn my picture into a video').is_visible())
        ok(tag+'step 3 says videos need her own key','own kie.ai key' in p.inner_text(G) and 'pay kie.ai directly' in p.inner_text(G))
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
        # 2. bought but never started: two unfinished drafts still get the guide
        d=lambda i,n:C(i,n,status='draft',sheet_path=None,face_path=None)
        x=P(b,phone,base(characters=[d('d1','Ama'),d('d2','Bea')]),key=False); p=x.p; W(.8)
        ok(tag+'two drafts: still guided, finishing her draft','Step 1 of 4' in p.inner_text(G) and p.locator(G+' button',has_text='Finish').is_visible(),p.inner_text(G) if p.locator(G).is_visible() else 'hidden')
        x.ctx.close()
        # existing member with a kept character and one picture: asked once, Home not replaced
        x=P(b,phone,base(characters=[C('c1','Ama')],shoot_list=[dict(id='a1',user_id='u1',title='T',category='x',character_id='c1',picture_path='pp',video_path=None,created_at='2026-12-12T00:00:00Z')])); p=x.p; W(.8)
        ok(tag+'returning member: her normal Home, with one next step',not p.locator(G).is_visible() and p.locator('#homeNext .btn:not(.ghost)').count()==1)
        ok(tag+'the guide is one tap away',p.locator('#firstResume').is_visible() and p.locator('#homeMain').is_visible()); p.locator('#firstResume').click(); W(.6); ok(tag+'opened: guide shows',p.locator(G).is_visible())
        p.locator(G+' button',has_text='Explore the studio').click(); W(.6); ok(tag+'left again: normal Home',not p.locator(G).is_visible())
        p.reload(); p.wait_for_selector('#app:not([hidden])'); W(.8); ok(tag+'said no: stays no after reload',not p.locator(G).is_visible())
        x.ctx.close()
        # 3. experienced member with a finished video: normal Home, no flash of the guide
        x=P(b,phone,base(characters=[C('c1','Ama')],shoot_list=[dict(id='v1',user_id='u1',title='T',category='x',character_id='c1',picture_path='pp',video_path='vv',created_at='2026-12-12T00:00:00Z')])); p=x.p
        seen=x.ev("new Promise(r=>{let s=false;const o=new MutationObserver(()=>{ if(!document.getElementById('firstExperience').hidden) s=true; });o.observe(document.getElementById('firstExperience'),{attributes:true});location.hash='#cast';setTimeout(()=>{location.hash='#home';setTimeout(()=>{o.disconnect();r(s)},900)},300)})")
        ok(tag+'experienced: normal Home, guide never flashes',not seen and not p.locator(G).is_visible() and p.locator('#homeMain').is_visible())
        x.ev("location.hash='#builder'"); W(.5); ok(tag+'experienced: no guided bar',not p.locator('#firstBar').is_visible()); x.ctx.close()
        # lookup fails: normal Home, never an error page
        x=P(b,phone,base(characters=[C('c1','Ama')]),fail=['shoot_list']); p=x.p; W(.8)
        ok(tag+'lookup fails: normal Home, no error card',not p.locator(G).is_visible() and p.locator('#homeMain').is_visible() and "couldn't check" not in p.inner_text('#homeDc').lower())
        x.ctx.close()
        # finishing the whole journey: save the video, then open the studio
        v=dict(id='v1',user_id='u1',title='My first',category='x',character_id='c1',picture_path='pp',video_path='vv',created_at='2026-12-12T00:00:00Z')
        x=P(b,phone,base(characters=[C('c1','Ama')],shoot_list=[v]),ls={'dc_first_v1_u1_mode':'active'}); p=x.p; W(.9)
        ok(tag+'step 4: save my video',('Step 4 of 4' in p.inner_text(G)) and p.locator(G+' button',has_text='Save my video').is_visible())
        p.locator(G+' button',has_text="I've saved my video").click(); W(.8)
        ok(tag+'all 4 done: celebration and one button','first video is complete' in p.inner_text(G) and '4 of 4' in p.inner_text(G) and p.locator(G+' button',has_text='Open my creative studio').is_visible())
        p.locator(G+' button',has_text='Open my creative studio').click(); W(.6)
        ok(tag+'finished: normal Home',not p.locator(G).is_visible() and p.locator('#homeMain').is_visible())
        p.reload(); p.wait_for_selector('#app:not([hidden])'); W(.8); ok(tag+'finished: stays finished after reload',not p.locator(G).is_visible()); x.ctx.close()
        # free-picture check still running, then it finishes: no promise until we know, then the guide redraws
        x=P(b,phone,base(),key=False); p=x.p; W(.9); x.ev("freeP.got=false;homeNext()"); W(.7)
        ok(tag+'free check pending: no free promise','free' not in p.inner_text(G).lower())
        x.ev("freeP.got=true;freeP.on=true;freeP.left=3;keysState()"); W(.8)
        ok(tag+'free check done: Dramatina and the line both say free','first pictures are free' in p.inner_text(G+' .first-note') and '3 free pictures left' in p.inner_text(G))
        x.ev("freeP.on=false;freeP.left=0;keysState()"); W(.8)
        ok(tag+'no free pictures: key message and key button, no free promise','first pictures are free' not in p.inner_text(G) and p.locator(G+' button',has_text='Set up my picture key').is_visible())
        x.ctx.close()
        # a member who already has a paid key is never told it's free
        x=P(b,phone,base(),key=True); p=x.p; W(.9)
        ok(tag+'paid key: no free promise, price first','free' not in p.inner_text(G).lower() and 'see the price' in p.inner_text(G) and not p.locator(G+' button',has_text='Set up my picture key').is_visible()); x.ctx.close()
        # remembered an unfinished character, finished another one: the guide follows the finished one
        x=P(b,phone,base(characters=[d('a','Ama'),C('bb','Bea')]),ls={'dc_first_v1_u1_mode':'active','dc_first_v1_u1_character':'a'}); p=x.p; W(.9)
        ok(tag+'unfinished Ama, finished Bea: guide moves on with Bea','Bea is ready' in p.inner_text(G) and 'Step 2 of 4' in p.inner_text(G),p.inner_text(G)[:200]); x.ctx.close()
        # three pictures that belong to no character don't make her "experienced"
        pics=[dict(id=f'z{i}',user_id='u1',title='t',category='x',character_id=None,picture_path='pp',video_path=None,created_at='2026-12-12T00:00:00Z') for i in range(3)]
        x=P(b,phone,base(characters=[C('c1','Ama')],shoot_list=pics)); p=x.p; W(.9)
        ok(tag+'unrelated pictures: the guide is still offered',p.locator('#firstResume').is_visible()); x.ctx.close()
        mine=[dict(p_,character_id='c1') for p_ in pics]
        x=P(b,phone,base(characters=[C('c1','Ama')],shoot_list=mine)); p=x.p; W(.9)
        ok(tag+'3 pictures of her finished character: normal Home',not p.locator(G).is_visible()); x.ctx.close()
        # character lookup fails: normal Home, not a wrong step
        x=P(b,phone,base(characters=[C('c1','Ama')]),fail=['characters'],ls={'dc_first_v1_u1_mode':'active'}); p=x.p; W(.9)
        ok(tag+'character lookup fails: normal Home',not p.locator(G).is_visible() and p.locator('#homeMain').is_visible()); x.ctx.close()
        # the bar keeps trying after a blip
        x=P(b,phone,base(),ls={'dc_first_v1_u1_mode':'active'}); p=x.p; W(.6); x.ev("FAIL.add('shoot_list');location.hash='#builder'"); W(.8)
        x.ev("FAIL.clear();DB.characters.push({id:'n1',user_id:'u1',name:'Zara',lock:'A woman.',status:'kept',sheet_path:'s',face_path:'f',created_at:'2026-12-17',updated_at:'2026-12-17T00:00:00Z'})"); W(16.5)
        ok(tag+'bar recovers after a failed check','Step done' in p.inner_text('#firstBar')); x.ctx.close()
        # another member on the same browser: her guide doesn't follow his choices or show his characters
        x=P(b,phone,base(characters=[C('c1','Ama')]),ls={'dc_first_v1_u1_mode':'studio'}); p=x.p; W(.8)
        ok(tag+'member 1 skipped: normal Home',not p.locator(G).is_visible())
        x.ev("sessionStorage.T_UID='u2'"); p.reload(); p.wait_for_selector('#app:not([hidden])'); W(1)
        ok(tag+"member 2 on the same browser: her own guide, not member 1's characters",p.locator(G).is_visible() and 'Ama' not in p.inner_text(G) and 'Create my first character' in p.inner_text(G),p.inner_text(G)[:200] if p.locator(G).is_visible() else 'hidden'); x.ctx.close()
        # step 3 lands on the video box (open, the simple clip in view) and stays open when the page redraws
        pic=dict(id='p9',user_id='u1',title='Rooftop',category='Lifestyle',character_id='c1',picture_path='pp',video_path=None,created_at='2026-12-12T00:00:00Z')
        x=P(b,phone,base(characters=[C('c1','Ama')],shoot_list=[pic]),ls={'dc_first_v1_u1_mode':'active'}); p=x.p; W(.9)
        top=x.ev("document.querySelector('#firstExperience .first-actions .btn:not(.ghost)').getBoundingClientRect().bottom")
        ok(tag+'the main button is on the first screen',top < x.ev("innerHeight"),top)
        p.locator(G+' button',has_text='Turn my picture into a video').click(); W(1.6)
        ok(tag+'step 3: video box open on her picture',x.ev("!!document.querySelector('#cf-p9 details.mv[open]') && !!document.querySelector('#cf-p9 details.mv-quick[open]')"))
        x.ev("castDraw(true)"); W(.4)
        ok(tag+'step 3: box stays open after the page redraws',x.ev("!!document.querySelector('#cf-p9 details.mv[open]')"))
        ok(tag+'step 3: no pull to Tap & Go or wrong tip on her page',p.locator('.ca-draft').count()==0 and not p.locator('#dmHint').is_visible())
        x.ctx.close()
        # Classroom tells her which Module 1 lesson comes first
        x=P(b,phone,base(),hash='#classroom'); p=x.p; W(.5); x.ev("crOpen=0;crDraw()"); W(.3); t=p.inner_text('#crMod')
        ok(tag+'Classroom: first module starts with Studio orientation','start here' in t.lower() and 'getting started in your studio' in t.lower(),t[:200]); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
