# Movie Trailers: the stories, the shuffle, with and without a product, the words added after filming, and coming back later. No credits used.
# CLIP=/path/to/a/15-second.mp4 uses a real film; otherwise ffmpeg makes a plain one. OUT=/folder keeps the finished trailer and pictures.
import sys,os,subprocess,tempfile
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from t import *
OUT=os.environ.get('OUT'); CLIP=os.environ.get('CLIP')
if not CLIP:
    CLIP=os.path.join(tempfile.mkdtemp(),'c.mp4'); cols=['#803020','#205080','#308040','#a08020','#602080']
    subprocess.run(['ffmpeg','-v','error','-y']+sum([['-f','lavfi','-i',f'color=c={c}:s=360x640:r=24:d=3'] for c in cols],[])+['-f','lavfi','-i','sine=f=220:d=15','-filter_complex','[0][1][2][3][4]concat=n=5:v=1[v]','-map','[v]','-map','5','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac',CLIP],check=True)
db=seed(); db['characters']+=[C('m1','Kofi',lock='A man in his 30s. Brown skin.')]; db['stylist_hidden']=[]; db['stylist_cards']=[]; db['drop_samples']=[]
db['my_products']=[dict(id='pr1',title='Glow Easy-Off Bodysuit (black), size M',image_path='x',created_at='2026-12-01')]
IDS=['trailer-package','trailer-heist','trailer-comeback','trailer-secret','trailer-ten-minutes','trailer-dont-open']
STUBS='''()=>{ window.SENT=[]; window.SV=[]; payHold=async()=>true; mkRun=async a=>{ SENT.push(JSON.parse(JSON.stringify(a))); const id="j"+SENT.length; if(a.onjob) a.onjob(id); return a.mode==="ready"?{ url:"/clip.mp4", job_id:id, shoot_id:"v1" }:{ url:"data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'/>", job_id:id, shoot_id:"v1" }; };
 mkCall=async a=>{ SV.push(a.action); return a.action==="credit"?{ok:true,credits:999}:a.action==="ready_faces"?{ok:false}:{ok:true}; }; }'''
def page(b,ph):
    g=P(b,phone=ph,db=json.loads(json.dumps(db)),hash='#ready',ls={'dc_ready_want':'c9'}); g.p.route('**/clip.mp4',lambda r:r.fulfill(path=CLIP,content_type='video/mp4')); g.p.wait_for_selector('.rd-card',timeout=15000); g.p.evaluate(STUBS); return g
def openit(q,i):
    q.evaluate("location.hash='#ready'"); q.wait_for_selector('.rd-grid .rd-card'); q.wait_for_timeout(250); q.evaluate("i=>document.querySelector(`.rd-card[href='#ready/${i}']`).click()",i); q.wait_for_selector('.tr-story li'); q.wait_for_selector('.rd-go'); q.wait_for_timeout(300)
