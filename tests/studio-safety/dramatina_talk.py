# Dramatina offers talking or no talking. Talking opens the My World page with the star, room and topic filled in; nothing is made or paid (Dec 29 2026).
import t
from t import *
t.STUB=t.STUB.replace("host:false","host:true")
CAST=[{'id':'c1','name':'Ama','man':False},{'id':'c9','name':'Nova','man':False}]
def talk(star,wanted=True): return dict(wanted=wanted,id='world-content-before-coffee',room='kitchen',place='Kitchen',topic='Dream Cast',has_room=star=='c1',has_voice=True,need=[] if star=='c1' else ["Nova doesn't have a kitchen saved in My World yet. Add it there first."])
def plan(star,**k): return dict(kind='reel',mode='lifestyle',say='Lovely.',character_id=star,template_id='coffee-run',closet_id='',product_source='none',product_id='',wear=False,title='Kitchen',caption='Hi there',series_idea='',**k)
base=P.rt
def rt(s,r):
    if '/functions/v1/studio-make' in r.request.url:
        b=json.loads(r.request.post_data or '{}'); a=b.get('action')
        if a in('agent_plan','agent_star'):
            s.calls.append(('studio-make',b)); star=b.get('character_id') or 'c1'; cmd=b.get('command','')
            pl=plan(star) if 'closed' in cmd else plan(star,talk=talk(star,'talking' in cmd or a=='agent_star'))
            return r.fulfill(status=200,content_type='application/json',body=json.dumps(dict(ok=True,run_id='r1',plan=pl,price=199,star=[c for c in CAST if c['id']==star][0],cast=CAST)))
    return base(s,r)
