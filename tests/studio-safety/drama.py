# The AI drama steps: Idea, Cast, Pictures, Film, Watch (desktop and phone). Nothing here reaches a paid service.
from t import *
PR={'budget':3,'gpt':12,'pro':14,'veo':23,'ready':93,'picture_markup':1.5,'video_markup':1.5,'per_second':{'5':31},'character':{'budget':10,'gpt':25}}
class W(P): # a member who pays with credits
    bal=200
    def rt(s,r):
        if '/functions/v1/studio-make' in r.request.url and json.loads(r.request.post_data or '{}').get('action')=='wallet': return r.fulfill(json=dict(ok=True,on=True,balance=s.bal,packs=[],history=[],own_key_ok=False,prices=PR))
        return super().rt(r)
WRITE="""()=>{const old=swCall;window.SAVE=1;window.NEW='New title';swCall=async b=>{ if(b.action!=='write_series') return old(b); window.SENT=b; window.MID=JSON.parse(JSON.stringify(DB.story_series.find(z=>z.id===b.series_id)));
 await new Promise(r=>setTimeout(r,300)); if(window.LOST) throw Error('net'); if(!SAVE) return {error:"The writer didn't finish this time."}; const r=DB.story_series.find(z=>z.id===b.series_id); Object.assign(r,{status:'written',title:NEW,logline:'L',story:'S',cast_list:[{name:'Ama',role:'Lead',about:'x',look:'A woman',gender:'woman'}],episodes:[{n:1,title:'One',hook:'h',cliffhanger:'c'},{n:2,title:'Two',hook:'h',cliffhanger:'c'}]}); return {ok:true}; };}"""
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '; V=lambda:x.ev('sr.view'); T=lambda n:p.wait_for_timeout(n*1000); foot=lambda:p.locator('.sr-foot .sr-btn').first
        def start(hash='#story',d=None,cls=W): 
            y=cls(b,phone,d,key=False,hash=hash); y.p.wait_for_timeout(900); return y
        # start to finish, phone Back
        x=start(); p=x.p; x.ev(WRITE); p.locator('#sr button',has_text='Start a new series').click(); T(.3); p.fill('#srIdea','Two sisters'); foot().click(); T(.3)
        ok(tag+'her own cast is picked first',x.ev('sr.ch.cast')=='Use my Dream Cast characters' and 'Ama' in p.inner_text('#sr'))
        p.go_back(); T(.4); ok(tag+'Back goes one step, not Home',V()=='idea' and x.ev('location.hash')=='#story' and p.input_value('#srIdea')=='Two sisters'); p.go_forward(); T(.3)
        foot().click(); T(2); r=x.ev('DB.story_series.find(z=>z.title==="New title")'); ok(tag+'story written and shown',V()=='story' and r and r['film_tool']=='Film here',V()); n=x.ev('DB.story_series.length')
        p.go_back(); T(1); ok(tag+'Back never reopens a finished form',V()=='list' and x.ev('DB.story_series.length')==n,V())
        # change a story: safe whatever happens
        x.ev("sr.cur=sr.list.find(z=>z.title==='New title');srGo('story');0"); T(.3); x.ev("SAVE=0"); p.fill('#srChange','Make it funny'); p.locator('button',has_text='Change that one thing').click(); T(1.2); r=x.ev('DB.story_series.find(z=>z.id===sr.cur.id)')
        ok(tag+'change asked in her words, 600 or less','Make it funny' in x.ev('MID.idea') and x.ev('MID.idea.length')<=600 and x.ev('MID.status')=='brief')
        ok(tag+'writer stopped: old story is back',r['status']=='written' and r['title']=='New title' and r['idea']=='Two sisters' and 'changing' not in r['choices'] and 'not changed' in p.inner_text('#sr'),r)
        x.ev("SAVE=1;NEW='Funny one';0"); p.locator('button',has_text='Change that one thing').click(); T(1.2); r=x.ev('DB.story_series.find(z=>z.id===sr.cur.id)'); ok(tag+'change saved, her idea kept',r['title']=='Funny one' and r['idea']=='Two sisters' and 'changing' not in r['choices'] and 'Funny one' in p.inner_text('#sr .sr-band'),r)
        x.ev("(()=>{const r=DB.story_series.find(z=>z.id===sr.cur.id);r.status='brief';r.choices={...r.choices,changing:{idea:'Two sisters',at:Date.now()-460000}};r.idea='Rewrite this'})()"); x.ev('srLoad().then(()=>srGo("list"));0'); T(1); r=x.ev("DB.story_series.find(z=>z.title==='Funny one')"); ok(tag+'page closed while changing: story comes back by itself',r['status']=='written' and r['idea']=='Two sisters' and p.locator('#sr',has_text='Funny one').count()==1,r)
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
        # reading out loud: never by itself, never says Stop without sound
        x=start(); p=x.p; x.ev("window.SAID=0;window.SOUND=false;Object.defineProperty(window,'speechSynthesis',{value:{speaking:false,pending:false,getVoices:()=>[],cancel(){},speak(u){SAID++;if(SOUND)setTimeout(()=>u.onstart&&u.onstart(),50)}},configurable:true});0"); x.ev("sr.cur=sr.list[0];srGo('story')"); T(1); ok(tag+'story does not start reading by itself',x.ev('SAID')==0 and 'Read it to me' in p.inner_text('#srListen'))
        p.click('#srListen'); T(.5); ok(tag+'no Stop button before there is sound','Stop' not in p.inner_text('#srListen')); T(6.5); ok(tag+'no sound: says so and resets','No sound came out' in p.inner_text('#sr') and 'Read it to me' in p.inner_text('#srListen'))
        x.ev('SOUND=true;0'); p.click('#srListen'); T(.5); ok(tag+'sound: now it says Stop','Stop reading' in p.inner_text('#srListen')); p.click('#srListen'); T(.2); ok(tag+'stop works','Read it to me' in p.inner_text('#srListen') and not x.errs,x.errs); x.ctx.close()
        # storyboard that fails
        d=seed(); d['credit_ledger']=[dict(id=5,user_id='u1',kind='release',what='Storyboard episode 3',created_at='2026-12-01')]; d['story_scenes']=[]
        x=start(d=d); p=x.p; x.ev("(async()=>{sr.cur=sr.list[0];await srOpenEp(3)})()"); T(.8); go=p.locator('button',has_text='Plan my scenes'); p.uncheck('#swSample'); go.click(); T(4); ok(tag+'an older failure is not mistaken for this one',go.is_disabled() and 'Planning every scene' in p.inner_text('#sr'))
        x.ev("DB.credit_ledger.push({id:9,user_id:'u1',kind:'release',what:'Storyboard episode 3',created_at:new Date().toISOString()});0"); T(9); ok(tag+'failed storyboard says so and can be tried again',go.is_enabled() and "didn't finish" in p.inner_text('#sr') and 'come back to you' in p.inner_text('#sr') and not x.ev("sbBgGet()[sr.cur.id]"),p.inner_text('#sr')[:500])
        x.calls.clear(); go.click(); T(1); ok(tag+'try again sends one request',len([1 for f,c in x.calls if c.get('action')=='storyboard'])==1)
        x.ev("(()=>{const o=sbBgGet();o[sr.cur.id].at=Date.now()-430000;o[sr.cur.id].led=0;localStorage.setItem(SB_BG,JSON.stringify(o));srGo('series');srOpenEp(3)})()"); T(4.5); ok(tag+'silent for over 7 minutes counts as failed',p.locator('button',has_text='Plan my scenes').is_enabled() and "didn't finish" in p.inner_text('#sr')); ok(tag+'no page errors, storyboard',not x.errs,x.errs); x.ctx.close()
        # pictures: one first, then the rest
        d=seed(); [s.update(picture_path=None) for s in d['story_scenes']]
        x=start(d=d); p=x.p; x.ev("(async()=>{sr.cur=sr.list[0];await srOpenEp(1)})()"); T(.8); ok(tag+'one picture is offered first',V()=='pics' and "Make scene 1's picture" in foot().inner_text() or "Make scene 1" in p.inner_text('.sr-foot'),p.inner_text('.sr-foot'))
        x.ev("DB.story_scenes.find(s=>s.id==='sc1').picture_path='p1';srLoadScenes().then(srDraw);0"); T(.8); ok(tag+'then the other 2, price in credits','Make the other 2' in foot().inner_text() and 'credits' in foot().inner_text() and '¢' not in p.inner_text('#sr') and '$' not in p.inner_text('#sr'),foot().inner_text())
        foot().click(); T(.6); t=p.inner_text('.pay-box'); ok(tag+'rest asks for the total first','Make 2 scene pictures' in t,t); p.click('#payNo'); ok(tag+'cancel sends nothing',not x.starts()); x.ctx.close()
        # film: price, too few credits, then together, then watch
        x=start(); p=x.p; x.ev("(async()=>{sr.cur=sr.list[0];await srOpenEp(1)})()"); T(.8); ok(tag+'pictures ready opens Film',V()=='film'); ok(tag+'faces are checked before filming is paid for',p.locator('#srFaceCheck').count()==1 and 'faces look right' in foot().inner_text() and not x.starts()); foot().click(); T(.5); ok(tag+'yes to the faces is kept',x.ev("DB.story_series[0].choices.faces['1']")==['Ama'] and p.locator('#srFaceCheck').count()==0); foot().click(); ok(tag+'every picture is looked at before the price',faces_yes(p)>0); T(.7); t=p.inner_text('.pay-box'); ok(tag+'film price has no dollars','credits, sometimes up to' in t and '$' not in t and '¢' not in t,t); p.click('#payNo'); T(.3)
        x.ev('wal.balance=10'); foot().click(); faces_yes(p); T(.8); ok(tag+'too few credits: offers packs','See credit packs' in p.inner_text('#payGo')); p.click('#payGo'); T(.5); ok(tag+'packs open, nothing sent',p.locator('.vc-box',has_text='needs about').count()==1 and not x.starts()); p.locator('.vc-box button',has_text='Close').click(); x.ev('wal.balance=200')
        p.go_back(); T(.5); ok(tag+'Back from Film stays in the studio',x.ev('location.hash')=='#story' and V()!='film',V()); x.ev("srOpenEp(1);0"); T(.6)
        x.ev("DB.story_scenes.filter(s=>s.episode===1).forEach(s=>s.clip_path='c/'+s.n);srLoadScenes().then(srDraw);0"); T(.8); ok(tag+'all filmed: free button to put it together','Put my episode together · free' in foot().inner_text())
        x.ev("srRender=async(x,e,u,o)=>{window.OPT=o;u.status('Recording');u.progress(.5);throw {user:'It stopped.'}};0"); foot().click(); T(.6); ok(tag+'joining fails: says so, button back','It stopped.' in p.inner_text('#srFilmSay') and foot().is_enabled() and x.ev("OPT.clips")==True)
        x.ev("srRender=async()=>({url:URL.createObjectURL(new Blob(['x'],{type:'video/mp4'})),ext:'mp4'});epSave=async(x,n)=>{x.choices={...x.choices,videos:{[n]:{path:'v/1',ext:'mp4'}}};return true};0"); foot().click(); T(1); ok(tag+'saved: Watch opens with the next episode',V()=='watch' and 'Episode 2' in foot().inner_text(),V()); ok(tag+'no page errors, film',not x.errs,x.errs)
        ok(tag+'nothing hangs off the side',x.ev("document.documentElement.scrollWidth-innerWidth")<=1)
        x.ev("srGo('pics')"); T(.5); p.evaluate('scrollTo(0,0)'); T(.3)
        if phone: g=x.ev("(()=>{const f=document.querySelector('.sr-foot').getBoundingClientRect(),d=document.querySelector('#dmFab').getBoundingClientRect();return [f.bottom,d.top||9999]})()"); ok('phone big button is not covered',g[0]<=g[1]+1,g)
        x.ctx.close()
        # an older series filmed in Google Flow still opens with all its tools, and nothing about it is rewritten
        for tool in ('Flow','Story Panels','Higgsfield',None):
            d=seed(); d['story_series'][0]['film_tool']=tool; x=start(d=d); p=x.p; x.ev('WRITES.length=0'); x.ev("(async()=>{sr.cur=sr.list[0];srGo('series');await srOpenEp(1)})()"); T(.8); t=p.inner_text('#sr'); a=V()=='film'
            for v in ('board','pics','cast','story','series'): x.ev(f"srGo('{v}')"); T(.3)
            ok(tag+f'older series ({tool}): opens, every page works, nothing changed',a and not x.errs and x.ev("WRITES.filter(w=>/story_/.test(JSON.stringify(w))).length")==0 and x.ev("DB.story_series[0].film_tool")==tool,(a,x.errs,x.ev('WRITES'))); x.ctx.close()
        # refresh keeps her place
        x=start(); p=x.p; x.ev("(async()=>{sr.cur=sr.list[0];await srOpenEp(1);srGo('pics')})()"); T(.8); p.reload(); p.wait_for_selector('.sr-foot'); T(.6); ok(tag+'refresh stays on Pictures',V()=='pics' and x.ev('sr.ep')==1,V()); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
