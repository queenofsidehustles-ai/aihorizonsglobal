"""Guided product video journey on desktop and phone. All requests intercepted by the fake database."""
from t import *
base=P.rt
def route(self,r):
    if '/functions/v1/ugc-brief' not in r.request.url: return base(self,r)
    data=json.loads(r.request.post_data)
    self.calls.append(('ugc-brief',data))
    plan=dict(talk=data.get('talk','one'),concept='An elegant reveal',place='Vanity',hooks=['Hello'],clips=[dict(line='New')],hero='Demo',benefits=[],shows=[dict(title='Close-up '+str(i),picture='Product',action='Show it') for i in (1,2)])
    return r.fulfill(json=dict(ok=True,plan=plan))
P.rt=route
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        db=seed()
        db['my_products']=[dict(id=str(i),title=t,image_path='photo',created_at='2026-12-17') for i,t in enumerate(['Black bodysuit','Hair spray','Cherry lip gloss'])]
        x=P(browser,phone,db,ls={'dc_guide_off':'1'})
        p=x.p;p.set_default_timeout(9000);p.on('dialog',lambda d:d.accept())
        def click(label): p.locator('#sbBox button',has_text=label).first.click()
        p.evaluate("location.hash='#products'");p.click('#ugcDoor');p.wait_for_selector('#sbBox .pv-grid button')
        click('Black bodysuit')
        assert x.ev("ugc.wear && ugcKindNow()==='one'")
        assert p.locator('#pvAdvanced').count()==0
        assert p.locator('#ugcPlan').count()==0
        click('Give me 3 ideas');assert p.locator('.pv-idea').count()==3
        p.locator('.pv-idea').first.click();assert 'Black bodysuit' in p.locator('#pvVision').input_value()
        assert not x.starts()
        p.click('#pvPrepare');p.wait_for_selector('#pvReview')
        assert p.locator('#pvAdvanced').count()==1 and not p.locator('#pvAdvanced').get_attribute('open')
        assert p.locator('#ugcPlan').count()==0
        p.locator('#pvRevision summary').click();p.locator('#pvRevision textarea').fill('Use the garden instead')
        p.locator('#pvRevision button').click();p.wait_for_selector('#pvReview')
        p.wait_for_function("ugc.revision===''")
        q=[q for f,q in x.calls if f=='ugc-brief'][-1]
        assert 'Use the garden instead' in q['brief'] and 'Current plan to revise' in q['brief']
        click('I love it');p.wait_for_selector('#ugcPlan');assert not x.starts()
        # Existing expert controls are still available, only after review.
        p.locator('#pvAdvanced > summary').click()
        p.locator('#pvAdvanced select[aria-label="What is this video for?"]').select_option('ugc')
        p.wait_for_selector('#pvAdvanced')
        if not p.locator('#pvAdvanced').get_attribute('open'):p.locator('#pvAdvanced > summary').click()
        p.locator('#pvAdvanced summary',has_text='brand brief').click()
        p.locator('#pvAdvanced textarea[aria-label="The brand\'s brief"]').fill('Code BODY')
        p.locator('#pvAdvanced details',has_text='paid brand deal').locator('input[type=checkbox]').first.check()
        click('Change product');click('Hair spray')
        assert p.locator('#pvAdvanced').count()==0
        p.locator('#pvVision').fill('A hair routine');p.click('#pvPrepare');p.wait_for_selector('#pvReview')
        q=[q for f,q in x.calls if f=='ugc-brief'][-1]
        assert q['product']=='Hair spray' and 'A hair routine' in q['brief'] and 'Code BODY' not in q['brief'] and not q['brand_deal']
        click('I love it');p.wait_for_selector('#ugcPlan')
        p.locator('#ugcPlan summary',has_text='Edit script and picture details').click()
        p.locator('#ugcPlan textarea').first.fill('My custom edit')
        click('Change product');click('Black bodysuit')
        assert x.ev("ugc.brief==='Code BODY' && ugc.brand")
        click('Change product');click('Hair spray')
        assert x.ev("ugc.plan.hero==='My custom edit'")
        assert x.ev('document.documentElement.scrollWidth<=innerWidth+1')
        p.reload();p.wait_for_selector('#app:not([hidden])');p.evaluate("location.hash='#products'");p.click('#ugcDoor');p.wait_for_selector('#sbBox .pv-grid button')
        click('Hair spray');assert x.ev("ugc.plan.hero==='My custom edit'")
        assert not x.starts() and not x.errs,x.errs
        print('PASS', 'phone' if phone else 'desktop', 'guided product video journey')
        x.ctx.close()
    browser.close()
