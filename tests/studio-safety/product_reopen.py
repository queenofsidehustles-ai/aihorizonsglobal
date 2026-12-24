"""Paid Product Video clips are never charged twice. She films three clips, then the page is refreshed, or she opens the project on another device,
before (or after) joining. The account gives her draft back with its parts in another order, as the real one does. Pretend service, no credits."""
from t import *
import subprocess
F='/tmp/_reopen.mp4'
subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','color=red:s=180x320:r=15:d=3','-f','lavfi','-i','sine=440:d=3','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest',F],check=True)
CLIP='data:video/mp4;base64,'+base64.b64encode(open(F,'rb').read()).decode()
VOICE=dict(accent='',tone='warm and friendly',pace='relaxed',emotion='genuine')
def plan(k): return dict(talk=k,secs=8,concept='A bag',goal='g',audience='a',look='Soft',benefits=[],cta='Shop now.',hooks=['Look at this?'],place='Bedroom',hero='Holding the bag',hold='Steady',voice=VOICE,clips=[dict(purpose='x',line=l,beats=[dict(t='0-3s',do='smiles'),dict(t='3-8s',do='nods')]) for l in (['It has a pearl.','Green with gold.','Shop now.'] if k=='pieces' else ['It has a pearl. Shop now.'])],shows=[dict(title='Close '+str(i),picture='The bag',action='The person tilts it') for i in (1,2)] if k=='show' else [],caption='',hashtags=[])
base=P.rt
def rt(s,r):
    u=r.request.url
    if '/functions/v1/ugc-brief' in u: return r.fulfill(json=dict(ok=True,plan=plan(json.loads(r.request.post_data).get('talk','one'))))
    if '/functions/v1/studio-make' in u:
        b=json.loads(r.request.post_data or '{}');A=s.acct
        if b.get('action')=='start':
            pa=b['product_account'];A['starts'].append(pa['slot']);bad=pa['slot']==A['fail'];A['fail']='' if bad else A['fail'];A['jobs'][b['job_id']]=not bad
            A['slots']=[q for q in A['slots'] if (q['signature'],q['slot'])!=(pa['signature'],pa['slot'])]+[dict(signature=pa['signature'],slot=pa['slot'],job_id=b['job_id'],state='retry' if bad else 'done',shoot_id='h1' if pa['slot']=='hero' else 'sh1')]
        s.pv_drafts=A['drafts'];s.pv_slots=A['slots']
        if b.get('action')=='check' and b.get('job_id') in A['jobs']:
            s.calls.append(('studio-make',b));return r.fulfill(json=dict(status='done',url=CLIP,shoot_id='h1' if any(q['job_id']==b['job_id'] and q['slot'] in('hero','picture0','picture1') for q in A['slots']) else 'sh1',job_id=b['job_id']) if A['jobs'][b['job_id']] else dict(status='failed',error='no',account_retry=True))
    return base(s,r)
P.rt=rt
SHORT="window.vdJoin=vdJoin=async(u)=>{window.JOINED=u.length;return{url:u[0],ext:'mp4',phone:true}};window.shootUrl=async()=>'data:image/png;base64,iVBORw0KGgo=';0"
def yes(p): p.wait_for_selector('#payGo',timeout=15000);p.wait_for_timeout(900);w=p.inner_text('.pay-box');p.click('#payGo');p.wait_for_selector('.pay-ov',state='detached');return w
def device(b,phone,acct):
    d=seed();d['my_products']=[dict(id='1',title='Pearl Pendant Bag',image_path='photo',created_at='2026-12-17',details='A bag')];d['shoot_list'].append(dict(id='h1',user_id='u1',title='h',category='x',character_id='c1',picture_path='pp',video_path=None,scene='s',created_at='2026-12-12T00:00:00Z'))
    P.acct=acct;x=P(b,phone,d,ls={'dc_guide_off':'1'});x.acct=acct;x.pv_drafts=acct['drafts'];x.pv_slots=acct['slots'];x.p.set_default_timeout(20000);x.p.on('dialog',lambda q:q.accept());return x
