# Microdrama, story first, in a real browser: all five steps with a pretend writer. Nothing is written, filmed or paid for. SHOTS=folder saves pictures of each step.
from t import *
import subprocess
HERE=os.path.dirname(os.path.abspath(__file__))
FX=json.loads(subprocess.check_output(['node','--input-type=module','-e','''
import * as S from "'''+os.path.join(ROOT,'supabase-functions/_shared/microstory.mjs')+'''";
const cast=["Nova","Malik","Ann"].map(name=>({name,lock:"Adult"})), p=S.settings({idea:"She sold the house",seconds:45,ending:"justice"},cast), N="Nova",M="Malik",A="Ann",all=[N,M,A];
const B=(job,seconds,who,see,speaker,line,learn)=>({job,seconds,who,see,speaker,line,how:"low voice",learn,asks:"What now?"});
const raw={title:"One New Key",premise:"Nova comes home to boxes, and nobody will say why.",told:"Nova walks in and her whole home is in boxes. Her husband has sold it. She begs her daughter for help, and Ann says it was her idea. Then Ann opens her hand. There is one new key in it. She got him to sell so her mother could finally leave.",place:"A family living room",caption:"Would you go?",next:"Malik finds out where they live.",plan:{obvious:"She throws them out",truth:"Ann did it to free her mother",why_hidden:"Malik would have stopped it",clue:"A key behind Ann's back",people:[{name:N,wants:"her home",right:"it is hers"},{name:A,wants:"her mother free",right:"it was the only way"}]},
beats:[B("hook",3,all,"Boxes everywhere. Ann hides a key behind her back.",N,"Why are you packing my house?","Her home is being packed"),B("stakes",5,all,"Malik keeps taping a box.",M,"I sold it, my wife. We leave tonight.","Her husband sold it"),B("worse",7,all,"Nova takes Ann by the arm.",N,"Ann. Tell your father no.","She needs her daughter"),B("low",7,all,"Ann steps back.",A,"Mom, it was my idea.","The daughter wanted this"),B("low",5,[N,A],"Nova sits down on a box.","","","Nobody is on her side"),B("turn",8,all,"Ann opens her hand. One new key.",A,"He'd never let you go. So I got him to sell.","It was a rescue"),B("choice",5,all,"Nova puts a box in Malik's arms.",N,"This box is yours.","She sends him away"),B("final",5,[N,A],"The new key turns in her palm.","","","They have a new home")]};
const r=S.readStory(raw,p,cast); console.log(JSON.stringify({story:r.story,plan:S.buildPlan({clips:[{}]},r.story,p,cast)}));'''])) 
FAKE='''fx=>{ window.CALLS=[]; window.PAID=[]; wal.on=wal.known=wal.tried=true; wal.pay="credits"; wal.balance=100; payHold=async o=>{PAID.push(o);return window.YES!==false;}; 
 const dirs=[1,2,3].map(n=>({title:["One New Key","The Second Set","Paid in Full"][n-1],opens:"Boxes stacked to the window.",pitch:"Nova comes home and finds her life in boxes. Her daughter will not look at her.",turn:"The daughter planned it to get her mother out."}));
 let row=null; const micro=m=>{ row={...row,updated_at:new Date().toISOString(),title:m.story?m.story.title:"Microdrama draft",choices:{genre:["Drama"],microdrama:m}}; const i=DB.story_series.findIndex(q=>q.id===row.id); if(i<0)DB.story_series.push(row); else DB.story_series[i]=row; return {ok:true,project:structuredClone(row)}; };
 mdCall=async b=>{ CALLS.push(b); const m=row&&row.choices.microdrama; if(b.action==="status")return {ok:true,project:row&&row.id===b.id?structuredClone(row):null}; if(b.action==="quote")return {ok:true,available:true,maximum:20,balance:100};
  if(b.action==="directions"){ row={id:b.id,user_id:"u1",status:"written",episodes:[{n:1,title:"x"}],cast_list:["Nova","Malik","Ann"].map(name=>({name}))}; return micro({v:2,state:"directions",castIds:b.castIds,settings:{idea:b.idea,seconds:b.seconds,ending:b.ending,feel:b.feel,audio:b.audio,part:b.prev?2:1},directions:dirs}); }
  if(b.action==="story")return micro({...m,state:"story",story:fx.story,notes:[]}); if(b.action==="line"){ const s=structuredClone(m.story); s.beats[b.n].line=b.line; return micro({...m,story:s,last:m.story}); }
  if(b.action==="change"&&!b.approved)return {need_more:true,more:10,balance:100}; if(b.action==="change")return micro({...m,last:m.story}); if(b.action==="chat_story"||b.action==="chat_shots")return {ok:true,prompt:"copy me"};
  if(b.action==="shots"){ fx.plan.clips.forEach((c,i)=>DB.story_scenes.push({id:"mc"+i,user_id:"u1",series_id:row.id,episode:1,n:i+1,place:"x",who:"No one",line:"",action:"a",picture_prompt:"p",film_prompt:"15 seconds",picture_path:null,clip_path:null,filmed:false})); return micro({...m,state:"ready",plan:fx.plan,approved:true}); } throw Error(b.action); };
 const was=ssCall; window.ssCall=async b=>b.action==="micro_quote"?{ok:true,balance:100,clips:fx.plan.clips.map(()=>({picture:8,picture_max:16,film:93,film_max:186}))}:was(b); }'''
