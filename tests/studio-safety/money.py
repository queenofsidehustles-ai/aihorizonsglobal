from t import *
SH=os.environ.get('SHOTS','/tmp/studio-shots/'); os.makedirs(SH,exist_ok=True); os.makedirs(SH,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '
        x=P(b,phone); p=x.p
        # 1 hold
        x.ev("window.R=0;mkRun({mode:'scene',character_id:'c9',title:'Coffee shop',quality:'gpt',scene:'s'},()=>{}).then(r=>{window.R=r===null?'null':r});0"); p.wait_for_selector('.pay-ov')
        t=p.inner_text('.pay-box'); ok(tag+'hold shows who, what, cost','Nova' in t and 'Coffee shop' in t and 'about 8¢' in t,t); p.screenshot(path=SH+tag.strip()+'-hold.png')
        x.ev("mkRun({mode:'scene',character_id:'c9',title:'Second'},null).then(r=>window.R2=r===null);0"); p.wait_for_timeout(.4*1000); ok(tag+'second request ignored while open',x.ev('window.R2')==True)
        p.click('#payNo'); p.wait_for_timeout(.3*1000); ok(tag+'cancel sends nothing',not x.starts() and x.ev('window.R')=='null')
        x.ev("window.R=0;mkRun({mode:'scene',character_id:'c9',title:'Coffee shop',scene:'s'},()=>{}).then(r=>window.R=r);0"); p.wait_for_selector('#payGo'); p.click('#payGo'); p.wait_for_timeout(.1*1000); ok(tag+'double tap does not count as start',p.locator('.pay-ov').count()==1)
        p.wait_for_timeout(.6*1000); p.dblclick('#payGo',force=True) if p.locator('#payGo').count() else 0; p.wait_for_timeout(1*1000); ok(tag+'start now sends exactly one',len(x.starts())==1 and 'held' not in x.starts()[0],x.starts())
        x.calls.clear(); x.ev("mkRun({mode:'scene',character_id:'c9',title:'Auto',scene:'s'},()=>{});0"); p.wait_for_selector('.pay-ov'); p.wait_for_timeout(3.5*1000); a=len(x.starts()); p.wait_for_timeout(2.6*1000); ok(tag+'starts by itself after 5 seconds, not before',a==0 and len(x.starts())==1,(a,len(x.starts())))
        # Scene picture + Escape
        x.calls.clear(); x.open_series('board'); p.locator('button',has_text='Film all 3').click(); faces_yes(p); t=p.inner_text('.pay-box'); ok(tag+'bulk film: total and no countdown','Film 3 scenes' in t and p.locator('.pay-bar').count()==0,t); p.wait_for_timeout(6*1000); ok(tag+'bulk waits for yes',not x.starts()); p.screenshot(path=SH+tag.strip()+'-bulk.png'); p.keyboard.press('Escape'); p.wait_for_timeout(.3*1000)
        ok(tag+'Escape cancels, button back',not x.starts() and p.locator('button',has_text='Film all 3').is_enabled())
        p.locator('button',has_text='Film all 3').click(); faces_yes(p); p.wait_for_timeout(.7*1000); p.click('#payGo'); p.wait_for_timeout(1.5*1000); ok(tag+'bulk yes films 3 once',len([c for c in x.starts() if c['action']=='film'])==3)
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
        # 2 unsure
        d=seed(); d['story_jobs']=[dict(id='j2',series_id='s1',kind='film',episode=1,scene=2,status='unsure',error='',created_at='2026-12-16T00:00:00Z')]
        x=P(b,phone,d); p=x.p; x.open_series('board'); t=p.inner_text('#sr'); ok(tag+'unsure: no "already started"','already started' not in t and "can't tell if scene 2" in t,t[:0]); p.locator('#srFilmCard').screenshot(path=SH+tag.strip()+'-unsure.png')
        card=p.locator('.sr-card',has=p.locator('text="SCENE 2"')).last; ct=card.inner_text(); ok(tag+'unsure card hides film buttons','Film just' not in ct and 'Film it again' in ct,ct)
        ok(tag+'other scenes still filmable',p.locator('button',has_text='Film all 2').count()==1)
        p.locator('button',has_text="It's not there. Film it again").click(); faces_yes(p); ok(tag+'release needs the tick',p.locator('#payGo').is_disabled()); p.wait_for_timeout(.7*1000); p.screenshot(path=SH+tag.strip()+'-ack.png'); p.check('#payAck'); p.click('#payGo'); p.wait_for_timeout(1.2*1000); f=x.starts(); ok(tag+'released once with again',len(f)==1 and f[0].get('again') is True,f); ok(tag+'unsure: no page errors',not x.errs,x.errs); x.ctx.close()
        # 3/4 cast
        x=P(b,phone); p=x.p; x.open_series('cast'); p.wait_for_function("!/Checking/.test(document.querySelector('#srCastInfo').textContent)"); t=p.inner_text('#srCastAll'); ok(tag+'estimate counts only what is missing (5)','5 pictures left' in t and 'Bea: already has a picture' in t and 'about 10¢' in t,t); p.locator('#srCastAll').screenshot(path=SH+tag.strip()+'-cast.png'); p.screenshot(path=SH+tag.strip()+'-series.png',full_page=True)
        p.locator('button',has_text='Make my whole cast').click(); p.wait_for_selector('#payGo'); p.wait_for_timeout(.7*1000); t=p.inner_text('.pay-box'); ok(tag+'cast total in approval','about 10¢' in t,t); p.click('#payGo'); p.wait_for_timeout(50*1000)
        s=[(c['mode'],c['character_id']) for c in x.starts()]; ok(tag+'Bea: sheet only, 5 starts, none twice',('try_on','c2') not in s and len(s)==5 and len(set(s))==5,s); x.ctx.close()
        for tb in ('make_jobs','characters'):
            x=P(b,phone); p=x.p; x.open_series('cast'); p.wait_for_function("!/Checking/.test(document.querySelector('#srCastInfo').textContent)"); x.ev(f"FAIL.add('{tb}')"); n=x.ev('WRITES.length'); p.locator('button',has_text='Make my whole cast').click(); p.wait_for_timeout(.8*1000); ok(tag+f'{tb} lookup fails: nothing starts or is written',not x.starts() and p.locator('.pay-ov').count()==0 and 'nothing was started' in p.inner_text('#srCastAll') and x.ev('WRITES.length')==n)
            x.ev(f"FAIL.delete('{tb}')"); p.locator('button',has_text='Make my whole cast').click(); p.wait_for_selector('.pay-ov'); ok(tag+f'{tb}: safe retry works',True); x.ctx.close()
        # stale cache: another tab finished Cee's picture and is making Dee
        x=P(b,phone); p=x.p; x.open_series('cast'); p.wait_for_function("!/Checking/.test(document.querySelector('#srCastInfo').textContent)"); x.ev("DB.make_jobs.push({id:'jc',character_id:'c3',mode:'try_on',status:'done',result_path:'r/jc',created_at:'2026-12-16T01:00:00Z'});DB.characters.push({id:'c4',name:'Dee',lock:'A woman',status:'draft',created_at:'2026-12-16',updated_at:'2026-12-16'});DB.make_jobs.push({id:'jd',character_id:'c4',mode:'try_on',status:'working',created_at:new Date().toISOString()})")
        p.locator('button',has_text='Make my whole cast').click(); p.wait_for_selector('.pay-ov'); t=p.inner_text('.pay-box'); ok(tag+'stale page: fresh total of 3','Make 3 pictures' in t and 'Dee: the picture is being made now' in t,t); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
