# The new Create Content front door on the real page: three choices, one priced picture, then a video, for a member without My Voice and one with it. Nothing is paid for.
from t import *
SH=os.environ.get('SHOTS','/tmp/')
VOICE={'provider':'google','voice':'Kore','name':'Kore','model':'gemini-3.1-flash-tts-preview','age':'Adult'}
LIB=open(os.path.join(ROOT,'supabase-functions/builder/builder.json')).read()  # the member scene library, which the pretend database does not hold
def invoke(on):  # what the live server answers: no access is a 403, so the page gets an error and no data
    return "()=>{window.VCALLS=[];sb.functions.invoke=async(f,o)=>{VCALLS.push([f,o.body.action]);if(f==='studio-voice')return %s;if(o.body.action==='world_picture_status')return {data:{ok:true,world_picture:false},error:null};return {data:{},error:null}}}" % ("{data:{enabled:true,run:null,character_voice:"+json.dumps(VOICE)+"},error:null}" if on else "{data:null,error:{message:'Edge Function returned a non-2xx status code'}}")
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        for on in (False,True):
            tag=('phone' if phone else 'desktop')+(' with voice: ' if on else ' without voice: '); f=SH+tag.replace(': ','').replace(' ','-')
            db=seed(); db['member_goals']=[dict(user_id='u1',goal='page')]
            for c in db['characters']: c['voice']=VOICE if on else None
            db['characters']=[c for c in db['characters'] if c['id'] in('c1','c9')]
            x=P(b,phone,db); p=x.p; W=lambda s:p.wait_for_timeout(s*1000); x.ev(invoke(on))
            x.ev("location.hash='#scenes'"); p.wait_for_function('()=>sbWhy&&!sbBusy',timeout=20000); x.ev('sbWhy="";SBL='+LIB+';sbDraw();0'); W(.6)
            for t in ('Use a Template','Explore Creative Ideas','Create My Own'): ok(tag+t+' is offered once',p.locator('.cc-path',has_text=t).count()==1)
            p.screenshot(path=f+'-1.png')
            p.locator('.cc-path',has_text='Explore Creative Ideas').click(); W(1); ok(tag+'ideas are listed',p.locator('button',has_text='Use this idea').count()>=8); p.screenshot(path=f+'-2.png')
            p.locator('button',has_text='Back to Create Content').first.click(); W(.4)
            p.locator('.cc-path',has_text='Create My Own').click(); p.fill('#ccOwnIdea','Reading by a window'); p.locator('button',has_text='Use my idea').click(); W(.8)
            ok(tag+'nothing started yet',not x.starts()); p.screenshot(path=f+'-3.png',full_page=True)
            go=p.locator('#sbBox button',has_text='Make my picture'); 
            if not go.is_enabled(): x.ev("scWho=scAll.find(c=>c.id==='c9');sbDraw()"); W(.5)
            go.click(); p.wait_for_selector('.pay-ov .pay-row',timeout=8000); ok(tag+'price is shown before the picture',not x.starts()); W(.8); p.click('#payGo'); p.wait_for_selector('#sbOut details.mv',state='attached',timeout=40000); W(1)
            ok(tag+'one tap makes one picture',len(x.starts())==1 and x.starts()[0]['mode']=='scene',x.starts())
            mv=p.locator('#sbBox details.mv').first; ok(tag+'the video step is under the picture',mv.count()==1)
            if mv.count():
                if not mv.evaluate('d=>d.open'): mv.locator('summary').first.click()
                W(2); h=p.locator('.inline-voice-host').first
                ok(tag+'no warning just for opening it','Could not reach' not in h.inner_text(),h.inner_text())
                ok(tag+'silent video is there with its price',h.locator('button',has_text='Make my video').count()==1,h.inner_text())
                h.locator('textarea').first.fill('Good morning, everybody.'); W(.5); t=h.inner_text(); p.screenshot(path=f+'-4.png',full_page=True)
                if on: ok(tag+'saved voice is named','Kore' in t,t)
                else:
                    o=h.locator('button',has_text='Make a talking video another way'); ok(tag+'no dead end: another way is offered',o.count()==1,t); o.click(); W(1)
                    ok(tag+'the tools she used before open',p.locator('#sbBox details.mv .mv-more[open]').count()==1); p.screenshot(path=f+'-5.png',full_page=True)
                ok(tag+'still only the one picture paid for',len(x.starts())==1,x.starts())
            wide=x.ev('document.documentElement.scrollWidth-innerWidth'); ok(tag+'fits the screen',wide<=1,wide); ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
