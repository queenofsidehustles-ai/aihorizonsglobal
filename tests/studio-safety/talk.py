# Dec 20 2026: the UGC masterclass method (talking ad, easy one take and in pieces), the twin from 3 photos, Christmas dates.
import t
from t import *
PLAN1={'talk':'one','secs':15,'concept':'Morning glow in 15 seconds','goal':'Make her want to try it','audience':'Busy women','look':'Bright bathroom','benefits':['Soft skin','Light feel','Gentle'],'cta':'Tap the link to shop','hooks':['Okay, this changed my mornings.','Stop scrolling.','You need this.'],'place':'Bright bathroom vanity','hero':'the character facing the camera holding the jar','hold':'Holds the jar in the right hand at chest height, label to camera.','voice':{'accent':'American','tone':'warm','pace':'relaxed','emotion':'excited'},'clips':[{'purpose':'full','line':'It is a light jelly cream in a small jar. Tap the link to shop','beats':[{'t':'0-3s','do':'hook, smiles'},{'t':'12-15s','do':'call to action'}],'cta':True}],'caption':'','hashtags':[]}
PLAN3=dict(PLAN1, talk='pieces', secs=8, clips=[{'purpose':'hook','line':'First, it feels so light.','beats':[{'t':'0-3s','do':'hook'}]},{'purpose':'benefits','line':'Soft skin, and it is gentle.','beats':[{'t':'0-3s','do':'nods'}]},{'purpose':'cta','line':'Tap the link to shop','beats':[{'t':'5-8s','do':'cta'}],'cta':True}])
base=P.rt
def rt(s,r):
    u=r.request.url
    if '/functions/v1/ugc-brief' in u:
        b=json.loads(r.request.post_data or '{}'); s.calls.append(('ugc-brief',b))
        return r.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'plan':PLAN3 if b.get('talk')=='pieces' else PLAN1}))
    if '/functions/v1/studio-make' in u:
        b=json.loads(r.request.post_data or '{}')
        if b.get('action')=='read_photo': s.calls.append(('studio-make',b)); return r.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'look':'A woman in her 40s with an oval face and deep brown skin.','picks':{'face':'Oval','depth':'Deep brown','eyecolor':'Dark brown','hair':'Coily','hcolor':'Black','mcut':'Low fade'}}))
        if b.get('action')=='check': s.calls.append(('studio-make',b)); return r.fulfill(json={'status':'done','url':'data:image/png;base64,iVBORw0KGgo=','shoot_id':'shot-'+b['job_id'],'job_id':b['job_id']}) # every picture is its own card, as in the real studio
        if b.get('action') in ('upload_face','upload_twin_more'): s.calls.append(('studio-make',b)); return r.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True}))
    return base(s,r)
P.rt=rt
def db():
    d=seed(); d['my_products']=[dict(id='22222222-2222-4222-8222-222222222222',user_id='u1',title='Collagen jelly cream',image_path='prod/jar',created_at='2026-12-17')]; return d
def W(s): time.sleep(s)
def payok(p):
    # The confirm box ignores a tap in its first 0.6 seconds (no double taps), so wait, then tap until it closes.
    for _ in range(16):
        W(.5)
        if p.locator('#payGo').count() and p.locator('#payGo').is_visible():
            W(.8); assert p.locator('#payAck').count()==0 and p.locator('#payGo').is_enabled(), p.inner_text('.pay-box'); p.click('#payGo'); W(.4)
            if not p.locator('.pay-ov').count(): return
def waitfor(x,mode,n=1,secs=20):
    for _ in range(int(secs*4)):
        if len(starts(x,mode))>=n: return
        x.p.wait_for_timeout(250)
