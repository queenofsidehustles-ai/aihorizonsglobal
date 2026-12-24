# Mocked desktop/phone regression; never sends a generation request to the live service.
from t import *
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for width in (320,390,402,1280):
        phone=width<1000
        db=seed()
        db['shoot_list'].append(dict(id='saved',user_id='u1',character_id='c1',title='Saved kimono',picture_path='test/kimono'))
        x=P(b,phone,db,key=False,hash='#ready/coffee-run',ls={'dc_first_v1_u1_mode':'off'})
        p=x.p
        p.set_viewport_size(dict(width=width,height=844 if phone else 900))
        p.wait_for_selector('.tg-chat')
        def fits(sel):
            assert p.locator(sel).evaluate("""e=>{const r=e.getBoundingClientRect();return r.left>=-1&&r.right<=document.documentElement.clientWidth+1&&r.width>0}"""),sel
        p.wait_for_selector('#dmFab')
        fits('#dmFab'); fits('#dcBar')
        for control in p.locator('#dcBar>[data-v]').all():
            assert control.evaluate('e=>e.getBoundingClientRect().right<=document.documentElement.clientWidth+1')
        p.click('#dmFab')
        fits('#dmPanel'); fits('#dmPanel .dm-x')
        assert 'picture' in p.locator('#dmReadyTip').inner_text().lower()
        assert not p.locator('#dmHint').is_visible()
        p.click('#dmPanel .dm-x')
        p.click('.tg-chat')
        p.wait_for_selector('.gpt-guided[open]')
        fits('.vc-box')
        p.click('.gpt-saved summary')
        p.locator('.gpt-saved button[title]').first.click()
        use=p.get_by_text('Use this finished picture',exact=True)
        use.wait_for()
        assert use.bounding_box()['y']+use.bounding_box()['height']+8<=p.locator('.gpt-saved-refresh').bounding_box()['y']
        p.evaluate("""()=>{gptImport=async a=>({ok:true,job_id:'testlook',creation_id:'testcreation',storage_verified:true,url:'data:image/png;base64,iVBORw0KGgo='})}""")
        use.click()
        p.wait_for_selector('.rd-one[data-ready-stage="video-key"],.rd-one[data-ready-stage="film"]')
        p.click('#dmFab')
        assert 'finished picture' in p.locator('#dmReadyTip').inner_text().lower()
        p.click('#dmPanel .dm-x')
        if p.locator('.rd-one').get_attribute('data-ready-stage')=='video-key':
            assert 'Connect my video key' in p.locator('.rd-go').inner_text()
            p.click('.rd-go')
            assert 'Connect my video key' in p.locator('.vc-box h2').inner_text()
            assert 'does not start filming' in p.locator('.vc-box').inner_text()
            p.get_by_role('button',name='Done',exact=True).click()
        assert not x.starts(),x.starts()
        assert not x.errs,x.errs
        print('PASS viewport, context-aware help, saved picture and key wording',width)
        x.ctx.close()
    b.close()
