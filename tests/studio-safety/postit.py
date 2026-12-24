# 📲 Post it: a finished video goes to TikTok or Instagram with its caption copied. Nothing is posted for her.
from t import *
SH=os.environ.get('SHOTS','/tmp/')
FAKE="""Object.defineProperty(navigator,'maxTouchPoints',{get:()=>5});Object.defineProperty(navigator,'userAgent',{get:()=>'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1'});
navigator.canShare=()=>true;navigator.share=async d=>{window.SHARED=(window.SHARED||[]).concat(d.files.map(f=>f.name+'|'+f.type));};"""
CLIP="Object.defineProperty(navigator,'clipboard',{get:()=>({writeText:async t=>{window.COPIED=t}})});"
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    nc=b.new_context
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '; W=lambda s:p.wait_for_timeout(s*1000)
        def ctx(**k):
            c=nc(**k); c.add_init_script(CLIP+(FAKE if phone else '')); return c
        b.new_context=ctx
        vid=dict(id='rv1',user_id='u1',title='Coffee Run',category='Ready-made videos',character_id='c9',picture_path='pp2',video_path='u1/ready/rv1.mp4',scene='s',created_at='2026-12-18T00:00:00Z')
        x=P(b,phone,dict(seed(),shoot_list=seed()['shoot_list']+[vid])); p=x.p
        x.ev("goCreation('rv1')"); W(3)
        btn=p.locator('button:visible',has_text='Caption & post'); ok(tag+'My creations: a finished Tap & Go video has Caption & post',btn.count()>=1)
        btn.first.click(); p.wait_for_selector('#dcCaption .cap-post'); t=p.inner_text('#dcCaption')
        ok(tag+'dialog says Post it and nothing posts by itself','Post it' in t and 'Nothing posts by itself' in t,t)
        ok(tag+'steps say TikTok or Instagram','TikTok or Instagram' in t)
        p.click('#dcCaption >> text=Quick caption · no credits'); W(.3); cap=x.ev("[...document.querySelectorAll('#dcCaption .cap-out textarea')].pop().value")
        ok(tag+'quick caption written',len(cap)>10,cap)
        go=p.locator('#dcCaption .cap-post .cap-btn')
        if phone:
            go.click(); W(1.2)
            if 'again' in go.inner_text(): go.click(); W(1)
            sh=x.ev("window.SHARED||[]"); ok(tag+'share menu gets the video file',len(sh)==1 and sh[0].startswith('Coffee Run.mp4|video/mp4'),sh)
        else:
            with p.expect_download() as dl: go.click()
            ok(tag+'video saved with its name',dl.value.suggested_filename=='Coffee Run.mp4',dl.value.suggested_filename); W(.5)
            ok(tag+'TikTok and Instagram links open in a new tab',p.locator('#dcCaption a[target=_blank]').count()==2)
        ok(tag+'caption copied',x.ev("window.COPIED||''")==cap.strip(),x.ev("window.COPIED"))
        ok(tag+'status says caption copied','Caption copied' in p.inner_text('#dcCaption .cap-post'),p.inner_text('#dcCaption .cap-post'))
        p.screenshot(path=SH+tag.strip()+'-postit.png',full_page=False)
        p.click('#dcCaption .cap-close'); W(.3); btn.first.click(); p.wait_for_selector('#dcCaption .cap-post')
        ok(tag+'caption is still there when she comes back',cap.strip() in x.ev("[...document.querySelectorAll('#dcCaption textarea')].map(t=>t.value).join('|')"))
        p.click('#dcCaption .cap-close'); W(.3)
        x.ev("location.hash='#creations'"); W(2.5); x.ev("document.querySelectorAll('details.mc-who').forEach(d=>d.open=true)"); W(.8)
        ok(tag+'My creations: video card has Caption & post',p.locator('#mcAlbum button',has_text='Caption & post').count()==1)
        ok(tag+'picture-only card keeps Write my caption',p.locator('#mcAlbum button',has_text='Write my caption').count()>=1)
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
