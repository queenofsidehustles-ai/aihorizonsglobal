# The one optional question on Home (first visit only), and the free first pictures a brand-new member sees.
from t import *
SH=os.environ.get('SHOTS','/tmp/')
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '; W=lambda s:p.wait_for_timeout(s*1000)
        new=lambda **k:dict(seed(),characters=[],shoot_list=[],make_jobs=[],member_goals=[],story_series=[],story_scenes=[],**k)
        x=P(b,phone,new(),key=False,ls={'dc_first_v1_u1_intro':''}); p=x.p; W(.8); q=p.locator('#goalAsk')
        ok(tag+'first visit: asked, optional, can be skipped',q.is_visible() and q.locator('[data-goal]').count()==4 and q.locator('button',has_text='Skip').is_visible())
        x.ev("(()=>{freeP.on=true;freeP.left=3;keysState();window.scrollTo(0,0)})()"); ok(tag+'free pictures lead when on','Your first 3 pictures are free' in p.text_content('#keysStart') and '3 free pictures to start' in p.inner_text('#homeArrive')); W(.6); p.screenshot(path=SH+tag.strip()+'-goal.png')
        x.ev("FAIL.add('member_goals:insert')"); q.locator('[data-goal=brands]').click(); W(.3); ok(tag+'failed save: can tap again',q.locator('[data-goal=brands]').is_enabled() and "Couldn't save" in p.inner_text('#toast')); x.ev("FAIL.clear()")
        q.locator('[data-goal=business]').click(); W(.6); ok(tag+'one tap saves, and the question goes',x.ev("DB.member_goals.length===1&&DB.member_goals[0].goal==='business'") and not q.is_visible())
        p.locator('#profBtn').click(); W(.3); p.locator('#goalChange').click(); W(.2); q.locator('[data-goal=business]').click(); W(.5); q.locator('textarea').fill('More clients for my salon'); q.locator('button',has_text='Send').click(); W(.6); ok(tag+'Profile: her own words still save',x.ev("DB.member_goals[0].words")=='More clients for my salon'); p.locator('#profX').click(); W(.6)
        x.ev("location.hash='#cast'"); W(.4); x.ev("location.hash='#home'"); W(.5); ok(tag+'not asked again',not q.is_visible()); p.reload(); p.wait_for_selector('#app:not([hidden])'); W(.8); ok(tag+'not asked after coming back',not q.is_visible())
        ov=x.ev("document.documentElement.scrollWidth-innerWidth"); ok(tag+'no sideways scroll',ov<=1,ov); ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
        x=P(b,phone,new(),fail=['member_goals'],ls={'dc_first_v1_u1_intro':''}); p=x.p; W(.6); ok(tag+'no table yet: Home is the same as before',not p.locator('#goalAsk').is_visible() and not x.errs,x.errs); x.ctx.close()
        g=[dict(user_id=f'm{i}',goal=k,words=w,host=False,updated_at='2026-12-17T00:00:00Z') for i,(k,w) in enumerate([('business','More clients for my salon'),('business',None),('page','I want a series'),('unsure',None)])]+[dict(user_id='u1',goal='brands',words=None,host=True,updated_at='2026-12-17T00:00:00Z')]
        x=P(b,phone,dict(seed(),member_goals=g)); p=x.p; x.ev("isHost=true;location.hash='#host'"); W(1); t=p.inner_text('#hostGoals'); ok(tag+'host sees counts, own answer left out',p.inner_text('#goalCount').lower()=='4 answers' and '2 · 50%' in t and 'More clients for my salon' in t and p.locator('#hostGoals b').all_inner_texts()[1].startswith('0'),t)
        p.locator('#goalCount').scroll_into_view_if_needed(); p.screenshot(path=SH+tag.strip()+'-host.png'); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
