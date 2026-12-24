"""The same Product Video changed on two devices (desktop and phone screens). Unsent edits are never replaced silently, paid job records always stay,
and nothing paid can start until she has chosen. Everything is intercepted: no accounts, no credits."""
from t import *
import copy
base=P.rt
PAID=[dict(signature='other-device-plan',slot='clip0',job_id='paid-1',state='done',shoot_id='s1'),dict(signature='other-device-plan',slot='clip1',job_id='paid-2',state='done',shoot_id='s2')]
def route(self,r):
    u=r.request.url
    if '/functions/v1/ugc-brief' in u:
        d=json.loads(r.request.post_data);return r.fulfill(json=dict(ok=True,plan=dict(talk=d.get('talk','one'),concept='An elegant reveal',place='Vanity',hooks=['Hello'],clips=[dict(line='New')],hero='Demo',benefits=[],shows=[dict(title='Close-up '+str(i),picture='A picture',motion='Move',caption='') for i in range(2)],voice={},caption='',hashtags=[])))
    if '/functions/v1/' in u:
        b=json.loads(r.request.post_data or '{}')
        if b.get('action')=='pv_account' and b.get('save'):
            m=getattr(self,'mode','')
            if m=='lost': return r.abort()
            if m=='answer lost': # the account saved it, but the answer never came back
                k=(b['product_id'],b['character_id']);self.pv_drafts[k]={'revision':self.pv_drafts[k]['revision']+1,'state':b['state']};self.mode='lost';return r.abort()
    return base(self,r)
P.rt=route
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        for case in ('keep mine','use theirs','while typing','still being made','answer lost','same change','legacy history'):
            db=seed();db['my_products']=[dict(id=str(i),title=t,image_path='photo',created_at='2026-12-17') for i,t in enumerate(['Black bodysuit','Hair spray'])]
            x=P(browser,phone,db,ls={'dc_guide_off':'1'});p=x.p;p.set_default_timeout(9000);x.pv_slots=[]
            def click(label): p.locator('#sbBox button',has_text=label).first.click()
            def acct(): return [d for d in x.pv_drafts.values() if d['state'].get('pname')=='Hair spray'][0]
            def write(t):
                if not p.locator('#ugcPlan textarea').first.is_visible(): p.locator('#ugcPlan summary',has_text='Edit script and picture details').click()
                p.locator('#ugcPlan textarea').first.fill(t)
            def other(t): d=acct();d['state']=copy.deepcopy(d['state']);d['revision']+=1;d['state']['plan']['hero']=t
            p.evaluate("location.hash='#products'");p.click('#ugcDoor');p.wait_for_selector('#sbBox .pv-grid button');click('Hair spray')
            p.wait_for_function("pvCloud.get(ugc)?.ready");p.locator('#pvVision').fill('A hair routine');p.click('#pvPrepare');p.wait_for_selector('#pvReview');click('I love it');p.wait_for_selector('#ugcPlan');p.wait_for_timeout(600)
            x.pv_slots=copy.deepcopy(PAID)
            if case=='while typing':
                other('Edited on my phone');write('My edit here')
            else:
                x.mode='answer lost' if case=='answer lost' else 'lost'
                write('My edit here');p.wait_for_timeout(700)
                if case=='answer lost': assert acct()['state']['plan']['hero']=='My edit here';p.evaluate("ugc.plan.hero='My later edit';saveProductDraft()")
                elif case=='same change': other('My edit here')
                else: other('Edited on my phone')
                if case=='legacy history': p.evaluate("localStorage.removeItem(ugc.key+':agreed');localStorage.removeItem(ugc.key+':sent')")
                if case=='still being made': x.pv_slots[1]['state']='reserved'
                x.mode='';p.reload();p.wait_for_timeout(500);p.evaluate("location.hash='#products'");p.click('#ugcDoor');p.locator('#pvResume').click()
            if case in ('answer lost','same change'):
                want='My later edit' if case=='answer lost' else 'My edit here'
                p.wait_for_function("pvCloud.get(ugc)?.ready&&!pvCloud.get(ugc).error");p.wait_for_timeout(800)
                assert not p.locator('#pvBoth').count() and x.ev("ugc.plan.hero")==want and acct()['state']['plan']['hero']==want,(case,x.ev("ugc.plan.hero"),acct()['state']['plan']['hero'])
            else:
                p.wait_for_selector('#pvBoth');assert x.ev("ugc.plan.hero")=='My edit here',case
                assert json.loads(x.ev("localStorage.getItem(ugc.key)"))['plan']['hero']=='My edit here' and acct()['state']['plan']['hero']=='Edited on my phone','both copies are safe while she decides'
                assert not p.locator('#ugcPlan').count(),'nothing paid can be tapped before she chooses'
                assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
                if case=='keep mine' and os.environ.get('SHOT'): p.locator('#pvBoth').scroll_into_view_if_needed();p.screenshot(path=f"{os.environ['SHOT']}/both-{'phone' if phone else 'desk'}.png")
                click('Use the other device' if case=='use theirs' else 'Keep the changes on this device');p.wait_for_timeout(900)
                if case=='still being made':
                    assert p.locator('#pvBoth').count() and x.ev("ugc.plan.hero")=='My edit here' and acct()['state']['plan']['hero']=='Edited on my phone',case
                else:
                    want='Edited on my phone' if case=='use theirs' else 'My edit here'
                    assert not p.locator('#pvBoth').count() and x.ev("ugc.plan.hero")==want and acct()['state']['plan']['hero']==want,(case,x.ev("ugc.plan.hero"),acct()['state']['plan']['hero'])
                    assert not x.ev("pvCloud.get(ugc).error")
            assert {j['job_id'] for j in x.pv_slots}=={'paid-1','paid-2'} and x.ev("[...pvCloud.get(ugc).slots.values()].map(j=>j.job_id).sort().join()")=='paid-1,paid-2',(case,'paid records')
            assert not x.starts() and not x.errs,(case,x.errs);x.ctx.close()
            print('PASS','phone' if phone else 'desktop',case,flush=True)
    browser.close()
