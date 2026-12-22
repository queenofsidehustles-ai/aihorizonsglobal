# Dec 21 2026: UGC starts with the product, talk + show (cutaways over one voice), templates with or without a product, and the Podcast Reel.
import t, subprocess
from t import *
PR='22222222-2222-4222-8222-222222222222'
SHOW={'talk':'show','secs':15,'concept':'Gloss in 15 seconds','goal':'g','audience':'a','look':'l','benefits':['Shiny','Light','Easy'],'cta':'Tap the link to shop','hooks':['Look at this shine.','Wait for it.','Gloss lovers, look.'],'place':'Vanity','hero':'the character holding the gloss','hold':'Right hand.','voice':{'accent':'','tone':'warm','pace':'relaxed','emotion':'happy'},'clips':[{'purpose':'full','line':'It glides right on, and the shine is so pretty. Tap the link to shop','beats':[{'t':'0-3s','do':'smiles'}],'cta':True}],'shows':[{'title':'Going on','picture':'Extreme close-up of lips','action':'The person glides the gloss on.'},{'title':'The shine','picture':'Extreme close-up of glossy lips','action':'The person presses the lips together.'}],'caption':'','hashtags':[]}
POD={'title':'Keep going','hooks':['Most people quit too early.','Tired? Listen.','Nobody tells you this.'],'takes':[{'line':'You start, it gets quiet, and you think nobody cares. That quiet part is where it is being built.','beats':[{'t':'0-4s','do':'leans in'}]},{'line':'So do one small thing today. What will yours be?','beats':[]}],'voice':{'accent':'Ghanaian','tone':'warm','pace':'calm','emotion':'hopeful'},'caption':'Keep going.','hashtags':['#AIgenerated']}
# Real little clips, so joining is really tested: long ones have a tone, close-ups are plain green or blue.
os.makedirs('/tmp/podclips',exist_ok=True)
def clip(n,color,secs,hz):
    f=f'/tmp/podclips/{n}.mp4'
    if not os.path.exists(f): subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i',f'color={color}:s=180x320:r=15:d={secs}','-f','lavfi','-i',f'sine={hz}:d={secs}','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest',f],check=True)
    return 'data:video/mp4;base64,'+base64.b64encode(open(f,'rb').read()).decode()
LONG,G,B_=clip('red15','red',15,440),clip('green5','lime',5,200),clip('blue5','blue',5,200); SHORT=clip('red3','red',3,440)
base=P.rt; kinds={}
def rt(s,r):
    u=r.request.url
    if '/functions/v1/ugc-brief' in u:
        b=json.loads(r.request.post_data or '{}'); s.calls.append(('ugc-brief',b)); return r.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'plan':POD if b.get('podcast') else SHOW}))
    if '/functions/v1/studio-make' in u:
        b=json.loads(r.request.post_data or '{}'); a=b.get('action')
        if a=='start' and b.get('mode')=='move':
            n=sum(1 for f,q in s.calls if q.get('mode')=='move' and q.get('engine')=='lite'); kinds[b['job_id']]=(G,B_)[n%2] if b.get('engine')=='lite' else LONG if b.get('seconds')==15 and not (b.get('talk') or {}).get('set') else SHORT
            if getattr(s,'fail_one',False) and (b.get('talk') or {}).get('line','').startswith('So do'): kinds[b['job_id']]='FAIL'; s.fail_one=False
        if a=='check' and b.get('job_id') in kinds:
            k=kinds[b['job_id']]; s.calls.append(('studio-make',b)); return r.fulfill(status=200,content_type='application/json',body=json.dumps({'status':'failed','error':'no'} if k=='FAIL' else {'status':'done','url':k,'shoot_id':'sh1','job_id':b['job_id']}))
    return base(s,r)
P.rt=rt
def db():
    d=seed(); d['my_products']=[dict(id=PR,title='Cherry lip gloss',image_path='prod/gloss',created_at='2026-12-17')]; d['stylist_hidden']=[]; d['stylist_cards']=[]; d['drop_samples']=[]; return d
def moves(x): return [b for f,b in x.calls if b.get('action')=='start' and b.get('mode')=='move']
def scenes(x): return [b for f,b in x.calls if b.get('action')=='start' and b.get('mode')=='scene']
def yes(p):
    p.wait_for_selector('#payGo',timeout=15000); p.wait_for_timeout(900); w=p.inner_text('.pay-box'); p.click('#payGo'); p.wait_for_selector('.pay-ov',state='detached'); return w
