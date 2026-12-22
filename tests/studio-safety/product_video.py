"""Product videos through the actual customer controls. No paid services."""
from t import *

base = P.rt
def route(self, r):
    if '/functions/v1/ugc-brief' not in r.request.url:
        return base(self, r)
    data = json.loads(r.request.post_data)
    self.calls.append(('ugc-brief', data))
    plan = dict(talk='show', hooks=['Hello'], clips=[dict(line='New')], shows=[], hero='Demo', benefits=[])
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
        click('Black bodysuit')
        assert 'Style It' not in p.inner_text('#sbBox')
        assert x.ev("ugc.wear && ugcKindNow()==='show'")
        p.locator('#sbBox summary',has_text='brand brief').click()
        p.locator('#sbBox textarea').first.fill('Code BODY')
        p.locator('#sbBox .ugc-fold input[type=checkbox]').first.check()
        click('Change product')
        click('Hair spray')
        click('Talk + show')
        click('Write my script')
        p.wait_for_selector('#ugcPlan')
        request = [q for f,q in x.calls if f=='ugc-brief'][-1]
        assert request['product']=='Hair spray' and not request['brief'] and not request['brand_deal']
        p.locator('#ugcPlan textarea').first.fill('My custom edit')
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
        click('I have a brand brief')
        assert p.locator('#sbBox textarea').first.is_visible()
        assert not x.errs, x.errs
        print('PASS', 'phone' if phone else 'desktop', 'product video journey')
        x.ctx.close()
    browser.close()
