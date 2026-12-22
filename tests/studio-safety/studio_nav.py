"""Studio navigation uses the same controls customers use. No real services."""
from t import *

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False, True):
        db = dict(seed(),member_goals=[dict(user_id='u1',goal='page')],
                  my_products=[dict(id='p1',title='Cherry gloss',image_path='photo',created_at='2026-12-17')])
        x = P(browser,phone,db,ls={'dc_guide_off':'1','dc_first_v1_u1_mode':'studio'})
        p = x.p
        p.set_default_timeout(12000)
        def bar(selector):
            p.locator('#dcBar '+selector).click()
        def menu(name):
            bar('[data-sheet='+name+']')
            p.wait_for_selector('#studioSheet')
            assert x.ev("document.getElementById('studioSheet').scrollWidth<=document.getElementById('studioSheet').clientWidth+1")
        p.click('#homeDc [data-product-studio]')
        p.wait_for_selector('.pv-grid button')
        p.wait_for_timeout(600)
        p.locator('.pv-grid button',has_text='Cherry gloss').click()
        p.locator('#sbBox button',has_text='Talk + show').click()
        p.locator('#sbBox summary',has_text='brand brief').click()
        p.locator('#sbBox textarea').first.fill('Keep this brief')
        menu('create')
        p.click('#createLinks a[href="#scenes"]')
        assert x.ev("sbS.mode==='scene' && !document.querySelector('.pv-heading')")
        menu('create')
        p.click('#createLinks [data-create-podcast]')
        p.wait_for_selector('#podPrepare')
        bar('a[href="#home"]')
        p.wait_for_selector('#homeNext:has-text("Continue product video")')
        p.reload()
        p.click('#homeGo:has-text("Continue product video")')
        p.wait_for_selector('#pvPrepare')
        assert p.locator('#sbBox textarea').first.input_value()=='Keep this brief'
        menu('more')
        p.click('#moreLinks a[href="#myproducts"]')
        p.wait_for_selector('[data-pane=myproducts]:visible')
        menu('create')
        p.click('#createLinks [data-product-studio]')
        p.wait_for_selector('.pv-grid button')
        assert not p.locator('#studioSheet').is_visible()
        assert not [b for f,b in x.calls if f=='studio-make' and b.get('action')=='start']
        assert not x.errs, x.errs
        print('PASS','phone' if phone else 'desktop','create, switch tools, resume and open library')
        x.ctx.close()
    browser.close()
