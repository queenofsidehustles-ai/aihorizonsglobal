"""Phase 1 repairs (Dec 22 2026): products with no picture, product facts to the script writer, prices in credits. No paid services."""
from t import *
ok=bad=0
def check(name, cond, got=''):
    global ok,bad
    if cond: ok+=1
    else: bad+=1; print('FAIL', name, str(got)[:300])
base=P.rt
def route(self,r):
    if '/functions/v1/ugc-brief' not in r.request.url: return base(self,r)
    self.calls.append(('ugc-brief',json.loads(r.request.post_data or '{}')))
    return r.fulfill(json=dict(ok=True,plan=dict(talk=self.calls[-1][1].get('talk','one'),hooks=['Hi'],clips=[dict(line='Line')]*(3 if self.calls[-1][1].get('talk')=='pieces' else 1),shows=[],hero='Demo',benefits=[])))
P.rt=route
BOOTS=dict(id='p1',title='Rhinestone boots',image_path='ph',created_at='2026-12-20',price='$49.99',details='Stretch fit, 3 inch heel',url='https://shop.example/x',
  ideas=dict(v='i2',img='ph',what='boots',wear=True,keep=['silver rhinestones','pointed toe'],ideas=[]))
OLD=dict(BOOTS,id='p4',title='Blue dress',price=None,details=None,ideas=dict(BOOTS['ideas'],img='an-older-photo'))
TREND=dict(id='p2',title='Seasoning set',image_path=None,source_product_id='88',url='https://shop.tiktok.com/us/pdp/88',created_at='2026-12-19')
BARE=dict(id='p3',title='Mystery box',image_path=None,url='javascript:alert(1)',created_at='2026-12-18')
HOT=[dict(id=1,category='food',rank=1,product_id='88',title='Seasoning set',url='https://shop.tiktok.com/us/pdp/88',image_url=None,price=20,units_sold=900,refreshed_at='2026-12-21T16:05:40Z')]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        t='phone ' if phone else 'desk '
        d=seed(); d['my_products']=[dict(p) for p in (BOOTS,TREND,BARE,OLD)]; d['hot_products']=[dict(h) for h in HOT]; d['hot_categories']=[dict(slug='food',label='Food',active=True,sort=1)]
        x=P(b,phone,d,ls={'dc_guide_off':'1'}); p=x.p; p.set_default_timeout(9000)
        p.evaluate("location.hash='#myproducts'"); p.wait_for_selector('#mp-p2')
        c=p.inner_text('#mp-p2')
        check(t+'no false claim of a shop picture', "shop's picture" not in c and 'No photo yet' in c, c)
        check(t+'main button asks for a photo', 'Add a photo to start' in c and 'Make a product video' not in c, c)
        check(t+'only one add-photo button', c.count('photo')==2 and c.count('📷')==1, c)
        check(t+'shop page link', p.get_attribute('#mp-p2 .need-pic a','href')==TREND['url'])
        check(t+'a link that is not a web address is never offered', p.locator('#mp-p3 .need-pic a').count()==0 and 'screenshot' in p.inner_text('#mp-p3'))
        c=p.inner_text('#mp-p1'); check(t+'a product with a photo is unchanged', 'Make a product video' in c and 'Change photo' in c and 'need-pic' not in p.inner_html('#mp-p1'), c)
        with p.expect_file_chooser() as fc: p.locator('#mp-p2 button',has_text='Add a photo to start').click()
        check(t+'opens the photo picker', fc.value is not None)
        # the other maker says the truth too
        p.locator('#mp-p2 button',has_text='More video tools').click(); p.wait_for_timeout(700)
        n=p.inner_text('#hpImgNote'); check(t+'maker: none yet, with the way to get one','none yet' in n and 'screenshot' in n and "shop's picture" not in n, n)
        check(t+'no stray ChatGPT step in the idea hint','tap Send' not in p.inner_text('#hpMake').split('Prefer ChatGPT')[0], p.inner_text('#hpMake')[:600])
        # Trends
        p.evaluate("location.hash='#products'"); p.wait_for_selector('#hpList .panel'); p.locator('#hpList button',has_text='Make a video').first.click(); p.wait_for_timeout(700)
        check(t+'Trends: honest when there is no picture','none yet' in p.inner_text('#hpImgNote'), p.inner_text('#hpImgNote'))
        x.ev("(()=>{hpRows[0].image_url='https://pics.example/a.jpg';drawHot()})()"); p.locator('#hpList button',has_text='Make a video').first.click(); p.wait_for_timeout(600)
        check(t+'Trends: a picture that exists is carried over', x.ev("hpPick.image_url")=='https://pics.example/a.jpg' and "shop's picture" in p.inner_text('#hpImgNote'), p.inner_text('#hpImgNote'))
        # The viral feed is put away; Trending Products stays
        check(t+'Trends still lists products', 'Seasoning set' in p.inner_text('#hpList') and '900 sold' in p.inner_text('#hpList'))
        check(t+'no viral tab or link anywhere she can see', p.locator('[data-trendtabs] a').count()==0 and x.ev("![...document.querySelectorAll('a[href=\"#viral\"]')].length") and 'going viral' not in p.inner_text('body').lower())
        n0=len(x.calls)
        for go in ("location.hash='#viral'",):
            p.evaluate(go); p.wait_for_timeout(700)
            check(t+'an old viral link lands on Trends', x.ev("location.hash")=='#products' and p.is_visible('[data-pane=products]') and not p.is_visible('[data-pane=viral]'), x.ev("location.hash"))
        check(t+'Back does not trap her on the old link', x.ev("(()=>{history.back();return true})()") and (p.wait_for_timeout(500) or True) and not p.is_visible('[data-pane=viral]'))
        check(t+'nothing is fetched for it', not any('viral' in str(c) for c in x.calls[n0:]), x.calls[n0:])
        check(t+'the page and its code are kept', p.locator('[data-pane=viral]').count()==1 and x.ev("typeof loadViral==='function'&&typeof vdWholeCheck==='function'"))
        # facts reach the writer
        for pid,name in (('p1','boots'),('p4','dress')):
            p.evaluate("location.hash='#myproducts'"); p.wait_for_selector('#mp-'+pid); p.locator(f'#mp-{pid} button',has_text='Make a product video').click(); p.wait_for_selector('#pvPrepare')
            p.click('#pvPrepare'); p.wait_for_timeout(900)
        q=[a for f,a in x.calls if f=='ugc-brief']
        check(t+'writer gets price, details and looks', q and q[0].get('facts')==dict(price='$49.99',details='Stretch fit, 3 inch heel',looks=['silver rhinestones','pointed toe']), q)
        check(t+'notes from an older photo are not sent', len(q)>1 and q[1]['facts']['price']=='' and q[1]['facts']['details']=='' and not set(q[1]['facts']['looks'])&{'silver rhinestones','pointed toe'}, q[-1:])
        # credits
        x.ev("(()=>{const h=document.createElement('div');h.id='prT';document.body.append(h);['Free plan · About $1.09 for pictures','about $1.09','About 47–92¢ for the picture','about 2¢','About 15¢ to 40¢ a scene','$49.99'].forEach(t=>{const q=document.createElement('p');q.textContent=t;h.append(q)});const i=document.createElement('input');i.value='about $5';h.append(i);if(walObs){walObs.disconnect();walObs=null}wal.prices={picture_markup:1.5,video_markup:1.5};walPrices()})()")
        g=x.ev("[...document.querySelectorAll('#prT p')].map(e=>e.textContent)")
        check(t+'prices in credits', g==['Free plan · About 164 credits for pictures','about 164 credits','About 71–138 credits for the picture','about 3 credits','About 23 credits to 60 credits a scene','$49.99'], g)
        check(t+'typed text is never rewritten', x.ev("document.querySelector('#prT input').value")=='about $5')
        check(t+'the real price line has no money signs', not any(s in (p.inner_text('.pv-price') if p.locator('.pv-price').count() else '') for s in '$¢'), p.inner_text('.pv-price') if p.locator('.pv-price').count() else 'none')
        check(t+'no sideways scroll', x.ev('document.documentElement.scrollWidth<=innerWidth+1')); check(t+'no page errors', not x.errs, x.errs)
        x.ctx.close()
    b.close()
print(f'repairs: {ok} passed, {bad} failed'); sys.exit(1 if bad else 0)
