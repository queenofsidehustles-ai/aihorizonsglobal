"""Dramatina guidance, free preparation and resuming across sessions. No paid services."""
from t import *

base = P.rt
def route(self, r):
    if '/functions/v1/ugc-brief' not in r.request.url:
        return base(self, r)
    data = json.loads(r.request.post_data)
    if getattr(self,'offline',False):
        return r.abort()
    self.calls.append(('ugc-brief', data))
    plan = dict(talk=data.get('talk','one'), hooks=['Hello'], clips=[dict(line='New')], shows=[], hero='Demo', benefits=[])
    if data.get('podcast'):
        plan = dict(title='My topic', hooks=['Listen'], takes=[dict(line='What a story.', beats=[])], voice={}, caption="", hashtags=[])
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
        panel = p.locator('#dmPanel')
        def open_host():
            p.click('#dmFab')
            panel.wait_for()
        def choice(label):
            panel.get_by_role('button',name=label,exact=True).click()
        def prepare(label):
            open_host()
            panel.get_by_text('Do it for me',exact=True).click()
            choice(label)
        open_host()
        choice('Guide me')
        open_host()
        choice('I’ll do it myself')
        assert x.ev("localStorage.dc_guide_off==='1'")
        prepare('Choose a product for my video')
        p.wait_for_selector('.pv-grid button')
        p.wait_for_timeout(650)
        click('Cherry lip gloss')
        x.offline=True
        prepare('Prepare my product plan · free')
        p.get_by_text('couldn’t finish your plan. Your idea is saved').wait_for()
        assert x.ev('!ugc.busy && !ugc.plan && ugc.pname==="Cherry lip gloss"')
        assert p.locator('#pvPrepare').is_enabled()
        x.offline=False
        open_host()
        panel.get_by_text('Something went wrong?',exact=True).click()
        assert panel.get_by_text('Check My creations',exact=True).is_visible()
        choice('I’ll do it myself')
        prepare('Prepare my product plan · free')
        p.wait_for_selector('#pvReview'); click('I love it')
        p.wait_for_selector('#ugcPlan'); p.locator('#ugcPlan summary',has_text='Edit script and picture details').click()
        shown=p.inner_text('#ugcPlan'); assert ('¢' in shown or 'credits' in shown) and not x.starts(),shown[:900] # the price shows before anything is paid
        p.locator('#ugcPlan textarea').first.fill('My new direction')
        p.goto(U+'#home')
        p.reload()
        p.wait_for_selector('#app:not([hidden])')
        open_host()
        choice('Continue my video →')
        p.wait_for_selector('#ugcPlan')
        assert p.locator('#ugcPlan textarea').first.input_value()=='My new direction'
        p.wait_for_timeout(550)
        prepare('Start a podcast from a topic')
        p.wait_for_selector('#podPrepare')
        p.wait_for_timeout(550)
        p.locator('#sbBox textarea').first.fill('A fresh start')
        prepare('Prepare my podcast script · free')
        p.wait_for_selector('#podPlan')
        p.locator('#podPlan textarea').first.fill('Keep this exact take')
        p.goto(U+'#home')
        p.reload()
        p.wait_for_selector('#app:not([hidden])')
        open_host()
        choice('Continue my podcast →')
        p.wait_for_selector('#podPlan')
        assert p.locator('#podPlan textarea').first.input_value()=='Keep this exact take'
        assert 'Retakes extra' in p.inner_text('#podPlan')
        assert 'My topic' in p.inner_text('#podPlan')
        assert len([b for f,b in x.calls if f=='ugc-brief'])==2
        assert not [b for f,b in x.calls if f=='studio-make' and b.get('action')=='start']
        assert not x.errs, x.errs
        print('PASS', 'phone' if phone else 'desktop','Dramatina planning, approval boundary and resume')
        x.ctx.close()
    browser.close()
