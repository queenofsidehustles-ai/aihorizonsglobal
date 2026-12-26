# Telling a whole story in Story Room: typed, spoken, kept, saved, rewritten, swapped, and clean cuts between angles. Nothing here reaches a paid service.
from t import *
from drama_w import W, WRITE
from story4 import db, scenes
LINE="You sold my mother's ring, and you wore it to my wedding."; TOLD="Ama Boateng comes home early. "+"Her sister is packing a bag in the kitchen and will not look up. "*40+'Ama says "'+LINE+'" She leaves the door open.'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '
        def start(d=None):
            global p,x; x=W(b,phone,d,key=False,hash='#story'); p=x.p; p.on('dialog',lambda q:q.accept()); p.wait_for_timeout(900); return x
        T=lambda n:p.wait_for_timeout(n*1000); foot=lambda:p.locator('.sr-foot .sr-btn').first
        start(); x.ev(WRITE); p.locator('#sr button',has_text='Start a new series').click(); T(.3)
        ok(tag+'the page invites a whole story','Or tell the whole story' in p.inner_text('#sr') and x.ev("document.querySelector('#srIdea').maxLength")==6000)
        p.fill('#srIdea','Two sisters fight.'); ok(tag+'one sentence: no extra words',p.locator('#srTold').is_hidden())
        p.fill('#srIdea',TOLD); ok(tag+'whole story: told what happens to it','keeps your events' in p.inner_text('#srTold') and p.input_value('#srIdea')==TOLD)
        if phone: p.screenshot(path='/tmp/told_phone.png')
        x.ev("(()=>{const t=document.querySelector('#srIdea');t.value='a'.repeat(5800);t.dispatchEvent(new Event('input'))})()"); ok(tag+'says how much room is left','200 letters left' in p.inner_text('#srTold')); p.fill('#srIdea',TOLD); T(.3)
        ok(tag+'nothing runs off the side',x.ev('document.documentElement.scrollWidth<=innerWidth+1'))
        p.reload(); T(1.2); p.locator('#srDraft button').first.click(); T(.4); ok(tag+'closed by accident: every word is still there',x.ev('sr.idea')==TOLD and (p.locator('#srIdea').count()==0 or p.input_value('#srIdea')==TOLD)); x.ctx.close()
        start(); x.ev(WRITE); p.locator('#sr button',has_text='Start a new series').click(); T(.3); p.fill('#srIdea',TOLD); foot().click(); T(.3); foot().click(); T(2)
        r=x.ev('DB.story_series.find(z=>z.title==="New title")'); ok(tag+'all of it is saved with the series',r and r['idea']==TOLD,r and len(r['idea'] or ''))
        x.ev("sr.cur=sr.list.find(z=>z.title==='New title');srGo('story');0"); T(.3); x.ev("SAVE=0"); p.fill('#srChange','Make it rain'); p.locator('button',has_text='Change that one thing').click(); T(1.3); m=x.ev('MID.idea'); r=x.ev('DB.story_series.find(z=>z.id===sr.cur.id)')
        ok(tag+'three plain choices, in one place',p.locator('#srDifferent .sr-btn').count()==3 and 'free' in p.inner_text('#srDifferent').lower() and x.ev('document.documentElement.scrollWidth<=innerWidth+1'))
        p.locator('#srDifferent').scroll_into_view_if_needed(); p.locator('#srDifferent').screenshot(path='/tmp/diff_'+tag.strip()+'.png')
        ok(tag+'a change keeps her own words',m.startswith('Rewrite this story') and 'Make it rain' in m and 'HER OWN WORDS:' in m and LINE in m and len(m)<=6000,m[:200]); ok(tag+'and her story comes back untouched',r['idea']==TOLD); ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
        start(db()); x.ev("sr.cur=sr.list[0];srGo('story');0"); T(.6); p.locator('#srDifferent button',has_text='Edit the words').click(); T(.3); ok(tag+'editing the words opens on the story',p.locator('.sr-edit').is_visible()); p.locator('#srDifferent button',has_text='Go back to my idea').click(); T(.4); ok(tag+'start over goes to her idea',x.ev('sr.view')=='idea'); x.ctx.close()
        start(); x.ev(WRITE); x.ev("window.kk=1;0"); p.locator('#sr button',has_text='Start a new series').click(); T(.3); p.fill('#srIdea','Two sisters'); foot().click(); T(.4); ok(tag+'the button shows 8 to 20 credits','8 to 20 credits' in foot().inner_text(),foot().inner_text())
        x.ev("sr.connected=false"); p.locator('#srGptWrite button').click(); T(.9); x.ev("sr.connected=false;sr.gptOpen=true;srDraw()"); T(.3); t=p.inner_text('#sr'); ok(tag+'ChatGPT comes first when she picked it, with how to connect','First time? Connect it once' in t and t.index('Prefer to create with ChatGPT?')<t.index('Changed your mind?'),t[:400])
        if phone: p.screenshot(path='/tmp/gpt_phone.png',full_page=True)
        x.ctx.close()
        # spoken: the mic keeps going to the new limit and says when it is full
        start(); x.ev("window.webkitSpeechRecognition=window.SpeechRecognition=function(){window.REC=this;this.start=()=>{};this.stop=()=>this.onend()};0"); p.locator('#sr button',has_text='Start a new series').click(); T(.3); p.locator('#sr .sr-mic').click()
        say="(n=>{const r=[{transcript:'word '.repeat(n)}];r.isFinal=true;REC.onresult({results:[r]})})"; x.ev(say+'(500)'); ok(tag+'speaking for minutes is kept',x.ev('sr.idea.length')>=2499); x.ev(say+'(1500)'); x.ev('REC.onend()'); ok(tag+'full: says so plainly',x.ev('sr.idea.length')==6000 and "all the room there is" in p.inner_text('#sr')); x.ctx.close()
        # another character in the part: her own story follows, a short idea is left alone
        d=db(); d['story_series'][0]['idea']=TOLD; start(d); x.ev("(async()=>{sr.cur=sr.list[0];await srSwapCast(sr.cur,sr.cur.cast_list[0],sr.chars.find(c=>c.name==='Nova Price'))})()"); T(.8); i=x.ev('DB.story_series[0].idea'); ok(tag+'swap follows into her own story',i.startswith('Nova Price comes home') and 'Ama' not in i and LINE in i,i[:90]); x.ctx.close()
        # a new angle is a clean cut; the same angle, and older episodes, stay as they were
        sc=scenes(5,5); [s.update(picture_prompt=a+s['picture_prompt'],who='Ama') for s,a in zip(sc,['SHOT: close-up. ','SHOT: over the shoulder. ','SHOT: Over the shoulder, night. ','',''])]
        start(db(sc=sc)); x.ev("(async()=>{sr.cur=sr.list[0];sr.ep=1;await srLoadScenes()})()"); T(.4); r=x.ev("sr.scenes.map(s=>srNewAngle(s,sr.cur,{n:1}))"); ok(tag+'clean cut only when the angle changes',r==[True,False,False,False,False],r); ok(tag+'no page errors, angles',not x.errs,x.errs); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
