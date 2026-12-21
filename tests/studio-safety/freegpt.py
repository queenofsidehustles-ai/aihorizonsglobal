# Dec 20: free in ChatGPT everywhere (Tap & Go looks, the Closet, Story Room), the Closet's free preview, ElevenLabs voices, repeated names.
import sys,os,base64
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from t import *
PNG=os.path.join(ROOT,'images',sorted(f for f in os.listdir(os.path.join(ROOT,'images')) if f.lower().endswith(('.png','.jpg','.jpeg')))[0])
db=seed(); db['stylist_hidden']=[]; db['stylist_cards']=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome')) if os.path.exists(os.environ.get('CHROME','/usr/bin/google-chrome')) else p.chromium.launch()
    for ph in (False,True):
        tag='phone ' if ph else 'desk '
        g=P(b,phone=ph,db=json.loads(json.dumps(db)),hash='#ready',ls={'dc_ready_want':'c9'}); q=g.p
        # --- Tap & Go: make the look free in ChatGPT, bring it back, film only
        q.wait_for_selector('.rd-card'); q.evaluate("document.querySelector(`.rd-card[href='#ready/coffee-run']`).click()"); q.wait_for_selector('.rd-go'); q.wait_for_timeout(400)
        fb=q.locator('.rd-look button',has_text='Make this look free in ChatGPT'); ok(tag+'Tap & Go: free ChatGPT button on the look',fb.count()>=1)
        fb.first.click(); q.wait_for_selector('.vc-box textarea')
        pr=q.locator('.vc-box textarea').input_value(); ok(tag+'Tap & Go: prompt names her and the place',('Nova' in pr) and 'Place:' in pr,pr[:120])
        ok(tag+'Tap & Go: open ChatGPT link',q.locator('.vc-box a[href="https://chatgpt.com/"]').count()==1)
        q.wait_for_timeout(500); ok(tag+'Tap & Go: My creations pictures to pick',q.locator('.vc-box img').count()>=1)
        # the easy way: one tap sends the look to ChatGPT, and the finished picture comes back by itself
        ok(tag+'Tap & Go: Send to ChatGPT button',q.locator('.vc-box button',has_text='Send to ChatGPT').count()==1)
        g.ev("DB.studio_requests=DB.studio_requests||[];DB.make_jobs.push({id:'gj1',user_id:'u1',character_id:'c9',mode:'outfit',status:'done',result_path:'looks/gj1',created_at:'2026-12-20T00:00:00Z'})")
        q.locator('.vc-box button',has_text='Send to ChatGPT').click(); q.wait_for_timeout(1500)
        rq=g.ev("(DB.studio_requests||[]).filter(r=>r.kind==='look')")
        ok(tag+'Tap & Go: look request saved for ChatGPT',len(rq)==1 and rq[0]['payload']['character_id']=='c9' and rq[0]['payload'].get('place'),str(rq)[:200])
        ok(tag+'Tap & Go: tells her what to say in ChatGPT','Make my look' in q.locator('.vc-box').text_content())
        g.ev("DB.studio_requests.filter(r=>r.kind==='look').forEach(r=>r.payload.result_job='unavailable')")
        q.wait_for_selector('.vc-box :text("Your picture is still loading")',timeout=12000)
        ok(tag+'unavailable picture keeps upload fallback open',q.locator('.vc-box input[type=file]').count()>0)
        g.ev("DB.studio_requests.filter(r=>r.kind==='look').forEach(r=>{r.payload=Object.assign({},r.payload,{result_job:'gj1'})})"); q.wait_for_timeout(7000)
        ok(tag+'Tap & Go: picture came back by itself',q.locator('.vc-box').count()==0 and g.ev("JSON.stringify(Object.keys(localStorage).filter(k=>k.startsWith('dc_ready_')).map(k=>localStorage.getItem(k)))").count('gj1')>=1)
        # the copy-and-paste way on another video: upload the picture from ChatGPT
        q.evaluate("location.hash='#ready'"); q.wait_for_selector('.rd-card'); q.evaluate("document.querySelector(`.rd-card[href='#ready/walk-in-closet']`).click()"); q.wait_for_selector('.rd-go'); q.wait_for_timeout(400)
        q.locator('.rd-look button',has_text='Make this look free in ChatGPT').first.click(); q.wait_for_selector('.vc-box textarea')
        q.locator('.vc-box input[type=file]').set_input_files(PNG); q.wait_for_timeout(1500)
        imp=[x for f,x in g.calls if x.get('action')=='import_pic']; ok(tag+'Tap & Go: picture sent as a look, no credits',imp and imp[-1].get('target')=='look' and imp[-1].get('character_id')=='c9' and str(imp[-1].get('image','')).startswith('data:image/jpeg') and 'pay' not in imp[-1],str(imp[-1] if imp else '')[:160])
        ok(tag+'Tap & Go: nothing paid was started',not g.starts())
        # --- Story Room: free ChatGPT copy and upload on an empty scene
        g.ev("location.hash='#story'"); q.wait_for_function('sr.list.length>0'); g.ev("(async()=>{sr.cur=sr.list.find(x=>x.id==='s1');sr.ep=2;await srLoadScenes();srGo('board')})()"); q.wait_for_timeout(1500)
        ok(tag+'Story Room: free ChatGPT copy',q.locator('button',has_text='Free in ChatGPT: copy').count()>=1)
        up=q.locator('label',has_text='Use my ChatGPT picture'); ok(tag+'Story Room: bring back my ChatGPT picture',up.count()>=1)
        n0=len(g.calls); up.first.locator('input').set_input_files(PNG); q.wait_for_timeout(1500)
        imp=[x for f,x in g.calls[n0:] if x.get('action')=='import_pic']; ok(tag+'Story Room: picture goes to its scene',imp and imp[-1].get('target')=='scene' and imp[-1].get('series_id')=='s1' and imp[-1].get('scene'),str(imp)[:160])
        # --- repeated names: warning while typing
        q.evaluate("location.hash='#builder'"); q.wait_for_selector('#cbName',state='visible'); q.locator('#cbName').fill('nova'); q.wait_for_timeout(200)
        ok(tag+'name already used: warning',q.locator('#cbNameWarn').is_visible() and 'already have a character named Nova' in q.locator('#cbNameWarn').text_content())
        q.locator('#cbName').fill('Brand New Name'); q.wait_for_timeout(200); ok(tag+'new name: no warning',not q.locator('#cbNameWarn').is_visible())
        # --- voices: ElevenLabs on her own key
        q.evaluate("vcOpen(cbChars.find(c=>c.name==='Nova'))"); q.wait_for_selector('.vc-box')
        ok(tag+'voices: free Google is the default',q.locator('.vc-box .chip[aria-pressed=true]',has_text='Free Google voices').count()==1)
        q.locator('.vc-box .chip',has_text='My ElevenLabs voices').click(); q.wait_for_timeout(200)
        ok(tag+'voices: ElevenLabs key setup',q.locator('.vc-box a[href*="elevenlabs.io"]').count()==1 and q.locator('.vc-box input[type=password]').count()==1)
        ok(tag+'voices: routed to ElevenLabs for el: voices',q.evaluate("(async()=>{ try{ await vcSpeak('hi','el:abc',''); return 'no'; }catch(e){ return e.message+'|'+!!e.eleven||e.message; } })()") in ('nokey|false','nokey|true','nokey'),'')
        q.evaluate("document.querySelector('.vc-ov').remove()")
        ok(tag+'no page errors',not g.errs,g.errs[:3]); g.ctx.close()
    # --- the Closet: free preview with her face, and the ChatGPT way, before anything paid
    g=P(b,db=json.loads(json.dumps(db)),hash='#ready/style',ls={'dc_ready_want':'c9'}); q=g.p; q.wait_for_timeout(1200)
    q.wait_for_selector('.rd-cl',timeout=15000); q.locator('.rd-cl').first.click(); q.wait_for_timeout(700)
    ok('closet: free preview badge',q.locator('.st-big em',has_text='Free preview').count()==1)
    ok('closet: ChatGPT way next to the paid button',q.locator('button',has_text='Or make it free in ChatGPT').count()==1 and q.locator('.rd-go',has_text='See it on').count()==1)
    ok('closet: nothing paid started',not g.starts())
    ok('closet: no page errors',not g.errs,g.errs[:3])
    # --- Make a scene: a moment with a friend asks for the friend (Dec 20: "hugging a friend" came out alone)
    g=P(b,db=json.loads(json.dumps(db)),hash='#home'); q=g.p
    g.ev("SBL="+open(os.path.join(ROOT,'supabase-functions/builder/builder.json')).read())
    t1=g.ev("(()=>{ Object.assign(sbS,{moment:'hugging a friend',story:'',edit:{}}); return sbText(); })()")
    ok('scene: hug asks for the friend',('OTHER PEOPLE' in t1) and ('real, warm hug' in t1) and ('nobody else in the picture' not in t1),t1[-300:])
    t2=g.ev("(()=>{ Object.assign(sbS,{moment:'sipping coffee',story:'',edit:{}}); return sbText(); })()")
    ok('scene: alone moments stay alone',('nobody else in the picture' in t2) and ('OTHER PEOPLE' not in t2),t2[-200:])
    ok('scene: no page errors',not g.errs,g.errs[:3])
    # --- Biography: saved on her page, and what ChatGPT can do with it
    g=P(b,db=json.loads(json.dumps(db)),hash='#cast/c9'); q=g.p; q.wait_for_timeout(2000)
    bx=q.locator('details.ca-more summary',has_text='Biography'); ok('bio: box on her page',bx.count()==1)
    bx.click(); q.wait_for_timeout(400); q.locator('details.ca-more textarea').fill('Nova grew up in Accra, runs a bakery, and talks fast when she is nervous. '*3)
    q.locator('button',has_text='Save biography').click(); q.wait_for_timeout(800)
    ok('bio: saved to her character','bakery' in (g.ev("(DB.characters.find(c=>c.id==='c9')||{}).bio||''")))
    ok('bio: says how to save it from ChatGPT','Save Nova' in q.locator('details.ca-more',has_text='Biography').text_content())
    ok('bio: no page errors',not g.errs,g.errs[:3])
    # --- Google Flow practice: visible in Make it move (not tucked inside Quick clip), and on Story Room scenes
    g=P(b,db=json.loads(json.dumps(db)),hash='#home'); q=g.p
    box=g.ev("(()=>{ const d=mkMoveBox({ id:'sh1', title:'Coffee shop', category:'x', character_id:'c9', picture_path:'pp', scene:'s' }); document.body.append(d); d.open=true; const f=[...d.querySelectorAll('details > summary')].find(s=>/Practice free in Google Flow/.test(s.textContent)); return f ? (f.parentElement.closest('details.mv-quick') ? 'inside quick' : 'visible') : 'missing'; })()")
    ok('flow: Make it move has Practice free in Google Flow, not tucked away',box=='visible',box)
    g.ev("location.hash='#story'"); q.wait_for_function('sr.list.length>0'); g.ev("(async()=>{sr.cur=sr.list.find(x=>x.id==='s1');sr.ep=1;await srLoadScenes();srGo('board')})()"); q.wait_for_timeout(1500)
    fl=q.locator('button',has_text='Practice free in Google Flow').count(); ad=q.locator('label',has_text='Add my Flow clip').count()
    ok('flow: Story Room scenes with a picture offer Flow and a way back',fl>0 and fl==ad,(fl,ad))
    ok('flow: no page errors',not g.errs,g.errs[:3])
    # --- 👗 Fashion moves in Make it move: first for outfit pictures, timed for 8 seconds, no false face warning, and in the Flow words
    g=P(b,db=json.loads(json.dumps(db)),hash='#home'); q=g.p
    r=g.ev("""(()=>{ const d=mkMoveBox({ id:'sh1', title:'Fit check', category:'Ready-made videos', character_id:'c9', picture_path:'pp', scene:'outfit' }); document.body.append(d);
      const sl=d.querySelector('details.mv-quick select'); const og=sl.querySelector('optgroup'); const first=og&&og.label;
      sl.value=og.querySelector('option').value; sl.dispatchEvent(new Event('change'));
      const len=[...d.querySelectorAll('details.mv-quick select')].find(x=>[...x.options].some(o=>o.value==='15'));
      const warn=/Heads up/.test(d.textContent); return { first, len: len&&len.value, warn, words: flowPrompt({category:'x'}, sl.value, '') }; })()""")
    ok('fashion: Fashion moves first for an outfit picture',r['first']=='👗 Fashion moves',r)
    ok('fashion: timed move sets 8 seconds',r['len']=='8',r)
    ok('fashion: no false face warning',not r['warn'],r)
    ok('fashion: the timed move goes into the Flow words','0-2s' in r['words'],r['words'][:120])
    ok('fashion: no page errors',not g.errs,g.errs[:3])
    # --- Tap & Go: a second outfit piece joins the first into one outfit picture; the Closet offers the free Fashion content pack
    g=P(b,db=json.loads(json.dumps(db)),hash='#ready',ls={'dc_ready_want':'c9'}); q=g.p
    q.wait_for_selector('.rd-card'); q.evaluate("document.querySelector(`.rd-card[href='#ready/coffee-run']`).click()"); q.wait_for_selector('.rd-go'); q.wait_for_timeout(400)
    q.locator('.rd-look summary').first.click() if q.locator('.rd-look summary').count() else None
    q.locator('.rd-look label',has_text='Use my own outfit').first.locator('input').set_input_files([PNG,PNG]); q.wait_for_timeout(1200)
    w=g.ev("(()=>{ const im=[...document.querySelectorAll('.rd-look img')].find(i=>i.alt==='Your outfit picture'); return im?im.naturalWidth:0; })()")
    ok('outfit: two pieces become one side-by-side picture',w==1600,w)
    ok('outfit: says 2 pieces',q.locator('.rd-look',has_text='2 pieces, worn together').count()>=1)
    g=P(b,db=json.loads(json.dumps(db)),hash='#ready/style',ls={'dc_ready_want':'c9'}); q=g.p; q.wait_for_timeout(1200); q.wait_for_selector('.rd-cl',timeout=15000); q.locator('.rd-cl').first.click(); q.wait_for_timeout(700)
    q.locator('button',has_text='Fashion content pack').click(); q.wait_for_selector('.vc-box textarea')
    ok('pack: one prompt, five pictures',all(x in q.locator('.vc-box textarea').input_value() for x in ['Fit check','Front, side and back','Lifestyle','next']))
    ok('pack/outfit: no page errors',not g.errs,g.errs[:3])
