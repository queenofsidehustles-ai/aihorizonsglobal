import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from t import *
db=seed(); db['characters']+= [C('c20','Alex'),C('c21','Kofi',lock='A man in his 30s. Brown skin.')]
for i,(t,c,d) in enumerate([('Gym Day','c21','2026-12-16T18:34:00Z'),('Nail Day','c9','2026-12-16T17:27:00Z')]): db['shoot_list'].append(dict(id=f'v{i}',user_id='u1',title=t,category='Ready-made videos',character_id=c,picture_path=f'p{i}',video_path=f'v/{i}.mp4',scene='s',created_at=d))
db['stylist_hidden']=[]; db['stylist_cards']=[]; db['drop_samples']=[]
import json as J
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome') if os.path.exists('/usr/bin/google-chrome') else p.chromium.launch()
    for ph in (False,True):
        g=P(b,phone=ph,db=J.loads(J.dumps(db)),hash='#builder'); q=g.p; tag='phone ' if ph else 'desk '
        q.wait_for_timeout(1200)
        q.fill('#cbName','alex'); q.wait_for_timeout(200)
        ok(tag+'warns while typing',q.is_visible('#cbNameSay'),q.evaluate("document.querySelector('#cbNameSay')?.outerHTML"))
        q.locator('#cbNameSay').scroll_into_view_if_needed()
        n0=q.evaluate("DB.characters.length"); q.evaluate("document.querySelector('#cbSave').click()"); q.wait_for_timeout(400)
        ok(tag+'kept Alex untouched',q.evaluate("DB.characters.find(c=>c.id==='c20').status")=='kept' and q.evaluate("DB.characters.length")==n0)
        q.click('#cbNameSay .chip >> nth=0'); q.wait_for_timeout(200); ok(tag+'tap a free name',q.input_value('#cbName')=='alex Brooks' and not q.is_visible('#cbNameSay'),q.input_value('#cbName'))
        q.evaluate("[...document.querySelectorAll('[data-cb=tattoo] button')].slice(0,4).forEach(b=>{const t=b.textContent;[...document.querySelectorAll('[data-cb=tattoo] button')].find(x=>x.textContent===t).click()})")
        lk=q.evaluate("cbLock()"); ok(tag+'three tattoos at most, in the look',q.evaluate("cb.tattoo.length")==3 and 'rose tattoo on the inside of the left forearm' in lk,lk)
        q.evaluate("document.querySelector('[data-cb=tattoo]').closest('.acc').classList.remove('closed')"); q.locator('[data-cb=tattoo]').scroll_into_view_if_needed()
        q.evaluate("document.querySelector('#cbSave').click()"); q.wait_for_timeout(600); ok(tag+'new one saved',q.evaluate("DB.characters.some(c=>c.name==='alex Brooks'&&/tattoo/.test(c.lock))"))
        q.evaluate("castEdit(cbChars.find(c=>c.id==='c20'))"); q.wait_for_timeout(900); ok(tag+'editing Alex herself: no warning',q.input_value('#cbName')=='Alex' and not q.evaluate("cbNameCheck()"))
        q.evaluate("location.hash='#ready'"); q.wait_for_selector('.rd-show',timeout=8000); q.wait_for_timeout(1200)
        ok(tag+'my videos row',q.evaluate("[...document.querySelectorAll('.rd-show')].find(x=>/My Tap/.test(x.textContent)&&!x.hidden)?.innerText||''").find('Gym Day')>0, q.evaluate("document.querySelector('#rdBox').innerText.slice(0,300)"))
        q.evaluate("[...document.querySelectorAll('.rd-show')].find(x=>/My Tap/.test(x.textContent)).scrollIntoView()")
        q.evaluate("[...document.querySelectorAll('.rd-show')].find(x=>/My Tap/.test(x.textContent)).querySelector('.rd-tile').click()"); q.wait_for_timeout(300); a=q.inner_text('.zm-n'); q.click('.zm-next'); ok(tag+'arrows through hers',a!=q.inner_text('.zm-n') and '2 of 2' in q.inner_text('.zm-n'),a+'|'+q.inner_text('.zm-n')); q.keyboard.press('Escape')
        # gym video, a man
        q.evaluate("localStorage.setItem('dc_ready_want','c21')"); gid=q.evaluate("READY.list.find(m=>m.t==='Gym Day').id") if q.evaluate("typeof READY!=='undefined'") else 'gym-day'
        q.evaluate(f"location.hash='#ready/{gid}'"); q.wait_for_timeout(1500); q.evaluate("[...document.querySelectorAll('button')].find(b=>/Shop the Closet/.test(b.textContent)).click()"); q.wait_for_timeout(900)
        im=q.evaluate("[...document.querySelectorAll('#rdBox img')].map(i=>i.src.split('/').pop()).filter(s=>/him|active|tennis/.test(s))"); ok(tag+'gym photos for him',any('him-teal' in s for s in im),im)
        # leave the storyboard and come back
        g.open_series('board'); v=q.evaluate("sr.view+sr.ep+(sr.cur&&sr.cur.id)")
        for h in ('#cast','#ready','#help','#drops','#home'):
            q.evaluate(f"location.hash='{h}'"); q.wait_for_timeout(350); q.evaluate("location.hash='#story'"); q.wait_for_timeout(900); ok(tag+'storyboard is still there after '+h,q.evaluate("sr.view+sr.ep+(sr.cur&&sr.cur.id)")==v and q.evaluate("document.querySelectorAll('#sr .sr-card').length")>2,q.evaluate("sr.view+sr.ep"))
        # leave while the writer is busy
        q.evaluate("(async()=>{window.CALLS=0;swCall=b=>b.action==='status'?Promise.resolve({on:true,left:{}}):(CALLS++,new Promise(r=>setTimeout(()=>{for(let i=1;i<4;i++)DB.story_scenes.push({id:'e3'+i,user_id:'u1',series_id:'s1',episode:3,n:i,place:'K',who:'Ama',line:'x',action:'y',picture_prompt:'p',film_prompt:'f',picture_path:null,filmed:false,film_fix:[]});keepDB();r({ok:true})},5000)));const x=sr.list.find(z=>z.id==='s1');sr.cur=x;x.episodes.push({n:3,title:'Three',hook:'h',cliffhanger:'c'});DB.story_series[0].episodes=x.episodes;sr.ep=3;await srLoadScenes();location.hash='#story';srGo('board')})()"); q.wait_for_timeout(700)
        q.evaluate("[...document.querySelectorAll('#sr button')].find(b=>/Storyboard it here/.test(b.textContent)).click()"); q.wait_for_timeout(500)
        q.evaluate("location.hash='#ready'"); q.wait_for_timeout(700); q.evaluate("location.hash='#story'"); q.wait_for_timeout(1200)
        tx=q.evaluate("document.querySelector('#sr').innerText"); ok(tag+'comes back to "Planning every scene"','Planning every scene' in tx,tx[:300]); ok(tag+'button stays off',q.evaluate("[...document.querySelectorAll('#sr button')].find(b=>/Storyboard it here/.test(b.textContent))?.disabled"))
        q.wait_for_timeout(4500); ok(tag+'scenes show by themselves, asked once',q.evaluate("sr.scenes.length")==3 and q.evaluate("CALLS")==1,q.evaluate("[sr.scenes.length,CALLS]"))
        ok(tag+'no page errors',not g.errs,g.errs[:3])
    b.close()
print(sum(res),'/',len(res))