P.rt=rt
PATCH="""()=>{ window.INV=[]; const old=sb.functions.invoke; sb.functions.invoke=async(f,o)=>{ const b=o&&o.body||{}; INV.push([f,b]); if(b.action==='world_ready_status') return {data:{world_ready:true},error:null}; if(f==='studio-influencer'&&window.OLD){ if(b.action==='cancel') window.OLD={...OLD,state:'cancelled',can_cancel:false}; const o2=window.OLD, live=o2.state!=='cancelled'; if(b.action==='status'&&!live) window.OLD=null; return {data:{enabled:true,project:b.action==='status'&&!live?null:o2},error:null}; } if(f==='studio-influencer') return {data:{enabled:true,project:null,character_voice:{provider:'google',voice:'Kore',model:'gemini-3.8-flash-tts',name:'Kore'}},error:null}; return old(f,o); };
 const rp=sb.rpc; sb.rpc=async(n,a)=>n==='dc_world_read'?{data:{slots:['podcast_room','kitchen'].map((s,i)=>({slot:s,active:true,approved:{id:'1111111'+i+'-1111-4111-8111-111111111111',path:'x.png'}}))},error:null}:rp(n,a); }"""
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        tag='phone ' if phone else 'desk '; d=seed()
        for c in d['characters']: c['voice']=dict(provider='google',voice='Kore',model='gemini-3.8-flash-tts')
        def ask(x,cmd):
            p=x.p; x.ev("location.hash='#home'"); p.wait_for_selector('#agentBox:not([hidden]) #agText',timeout=20000); p.fill('#agText',cmd); p.locator('#agentBox button',has_text='Send').click(); p.wait_for_selector('.ag-plan',timeout=15000)
        x=P(b,phone,d,ls={'dc_guide_off':'1'}); p=x.p; x.ev("("+PATCH+")()"); ask(x,'Ama in a kitchen talking about Dream Cast'); how=lambda:p.get_attribute('.ag-how [data-how=talk]','aria-pressed')
        ok(tag+'asked for talking: talking is picked',how()=='true'); ok(tag+'room and topic are filled in','Kitchen' in p.inner_text('.ag-plan') and p.input_value('.ag-topic')=='Dream Cast',p.inner_text('.ag-plan'))
        ok(tag+'no reel price on the talking card','credits' not in p.locator('#agentBox button',has_text='Set up').inner_text() and p.locator('#agentBox button',has_text='Yes, make it').count()==0)
        p.locator('#agentBox').screenshot(path='/tmp/shots/talk-'+tag.strip()+'.png'); ok(tag+'fits the screen',x.ev('document.documentElement.scrollWidth<=innerWidth+1'))
        p.click('.ag-how [data-how=none]'); ok(tag+'no talking: the silent reel as before',p.locator('#agentBox button',has_text='Yes, make it').count()==1 and 'Coffee' in p.inner_text('.ag-plan'),p.inner_text('.ag-plan'))
        p.click('.ag-how [data-how=talk]'); p.select_option('.ag-star',label='Nova'); p.get_by_text("Nova doesn't have a kitchen").wait_for(timeout=10000); ok(tag+'new star: says what is missing',how()=='true')
        p.select_option('.ag-star',label='Ama'); p.locator('#agentBox button',has_text="Set up Ama's talking video").wait_for(timeout=10000); p.fill('.ag-topic','Why Dream Cast is easy to start')
        p.locator('#agentBox button',has_text='Set up Ama').click(); p.wait_for_selector('select[aria-label="Choose saved location"]',timeout=25000); p.wait_for_timeout(800)
        ok(tag+'opens the talking page for the right star',x.ev('location.hash')=='#ready/world-content-before-coffee' and 'Ama' in p.inner_text('[data-ready-stage=influencer]'))
        ok(tag+'her kitchen is chosen, not the first room',p.input_value('select[aria-label="Choose saved location"]')=='kitchen'); ok(tag+'her topic is there',p.input_value('textarea[aria-label="Topic"]')=='Why Dream Cast is easy to start')
        p.screenshot(path='/tmp/shots/talkpage-'+tag.strip()+'.png')
        ok(tag+'nothing was made, priced or paid',not x.starts() and not [q for q in x.ev('INV') if q[1].get('action') in('start','quote')] and not [1 for f,c in x.calls if c.get('action')=='agent_go'])
        x.ev("location.hash='#ready/world-mic-check'"); p.wait_for_timeout(2500); t2=p.locator('textarea[aria-label="Topic"]'); ok(tag+'another video starts empty',t2.count()==0 or t2.input_value()=='')
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
        # Yesterday's unfinished video is in the way (Dec 29 2026: "what does mic check mean?").
        x=P(b,phone,d,ls={'dc_guide_off':'1'}); p=x.p; x.ev("("+PATCH+")()"); x.ev("window.confirm=()=>true;window.OLD={id:'o1',activity:'world-mic-check',activity_label:'Mic Check',scope_slot:'podcast_room',state:'portrait_ready',can_cancel:true,script:'Hi',voice:{voice:'Kore'},made_at:new Date(Date.now()-864e5).toISOString()};0"); ask(x,'Ama in a kitchen talking about Dream Cast'); p.locator('#agentBox button',has_text='Set up Ama').click(); p.locator('button',has_text='Start my new video').wait_for(timeout=25000); t3=p.inner_text('[data-ready-stage=influencer]')
        ok(tag+'the old video is explained',all(z in t3 for z in ('Content Before Coffee','unfinished video from yesterday','Mic Check','in the podcast room','no voice recording yet')) and 'Mic Check · Talking' not in t3,t3[:500]); p.wait_for_timeout(900); p.screenshot(path='/tmp/shots/old-'+tag.strip()+'.png',full_page=True)
        p.locator('button',has_text='Start my new video').click(); p.wait_for_selector('select[aria-label="Choose saved location"]',timeout=20000); ok(tag+'start new: kitchen and topic are still filled in',p.input_value('select[aria-label="Choose saved location"]')=='kitchen' and p.input_value('textarea[aria-label="Topic"]')=='Dream Cast'); ok(tag+'nothing paid',not x.starts() and not x.errs,x.errs); x.ctx.close()
        x=P(b,phone,d,ls={'dc_guide_off':'1'}); ask(x,'Ama closed'); ok(tag+'talking not open: the card is as before',x.p.locator('.ag-how').count()==0 and x.p.locator('#agentBox button',has_text='Yes, make it').count()==1); ask2=None; x.ctx.close()
        x=P(b,phone,d,ls={'dc_guide_off':'1'}); ask(x,'Ama in a cozy kitchen'); ok(tag+'not asked for talking: no talking first, talking offered',x.p.get_attribute('.ag-how [data-how=none]','aria-pressed')=='true'); x.ctx.close()
    b.close()
print('ALL PASS' if all(res) else f'{sum(res)} of {len(res)}')