def W(s): time.sleep(s)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    for phone in (False,True):
        tag='phone ' if phone else 'desk '; d=seed(); d['characters']=[C('c1','Nova'),C('c2','Malik',voice={'voice':'Algieba','direction':'calm'}),C('c3','Ann',voice={'voice':'Aoede','direction':'soft'})]
        x=P(b,phone,db=d); p=x.p; p.add_style_tag(content='#dmHint,#dmFab,#dmPanel{display:none!important}'); p.evaluate(FAKE,FX)
        def shot(n):
            if os.environ.get('SHOTS'): p.screenshot(path=f"{os.environ['SHOTS']}/{tag.strip()}-{n}.png",full_page=True)
        T=lambda t:p.locator('#sr button',has_text=t).first; txt=lambda:p.locator('#sr').inner_text(); wide=lambda:x.ev("document.documentElement.scrollWidth<=innerWidth+1")
        x.ev("location.hash='#story'"); p.wait_for_function("document.querySelector('#sr .sr-band')"); W(.4)
        ok(tag+'regular Story Room still opens first','Start another series' in txt()); T('Create a microdrama').click(); W(.3)
        ok(tag+'step 1 is the idea','What\'s your story about?' in txt() and T('Show me three directions').is_disabled()); p.locator('#sr textarea').first.fill('My husband sold our house and my daughter knew. '*20)
        ok(tag+'room for a whole story',len(x.ev("MD.draft.idea"))>900); T('Nova').click(); T('Malik').click(); T('Ann').click(); ok(tag+'first one picked is the lead','⭐ Nova' in txt()); ok(tag+'asks for the missing voice only',"Pick Nova's voice" in txt() and "Pick Ann's voice" not in txt())
        T('Justice is served').click(); shot('1-idea'); ok(tag+'fits the screen',wide()); x.ev("window.YES=false"); T('Show me three directions').click(); W(.5); ok(tag+'cancel spends nothing',not [c for c in x.ev("CALLS") if c['action']=='directions']); x.ev("window.YES=true"); T('Show me three directions').click(); p.wait_for_function("document.querySelector('#sr').innerText.includes('Write this one')"); shot('2-directions')
        ok(tag+'one price for the writing',x.ev("PAID.at(-1).price")=='up to 20 credits'); T('Write this one').click(); p.wait_for_function("document.querySelector('#sr').innerText.includes('Do you love it?')"); shot('3-read'); t=txt()
        ok(tag+'reads like a story, no camera words','Mom, it was my idea.' in t and not re.search('close-up|eye level|push in|Medium',t)); ok(tag+'still fits',wide())
        T('Change this line').click(); i=p.locator('#sr input[aria-label="New line"]'); i.fill('Whose boxes are these?'); p.locator('#sr button',has_text='Save').first.click(); W(.6); ok(tag+'her own line is free and kept','Whose boxes are these?' in txt() and len(x.ev("PAID"))==2)
        T('More shocking').click(); W(.6); ok(tag+'asks again when the approved amount is used up',len(x.ev("PAID"))==3 and x.ev("CALLS.at(-1).more")==10); T('Love it. Plan my clips').click(); p.wait_for_function("document.querySelector('#sr').innerText.includes('What it costs to film')"); W(.6); shot('4-clips'); t=txt()
        ok(tag+'clips wait for her','pictures ready' in t and 'Review picture cost' in t and 'Review video cost' not in t and not x.starts()); ok(tag+'fits with clips',wide())
        T('Make part 2').click(); W(.4); ok(tag+'part two remembers',"goes on from here" in txt() and x.ev("MD.draft.castIds.length")==3 and x.ev("MD.draft.ending")=='cliffhanger'); shot('5-part2')
        T('All my stories').click(); W(.4); ok(tag+'listed in plain words','45 seconds · Ready to film' in txt()); x.ev("sr.list.find(mdStory).choices.microdrama.state='writing'"); x.ev("mdOpen(sr.list.find(mdStory))"); W(.3); ok(tag+'coming back while it writes','This page updates by itself' in txt()); ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print('ALL PASS' if all(res) else f'{res.count(False)} FAILED')
