# Dream Cast -> ChatGPT (mock text saves) -> Studio production. No provider calls or credits.
from t import *
from drama_w import W
from story4 import db,scenes

class F(W):
    def rt(s,r):
        if '/functions/v1/studio-story' in r.request.url:
            b=json.loads(r.request.post_data or '{}'); a=b.get('action')
            if a=='set_card':
                s.calls.append(('studio-story',b))
                s.p.evaluate("p=>{DB.story_sets.push({id:'set1',series_id:sr.cur.id,place:p,place_key:p.toLowerCase(),card_text:'A fixed diner',picture_path:null});0}",b['place'])
                return r.fulfill(json=dict(ok=True))
            if a=='set_start':
                s.calls.append(('studio-story',b));return r.fulfill(json=dict(ok=True,task_id='t',job_id='j'))
            if a=='set_check':
                s.p.evaluate("()=>{DB.story_sets[0].picture_path='set/1';0}")
                return r.fulfill(json=dict(status='done',url='mock'))
            if a in ('start','film'):
                s.calls.append(('studio-story',b))
                s.p.evaluate("""b=>{const q=DB.story_scenes.find(q=>q.series_id===b.series_id&&q.episode===b.episode&&q.n===b.scene);if(b.action==='start'){q.picture_path='pic/'+q.n;q.updated_at='2026-12-26T01:00:00Z';}else{q.clip_path='clip/'+q.n;q.filmed=true;}return 0}""",b)
                return r.fulfill(json=dict(ok=True,job_id=b.get('job_id'),task_id='t',now=dict(status='done')))
        return super().rt(r)
    def did(s,action): return [q for f,q in s.calls if q.get('action')==action]

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--no-sandbox'])
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '
        d=db(); d['story_series']=[];d['story_scenes']=[];d['story_sets']=[];d['story_jobs']=[]
        x=F(b,phone,d,key=False,hash='#story');p=x.p;foot=lambda:p.locator('#sr .sr-foot button').first
        p.locator('#sr button',has_text='Start a new series').click();p.fill('#srIdea','The diner was sold behind her back.');foot().click()
        p.wait_for_selector('#srGptWrite')
        ok(tag+'ChatGPT is the primary writing step','Write my story in ChatGPT' in foot().inner_text())
        p.locator('#srCost summary').click();cost=p.inner_text('#srCost')
        ok(tag+'writing free, production and reused sets in estimate','No Studio credits' in cost and 'Matching places' in cost and 'My ChatGPT' not in cost,cost)
        foot().click();p.wait_for_function("sr.view==='wait'")
        t=p.inner_text('#sr')
        ok(tag+'only text story and scene cards in writing handoff','automatically plans and saves' in t and 'No pictures, cast page or uploads needed' in t and 'Make my locations' not in t and 'Make my pictures' not in t,t)
        ok(tag+'no paid writer or media job starts',not x.did('write_series') and not x.starts())
        x.ev("""()=>{const s=DB.story_series[0];Object.assign(s,{status:'written',title:'Table Nine',logline:'The diner was sold.',story:'Ann confronts June.',cast_list:[{name:'Ama Boateng',role:'Lead',gender:'woman',look:'A woman',about:'Owns the diner'},{name:'Kofi Mensah',role:'Rival',gender:'man',look:'A man',about:'Buys the diner'}],episodes:[{n:1,title:'The sale',hook:'The sale',cliffhanger:'A secret'}]});for(let n=1;n<=5;n++){const who=n%2?'Ama Boateng':'Kofi Mensah';DB.story_scenes.push({id:'sc'+n,series_id:s.id,episode:1,n,place:'Diner',who,line:n===1?'You bought my diner?':'Tell me the truth.',action:who+' talks',picture_prompt:who+' in the diner',film_prompt:who+' speaks',picture_path:null,clip_path:null,updated_at:'2026-12-26T01:00:00Z'})}keepDB();}""")
        p.locator('#sr button',has_text="I'm back. Check now").click();p.wait_for_function("sr.view==='story'")
        ok(tag+'story directly appears with cast','Table Nine' in p.inner_text('#sr') and 'Approve cast and open episode' in foot().inner_text())
        foot().click();p.wait_for_function("sr.view==='pics'&&sr.scenes.length===5")
        ok(tag+'all five written cards ready, no new storyboard or angle step','Make all 5 scene pictures' in foot().inner_text() and 'You bought my diner?' in p.inner_text('#sr') and not x.did('storyboard'))
        x.ev("()=>{pcCheck=async()=>null;vcCheck=async()=>null}")
        foot().click();p.wait_for_selector('.pay-ov')
        ok(tag+'one quote includes automatic diner and all five pictures','Diner first' in p.inner_text('.pay-box') and '5 scene pictures' in p.inner_text('.pay-box') and not x.starts())
        p.click('#payNo')
        ok(tag+'cancel starts nothing',not x.starts())
        foot().click();p.wait_for_selector('.pay-ov');p.wait_for_timeout(800);p.click('#payGo')
        p.wait_for_function("sr.scenes.length===5&&sr.scenes.every(s=>s.picture_path)&&!srRun",timeout=30000)
        ok(tag+'one reusable set first, then five pictures',[q['action'] for q in x.starts()]==['set_start']+['start']*5,x.starts())
        ok(tag+'one optional angles flow, not required',not x.did('face_angle_use') and 'Next: film my episode' in foot().inner_text())
        foot().click();p.wait_for_function("sr.view==='film'")
        foot().click();p.wait_for_selector('dialog[open]')
        t=p.inner_text('dialog[open]')
        ok(tag+'one episode review includes all scenes, no filming before approval',all('Scene '+str(n) in t for n in range(1,6)) and 'Nothing is charged' in t and not x.did('film'),t)
        p.locator('dialog[open] button',has_text='Yes, use these pictures').click();p.wait_for_selector('.pay-ov')
        ok(tag+'one review then price',not p.locator('dialog[open]').count() and not x.did('film'))
        p.wait_for_timeout(700);p.click('#payGo');p.wait_for_function("sr.scenes.every(s=>s.clip_path)&&!srRun",timeout=30000)
        ok(tag+'five saved clips, exact approved picture versions',[q['scene'] for q in sorted(x.did('film'),key=lambda q:q['scene'])]==list(range(1,6)) and all(q['face_review']['approved'] and q['face_review']['version'] for q in x.did('film')))
        ok(tag+'free assembly available','Put my episode together' in foot().inner_text())
        ok(tag+'no horizontal overflow or runtime errors',x.ev("document.documentElement.scrollWidth<=innerWidth+1") and not x.errs,x.errs)
        x.ctx.close()
    b.close()
