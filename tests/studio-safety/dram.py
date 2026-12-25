# Dramatina runs a story: idea, story, scenes, faces and places, then the faces check. Nothing real is made or paid.
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from t import *
FAKE="""()=>{isHost=true;DB.characters.forEach(c=>{c.engine=null});(sr.chars||[]).forEach(c=>{c.engine=null});window.LOG=[];window.CAST=null;
 swCall=async b=>{LOG.push(b.action+(b.background?':bg':''));if(window.DOWN)return{error:"The writer didn't finish this time."};
  if(b.action==='write_series'){const r=DB.story_series.find(z=>z.id===b.series_id);window.ROW=JSON.parse(JSON.stringify(r));Object.assign(r,{status:'written',title:'The Shop',logline:'L',story:'Rose finds the letter.',cast_list:[{name:'Ama',role:'Lead',look:'A woman',gender:'woman'},{name:'Zed',role:'Rival',look:'A man',gender:'man'}],episodes:[{n:1,title:'One',hook:'h',cliffhanger:'c'},{n:2,title:'Two',hook:'h',cliffhanger:'c'}]});return{ok:true}}
  if(b.action==='storyboard'){[['The Kitchen','Ama'],['The Kitchen','Zed'],['A bus stop','Ama']].forEach(([place,who],i)=>DB.story_scenes.push({id:'d'+i,series_id:b.series_id,episode:b.episode,n:i+1,place,who,line:'Hello '+i,action:who+' talks',picture_prompt:who,film_prompt:'f',picture_path:null,clip_path:null,film_fix:[]}));return{ok:true}}
  return{on:true,left:{}}};
 srWholeCast=async(x,b,say,paid)=>{LOG.push('cast:'+paid);if(window.HALT)return;DB.characters.push({id:'z',user_id:'u1',name:'Zed',lock:'A man.',status:'kept',sheet_path:'s/z',face_path:'f/z',created_at:'2026-12-01',updated_at:'x'});};
 srBuildSet=async(x,p,v)=>{LOG.push('set:'+p+':'+v);DB.story_sets.push({id:'t'+p,series_id:x.id,place:p,place_key:srPlaceKey(p),card_text:'c',picture_path:'k'});await srLoadSets();return true;};}"""
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome') if os.path.exists('/usr/bin/google-chrome') else p.chromium.launch()
    for ph in (False,True):
        tag='phone ' if ph else 'desk '; g=P(b,phone=ph,db=json.loads(json.dumps(seed())),hash='#story'); q=g.p; q.wait_for_selector('#sr .sr-card'); q.wait_for_timeout(900)
        T=lambda:q.inner_text('#sr'); W=lambda ms=700:q.wait_for_timeout(ms); shot=lambda n:q.screenshot(path=f'/tmp/dram_{n}_{"p" if ph else "d"}.png',full_page=True)
        ok(tag+'members do not see it yet',q.locator('#srDram').count()==0)
        q.evaluate("()=>{sr.view='dram';srDraw()}"); ok(tag+'and cannot get to it',q.evaluate("sr.view")=='list')
        q.evaluate(FAKE); q.evaluate("srDraw()"); q.locator('#srDram button').click(); W(); shot('ask')
        ok(tag+'she asks for the story and who is in it','Tell me your story' in T() and q.locator('#srStars').count()==1)
        q.locator('.sr-foot .sr-btn').click(); ok(tag+'an empty story starts nothing','a little about the story' in T() and 'write_series:bg' not in q.evaluate('LOG'))
        q.fill('#srIdea','Rose finds out her sister sold the family shop.'); q.locator('#srStars .sr-o',has_text='Ama').click()
        q.evaluate("window.DOWN=1"); q.locator('.sr-foot .sr-btn').click(); W(1200); ok(tag+'a story that fails says so and keeps her words','Your words are saved' in T() and "didn't finish" in T(),T()[-400:])
        q.evaluate("window.DOWN=0"); q.locator('.sr-foot .sr-btn').click(); W(1200); shot('story')
        ok(tag+'her words and her star went to the writer',q.evaluate("ROW.choices.stars.join()+'|'+ROW.idea+'|'+ROW.choices.place")=='Ama|Rose finds out her sister sold the family shop.|Wherever the story says',q.evaluate("JSON.stringify(ROW)"))
        ok(tag+'only one series was made',q.evaluate("DB.story_series.length")==2)
        ok(tag+'she shows the story and stops','Do you love it?' in T() and 'Rose finds the letter' in T() and 'storyboard:bg' not in q.evaluate('LOG'))
        ok(tag+'it can be read out loud or changed',q.locator('#srListen').count()==1 and 'Change something' in T())
        q.locator('.sr-foot .sr-btn').click(); W(1500); shot('need'); t=T()
        ok(tag+'she names who needs a face and which place','Faces: Zed' in t and 'Places: The Kitchen' in t and 'A bus stop' not in q.inner_text('#drNeed'),t)
        ok(tag+'she is told the new ones may not match, before paying','Pick HD if you want the new ones to match' in t and 'Standard' in t and 'HD' in t,t)
        q.locator('#drNeed [data-eng=gpt]').click(); W(900); ok(tag+'HD changes the total on the button',q.inner_text('.sr-foot .sr-btn')=='Yes, make them · up to 15¢' and q.locator('#drMatch').count()==0,q.inner_text('.sr-foot .sr-btn'))
        q.locator('#drNeed [data-eng=budget]').click(); W(900)
        ok(tag+'nothing is made before the yes',not [z for z in q.evaluate('LOG') if z.startswith(('cast','set'))])
        q.locator('.sr-foot .sr-btn').click(); W(300); q.locator('#payNo').click(); W(300); ok(tag+'cancel makes nothing',not [z for z in q.evaluate('LOG') if z.startswith(('cast','set'))])
        q.evaluate("window.HALT=1"); q.locator('.sr-foot .sr-btn').click(); W(1100); q.locator('#payGo').click(); W(1200)
        ok(tag+'if the faces stop, no places are bought','I stopped at the faces' in T() and not [z for z in q.evaluate('LOG') if z.startswith('set')],T()[-500:])
        q.evaluate("window.HALT=0"); q.locator('.sr-foot .sr-btn').click(); W(1100); q.locator('#payGo').click(); W(1800); shot('check'); L=q.evaluate('LOG')
        ok(tag+'one yes covers faces and places',L.count('cast:true')==2 and L.count('set:The Kitchen:wide')==1 and not [z for z in L if 'bus stop' in z],L)
        ok(tag+'then she stops for the faces','Do they look right to you?' in T() and 'Ama' in q.inner_text('#drFaces') and 'Zed' in q.inner_text('#drFaces'),T())
        q.reload(); q.wait_for_timeout(1500)
        ok(tag+'nothing sticks out sideways',q.evaluate("document.documentElement.scrollWidth<=innerWidth+1"))
        ok(tag+'no page errors, nothing paid',not g.errs and not g.starts(),g.errs)
    b.close()
