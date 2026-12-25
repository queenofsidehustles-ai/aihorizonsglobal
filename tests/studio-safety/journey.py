from t import *
SH=os.environ.get('SHOTS','/tmp/studio-shots/'); os.makedirs(SH,exist_ok=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '; W=lambda n:p.wait_for_timeout(n*1000)
        x=P(b,phone,hash='#story',ls={'dc_lessons_done':'[1,2]'}); p=x.p; W(1)
        # 5 drafts
        p.locator('button',has_text='Start a new series').click(); W(.3); ok(tag+'nothing claims saved before typing','Your idea is saved' not in p.inner_text('#sr') and 'Kept on' not in p.inner_text('#srKept'))
        p.fill('#srIdea','Two sisters fight over a shop'); W(.2); kept='Kept on this device' in p.inner_text('#srKept'); p.locator('.sr-foot button',has_text='Next').click(); W(.3); p.locator('.sr-pickrow button').first.click(); p.locator('.sr-o',has_text='Thriller').click(); W(.2); ok(tag+'says kept only after keeping',kept and 'Thriller' in x.ev("localStorage['dc_sr_draft_u1']"))
        p.reload(); p.wait_for_selector('#srDraft'); p.locator('#srDraft').screenshot(path=SH+tag.strip()+'-draft.png'); p.locator('button',has_text='Resume draft').click(); W(.3); ok(tag+'refresh: idea and taps come back',x.ev('sr.view')=='quick' and 'Thriller' in p.inner_text('.sr-pickrow') and x.ev('sr.idea')=='Two sisters fight over a shop'); p.go_back(); W(.4); p.locator('.sr-navln button',has_text='My idea').click() if x.ev('sr.view')=='quick' else None; x.ev("sr.view==='idea'||srDraftOpen(srDraftGet());sr.view==='idea'||srGo('idea');0"); W(.3); ok(tag+'the idea is in its box',p.input_value('#srIdea')=='Two sisters fight over a shop')
        x.ev("location.hash='#help'"); W(.5); ok(tag+'help desk shows the way back',p.locator('#backPill').inner_text()=='← Back to my series'); ok(tag+'help says what it costs','under 1¢ a question' in p.inner_text('[data-pane=help]')); p.click('#backPill'); W(1); ok(tag+'back to the same form',p.locator('#srIdea').count()==1 and 'sisters' in p.input_value('#srIdea'))
        # 22 dice undo
        p.locator('.sr-foot button',has_text='Next').click(); W(.3); p.locator('.sr-pickrow button').first.click(); W(.2); p.locator('.sr-help').first.click(); W(.3); p.locator('#toast button',has_text='Put mine back').click(); W(.2); ok(tag+'dice can be undone',p.locator('.sr-o',has_text='Thriller').get_attribute('aria-pressed')=='true')
        x.ev("FAIL.add('story_series:insert')"); p.locator('button',has_text='Write my story').click(); W(.5); ok(tag+'failed save: says so, draft kept',"couldn't save" in p.inner_text('#srSaveErr') and x.ev("!!localStorage['dc_sr_draft_u1']"))
        x.ev("FAIL.clear()"); p.locator('button',has_text='Write my story').click(); W(1); ok(tag+'real save clears the draft','Your story' in p.inner_text('#sr .sr-band') and x.ev('sr.view')=='wait' and not x.ev("localStorage['dc_sr_draft_u1']")); ok(tag+'no page errors',not x.errs,x.errs)
        # 28
        ok(tag+'lessons moved to this member',x.ev("(crDone().size)+'|'+localStorage.getItem('dc_lessons_done')")=='2|null'); x.ev("me={...me,id:'u2'};0"); ok(tag+'next member starts at zero',x.ev("crDone().size")==0); x.ctx.close()
        # 6,21,25,9
        d=seed(); d['story_jobs']=[dict(id='j',series_id='s1',kind='film',episode=1,scene=1,status='unsure')]
        x=P(b,phone,d); p=x.p; x.open_series(); W(.6); t=p.inner_text('#sr'); ok(tag+'series home: story, cast and episodes','My story' in t and 'My cast' in t and 'Your episodes' in t); st=p.locator('.sr-ep .sr-st').all_inner_texts(); ok(tag+'episode states',st==['⚠️ Needs attention','Storyboard ready · 1 scene','Not planned yet'],st); ok(tag+'episode cover shows',p.locator('.sr-ep .sr-cover').count()==1); p.locator('#srEps').scroll_into_view_if_needed(); p.screenshot(path=SH+tag.strip()+'-eps.png')
        x.ev("location.hash='#cast'"); W(.8); ok(tag+'cast: way back','my series' in p.locator('#backPill').inner_text()); p.screenshot(path=SH+tag.strip()+'-castpage.png'); x.ev("location.hash='#story'"); W(1); ok(tag+'Story Room menu reopens the series','Recovery test' in p.inner_text('#sr .sr-band'))
        x.ev("location.hash='#home'"); W(.3); ok(tag+'way back goes away on Home',p.locator('#backPill').count()==0)
        # filter counts + fix button
        x.ev("location.hash='#cast'"); W(.6); x.ev("castSer='s1';castGrid();0"); ok(tag+'series filter: counts and fix button match','Everyone 3' in p.inner_text('#castKinds') and 'Fix the 3 shown' in p.inner_text('#cbCatchUp'),p.inner_text('#castKinds'))
        p.click('#cbCatchUp'); p.wait_for_selector('.pay-ov'); t=p.inner_text('.pay-box'); ok(tag+'fix all: filtered, reuses Bea (3 pictures)','3 pictures' in t and 'Nova' not in t,t); p.click('#payNo')
        # 7
        x.ev("location.hash='#scenes'"); W(1); x.ev("scWho=scAll.find(c=>c.id==='c1');starPick.set(scWho);0"); x.ev("location.hash='#ready'"); p.wait_for_selector('.rd-card'); ok(tag+'templates before character',not p.locator('.rd-who').count()); p.screenshot(path=SH+tag.strip()+'-ready.png')
        g=x.ev("(()=>{const b=document.querySelector('.dcbar').getBoundingClientRect(),t=[...document.body.children].find(e=>/TEST SITE/.test(e.textContent)&&getComputedStyle(e).position==='fixed').getBoundingClientRect();return [b.bottom,t.top]})()"); ok(tag+'test banner clear of the bottom buttons',g[0]<=g[1]+1,g)
        # Tap & Go outfit hold
        p.click('.rd-card[href="#ready/coffee-run"]'); W(2.5); ok(tag+'same character in Tap & Go','Ama' in p.inner_text('.tg-cast [aria-pressed=true]')); n=p.locator('.rd-go'); ok(tag+'Tap & Go page opens',n.count()==1)
        x.calls.clear(); n.click(); p.wait_for_selector('.pay-ov'); t=p.inner_text('.pay-box'); ok(tag+'Tap & Go names character and cost','Ama' in t and '¢' in t,t); p.click('#payNo'); W(.4); ok(tag+'Tap & Go cancel: look still picked, nothing sent',not x.starts() and n.is_enabled()); n.click(); W(.8); p.click('#payGo'); W(2.5); ok(tag+'Tap & Go sends one outfit, no second pause',len([c for c in x.starts() if c.get('mode')=='outfit'])==1 and p.locator('.pay-ov').count()==0,x.starts())
        # 10
        x.ev("mkOk('Ama: ready','Go',()=>{});location.hash='#creations'"); W(.6); ok(tag+'ready note closes when viewed',p.locator('#mkOkBar').count()==0)
        for h in ('home','classroom','cast','builder','scenes','drops','ready','creations','story','myproducts','products','viral','help','community','store'): x.ev(f"location.hash='#{h}'"); W(.5)
        ok(tag+'every page opens with no errors',not x.errs,x.errs); ov=x.ev("document.documentElement.scrollWidth-innerWidth"); ok(tag+'no sideways scroll',ov<=1,ov); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
