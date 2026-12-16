from t import *
with sync_playwright() as pw:
    d=seed(); d['story_scenes']=d['story_scenes'][:3]
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox']); x=P(b,db=d); p=x.p; W=lambda n:p.wait_for_timeout(n*1000)
    x.lose=True; x.ev("window.R=0;mkRun({mode:'scene',character_id:'c9',title:'Lost',scene:'s'},()=>{}).then(r=>window.R=r&&r.job_id||'none');0"); W(.8); p.click('#payGo'); W(12); ids={c.get('job_id') for f,c in x.calls if c.get('action') in('start','check')}; ok('lost answer: one start, then looks for that same job',len(x.starts())==1 and len(ids)==1,(len(x.starts()),ids)); x.lose=False
    x.calls.clear(); x.open_series(); p.locator('button',has_text='Storyboard all episodes').click(); p.wait_for_selector('.pay-ov') if p.locator('#srAllBoards').is_visible() else None
    ok('storyboard all asks for the total',p.locator('.pay-ov').count()==1 or not p.locator('#srAllBoards').is_visible()); 
    if p.locator('.pay-ov').count(): p.click('#payNo')
    x.ev("location.hash='#drops'"); W(2.5); r=x.ev("(()=>{window.Q=dropsBridge.approve({bulk:true,who:'Nova',what:'Make 9 sample pictures',cents:18});return document.querySelector('.pay-box').innerText})()"); ok('looks gallery batch total','about 18¢' in r and 'Make 9' in r,r); p.click('#payNo')
    x.ev("mkRun({mode:'scene',character_id:'c9',title:'H',scene:'s'},()=>{});Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});0"); x.calls.clear(); W(7); ok('countdown waits while she is on another tab',not x.starts()); x.ev("Object.defineProperty(document,'hidden',{get:()=>false,configurable:true});0"); W(6); ok('and goes on when she is back',len(x.starts())==1)
    x.ctx.close(); x=P(b,key=False); p=x.p; x.ev("mkRun({mode:'scene',character_id:'c9',title:'H',scene:'s'},()=>{});0"); p.wait_for_timeout(1200); ok('no key: asks for the key, no pause, nothing sent',not x.starts() and p.locator('.pay-ov').count()==0 and p.locator('.vc-ov').count()==1)
    ok('no page errors',not x.errs,x.errs); b.close()
print(sum(res),'of',len(res))
