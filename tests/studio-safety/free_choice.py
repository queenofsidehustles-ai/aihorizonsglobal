"""Picking ChatGPT for a new character never turns into a paid start, however long she reads the concept card. Pretend service, no credits."""
from t import *
class M(P):
    def rt(s,r):
        if '/functions/v1/studio-make' in r.request.url:
            b=json.loads(r.request.post_data or '{}')
            if b.get('action')=='wallet': return r.fulfill(json=dict(ok=True,on=True,balance=200,packs=[],history=[],own_key_ok=False,prices=dict(budget=3,gpt=12,pro=14,veo=23,ready=93,per_second={},character=dict(budget=10,gpt=20,pro=35),picture_markup=1.5,video_markup=1.5)))
        return super().rt(r)
def lock(p): p.locator('.pay-box button',has_text='Lock').first.click(); p.wait_for_timeout(9000)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (True,False):
        for wait in (1,17):
            d=seed(); d['characters']=[]; x=M(b,phone,d,key=False,ls={'dc_guide_off':'1'}); p=x.p; p.evaluate("location.hash='#builder'"); p.wait_for_timeout(900); p.fill('#cbName','Grace')
            p.locator('#cbCreateGpt').scroll_into_view_if_needed(); p.click('#cbCreateGpt'); p.wait_for_selector('.pay-box'); p.wait_for_timeout(wait*1000); lock(p)
            T=f'{"phone" if phone else "computer"}, {wait}s reading: '; ok(T+'ChatGPT stays ChatGPT, nothing paid starts',not x.starts() and not p.locator('.pay-ov').count(),x.starts()[:1]); ok(T+'the ChatGPT steps show',p.locator('#cbTryDc').is_visible())
            x.ctx.close()
        d=seed(); d['characters']=[]; x=M(b,phone,d,key=False,ls={'dc_guide_off':'1'}); p=x.p; p.evaluate("location.hash='#builder'"); p.wait_for_timeout(900); p.fill('#cbName','Grace')
        # she looks at the ChatGPT way, goes back, then picks Create: that is the paid way, with its price shown
        p.click('#cbCreateGpt'); p.wait_for_selector('.pay-box'); p.locator('.pay-box button',has_text='Change something').click(); p.wait_for_selector('.pay-ov',state='detached'); p.click('#cbCreate'); p.wait_for_selector('.pay-box'); p.locator('.pay-box button',has_text='Lock').first.click(); p.wait_for_timeout(1500)
        ok('Create after changing her mind still shows the price first','10 credits' in p.locator('.pay-box').inner_text()); ok('no page errors',not x.errs,x.errs[:1]); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