def enter(x):
    p=x.p;x.ev(SHORT);p.evaluate("location.hash='#products'");p.click('#ugcDoor');p.wait_for_selector('#sbBox .pv-grid button');p.locator('#sbBox .pv-grid button',has_text='Pearl').first.click();p.wait_for_function("pvCloud.get(ugc)?.ready");p.wait_for_timeout(700)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--autoplay-policy=no-user-gesture-required'])
    for kind,say in (('pieces','Use three clips.'),('one','Talk to the camera'),('show','Talk with two close-ups')):
        A=dict(drafts={},slots=[],jobs={},starts=[],fail='clip1' if kind=='pieces' else '');x=device(b,True,A);p=x.p;enter(x)
        p.locator('#pvVision').fill(say);p.click('#pvPrepare');p.wait_for_selector('#pvReview');ok(kind+': the right plan',x.ev('ugc.plan.talk')==kind,x.ev('ugc.plan.talk'))
        p.locator('#pvReview button',has_text='I love it').click();p.locator('#ugcPlan button',has_text='Make the picture').click();yes(p);p.wait_for_selector('#ugcHero img')
        p.click('#pvCreateVideo');yes(p)
        if kind=='pieces':
            p.wait_for_function("/Create my video/.test(document.querySelector('#pvCreateVideo').textContent)&&!document.querySelector('#pvCreateVideo').disabled",timeout=60000);p.wait_for_timeout(900);full=len(A['starts'])
            p.reload();p.wait_for_timeout(900);enter(x);q=p.inner_text('#pvCreateVideo');ok('one clip failed, page refreshed: only that clip is priced',len(re.findall(r'clip',''.join(A['starts'])))==3 and x.ev("pvShowParts(ugc,ugc.showRun).length")==1,q)
            p.click('#pvCreateVideo');yes(p);ok('only the failed clip was filmed again',A['starts'][full:]==['clip1'] or not p.wait_for_timeout(2500) and A['starts'][full:]==['clip1'],A['starts'])
        if kind=='one': p.wait_for_function("/Video saved|Show my video/.test(document.querySelector('#pvCreateVideo').textContent)",timeout=60000)
        else: p.wait_for_selector('#pvCreateVideo:has-text("Finish my video"):not([disabled])',timeout=60000)
        p.wait_for_timeout(1200);n=len(A['starts'])
        p.reload();p.wait_for_timeout(900);enter(x);t=p.inner_text('#pvCreateVideo');ok(kind+': refreshed, her clips are still hers, no price',('Finish my video · free' in t) if kind!='one' else ('free' in t or 'saved' in t),t)
        y=device(b,False,A);enter(y);t=y.p.inner_text('#pvCreateVideo');ok(kind+': another device, no price',('Finish my video · free' in t) if kind!='one' else ('free' in t or 'saved' in t),t)
        if kind!='one':
            y.p.click('#pvCreateVideo');y.p.wait_for_function("/under Finished videos/.test(document.querySelector('#ugcPlan').textContent)",timeout=60000);ok(kind+': joined there, nothing filmed or charged',len(A['starts'])==n and not y.p.locator('#payGo').count() and y.ev('JOINED')==(3 if kind=='pieces' else 1),(A['starts'],n))
        # a record written before this rule, with its details in the old order, still counts
        for q in A['slots']: q['signature']=json.dumps(jsonb(json.loads(q['signature']))[::1],separators=(',',':'),ensure_ascii=False)
        z=device(b,True,A);enter(z);t=z.p.inner_text('#pvCreateVideo');ok(kind+': an older paid record is still recognized',not re.search(r'\\d+ credits|¢',t),t)
        ok(kind+': no page errors',not (x.errs+y.errs+z.errs),(x.errs+y.errs+z.errs)[:2]);[q.ctx.close() for q in (x,y,z)]
    b.close()
print(sum(res),'of',len(res))
