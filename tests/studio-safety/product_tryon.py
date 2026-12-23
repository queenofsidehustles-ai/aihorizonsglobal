"""Try-on from product photo to finished reel, on desktop and phone, paid with pretend credits. Everything is intercepted: no network, no cost."""
from t import *
PNG='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
base=P.rt
def route(self,r):
    if '/functions/v1/' not in r.request.url: return base(self,r)
    b=json.loads(r.request.post_data or '{}');a=b.get('action')
    if '/ugc-brief' in r.request.url:
        self.calls.append(('ugc-brief',b))
        return r.fulfill(json=dict(ok=True,plan=dict(concept='Night out boots',place='A hotel room, warm light',look='black slip dress',shots=[dict(title=str(i),picture='She holds the boots up',action='Show',line='Hi') for i in range(3)])))
    if '/spot-ideas' in r.request.url: return r.fulfill(json=dict(ok=True,wear=True,what='boots',keep=['Knee-high shaft','Pointed toe','Slim heel'],ideas=[dict(label='x',place='y',action='z')]))
    if a=='pv_check':
        self.calls.append(('pv_check',b));first=b['slot']=='picture1' and not getattr(self,'seen',False)
        if first:self.seen=True
        return r.fulfill(json=dict(ok=True,match=not first,sure=True,note='The boots stop at the ankle.' if first else '',remake=first,remade=b['slot']=='picture1' and not first))
    if a=='check': self.calls.append(('studio-make',b));return r.fulfill(json=dict(status='done',url=PNG,shoot_id='shot-'+b['job_id'][:6],job_id=b['job_id']))
    return base(self,r)
P.rt=route
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        db=seed();db['my_products']=[dict(id='boots',title='Black rhinestone knee high boots',image_path='photo',created_at='2026-12-17')]
        x=P(browser,phone,db,ls={'dc_guide_off':'1'});p=x.p;p.set_default_timeout(15000)
        x.ev("wal.prices={picture_markup:1.5,video_markup:1.5,product_markup:2};wal.balance=500;wal.on=true")
        p.evaluate("location.hash='#products'");p.click('#ugcDoor');p.wait_for_selector('#sbBox .pv-grid button');p.locator('#sbBox button',has_text='Black rhinestone').first.click()
        p.locator('#pvVision').fill('Try on the boots for a night out. Show the full look.');assert 'Try-on' in p.locator('#pvFormatHint').inner_text()
        p.click('#pvPrepare');p.wait_for_selector('#pvReview');txt=p.locator('#pvReview').inner_text()
        assert '102 credits' in txt and 'Close-up · Full look' in txt and 'full look' in txt,txt
        assert [q for f,q in x.calls if f=='ugc-brief'][-1]['wear'] is True
        p.locator('#sbBox button',has_text='I love it').first.click();act=p.locator('#pvSilentAction');act.wait_for()
        assert '20 credits' in act.inner_text() and not x.starts()
        act.click();p.wait_for_selector('#payGo');box=p.locator('.pay-box').inner_text();assert '20 credits' in box and 'one remake is free' in box,box
        p.wait_for_timeout(700);p.click('#payGo');p.wait_for_selector('.pv-checked')
        p.wait_for_function("document.querySelectorAll('.pv-checked').length===2")
        s=x.starts();assert [bool(q.get('remake_of')) for q in s]==[False,True,False],s
        assert all(q['product_id']=='boots' and q['wear'] is True and 'outfit_image' not in q for q in s)
        assert 'She holds' not in s[0]['scene'] and 'head to toe' in s[0]['scene'] and 'just above the knees' in s[2]['scene'] and s[2].get('match_shoot')
        t=p.locator('#ugcPlan').inner_text();assert 'free remake fixed it' in t and 'Knee-high shaft' in t,t
        if os.environ.get('SHOT'): p.locator('#ugcPlan').screenshot(path=os.environ['SHOT']+('-phone' if phone else '-desktop')+'.png')
        assert act.is_disabled();p.locator('#ugcPlan .cb-check input').first.check();assert '82 credits' in act.inner_text()
        act.click();p.wait_for_selector('#payGo');p.wait_for_timeout(700);p.click('#payGo');p.wait_for_function("/finished video · free/.test(document.querySelector('#pvSilentAction').textContent)")
        c=x.starts()[3:];assert [q['pv_shot'] for q in c]==['close','full'] and all(q['mode']=='move' and q['seconds']==5 and q['engine']=='lite' for q in c),c
        assert x.ev('document.documentElement.scrollWidth<=innerWidth+1') and not x.errs,x.errs
        print('PASS','phone' if phone else 'desktop','try-on: 102 credits shown, wrong picture remade free, two approvals, two one-move clips');x.ctx.close()
    browser.close()
