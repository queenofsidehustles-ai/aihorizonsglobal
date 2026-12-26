# A place the story goes back to is made once, empty, before its first scene picture, and it is in the price (desktop and phone). Nothing here reaches a paid service.
from t import *
from drama_w import W
from story4 import db,scenes
class F(W):
    ok=True
    def rt(s,r):
        if '/functions/v1/studio-story' in r.request.url:
            b=json.loads(r.request.post_data or '{}'); a=b.get('action')
            if a=='set_card':
                s.calls.append(('studio-story',b)); s.p.evaluate("p=>{DB.story_sets=(DB.story_sets||[]).concat({id:'t'+Date.now(),series_id:'s1',place:p,place_key:p.toLowerCase(),card_text:'card',picture_path:null});0}",b['place']); return r.fulfill(json=dict(ok=True,set=dict(id='t')))
            if a=='set_start': s.calls.append(('studio-story',b)); return r.fulfill(json=dict(ok=True,task_id='t',job_id='j') if s.ok else dict(error='It broke.'))
            if a=='set_check':
                s.p.evaluate("p=>{DB.story_sets.filter(t=>t.place===p).forEach(t=>t.picture_path='set/1');0}",b['place']); return r.fulfill(json=dict(status='done',url='x'))
        return super().rt(r)
    def acts(s): return [b['action'] for f,b in s.calls if b.get('action') in ('set_start','start')]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '
        def start(sc,ok_=True):
            d=db(sc=sc); d['story_sets']=[]; x=F(b,phone,d,hash='#story'); x.ok=ok_; p=x.p; p.wait_for_timeout(900)
            x.ev("(async()=>{sr.cur=sr.list[0];sr.ep=1;await srLoadScenes();srGo('pics')})()"); p.wait_for_timeout(1200); return x,p
        x,p=start(scenes()); T=p.wait_for_timeout; q=x.ev("[srPlacesFirst(sr.cur,sr.scenes),srPlaceCents(sr.cur,['a']),srCents(sr.cur,[sr.scenes[0]])]"); t=p.inner_text('#srNext')
        ok(tag+'the kitchen is asked for once',q[0]==['Kitchen'],q); ok(tag+'its price is on the button','6 credits' in t,(t,q)) # 3 for the place, 3 for the picture
        p.locator('#srNext button').first.click(); p.wait_for_selector('.pay-ov'); w=p.inner_text('.pay-box'); ok(tag+'she is told before she pays','Kitchen first, so it stays the same in every scene' in w and '6 credits' in w,w); ok(tag+'nothing is made before her yes',not x.acts())
        T(700); p.click('#payGo'); T(13000); ok(tag+'the place, then the scene',x.acts()==['set_start','start'],x.acts()); ok(tag+'not asked for again',x.ev("srPlacesFirst(sr.cur,sr.scenes.filter(s=>!s.picture_path))")==[]); ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
        x,p=start(scenes(),False); p.locator('#srNext button').first.click(); p.wait_for_selector('.pay-ov'); p.wait_for_timeout(700); p.click('#payGo'); p.wait_for_timeout(2500); ok(tag+'the place fails: no scene is paid for, the button is back',x.acts()==['set_start'] and p.locator('#srNext button').first.is_enabled(),x.acts()); x.ctx.close()
        s=scenes(); [q.update(place=f'Room {i}') for i,q in enumerate(s)]; x,p=start(s); ok(tag+'a place seen once is drawn in its scene',x.ev("srPlacesFirst(sr.cur,sr.scenes)")==[]); x.ctx.close()
        x,p=start(scenes(4,1)); ok(tag+'an episode already begun is left alone',x.ev("srPlacesFirst(sr.cur,sr.scenes)")==[])
        # the cast page shows her side views beside her face
        n=x.ev("""(async()=>{const c=sr.chars.find(c=>c.name==='Kofi Mensah');c.face_path='u1/closeup/k';c.sheet_path='s/k';c.pack={facehold_board:'u1/closeup/k-angles-1'};const asked=[],old=shootUrl;shootUrl=async p=>{asked.push(p);return old(p)};shUrlFor=async()=>old('x');const b=await srCastPage(sr.cur,[c]);shootUrl=old;return [asked,b.size>2000]})()"""); ok(tag+'the cast page carries the side views','u1/closeup/k-angles-1' in n[0] and n[1],n); ok(tag+'no page errors, cast page',not x.errs,x.errs); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
