# 💋 Lip Combo in Tap & Go: closed shows the older template, open sets up the recipe. One approval, one charge, pictures checked before filming. No credits used.
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from t import *
PX='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
class L(P):
    open_=True; bal=500; lost=False; active='none'; approved=0; gate=None; made=0; uploads=0; quotes=[]
    def rt(s,r):
        u=r.request.url
        if '/functions/v1/studio-make' in u:
            b=json.loads(r.request.post_data or '{}'); a=b.get('action'); o=None
            if a=='wallet': o={'ok':True,'on':True,'balance':s.bal,'packs':[],'history':[],'own_key_ok':False,'test':False,'prices':{'budget':6,'gpt':9,'picture_markup':1.5,'video_markup':1.5,'per_second':{'15':93}}}
            if a=='director_capability': o={'ok':True,'open':s.open_}
            if a=='director_active': o={'ok':True,'status':s.active,'run_id':'r0','recipe':'combo'} if s.active!='none' else {'ok':True,'status':'none'}
            if a=='import_pic' and b.get('target')=='director': s.uploads+=1; assert b['image'].startswith('data:image/jpeg'); o={'ok':True,'path':f'u1/director/{s.uploads}'}
            if a=='director_quote': s.quotes=s.quotes+[b]; o={'ok':True,'run_id':'r1','max':200,'picture_count':8,'clip_count':4,'recipe':'combo','open':True}
            if a=='director_approve':
                s.approved+=1; s.active='paid'
                if s.lost: s.lost=False; return r.abort()
                o={'ok':True,'balance':s.bal-200}
            if a=='director_status': o={'ok':True,'status':'paid' if s.approved else 'planned','run_id':'r1','recipe':'combo'}
            if a=='director_next': o={'ok':True,'status':'approve','gate':'look' if not s.made else 'pictures','run_id':'r1','fixes_left':2,'open':True,'pictures':[{'job_id':f'j{i}','label':'Picture '+str(i),'order':i,'url':PX,'fixed':False} for i in range(8 if s.made else 1)]}
            if a=='director_answer': s.made=1; o={'ok':True,'status':'paid'} if b['use'] else {'ok':True,'status':'stopped','charged':9}
            if o is not None: s.calls.append(('studio-make',b)); return r.fulfill(content_type='application/json',body=json.dumps(o))
        return super().rt(r)
db=seed(); db['characters']+=[C('m1','Kofi',lock='A man in his 30s. Brown skin.')]; db['stylist_hidden']=[]; db['stylist_cards']=[]
db['my_products']=[dict(id='pr1',user_id='u1',title='Cherry Gloss',image_path='x',created_at='2026-12-01')]
def go(b,ph=False,hash='#ready/lip-combo',ls=None,**k):
    X=type('X',(L,),k); return X(b,phone=ph,db=json.loads(json.dumps(db)),key=False,hash=hash,ls=dict({'dc_ready_want':'c9'},**(ls or {})))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    g=go(b,open_=False); g.p.wait_for_selector('.rd-one h1'); g.p.wait_for_timeout(1200); ok('closed: the older template still opens',g.p.locator('.lcb').count()==0 and '15 seconds' in g.p.inner_text('.rd-one')); ok('closed: no page errors',not g.errs,g.errs)
    for ph in (False,True):
        t='phone ' if ph else 'desk '; g=go(b,ph); q=g.p; q.wait_for_selector('.lcb-set'); 
        ok(t+'4 color combos, Ann\'s first',q.locator('.lcb-set').count()==4 and q.locator('.lcb-set').first.get_attribute('aria-pressed')=='true')
        ok(t+'fits the screen',q.evaluate('document.documentElement.scrollWidth<=innerWidth'))
        ok(t+'pictures all load',q.evaluate("[...document.querySelectorAll('.lcb-dots img')].every(i=>i.complete&&i.naturalWidth>0)"))
        ok(t+'price before anything',"Up to 200 credits" in q.inner_text('.lcb'))
        if os.environ.get('SHOT'): q.screenshot(path=os.environ['SHOT']+t.strip()+'.png',full_page=True)
        q.click('[data-set="berry"]'); q.click('#lcbGo'); q.wait_for_selector('.cc-bgpop'); Q=g.quotes[-1]
        ok(t+'3 pictures go up, recipe asked for',g.uploads==3 and Q['recipe']=='combo' and all(Q['refs'][r]['kind']=='upload' for r in ('liner','color','gloss')) and Q['character_id']=='c9' and sum(x['seconds'] for x in Q['shots'])==15,Q)
        ok(t+'nothing approved yet',g.approved==0)
        if ph: q.get_by_text('Back without spending').click(); ok(t+'back spends nothing',g.approved==0 and q.locator('.vc-ov').count()==0); q.click('#lcbGo'); q.wait_for_selector('.cc-bgpop'); ok(t+'same pictures are not sent twice',g.uploads==3)
        q.wait_for_timeout(700); q.get_by_text('Yes, use up to 200 credits').dblclick(); q.get_by_text('Do you like this lip look?').wait_for()
        ok(t+'one approval',g.approved==1,g.approved); q.get_by_role('button',name='Yes, make the rest').click(); q.get_by_text('Check your pictures').wait_for(); ok(t+'8 pictures to check before filming',q.locator('.lc-cell').count()==8)
        if os.environ.get('SHOT') and ph: q.screenshot(path=os.environ['SHOT']+'check.png')
        ok(t+'no page errors',not g.errs,g.errs)
    g=go(b,lost=True); q=g.p; q.click('#lcbGo'); q.wait_for_selector('.cc-bgpop'); q.wait_for_timeout(700); q.get_by_text('Yes, use up to 200 credits').click(); q.get_by_text('Do you like this lip look?').wait_for(); ok('lost connection at approval: carries on, approved once',g.approved==1)
    g=go(b,bal=50); q=g.p; q.click('#lcbGo'); q.wait_for_selector('.cc-bgpop'); ok('too few credits: offers more, no approve button',q.get_by_text('Get more credits').count()>0 and q.get_by_text('Yes, use up to').count()==0)
    g=go(b,active='paid',approved=1); q=g.p; q.wait_for_timeout(1500); ok('one already going: opens it instead of a second',q.get_by_text('Open the lip combo I started').count()==1 or q.locator('.cc-bgpop,.cc-bgbar').count()>0); ok('and asks no new price',not g.quotes)
    g=go(b,ls={'dc_ready_want':'m1'}); g.p.wait_for_timeout(1500); ok('a man: asks for a woman character',"women's lips" in g.p.inner_text('.rd-one') and g.p.locator('#lcbGo').count()==0)
    g=go(b,ls={'dc_ready_prod':'pr1'}); q=g.p; q.wait_for_selector('.lcb-own[open]'); q.click('#lcbGo'); q.wait_for_selector('.cc-bgpop'); ok('her gloss from My Products is used as the gloss',g.quotes[-1]['refs']['gloss']=={'kind':'product','id':'pr1'} and g.uploads==2,g.quotes[-1]['refs'])
    b.close()
print(sum(res),'of',len(res))