def film(q):
    q.evaluate("SENT=[]"); 
    if 'Film it' not in q.inner_text('.rd-go'): q.evaluate("document.querySelector('.rd-go').click()"); q.wait_for_function("/Film it/.test((document.querySelector('.rd-go')||{}).textContent||'')")
    q.evaluate("document.querySelector('.rd-go').click()"); q.wait_for_function("SENT.some(a=>a.mode==='ready')",timeout=8000); return q.evaluate("SENT.find(a=>a.mode==='ready')")
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome') if os.path.exists('/usr/bin/google-chrome') else p.chromium.launch()
    for ph in (False,True):
        tag='phone ' if ph else 'desk '; g=page(b,ph); q=g.p
        ok(tag+'Movie Trailers has six',q.evaluate("[...document.querySelectorAll('.rd-cats .chip')].some(b=>/Movie Trailers/.test(b.textContent))&&READY.list.filter(m=>m.c==='trailer').length")==6)
        if not ph:
            bad=q.evaluate('''()=>{ const bad=[], T=TRAILER; for(const m of READY.list.filter(m=>m.tr)) for(const c of [{id:"t1",lock:"A woman."},{id:"t2",lock:"A man."}]) for(let i=0;i<1500;i++){ const x=readyMix.roll(m,readyMix.mixOf(m,c)); x.pid=i%2?"p":""; const s=readyMix.shots(m,x), w=T.words(m,x,"Glow Easy-Off Bodysuit (black), size M"), all=[...w.w,w.title].join(" ");
              if(s.length!==5||s.some(z=>z.length>240||/[{}]|undefined/.test(z))) bad.push(m.id+" shot"); if(/[{}]|undefined/.test(all)||w.w.some(z=>!z||z.length>36)) bad.push(m.id+" words "+all); if(m.ab&&s.some((z,k)=>!z.startsWith("Outfit "+m.ab[k]+": "))) bad.push(m.id+" outfit");
              if(c.id==="t2"&&/\\b(SHE|HER|HERS)\\b/.test(all)||c.id==="t1"&&/\\b(HE|HIM|HIS)\\b/.test(all)) bad.push(m.id+" he/she "+all); if(/\\b(she|he|her|his|him|mirror|sign|text|logo|dress|shirt|suit|gown|jacket|coat|shoes|hat)\\b/i.test(s.join(" "))) bad.push(m.id+" rule: "+s.join(" ")); if((i%2)!==(/real product/.test(s[3])?1:0)) bad.push(m.id+" product"); if(bad.length>5) return bad; } return bad; }''')
            ok('every story and every line of words is clean, for women and men, with and without a product',not bad,bad[:4])
        for i in IDS:
            openit(q,i); a=q.inner_text('.tr-story'); S=set([a])
            for _ in range(6): q.evaluate("[...document.querySelectorAll('button')].find(b=>/Shuffle the story/.test(b.textContent)).click()"); S.add(q.inner_text('.tr-story'))
            ok(tag+i+' shuffles into new stories',len(S)>=6,len(S))
        openit(q,'trailer-heist'); ok(tag+'nothing is picked for her, and she can film without a product',q.locator('.rd-prod[aria-pressed=true]').inner_text().startswith('🎬') and 'CO-STARRING' not in q.inner_text('.tr-story')); f=film(q); ok(tag+'no product: filmed without one',not f.get('product_id') and len(f['shots'])==5 and len(f['place'])<=400 and f['moment']=='trailer-heist',f)
        if ph: q.wait_for_function("document.querySelector('.tr-done')"); q.evaluate("location.hash='#ready'"); q.wait_for_timeout(500)
        else:
            q.wait_for_function("/Trailer is ready|trailer is ready/.test(document.querySelector('.tr-done h2').textContent)||document.querySelector('.tr-done .rd-btns button')",timeout=120000); ok('trailer finished without a product','ready' in q.inner_text('.tr-done h2'),q.inner_text('.tr-done'))
        openit(q,'trailer-package'); q.evaluate("[...document.querySelectorAll('.rd-prod')].find(b=>/Glow/.test(b.textContent)).click()"); q.wait_for_timeout(300); st=q.inner_text('.tr-story'); ok(tag+'product co-stars','CO-STARRING GLOW EASY-OFF BODYSUIT' in st,st)
        q.evaluate("[...document.querySelectorAll('button')].find(b=>/Shuffle the story/.test(b.textContent)).click()"); ok(tag+'shuffle keeps the product','CO-STARRING' in q.inner_text('.tr-story'))
        if OUT: q.wait_for_timeout(300); q.screenshot(path=f'{OUT}/story-{tag.strip()}.png',full_page=True)
        want=q.evaluate("[...document.querySelectorAll('.tr-story em')].map(e=>e.textContent)"); f=film(q); ok(tag+'the product goes to the film, two outfits',f.get('product_id')=='pr1' and len(f['looks'])==2 and 'real product' in f['shots'][3],f)
        q.wait_for_function("document.querySelector('.tr-done')&&(/is ready/.test(document.querySelector('.tr-done h2').textContent)||document.querySelector('.tr-done .rd-btns button'))",timeout=120000); q.wait_for_timeout(900)
        ok(tag+'finished trailer shows',q.inner_text('.tr-done h2')=='Your trailer is ready ✓',q.inner_text('.tr-done')); d=q.evaluate("(async()=>{ const v=document.querySelector('.tr-done video'); if(!(v.duration>0)) await new Promise(r=>v.onloadedmetadata=r); if(v.duration===Infinity){ v.currentTime=1e7; await new Promise(r=>v.onseeked=r); } return [v.duration,v.videoWidth,v.videoHeight]; })()"); ok(tag+'about 21 seconds, tall and sharp',20<d[0]<23 and d[1:]==[1080,1920],d)
        K=q.evaluate("JSON.parse(localStorage[Object.keys(localStorage).find(k=>/dc_trailer_.*package/.test(k))])"); ok(tag+'the words match the story she read',[('CO-STARRING ' if i==3 else '')+w for i,w in enumerate(K['spec']['w'])]==want,[K,want]); ok(tag+'kept in My creations with its picture',K.get('row') and K.get('done')==1 and 'ready_cover' in q.evaluate('SV'),K)
        ok(tag+'save button gives the trailer','Save my trailer' in q.inner_text('.rd-go'),q.inner_text('.rd-go'))
        if OUT:
            q.screenshot(path=f'{OUT}/done-{tag.strip()}.png',full_page=True); B=q.evaluate("(async()=>{ const b=await (await fetch(document.querySelector('.tr-done video').src)).blob(); return [b.type,await new Promise(r=>{ const f=new FileReader(); f.onload=()=>r(f.result.split(',')[1]); f.readAsDataURL(b); })]; })()"); open(f"{OUT}/trailer-{tag.strip()}.{'mp4' if 'mp4' in B[0] else 'webm'}",'wb').write(base64.b64decode(B[1])); print(B[0],K['spec'])
        if not ph:
            q.evaluate("()=>{ document.querySelector('.tr-edit').open=true; const i=document.querySelectorAll('.tr-in input'); i[0].value='my own title'; i[2].value=''; document.querySelector('.tr-ck input').checked=false; [...document.querySelectorAll('.tr-edit button')][0].click(); }"); q.wait_for_function("/is ready/.test(document.querySelector('.tr-done h2').textContent)&&!document.querySelector('.tr-done video').hidden",timeout=120000); q.wait_for_timeout(700)
            K2=q.evaluate("JSON.parse(localStorage[Object.keys(localStorage).find(k=>/dc_trailer_.*package/.test(k))])"); ok('her own words go in, and the same trailer is replaced',K2['spec']['title']=='MY OWN TITLE' and K2['spec']['w'][1]=='' and K2['spec']['card'] is False and K2['row']==K['row'],K2)
            # filmed, then she left: it comes back by itself
            q.evaluate("()=>{ const k=Object.keys(localStorage).find(k=>/dc_trailer_.*package/.test(k)), v=JSON.parse(localStorage[k]); delete v.done; delete v.row; localStorage[k]=JSON.stringify(v); sb.storage.from=()=>({ createSignedUrl:async()=>({data:{signedUrl:'/clip.mp4'},error:null}), upload:async()=>({error:null}), remove:async()=>({}) }); DB.shoot_list.push({id:'v1',user_id:'u1',title:'x',video_path:'v',created_at:'2026-12-01'}); }"); openit(q,'trailer-package'); q.wait_for_selector('.tr-done',timeout=8000); ok('an unfinished trailer is picked up again',True)
        ok(tag+'no sideways scroll',q.evaluate('document.documentElement.scrollWidth<=innerWidth+1')); ok(tag+'no page errors',not g.errs,g.errs[:3])
        if OUT: q.evaluate("location.hash='#ready'"); q.wait_for_selector('.rd-cats'); q.evaluate("[...document.querySelectorAll('.rd-cats .chip')].find(b=>/Movie/.test(b.textContent)).click()"); q.wait_for_timeout(500); q.locator('.rd-grid').screenshot(path=f'{OUT}/cards-{tag.strip()}.png')
        g.ctx.close()
    b.close()
print(sum(res),'/',len(res))