FAKEPIC="(()=>{const c=document.createElement('canvas');c.width=300;c.height=400;const u=c.toDataURL('image/png');window.shootUrl=async()=>u;})()"
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--autoplay-policy=no-user-gesture-required'])
    for ph in (False,True):
        tag='phone ' if ph else 'desk '
        # ---- UGC: product first
        x=P(b,ph,db(),ls={'dc_guide_off':'1'}); p=x.p; x.ev(FAKEPIC); x.ev("location.hash='#products'"); p.wait_for_timeout(700); ok(tag+'the door starts with the product','Start with my product' in p.inner_text('[data-pane=products]')); p.click('#ugcDoor'); p.wait_for_selector('#sbBox .sb-step'); p.wait_for_timeout(700)
        tx=p.inner_text('#sbBox'); ok(tag+'asks what she sells first, no blank brief','1. What are you selling?' in tx and '2. What kind' not in tx and not p.locator('#sbBox textarea').count(),tx[:300])
        p.locator('#sbBox .chip',has_text='Cherry lip gloss').click(); p.wait_for_timeout(500)
        ok(tag+'it guesses lips from the name',p.get_attribute('#sbBox [data-what=lips]','aria-pressed')=='true'); ok(tag+'one tap is picked and shows Lip Combo','Lip Combo' in p.inner_text('#sbBox'))
        ok(tag+'no sideways scroll',x.ev('document.documentElement.scrollWidth<=innerWidth+1')); p.screenshot(path=f'/tmp/ugc-{tag.strip()}.png',full_page=True)
        # ---- one tap: the product comes along
        p.locator('#sbBox .sb-wopt',has_text='Lip Combo').click(); p.wait_for_selector('.rd-prod',timeout=15000); p.wait_for_timeout(700)
        t1=x.ev("[...document.querySelectorAll('.rd-step')].map(e=>e.textContent).join(' ')"); ok(tag+'Lip Combo opens with her product picked',p.locator('.rd-prod[aria-pressed=true]').inner_text().strip()=='Cherry lip gloss' and 'the product glides slowly across the lips' in t1 and 'liner named' not in t1,t1[:600])
        x.ev("[...document.querySelectorAll('.rd-prod')].find(b=>/No product/.test(b.textContent)).click()"); p.wait_for_timeout(500); t2=x.ev("[...document.querySelectorAll('.rd-step')].map(e=>e.textContent).join(' ')"); ok(tag+'without a product it is the old Lip Combo','the lip liner named in the place' in t2 and 'the product glides' not in t2,t2[:300])
        ok(tag+'no page errors (ugc)',not x.errs,x.errs[:3]); x.ctx.close()
        # ---- talk + show
        x=P(b,ph,db(),ls={'dc_guide_off':'1'}); p=x.p; x.ev(FAKEPIC); x.ev("(async()=>{ myProds=(await sb.from('my_products').select('*')).data; ugcPick(myProds[0]); ugc.kind='talk'; ugc.talk='show'; sbS.mode='ugc'; location.hash='#scenes'; })()"); p.wait_for_timeout(1600); x.ev('picsDraw();sbDraw();0'); p.wait_for_timeout(400)
        p.locator('#sbBox button',has_text='Write my script').click(); p.wait_for_selector('#ugcPlan'); s0=[q for f,q in x.calls if f=='ugc-brief'][-1]; ok(tag+'writer is told the kind of product, brief not needed',s0.get('what')=='lips' and s0.get('talk')=='show' and s0.get('brief')=='',s0)
        p.locator('#ugcPlan button',has_text='Make the hero picture').click(); yes(p); p.wait_for_selector('#ugcHero img'); ok(tag+'filming waits for the close-ups','Make both close-ups first' in p.inner_text('#ugcPlan'))
        for _ in range(2): p.locator('#ugcPlan button',has_text='Make this close-up').first.click(); yes(p); p.wait_for_timeout(1500)
        sc=scenes(x); ok(tag+'close-ups use her real product',len(sc)==3 and all(q.get('product_id')==PR for q in sc) and 'extreme close-up' in sc[1]['scene'],[q.get('title') for q in sc])
        x.ev("(()=>{ window.JOIN=[]; const real=vdJoin; vdJoin=async(u,s,o)=>{ JOIN.push([u.length,(o.over||[]).map(q=>[q.at,q.dur]),!!o.punch]); return window.REALJOIN?real(u,s,o):{url:u[0],ext:'mp4'}; }; window.REALJOIN=%s; })()"%('false' if ph else 'true'))
        p.locator('#ugcPlan button',has_text='Film it and put it together').click(); w=yes(p); ok(tag+'one yes for the whole price','$1.0' in w,w[:200])
        p.wait_for_selector('#ugcPlan video',timeout=90000); m=moves(x); ok(tag+'one 15-second voice and two silent close-ups',len(m)==3 and [q['engine'] for q in m]==['seedance_sound','lite','lite'] and m[0]['talk']['line'].startswith('Look at this shine.') and all(q.get('face_refs') is False and q.get('free_end') is True for q in m[1:]),m)
        ok(tag+'the close-ups go over the voice',x.ev('JOIN')==[[1,[[4,3.4],[8.6,3.4]],False]],x.ev('JOIN')); p.wait_for_timeout(700); ok(tag+'saved with finished videos','Saved in My creations' in p.inner_text('#ugcPlan'))
        if not ph: # look inside the real joined video
            r=x.ev('''async()=>{ const v=document.querySelector('#ugcPlan video'), b=await (await fetch(v.src)).blob(), ab=await b.arrayBuffer(), z=document.createElement('video'); z.muted=true; z.src=URL.createObjectURL(b); await new Promise(r=>z.onloadeddata=r); if(!isFinite(z.duration)){ z.currentTime=1e6; await new Promise(r=>z.onseeked=r); } const d=z.duration, c=document.createElement('canvas'); c.width=9; c.height=16; const g=c.getContext('2d'), at=async t=>{ z.currentTime=t; await new Promise(r=>z.onseeked=r); await new Promise(r=>setTimeout(r,60)); g.drawImage(z,0,0,9,16); const q=g.getImageData(4,10,1,1).data; return q[0]>150?'red':q[1]>150?'green':q[2]>150?'blue':[...q].join(); }; const cols=[]; for(const t of [1,3,5.5,8,10,13]) cols.push(await at(t)); const au=await new AudioContext().decodeAudioData(ab), D=au.getChannelData(0), rms=t=>{ let s=0,n=Math.floor(au.sampleRate*.3),i=Math.floor(t*au.sampleRate); for(let k=0;k<n;k++) s+=D[i+k]**2; return Math.sqrt(s/n); }; return { d, cols, voice:[2,5.5,8,10,13].map(rms) }; }''')
            ok('the real video: talk, close-up 1, talk, close-up 2, talk; the voice never stops',r['cols']==['red','red','green','red','blue','red'] and all(q>.01 for q in r['voice']) and 14<r['d']<16.5,r)
        ok(tag+'no page errors (show)',not x.errs,x.errs[:3]); x.ctx.close()
        # ---- worn clothes are never also held
        d=db(); d['my_products'][0].update(title='Grey lounge set'); x=P(b,ph,d,ls={'dc_guide_off':'1'}); p=x.p; x.ev(FAKEPIC); x.ev("(async()=>{ myProds=(await sb.from('my_products').select('*')).data; ugcPick(myProds[0]); ugc.kind='talk'; ugc.talk='one'; sbS.mode='ugc'; location.hash='#scenes'; })()"); p.wait_for_timeout(1600); x.ev('picsDraw();sbDraw();0'); p.wait_for_timeout(400)
        SHOW['talk']='one'; SHOW['hero']='The character facing the camera, framed from the waist up, holding the product at chest height with the label toward the camera, a friendly expression, in that bedroom.'; SHOW['clips'][0]['beats']=[{'t':'0-3s','do':'smiles'},{'t':'3-6s','do':'lifting the product a little toward the camera'}]
        p.locator('#sbBox button',has_text='Write my script').click(); p.wait_for_selector('#ugcPlan'); s0=[q for f,q in x.calls if f=='ugc-brief'][-1]; p.locator('#ugcPlan button',has_text='Make the hero picture').click(); yes(p); p.wait_for_selector('#ugcHero img'); q=scenes(x)[-1]
        ok(tag+'worn outfit: writer told, nothing in her hands',s0.get('wear') is True and q.get('outfit_image') and q.get('quality')=='gpt' and not q.get('product_id') and 'holding the product' not in q['scene'] and 'a friendly expression' in q['scene'] and 'Both hands are empty' in q['scene'],q['scene'])
        p.locator('#ugcPlan button',has_text='Film the 15-second take').click(); yes(p); p.wait_for_timeout(1200); m=moves(x)[-1]; ok(tag+'worn outfit: the film never lifts it either','lifting' not in json.dumps(m['talk']) and m['talk']['hold']=='' and len(m['talk']['beats'])==1,m['talk']); ok(tag+'no page errors (worn)',not x.errs,x.errs[:3]); x.ctx.close(); SHOW['talk']='show'; SHOW['hero']='the character holding the gloss'; SHOW['clips'][0]['beats']=[{'t':'0-3s','do':'smiles'}]
        # ---- podcast: written from a topic
        x=P(b,ph,db(),ls={'dc_guide_off':'1'}); p=x.p; x.ev(FAKEPIC); x.ev("location.hash='#scenes'"); p.wait_for_timeout(1200); p.locator('.pics-sw button',has_text='Podcast reel').click(); p.wait_for_selector('#sbBox textarea'); ok(tag+'four tabs fit',x.ev('document.documentElement.scrollWidth<=innerWidth+1'))
        p.fill('#sbBox textarea','why people quit'); p.locator('#sbBox .chip',has_text='Encouragement').click(); p.locator('#sbBox .chip',has_text='Dark green').click(); p.screenshot(path=f'/tmp/pod-{tag.strip()}-1.png',full_page=True)
        p.locator('#sbBox button',has_text='Write my script').click(); p.wait_for_selector('#podPlan'); s0=[q for f,q in x.calls if f=='ugc-brief'][-1]; ok(tag+'topic, kind and length go to the writer',s0.get('podcast') is True and s0['topic']=='why people quit' and s0['style']=='pep' and s0['takes']==2,s0)
        p.locator('#podPlan input[name=podHook]').nth(1).check(); p.locator('#podPlan button',has_text='Make the podcast picture').click(); yes(p); p.wait_for_selector('#podHero img'); sc=scenes(x)[-1]; ok(tag+'the picture: her set, a microphone, mouth clear','dark green podcast studio' in sc['scene'] and 'microphone' in sc['scene'] and 'nothing in front of the mouth' in sc['scene'] and not sc.get('product_id'),sc['scene'])
        x.fail_one=True; p.click('#podFilm'); yes(p); p.wait_for_function("/didn't finish/.test(document.querySelector('#podPlan').textContent)",timeout=60000); m=moves(x); ok(tag+'two takes, podcast style, the picked first line',len(m)==2 and all(q['talk']['set']=='podcast' for q in m) and m[0]['talk']['line'].startswith('Tired? Listen. You start') and m[1]['talk']['line'].startswith('So do one') and all(4<=q['seconds']<=15 for q in m),m)
        p.click('#podFilm'); w=yes(p); p.wait_for_selector('#podPlan video',timeout=60000); ok(tag+'a second tap films only the missing take',len(moves(x))==3 and '1 left to film' in w,w[:200]); p.wait_for_timeout(1500); ok(tag+'reel saved',"Finished videos" in p.inner_text('#podPlan'),p.inner_text('#podPlan')[-300:]); p.screenshot(path=f'/tmp/pod-{tag.strip()}-2.png',full_page=True)
        # ---- podcast: her own words, exactly
        p.locator('#sbBox .sb-wopt',has_text='My own words').click(); own="Okay, so my aunt said something I still think about: \"Do it scared.\" And she was right! I was 4.5 hours from giving up, honestly, and I kept thinking about what everybody would say, and who would laugh, and whether any of it was even worth the trouble, because it felt like so much. God had other plans… Do it scared, then do it again."
        p.fill('#sbBox textarea',own); n=len(x.calls); p.locator('#sbBox button',has_text='Use my words').click(); p.wait_for_selector('#podPlan'); L=x.ev('pod.plan.takes.map(t=>t.line)'); ok(tag+'her words are never changed and never sent to the writer',' '.join(L)==own and all(len(q.split())<=36 for q in L) and not [1 for f,q in x.calls[n:] if f=='ugc-brief'],L)
        p.fill('#sbBox textarea','word '*120); p.locator('#sbBox button',has_text='Use my words').click(); p.wait_for_timeout(200); ok(tag+'too many words: it says so','12 too many' in p.inner_text('#sbBox'))
        bad=x.ev('''()=>{ const W=["a","I'm","3.5","wait...","what?!","yes.","no,","(ok)","Dr.","e.g.","\\u201Chi.\\u201D","go\\u2026"], bad=[]; for(let i=0;i<4000;i++){ const n=3+Math.floor(Math.random()*106), t=Array.from({length:n},()=>W[Math.floor(Math.random()*W.length)]).join(" "), c=podCut(t); if(c.join(" ")!==t||c.some(q=>q.split(" ").length>36||q.split(" ").length<3)) bad.push([t,c]); } return bad.slice(0,2); }'''); ok(tag+'4,000 random texts split without losing a word',not bad,bad)
        ok(tag+'no page errors (podcast)',not x.errs,x.errs[:3])
        # ---- doors
        x.ev("location.hash='#ready/podcast-day'"); p.wait_for_selector('.rd-one'); p.wait_for_function("[...document.querySelectorAll('.rd-one button')].some(b=>/Podcast Reel/.test(b.textContent))"); x.ev("[...document.querySelectorAll('.rd-one button')].find(b=>/Podcast Reel/.test(b.textContent)).click()"); p.wait_for_timeout(900); ok(tag+'Podcast Day leads to the podcast reel','What will she say?' in p.inner_text('#sbBox') and x.ev("sbS.mode")=='podcast'); x.ctx.close()
    b.close()
print('ALL PASS' if all(res) else f'{sum(res)} of {len(res)}')
