# ChatGPT trip on the page: who's in it, the cast page (one picture, free), the steps, and a slow story that finishes on the server.
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from t import *
IM="""()=>{const mk=(w,h,c,t)=>{const v=document.createElement('canvas');v.width=w;v.height=h;const g=v.getContext('2d');g.fillStyle=c;g.fillRect(0,0,w,h);g.fillStyle='#fff';g.font='60px Arial';g.fillText(t,40,h/2);return v.toDataURL('image/jpeg')};
 window.shootUrl=shootUrl=async p=>mk(900,1200,'#8a5a3c','face');window.shUrlFor=shUrlFor=async c=>mk(1536,1024,'#446','sheet');}"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome') if os.path.exists('/usr/bin/google-chrome') else p.chromium.launch()
    for ph in (False,True):
        tag='phone ' if ph else 'desk '; db=json.loads(json.dumps(seed()))
        db['characters'][1].update(status='kept',sheet_path='s/c2',face_path='f/c2')
        g=P(b,phone=ph,db=db,hash='#story'); q=g.p; q.wait_for_selector('#sr .sr-card'); q.wait_for_timeout(900); q.evaluate(IM)
        q.evaluate("()=>{sr.cur=null;sr.ch=srChNew();sr.idea='';srGo('quick')}"); q.wait_for_timeout(300)
        q.locator('[aria-label="Change: Who plays them"]').click(); q.wait_for_selector('#srStars')
        ok(tag+'every kept character can be picked',q.locator('#srStars .sr-o').count()==3)
        q.locator('#srStars .sr-o',has_text='Ama').click(); q.locator('#srStars .sr-o',has_text='Nova').click()
        ok(tag+'her picks are kept',q.evaluate("sr.ch.stars.join()+'|'+sr.ch.cast")=='Ama,Nova|Use my Dream Cast characters',q.evaluate("JSON.stringify(sr.ch)"))
        ok(tag+'the row names them','Ama and Nova' in q.inner_text('#sr'))
        ok(tag+'they are kept with the draft',q.evaluate("srDraftGet().ch.stars.length")==2)
        if not ph: q.screenshot(path='/tmp/stars.png')
        q.evaluate("()=>{sr.cur={id:'s9',status:'brief',choices:sr.ch};sr.gptOpen=true;srGo('wait')}"); q.wait_for_timeout(400); T=q.inner_text('#sr')
        ok(tag+'the trip says cast page, locations, pictures',all(x in T for x in('Save your cast page','Make my locations','Make my pictures')) and 'character sheets and say' not in T,T[:900])
        ok(tag+'the button names who is on it','One picture with Ama and Nova' in T)
        r=q.evaluate("async()=>{const u=URL.createObjectURL(await srCastPage(sr.cur,srPageCast(sr.cur)));const i=await srImg(u);return [i.naturalWidth,i.naturalHeight]}"); ok(tag+'cast page is a real picture',r[0]>1300 and r[1]>1400,r)
        r=q.evaluate("async()=>{srLoadSets=async()=>{sr.sets=[{place:'Kitchen',picture_path:'k'},{place:'The Shop',picture_path:'k'}];sr.urls.k={url:await shootUrl(),at:Date.now()}};sr.cur=sr.list[0];const L=srMine().slice(0,4).concat(srMine().slice(0,1));const b=await srCastPage(sr.cur,L);const u=await new Promise(y=>{const f=new FileReader();f.onload=()=>y(f.result);f.readAsDataURL(b)});return u}")
        if not ph: open('/tmp/castpage.jpg','wb').write(base64.b64decode(r.split(',')[1]))
        ok(tag+'places are on it too',len(r)>20000)
        q.evaluate("()=>{sr.cur=sr.list[0];sr.view='pics';return srLoadScenes().then(()=>{sr.ep=1;return srLoadScenes()}).then(()=>srGo('pics'))}"); q.wait_for_timeout(900); q.evaluate("()=>{const d=document.querySelector('#srGptPics');if(d)d.open=true}"); T=q.inner_text('#sr')
        ok(tag+'an episode asks for all its pictures at once','Make my pictures for episode 1 of Recovery test' in T and 'Make my locations for episode 1' in T,T[-900:])
        ok(tag+'who has no picture yet is named','on it yet: no picture in My cast' in T)
        ok(tag+'nothing sticks out sideways',q.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
        # a slow story
        r=q.evaluate("""async()=>{const S=swCall;swCall=async b=>{window.B=b;return{ok:true,started:true}};DB.story_series.push({id:'slow',status:'brief',choices:{}});setTimeout(()=>{DB.story_series.find(z=>z.id==='slow').status='written'},200);const r=await swWrite('slow');swCall=S;return [r,window.B]}""")
        ok(tag+'a slow story is waited for, not lost',r[0].get('ok') and r[1].get('background') is True,r)
        ok(tag+'nothing paid was started',not g.starts())
    b.close()
