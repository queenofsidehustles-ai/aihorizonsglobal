# Borrowed from a Studio One live (Dec 19 2026): the product read-back, TikTok-safe, the concept card before Create.
from t import *
def db():
    d=seed(); d['my_products']=[dict(id='11111111-1111-4111-8111-111111111111',user_id='u1',title='Collagen jelly cream',image_path='prod/jar',created_at='2026-12-18')]
    return d
def W(s): time.sleep(s)
SH='/tmp/lockin-'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    for phone in (False,True):
        tag='phone ' if phone else 'desk '
        # 1 Home: the original text cards stay (the photo tiles were tried Dec 19 and taken back out)
        x=P(b,phone,db()); p=x.p; x.ev("location.hash='#home'"); W(1.5); x.ev("document.getElementById('homeDc').classList.remove('first-active')")
        hrefs=x.ev("[...document.querySelectorAll('#homeMain a,#homeMore a')].map(a=>a.getAttribute('href'))")
        ok(tag+'Home: the original 8 places are all still there',{'#builder','#ready','#ready/style','#scenes','#creations','#story','#myproducts','#dckit'}<=set(hrefs) and not p.locator('.tile').count(),hrefs)
        p.locator('#homeMore>summary').click(); W(.2)
        ok(tag+'Home: cards still say what each one does','Browse outfits and put your avatar in one' in p.inner_text('#homeDc'))
        # 2 TikTok-safe: on by default, nothing extra sent; off sends tiktok_safe:false and is remembered
        ok(tag+'safe: shown on Home too',p.locator('#homeDc .safe-row').count()==1); x.ev("location.hash='#scenes'"); W(1); ok(tag+'safe: on by default and shown where pictures are made','TikTok-safe is on' in p.inner_text('[data-pane=scenes]'))
        x.calls.clear(); x.ev("mkCall({action:'check',job_id:'z1'})"); W(.6)
        sent=[bb for f,bb in x.calls if 'studio-make' in f]; ok(tag+'safe on: no switch-off sent',sent and 'tiktok_safe' not in sent[-1],sent[-1:] )
        p.locator('[data-pane=scenes] .safe-row input').click(); W(.4); ok(tag+'safe off: says so','TikTok-safe is off' in p.inner_text('[data-pane=scenes]'))
        x.calls.clear(); x.ev("mkCall({action:'check',job_id:'z2'})"); W(.6)
        sent=[bb for f,bb in x.calls if 'studio-make' in f]; ok(tag+'safe off: tiktok_safe false sent',sent and sent[-1].get('tiktok_safe') is False,sent[-1:])
        x.ev("location.hash='#scenes'"); W(1); ok(tag+'safe: same switch on Make pictures','TikTok-safe is off' in p.inner_text('[data-pane=scenes]'))
        x.ev("location.hash='#ready'"); W(1); ok(tag+'safe: same switch on Tap & Go','TikTok-safe is off' in p.inner_text('[data-pane=ready]'))
        p.locator('[data-pane=ready] .safe-row input').click(); W(.3); x.ev("location.hash='#home'"); W(.8); ok(tag+'safe back on everywhere',x.ev("safeOn()") and x.ev("document.querySelector('#homeDc .safe-row input').checked"))
        shown=lambda pane:(p.locator(f'[data-pane={pane}] .safe-row').is_visible() and p.locator(f'[data-pane={pane}] .safe-row input').is_enabled(), p.locator(f'[data-pane={pane}] .safe-row input').is_checked(), 'TikTok-safe is on' in p.inner_text(f'[data-pane={pane}] .safe-row'))
        for pane in ('scenes','ready'): x.ev(f"location.hash='#{pane}'"); W(1); ok(tag+f'safe back on: the control itself shows it on {pane}',shown(pane)==(True,True,True),shown(pane))
        # what is really sent when she makes something
        def made():
            x.calls.clear(); x.ev("(async()=>{ window.R=await mkRun({mode:'scene',character_id:'c1',scene:'A cafe',title:'T',category:'Scene Builder',held:true,quiet:true},()=>{}).catch(e=>String(e)); })()"); W(1.2); return [bb for f,bb in x.calls if 'studio-make' in f and bb.get('action')=='start']
        m=made(); ok(tag+'safe on: a real picture request carries no switch-off',len(m)==1 and 'tiktok_safe' not in m[0],m)
        p.locator('[data-pane=ready] .safe-row input').click(); W(.4); p.reload(); p.wait_for_selector('#app:not([hidden])'); W(1.2)
        for pane in ('scenes','ready'): x.ev(f"location.hash='#{pane}'"); W(1); ok(tag+f'safe off is remembered after a refresh, shown on {pane}',shown(pane)==(True,False,False),shown(pane))
        m=made(); ok(tag+'safe off: a real picture request says so',len(m)==1 and m[0].get('tiktok_safe') is False,m)
        p.locator('[data-pane=ready] .safe-row input').click(); W(.4); p.reload(); p.wait_for_selector('#app:not([hidden])'); W(1.2); x.ev("location.hash='#scenes'"); W(1); ok(tag+'safe back on is remembered too',shown('scenes')==(True,True,True) and x.ev('safeOn()'),shown('scenes')); x.ev("location.hash='#home'"); W(.6)
        # 3 The product read-back on My Products
        x.calls.clear(); x.ev("location.hash='#myproducts'"); p.wait_for_selector('#mpList .keep-box',timeout=20000)
        t=p.inner_text('#mpList'); ok(tag+'read-back on the product card',"I'll keep exact" in t,t[:300])
        sent=[bb for f,bb in x.calls if 'spot-ideas' in f]; ok(tag+'read once, by product id',len(sent)==1 and sent[0].get('product_id')=='11111111-1111-4111-8111-111111111111',sent)
        p.locator('#mpList .keep-box summary').first.click(); W(.3); t=p.inner_text('#mpList'); ok(tag+'read-back lists the details','rose-gold metallic lid' in t and 'COLLAGEN JELLY CREAM' in t,t[:400])
        p.locator('#mpList .keep-box').first.scroll_into_view_if_needed(); p.screenshot(path=SH+tag.strip()+'-readback.png')
        x.ev("ideaRow(document.body,'t',{keep:['a jar'],wear:false,ideas:[]},null,()=>{})"); ok(tag+'read-back in the ideas row too',"I'll keep these exact" in x.ev("document.body.lastElementChild.innerText"))
        x.ev("ideaRow(document.body,'t',{free:true,keep:['a jar'],ideas:[]},null,()=>{})"); ok(tag+'free ideas: no read-back',"I'll keep" not in x.ev("document.body.lastElementChild.innerText"))
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
        # 4 Concept card: Surprise me rolls a new look and keeps the name, Escape is Change something
        x=P(b,phone,db()); p=x.p; x.ev("location.hash='#builder'"); W(2); n0=x.ev("DB.characters.length"); p.fill('#cbName','Mireille'); W(.4)
        p.click('#cbCreate'); p.wait_for_selector('.cc-box'); t1=p.inner_text('.cc-box'); ok(tag+'card: Meet Mireille, lock her in','Meet Mireille' in t1 and 'Lock her in' in t1 and 'free' in t1,t1)
        p.screenshot(path=SH+tag.strip()+'-card.png')
        seen=set([t1])
        for i in range(4):
            p.locator('.cc-box button',has_text='Surprise me').click(); W(.3); seen.add(p.inner_text('.cc-box'))
        ok(tag+'card: Surprise me rolls a new look, same name',len(seen)>1 and all('Meet Mireille' in z for z in seen),len(seen))
        p.keyboard.press('Escape'); W(.3); ok(tag+'card: Escape closes, nothing saved',not p.locator('.cc-box').count() and x.ev("DB.characters.length")==n0)
        p.click('#cbCreate'); p.wait_for_selector('.cc-box'); p.locator('.cc-box .pay-go').click(); p.wait_for_selector('.pay-ov .pay-row'); p.click('#payNo'); W(.4)
        p.click('#cbCreate'); W(.6); ok(tag+'card: once per look, then straight to the price',not p.locator('.cc-box').count() and p.locator('.pay-ov .pay-row').count()>0); p.click('#payNo'); W(.4)
        x.ev("$('cbSurprise').click();$('cbName').value='Mireille'"); W(.3); p.click('#cbCreate'); W(.6); ok(tag+'card: a changed look shows the card again',p.locator('.cc-box').count()>0); p.keyboard.press('Escape')
        x.ev("cb.mode='twin';cbDraw()"); W(.3); p.click('#cbCreate'); W(.6); ok(tag+'card: not for a twin from a photo',not p.locator('.cc-box').count())
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print('ALL PASS' if all(res) else f'{sum(res)} of {len(res)}')
