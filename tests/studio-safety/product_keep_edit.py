"""A script edit is never replaced by an older account copy (desktop and phone). Slow, failed and normal saves. Everything is intercepted."""
from t import *
base=P.rt
def route(self,r):
    u=r.request.url
    if '/functions/v1/ugc-brief' in u:
        d=json.loads(r.request.post_data);return r.fulfill(json=dict(ok=True,plan=dict(talk=d.get('talk','one'),concept='An elegant reveal',place='Vanity',hooks=['Hello'],clips=[dict(line='New')],hero='Demo',benefits=[],shows=[dict(title='Close-up '+str(i),picture='Product',action='Show it') for i in (1,2)])))
    if '/functions/v1/' in u:
        b=json.loads(r.request.post_data or '{}')
        if b.get('action')=='pv_account' and b.get('save') and 'My custom edit' in json.dumps(b):
            mode=getattr(self,'mode','')
            if mode=='lost': return r.abort()
            if mode=='slow': self.held.append(r); return
    return base(self,r)
P.rt=route
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        for mode in ('slow','lost',''):
            db=seed();db['my_products']=[dict(id=str(i),title=t,image_path='photo',created_at='2026-12-17') for i,t in enumerate(['Black bodysuit','Hair spray'])]
            x=P(browser,phone,db,ls={'dc_guide_off':'1'});x.held=[];p=x.p;p.set_default_timeout(9000)
            def click(label): p.locator('#sbBox button',has_text=label).first.click()
            p.evaluate("location.hash='#products'");p.click('#ugcDoor');p.wait_for_selector('#sbBox .pv-grid button');click('Hair spray')
            p.wait_for_function("pvCloud.get(ugc)?.ready");p.locator('#pvVision').fill('A hair routine');p.click('#pvPrepare');p.wait_for_selector('#pvReview');click('I love it');p.wait_for_selector('#ugcPlan')
            p.wait_for_timeout(600);x.mode=mode # the account now holds the plan without her edit
            p.locator('#ugcPlan summary',has_text='Edit script and picture details').click();p.locator('#ugcPlan textarea').first.fill('My custom edit')
            click('Change product');click('Black bodysuit')
            if mode=='lost': p.wait_for_timeout(300);x.mode='' # the save failed, then her connection came back
            click('Change product');click('Hair spray');p.wait_for_timeout(300)
            for r in x.held: base(x,r)
            x.held=[];x.mode='';p.wait_for_function("pvCloud.get(ugc)?.ready");p.wait_for_timeout(700)
            assert x.ev("ugc.plan.hero")=='My custom edit',(phone,mode,x.ev("ugc.plan.hero"))
            assert json.loads(x.ev("localStorage.getItem(ugc.key)"))['plan']['hero']=='My custom edit'
            assert [d for d in x.pv_drafts.values() if d['state'].get('pname')=='Hair spray'][0]['state']['plan']['hero']=='My custom edit',('account',mode)
            assert x.ev("!pvCloud.get(ugc).error"),mode
            # A newer copy from another device still wins when nothing here is unsent.
            if not mode:
                k=[k for k,d in x.pv_drafts.items() if d['state'].get('pname')=='Hair spray'][0];x.pv_drafts[k]['revision']+=1;x.pv_drafts[k]['state']['plan']['hero']='Edited on my phone'
                click('Change product');click('Hair spray');p.wait_for_function("ugc.plan?.hero==='Edited on my phone'")
            assert not x.starts() and not x.errs,x.errs
            x.ctx.close()
        print('PASS','phone' if phone else 'desktop','edits kept with slow, lost and normal account saves')
    browser.close()
