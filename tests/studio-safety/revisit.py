from t import *

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (True,False):
        video=dict(id='v1',user_id='u1',title='My first',category='x',character_id='c1',picture_path='pp',video_path='vv',created_at='2026-12-12T00:00:00Z')
        db=dict(seed(),characters=[C('c1','Ama')],shoot_list=[video],member_goals=[dict(user_id='u1',goal='page')])
        x=P(browser,phone,db,ls={'dc_first_v1_u1_mode':'active','dc_first_v1_u1_chosen':'1'})
        p=x.p
        p.set_default_timeout(8000)
        p.wait_for_selector('#firstExperience .first-step.now')
        p.wait_for_timeout(900)
        assert 'Step 4 of 4' in p.inner_text('#firstExperience')
        assert x.ev("document.querySelector('#firstExperience .first-watch').getBoundingClientRect().top < document.querySelector('.first-guide').getBoundingClientRect().top")
        p.screenshot(path='/tmp/step4'+str(phone)+'.png')
        steps=p.locator('.first-step')
        for i in (0,1,2,3,0):
            steps.nth(i).click()
            assert f'Step {i+1} of 4' in p.inner_text('#firstExperience')
        p.click('.guide-return')
        assert 'Step 4 of 4' in p.inner_text('#firstExperience')
        p.click('#firstExperience .first-watch')
        p.wait_for_selector('#firstVid video')
        p.keyboard.press('Escape')
        steps.first.click()
        p.get_by_role('button',name='New character',exact=True).first.click()
        p.wait_for_selector('[data-pane=builder]:visible')
        p.wait_for_timeout(2000)
        assert 'Revisiting Step 1' in p.inner_text('#firstBar')
        if p.locator('#dmHint .dm-go').is_visible():
            p.locator('#dmHint .dm-go').click()
            p.wait_for_timeout(850)
        p.screenshot(path='/tmp/hint'+str(phone)+'.png')
        p.wait_for_selector('#dmHint:visible') # the guide sits in its own space now, clear of the highlighted control
        assert x.ev("(()=>{const a=$('dmHint').getBoundingClientRect(),b=$('dmRing').getBoundingClientRect();return a.bottom<=b.top||a.top>=b.bottom})()")
        p.locator('#dmHint .dm-k button').click()
        assert p.locator('#dmHint.mini').is_visible()
        p.evaluate("location.hash='#home'")
        p.wait_for_selector('#firstExperience .first-step.now')
        p.reload()
        p.wait_for_selector('#firstExperience .first-step.now')
        assert 'Step 4 of 4' in p.inner_text('#firstExperience')
        assert not x.starts() and not x.errs, x.errs
        print('PASS',phone,'revisit, replay, return and reload')
        x.ctx.close()
    browser.close()
