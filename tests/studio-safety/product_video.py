"""Product videos through the actual customer controls. No paid services."""
from t import *

base = P.rt
def route(self, r):
    if '/functions/v1/ugc-brief' not in r.request.url:
        return base(self, r)
    data = json.loads(r.request.post_data)
    self.calls.append(('ugc-brief', data))
    plan = dict(talk=data.get('talk','one'), hooks=['Hello'], clips=[dict(line='New')], shows=[dict(title='Close-up '+str(i),picture='Product',action='Show it') for i in (1,2)], hero='Demo', benefits=[])
    return r.fulfill(json=dict(ok=True, plan=plan))
P.rt = route

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in [False, True]:
        db = seed()
        db['my_products'] = [dict(id=str(i), title=t, image_path='photo', created_at='2026-12-17')
                             for i,t in enumerate(['Black bodysuit','Hair spray','Cherry lip gloss'])]
        x = P(browser, phone, db, ls={'dc_guide_off':'1'})
        p = x.p
        p.set_default_timeout(9000)
        def click(label):
            p.locator('#sbBox button',has_text=label).first.click()
        p.click('#dmFab')
        p.locator('#dmPanel button',has_text='Make a product video').first.click()
        p.wait_for_selector('#sbBox .pv-grid button')
        p.wait_for_timeout(700)
        assert x.ev("document.querySelector('#sbBox .sb-step').getBoundingClientRect().top < innerHeight")
        p.locator('#sbBox select[aria-label="What is this video for?"]').select_option('ugc')
        click('Black bodysuit')
        assert x.ev("ugc.purpose==='ugc'")
        assert 'Style It' not in p.inner_text('#sbBox')
        assert x.ev("ugc.wear && ugcKindNow()==='one'")
        p.locator('#sbBox summary',has_text='brand brief').click()
        p.locator('#sbBox textarea[aria-label=\"The brand\'s brief\"]').fill('Code BODY')
        p.locator('#sbBox details',has=p.get_by_text('I have a brand brief (optional)',exact=True)).locator('input[type=checkbox]').check()
        click('Change product')
        click('Hair spray')
        p.locator('#sbBox select[aria-label="What is this video for?"]').select_option('affiliate')
        click('Give me 3 ideas')
        click('Show how it works')
        assert 'Hair spray' in p.locator('#pvVision').input_value()
        assert not x.starts()
        p.locator('#sbBox summary',has_text='Customize the video').click()
        click('Talk + show')
        click('Prepare my video plan')
        p.wait_for_selector('#ugcPlan')
        request = [q for f,q in x.calls if f=='ugc-brief'][-1]
        assert request['product']=='Hair spray' and 'TikTok Shop affiliate' in request['brief'] and 'Hair spray' in request['brief'] and not request['brand_deal'] and request['workflow']=='product-v2'
        assert not x.starts()
        p.locator('#ugcPlan textarea').first.fill('My custom edit')
        if not p.locator('#sbBox button',has_text='Talk + show').first.is_visible(): p.locator('#sbBox summary',has_text='Customize the video').click()
        click('Talk + show')
        assert p.locator('#ugcPlan textarea').first.input_value()=='My custom edit'
        click('Change product')
        click('Black bodysuit')
        assert x.ev("ugc.brief==='Code BODY' && ugc.brand")
        click('Change product')
        click('Hair spray')
        assert p.locator('#ugcPlan textarea').first.input_value()=='My custom edit'
        assert x.ev('document.documentElement.scrollWidth<=innerWidth+1')
        p.reload()
        p.wait_for_selector('#app:not([hidden])')
        p.evaluate("location.hash='#products'")
        p.click('#ugcDoor')
        p.wait_for_timeout(800)
        click('Hair spray')
        assert p.locator('#ugcPlan textarea').first.input_value()=='My custom edit'
        click('Change product')
        click('Cherry lip gloss')
        p.locator('#sbBox summary',has_text='brand brief').click()
        assert p.locator('#sbBox textarea[aria-label=\"The brand\'s brief\"]').is_visible()
        assert not x.starts()
        assert not x.errs, x.errs
        print('PASS', 'phone' if phone else 'desktop', 'product video journey')
        x.ctx.close()
    browser.close()
