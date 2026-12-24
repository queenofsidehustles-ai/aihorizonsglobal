"""Podcast Reel: a take that was filmed is never paid for twice. Joining fails, the page is refreshed or closed while filming, or the check can't be
reached: nothing new may start by itself. Pretend service, no credits. The last part joins real little clips."""
import subprocess
from t import *
POD={'title':'Keep going','hooks':['Most people quit too early.','Tired? Listen.','Nobody tells you this.'],'takes':[{'line':'You start, it gets quiet, and you think nobody cares. That quiet part is where it is being built.','beats':[{'t':'0-4s','do':'leans in'}]},{'line':'So do one small thing today. What will yours be?','beats':[]}],'voice':{'accent':'Ghanaian','tone':'warm','pace':'calm','emotion':'hopeful'},'caption':'Keep going.','hashtags':['#AIgenerated']}
os.makedirs('/tmp/podclips',exist_ok=True)
def clip(n,color,secs,hz):
    f=f'/tmp/podclips/{n}.mp4'
    if not os.path.exists(f): subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i',f'color={color}:s=180x320:r=15:d={secs}','-f','lavfi','-i',f'sine={hz}:d={secs}','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest',f],check=True)
    return 'data:video/mp4;base64,'+base64.b64encode(open(f,'rb').read()).decode()
SHORT=clip('red3','red',3,440)
base=P.rt
def rt(s,r):
    u=r.request.url
    if '/functions/v1/ugc-brief' in u: return r.fulfill(json=dict(ok=True,plan=POD))
    if '/functions/v1/studio-make' in u:
        b=json.loads(r.request.post_data or '{}');a=b.get('action')
        if a=='start' and b.get('mode')=='move': s.jobs[b['job_id']]='done' if not s.slow else 'working'
        if a=='check' and b.get('job_id') in s.jobs:
            s.calls.append(('studio-make',b));st=s.jobs[b['job_id']]
            if s.down: return r.abort()
            return r.fulfill(json=dict(status='done',url=SHORT,shoot_id='sh1',job_id=b['job_id']) if st=='done' else dict(status='failed',error='no') if st=='failed' else dict(status='working'))
    return base(s,r)
P.rt=rt
def moves(x): return len([1 for f,b in x.calls if b.get('action')=='start' and b.get('mode')=='move'])
def yes(p): p.wait_for_selector('#payGo',timeout=15000);p.wait_for_timeout(900);w=p.inner_text('.pay-box');p.click('#payGo');p.wait_for_selector('.pay-ov',state='detached');return w
PIC="(()=>{const c=document.createElement('canvas');c.width=300;c.height=400;const u=c.toDataURL('image/png');window.shootUrl=async()=>u;})()"
BREAK="window.REAL=window.REAL||vdJoin;vdJoin=async()=>{throw Error('too busy')};0"
said=lambda p:p.inner_text('#podPlan')
def back(x):
    p=x.p;p.reload();p.wait_for_selector('#app:not([hidden])');p.wait_for_timeout(1500);x.ev(PIC);x.ev('resumeProject(lastProject())');p.wait_for_selector('#podFilm',timeout=15000)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--autoplay-policy=no-user-gesture-required'])
    for ph in (False,True):
        tag='phone ' if ph else 'desk '
        x=P(b,ph,ls={'dc_guide_off':'1'});x.jobs={};x.slow=x.down=False;p=x.p;x.ev(PIC);x.ev("location.hash='#scenes'");p.wait_for_timeout(1200)
        p.locator('.pics-sw button',has_text='Podcast reel').click();p.wait_for_selector('#sbBox textarea');p.fill('#sbBox textarea','why people quit');p.locator('#sbBox button',has_text='Write my script').click();p.wait_for_selector('#podPlan')
        p.locator('#podPlan button',has_text='Make the podcast picture').click();yes(p);p.wait_for_selector('#podHero img')
        # joining fails
        x.ev(BREAK);p.click('#podFilm');yes(p);p.wait_for_function("/didn't work this time/.test(document.querySelector('#podPlan').textContent)",timeout=60000);t1=said(p)
        ok(tag+'join failed: says free, and never sends her to another computer','Nothing needs to be filmed or paid for again' in t1 and 'on a computer' not in t1 and moves(x)==2,t1[-400:]);ok(tag+'the button says free','free' in p.inner_text('#podFilm'),p.inner_text('#podFilm'))
        p.click('#podFilm');p.wait_for_timeout(3000);ok(tag+'same page: joins again, no price, nothing filmed',not p.locator('#payGo').count() and moves(x)==2,moves(x))
        # refreshed
        back(x);ok(tag+'after a refresh: the button says already filmed','already filmed' in p.inner_text('#podFilm'),p.inner_text('#podFilm'));x.ev(BREAK)
        p.click('#podFilm');p.wait_for_function("/didn't work this time/.test(document.querySelector('#podPlan').textContent)",timeout=60000);ok(tag+'after a refresh: no price, nothing filmed',not p.locator('#payGo').count() and moves(x)==2,moves(x))
        # can't reach the studio
        back(x);x.down=True;p.click('#podFilm');p.wait_for_function("/nothing new was started or charged/.test(document.querySelector('#podPlan').textContent)",timeout=60000);ok(tag+"can't check the takes: nothing starts, no price",not p.locator('#payGo').count() and moves(x)==2);x.down=False
        # one take really failed: only that one is offered
        k=list(x.jobs);x.jobs[k[1]]='failed';back(x);x.ev(BREAK);p.click('#podFilm');w=yes(p);p.wait_for_function("/didn't work this time/.test(document.querySelector('#podPlan').textContent)",timeout=60000);ok(tag+'one take failed: pays only for that one','1 left to film' in w and moves(x)==3,w[:200])
        # closed while filming
        x.jobs[list(x.jobs)[2]]='failed';x.slow=True;back(x);x.ev(BREAK);p.click('#podFilm');yes(p);p.wait_for_timeout(2500);n=moves(x);back(x);x.ev(BREAK);p.click('#podFilm');p.wait_for_timeout(2500);wait='Still finishing' in said(p);x.jobs[list(x.jobs)[-1]]='done';p.wait_for_function("/didn't work this time/.test(document.querySelector('#podPlan').textContent)",timeout=60000)
        ok(tag+'closed while filming: waits for that take, never films it twice',wait and moves(x)==n==4 and not p.locator('#payGo').count(),(wait,n,moves(x)))
        # another member on the same device sees none of it; then it really joins and is forgotten
        ok(tag+'kept per member',x.ev("(()=>{const m=me;me={id:'u2'};const n=Object.keys(takeIds()).length;me=m;return n===0&&Object.keys(takeIds()).length===2})()"))
        x.ev("vdJoin=window.REAL;0");p.click('#podFilm');p.wait_for_function("/Saved in My creations, under Finished videos/.test(document.querySelector('#podPlan').textContent)",timeout=90000);ok(tag+'then it joins for real, saved once, and the kept takes are cleared',moves(x)==4 and x.ev('Object.keys(takeIds()).length')==0 and x.ev("DB.video_plans.filter(v=>/^podcast-/.test(v.ref)).length")==1,(moves(x),x.ev('Object.keys(takeIds()).length')))
        ok(tag+'no page errors',not x.errs,x.errs[:2]);x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
