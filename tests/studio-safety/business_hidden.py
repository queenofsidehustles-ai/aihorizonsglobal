# The business (AI Team) side is put away from members: nobody can land or get stuck on it, and hosts still can use it.
from t import *
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        T='phone ' if phone else 'desktop '
        def studio(x): return x.ev("hqView==='dc' && document.body.classList.contains('only-dc') && !$('homeDc').hidden && $('homeBiz').hidden && $('homeDoors').hidden && localStorage.sos_door==='dc'")
        for old in ('biz','both'):
            d=seed(); d['members'][0]['track']=old
            x=P(b,phone,d,ls=dict(sos_door=old)); x.p.wait_for_timeout(500)
            ok(T+f'saved as {old}: opens the studio',studio(x)); ok(T+f'saved as {old}: account is put right',x.ev("DB.members[0].track")=='dc',x.ev("DB.members[0].track"))
            x.p.goto(U+'?door=biz'); x.p.wait_for_selector('#app:not([hidden])'); x.p.wait_for_timeout(900); ok(T+'old business link: opens the studio',studio(x))
            for h in ('team','kit'):
                x.ev(f"location.hash='#{h}'"); x.p.wait_for_timeout(400); ok(T+f'#{h} goes Home',x.ev(f"document.querySelector('[data-pane={h}]').hidden && !document.querySelector('[data-pane=home]').hidden"))
            x.ev("location.hash='#home'"); x.p.wait_for_timeout(300); x.ev("$('homeMore').open=true"); x.p.wait_for_timeout(200)
            ok(T+'no way in on Home',x.p.locator('[data-setview]:visible').count()==0 and x.p.locator('a[href="#team"]:visible,a[href="#kit"]:visible').count()==0)
            ok(T+'no page errors',not x.errs,x.errs); x.ctx.close()
        x=P(b,phone); x.ev("isHost=true"); x.ev("viewApply()"); x.ev("$('homeMore').open=true"); x.p.wait_for_timeout(200)
        ok(T+'host still sees the card',x.p.locator('#tileTeam').is_visible()); x.p.locator('#tileTeam').click(); x.p.wait_for_timeout(400)
        ok(T+'host can open both sides',x.ev("hqView")=='both'); x.ev("location.hash='#team'"); x.p.wait_for_timeout(400); ok(T+'host can open My AI Team',not x.ev("document.querySelector('[data-pane=team]').hidden")); x.ctx.close()
    # A member marked ai_team bought the AI Team: she keeps both sides, and her choice is remembered.
    import t as T0; T0.STUB=T0.STUB.replace("n==='my_access'?[{member:true,host:false}]:false","n==='my_access'?[{member:true,host:false}]:n==='has_team'")
    for phone in (False,True):
        d=seed(); d['members'][0]['track']='both'
        x=P(b,phone,d,ls=dict(sos_door='dc')); x.p.wait_for_timeout(500); T='ai_team phone ' if phone else 'ai_team desktop '
        ok(T+'opens both sides',x.ev("hqView")=='both' and x.ev("DB.members[0].track")=='both')
        ok(T+'is not a host',x.ev("isHost")==False)
        for h in ('team','kit'):
            x.ev(f"location.hash='#{h}'"); x.p.wait_for_timeout(400); ok(T+f'#{h} opens',not x.ev(f"document.querySelector('[data-pane={h}]').hidden"))
        errs=[e for e in x.errs if 'Access is denied for this document' not in e] # the kit's YouTube frame, blocked offline
        ok(T+'no page errors',not errs,errs); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