def starts(x,mode=None): return [b for f,b in x.calls if 'studio-make' in f and b.get('action')=='start' and (mode is None or b.get('mode')==mode)]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    for phone in (False,True):
        tag='phone ' if phone else 'desk '
        # ---- talking ad, easy: one 15-second take ----
        x=P(b,phone,db(),ls={'dc_guide_off':'1'}); p=x.p
        x.ev("location.hash='#scenes'"); W(1.5); x.ev("(()=>{const c=document.createElement('canvas');c.width=300;c.height=400;const u=c.toDataURL('image/png');window.shootUrl=async()=>u;})()")
        x.ev("ugc.owner=me.id;ugc.pid='22222222-2222-4222-8222-222222222222';ugc.pname='Collagen jelly cream';ugc.photo='prod/jar';ugc.key=draftKey(ugc.pid);ugc.wear=false;ugc.brief='Show my jelly cream';ugc.what='skin';ugc.kind='talk';ugc.talk='one';ugc.formatOverride='one';ugc.advancedRequested=ugc.openMore=true;sbS.mode='ugc';picsDraw();sbDraw();0"); p.wait_for_selector('#pvPrepare',timeout=15000); W(1)
        t1=p.inner_text('#sbBox'); ok(tag+'UGC keeps the selected talking ad','Talk to the camera' in t1 and p.locator('.sb-wopt[aria-pressed=true]',has_text='Talk to the camera').count()==1,t1[:300])
        p.fill('input[placeholder^="Accent"]','American'); x.calls.clear(); pv_plan(p)
        sent=[bb for f,bb in x.calls if f=='ugc-brief']; ok(tag+'writer asked for one take with her voice',sent and sent[0].get('talk')=='one' and sent[0].get('accent')=='American' and sent[0].get('brand_deal') is False,sent)
        t2=p.inner_text('#ugcPlan'); ok(tag+'brief shows concept, 3 benefits and the call to action','Morning glow' in t2 and 'Soft skin · Light feel · Gentle' in t2 and 'Tap the link to shop' in t2,t2[:400])
        ok(tag+'no filming before the hero picture','Make your picture first' in t2)
        p.locator('#ugcPlan button',has_text='Make the picture').click(); p.wait_for_selector('#payNo'); W(.8); p.click('#payNo'); W(.5); ok(tag+'cancel the picture: nothing sent, the button still says Make the picture',not starts(x,'scene') and p.locator('#ugcPlan button',has_text='Make the picture').count()==1)
        x.calls.clear(); p.locator('#ugcPlan button',has_text='Make the picture').click(); payok(p); p.wait_for_selector('#ugcHero img',timeout=20000)
        c=starts(x,'scene'); ok(tag+'hero: one picture with the real product, framed for talking',c and c[-1].get('product_id')=='22222222-2222-4222-8222-222222222222' and 'PRODUCT HOLD' in c[-1].get('scene','') and 'waist or chest up' in c[-1].get('scene',''),c[-1:] )
        p.fill('#ugcHero input','a softer smile'); x.calls.clear(); p.locator('#ugcHero button',has_text='Fix only that').click(); payok(p); waitfor(x,'scene')
        c=starts(x,'scene'); ok(tag+'fix only that: sends the fix and the picture to fix',c and c[-1].get('fix')=='a softer smile' and c[-1].get('source_job') and c[-1].get('product_id'),c[-1:])
        p.wait_for_function("()=>[...document.querySelectorAll('#ugcHero button')].some(b=>b.textContent.includes('Fix only that'))&&!ugc.busy&&!Object.keys(ugc.heroRun?.jobs||{}).length",timeout=60000); W(.5)
        p.screenshot(path='/tmp/talk-'+tag.strip()+'-1.png',full_page=False)
        x.calls.clear(); p.click('#pvCreateVideo'); payok(p); waitfor(x,'move',1,40)
        c=starts(x,'move'); tk=c[-1].get('talk',{}) if c else {}
        ok(tag+'easy: one 15-second take, one voice',len(c)==1 and c[0].get('engine')=='seedance_sound' and c[0].get('seconds')==15 and c[0].get('talk_product') is True,c)
        ok(tag+'easy: starts with the hook, ends on the call to action',tk.get('line','').startswith('Okay, this changed my mornings.') and tk.get('line','').endswith('Tap the link to shop') and tk.get('cta') is True and tk.get('voice',{}).get('accent')=='American' and len(tk.get('beats',[]))==2,tk)
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
        # ---- talking ad, in pieces: 3 clips from the same hero picture ----
        x=P(b,phone,db(),ls={'dc_guide_off':'1'}); p=x.p
        x.ev("location.hash='#scenes'"); W(1.5); x.ev("ugc.owner=me.id;ugc.pid='22222222-2222-4222-8222-222222222222';ugc.pname='Collagen jelly cream';ugc.photo='prod/jar';ugc.key=draftKey(ugc.pid);ugc.wear=false;ugc.brief='Show my jelly cream';ugc.kind='talk';ugc.talk='pieces';ugc.formatOverride='pieces';sbS.mode='ugc';picsDraw();sbDraw();0"); W(1)
        pv_plan(p)
        t3=p.inner_text('#ugcPlan'); ok(tag+'pieces: clip 1 hook, clip 2 benefits, clip 3 shop now','Clip 1 · the hook' in t3 and 'Clip 2 · the benefits' in t3 and 'Clip 3 · shop now' in t3)
        p.locator('#ugcPlan input[name=ugcHook]').nth(1).check()
        p.locator('#ugcPlan button',has_text='Make the picture').click(); payok(p); p.wait_for_selector('#ugcHero img',timeout=20000)
        x.calls.clear(); p.click('#pvCreateVideo'); payok(p); waitfor(x,'move',3,40)
        c=starts(x,'move'); L=[z.get('talk',{}).get('line','') for z in c]
        ok(tag+'pieces: 3 Veo clips of 8 seconds, all from the same hero picture',len(c)==3 and all(z.get('engine')=='veo' and z.get('seconds')==8 and z.get('shoot_id')==c[0].get('shoot_id') for z in c),c)
        ok(tag+'pieces: the hook she picked starts clip 1 only; clip 3 is the call to action',L and L[0].startswith('Stop scrolling.') and not L[1].startswith('Stop') and [z.get('talk',{}).get('cta') for z in c]==[False,False,True],L)
        p.screenshot(path='/tmp/talk-'+tag.strip()+'-2.png')
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
        # ---- twin from 3 photos, with her features shown as options ----
        x=P(b,phone,seed()); p=x.p; x.ev("location.hash='#builder'"); W(2)
        x.ev("cb.mode='twin';cb.gender='Woman';cbDraw();0"); W(.5); x.ev("$('cbTwOk').checked=true")
        img="data:image/png;base64,"+"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=="
        x.ev("(async()=>{ window.cbShrink=async()=>'%s'; await cbTwRead(new Blob(['x'],{type:'image/png'})); })()" % img); W(2)
        tw=p.inner_text('#cbTwin'); ok(tag+'twin: what it saw shows as options she can change','What I saw in your photo' in tw and x.ev("document.querySelectorAll('#cbTwSaw select').length")==5,tw[:400])
        ok(tag+'twin: a man-only option is left out for a woman',x.ev("[...document.querySelectorAll('#cbTwSaw label span')].map(s=>s.textContent).includes('Haircut')")==False)
        p.select_option('#cbTwSaw label:has-text(\"Hair color\") select',label='Burgundy'); W(.3)
        ok(tag+'twin: her change goes into the description',"hair color: " in x.ev("cbLock()") and 'Burgundy'.lower() in x.ev("cbLock()").lower(),x.ev("cbLock()")[-300:])
        ok(tag+'twin: asks for 2 more photos (another angle, smiling)','Another angle' in tw and 'Smiling' in tw)
        x.ev("cbTw.more=['%s','%s'];cbTwMoreDraw();0" % (img,img)); W(.3); p.screenshot(path='/tmp/talk-'+tag.strip()+'-twin.png')
        p.fill('#cbName','Efua'); x.calls.clear(); x.ev("$('cbSave').click()")
        for _ in range(40):
            p.wait_for_timeout(250)
            if len([1 for f,bb in x.calls if bb.get('action') in ('upload_face','upload_twin_more')])>=3: break
        if p.locator('.pay-ov').count(): p.click('#payNo'); W(.5)
        up=[bb for f,bb in x.calls if bb.get('action') in ('upload_face','upload_twin_more')]
        ok(tag+'twin: her main photo and both extra photos are saved',[u.get('action') for u in up]==['upload_face','upload_twin_more','upload_twin_more'] and [u.get('n') for u in up[1:]]==[2,3],[(u.get('action'),u.get('n')) for u in up])
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    # ---- Christmas templates: shown until Dec 26, hidden after ----
    for day,want in (('2026-12-20T12:00:00',5),('2026-12-27T12:00:00',0),('2027-07-04T12:00:00',0),('2027-11-03T12:00:00',5)):
        cx=b.new_context(); pg=cx.new_page()
        fake="(()=>{const T=new Date('%s').getTime(), D=Date; window.Date=class extends D{constructor(...a){super(...(a.length?a:[T]))} static now(){return T}};})();" % day
        pg.set_content('<script>'+fake+open(os.path.join(ROOT,'hq','ready','data.js')).read().replace('</script>','<\\/script>')+'</script>')
        n=pg.evaluate("window.READY.list.filter(t=>t.season==='xmas').length"); ok('Christmas templates on '+day[:10]+': '+str(want),n==want,n); cx.close()
    b.close()
print('ALL PASS' if all(res) else f'{sum(res)} of {len(res)}')
