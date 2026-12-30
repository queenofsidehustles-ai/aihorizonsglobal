# Storyboards keep going after she leaves the page: one tap starts them on the server, the page shows progress, and comes back to it.
from t import *
def W(s): time.sleep(s)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    for phone in (False,True):
        tag='phone ' if phone else 'desk '
        x=P(b,phone); p=x.p; p.add_style_tag(content='#dmHint,#dmFab,#dmPanel{display:none!important}')
        x.ev("DB.story_series.find(r=>r.id==='s1').episodes.push({n:4,title:'Four',hook:'h',cliffhanger:'c'});0"); x.open_series(); W(1)
        ok(tag+'storyboard-all says you can leave','You can leave the page' in p.inner_text('#srAllBoards'))
        ok(tag+'card visible',x.ev("!document.querySelector('#srAllBoards').hidden")); x.calls.clear(); p.locator('#srAllBoards button',has_text='Storyboard all episodes').click(); W(1.2)
        if p.locator('#payGo').count() and p.locator('#payGo').is_visible(): p.click('#payGo')
        p.wait_for_function("(document.querySelector('#srAllBoards')||{}).innerText && document.querySelector('#srAllBoards').innerText.includes('background')",timeout=15000); W(.3)
        c=[bb for f,bb in x.calls if bb.get('action')=='storyboard']
        ok(tag+'one background call for the missing episode',len(c)==1 and c[0].get('background') is True and c[0].get('episode')==3 and c[0].get('rest')==[4],c)
        t=p.inner_text('#srAllBoards'); ok(tag+'shows it keeps going','in the background' in t and 'You can leave this page' in t,t)
        ok(tag+'remembered',x.ev("!!sbBgGet()['s1']"))
        # leave and come back
        x.ev("location.hash='#home'"); W(1); x.open_series(); W(1.5)
        t=p.inner_text('#srAllBoards'); ok(tag+'progress shows again after coming back','in the background' in t and '0 of 2' in t,t)
        # the server finishes episode 3
        x.ev("DB.story_scenes.push(Object.assign({},DB.story_scenes[0],{id:'e3',episode:3,n:1,picture_path:null}));0"); W(9)
        t=p.inner_text('#srAllBoards'); ok(tag+'counts one done','1 of 2' in t,t)
        x.ev("DB.story_scenes.push(Object.assign({},DB.story_scenes[0],{id:'e4',episode:4,n:1,picture_path:null}));0"); W(9)
        st=p.locator('.sr-ep .sr-st').all_inner_texts(); ok(tag+'episode 3 shows its storyboard',any('Storyboard ready' in s or 'Make the pictures' in s for s in st[2:3]) or 'Awaiting storyboard' not in ' '.join(st),st)
        ok(tag+'forgotten once done',x.ev("!sbBgGet()['s1']"))
        # single episode card
        x.ev("DB.story_scenes=DB.story_scenes.filter(r=>r.episode<3);localStorage.removeItem('dc_sb_bg');0")
        x.open_series('board') if False else None
        x.ev("(async()=>{sr.cur=sr.list.find(x=>x.status==='written');sr.ep=3;sr.scenes=[];srGo('board')})()"); W(1.5)
        x.calls.clear(); btn=p.locator('button',has_text='Storyboard it here')
        ok(tag+'single card shown',btn.count()>0)
        x.ev("document.querySelectorAll('#swSample').forEach(i=>i.checked=false);0")
        if btn.count(): btn.first.click(); W(1.5)
        c=[bb for f,bb in x.calls if bb.get('action')=='storyboard']; ok(tag+'single episode in background',c and c[-1].get('background') is True and c[-1].get('episode')==3,c)
        ok(tag+'single says can leave','You can leave this page' in p.inner_text('#sr'))
        x.ev("DB.story_scenes.push(Object.assign({},DB.story_scenes[0],{id:'e3',episode:3,n:1,picture_path:null}));0"); W(10)
        ok(tag+'single card opens the storyboard','Storyboard it here' not in p.inner_text('#sr'), p.inner_text('#sr')[:300])
        # out of credits: said plainly, nothing left planning
        x.ev("DB.story_scenes=DB.story_scenes.filter(r=>r.episode<3);localStorage.removeItem('dc_sb_bg');0"); x.sw_nocredits=True
        x.ev("(async()=>{sr.cur=sr.list.find(x=>x.status==='written');sr.ep=3;sr.scenes=[];srGo('board')})()"); W(1.5)
        x.ev("document.querySelectorAll('#swSample').forEach(i=>i.checked=false);0"); p.locator('button',has_text='Storyboard it here').first.click(); W(1.5)
        ok(tag+'out of credits said plainly','out of Molew Studio credits' in p.inner_text('#sr'), p.inner_text('#sr')[:300])
        ok(tag+'nothing left planning',x.ev("!sbBgGet()['s1']"))
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print('ALL PASS' if all(res) else f'{res.count(False)} FAILED')
