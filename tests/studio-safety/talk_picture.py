# The talking picture: Standard, HD, or free in ChatGPT; and a saved location's "save" link never leaves the Studio (Dec 29 2026). Nothing real is made or paid.
from t import *
PATCH="""()=>{ window.INV=[]; window.PJ=null; const old=sb.functions.invoke; sb.functions.invoke=async(f,o)=>{ const b=o&&o.body||{}; INV.push([f,b]);
 const R=(x={})=>({data:{enabled:true,project:window.PJ,character_voice:{provider:'google',voice:'Kore',model:'gemini-3.8-flash-tts',name:'Kore'},...x},error:null});
 if(b.action==='world_ready_status') return {data:{world_ready:true},error:null};
 if(f==='studio-influencer'){ if(b.action==='chatgpt_prompt') return {data:{enabled:true,prompt:'PICTURE WORDS for '+b.slot},error:null};
  if(b.action==='quote'&&window.OPEN) return {data:{error:'Resume your existing project'},error:null};
  if(b.action==='quote') window.PJ={id:'q1',activity:b.activity,activity_label:'Content Before Coffee',scope_slot:b.slot,state:'quoted',can_cancel:true,payment:'credits',estimate:b.quality==='hd'?12:3,cap:b.quality==='hd'?24:7,quality:b.quality||'',script:b.script,outfit:b.outfit,chosen_action:'template',voice:{voice:'Kore'}};
  if(b.action==='cancel') window.PJ={...PJ,state:'cancelled',can_cancel:false};
  return R(); }
 if(f==='studio-voice'&&window.OPEN){ if(b.action==='cancel'){ const r={...OPEN,state:'cancelled'}; window.OPEN=null; return {data:{enabled:true,run:r},error:null}; } return {data:{enabled:true,run:window.OPEN},error:null}; }
 return old(f,o); };
 const rp=sb.rpc; sb.rpc=async(n,a)=>n==='dc_world_read'?{data:{slots:['podcast_room','kitchen'].map((s,i)=>({slot:s,active:true,approved:{id:'1111111'+i+'-1111-4111-8111-111111111111',path:'x.png'}}))},error:null}:rp(n,a); window.confirm=()=>true; }"""
WORDS='Hi, I am Nova and this is my kitchen.'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        tag='phone ' if phone else 'desk '; d=seed()
        for c in d['characters']: c['voice']=dict(provider='google',voice='Kore',model='gemini-3.8-flash-tts')
        x=P(b,phone,d,ls={'dc_guide_off':'1'}); p=x.p; x.ev("("+PATCH+")()")
        x.ev("location.hash='#ready/world-content-before-coffee'")
        p.wait_for_selector('[data-pic=hd]',timeout=25000); S='[data-ready-stage=influencer] '
        press=lambda k:p.get_attribute(f'[data-pic={k}]','aria-pressed')=='true'
        ok(tag+'three ways, Standard first',press('standard') and p.locator('[data-pic]').count()==3)
        ok(tag+'HD costs more and both prices show',x.ev("!wal.on||!walPays()||(/credits/.test(document.querySelector('[data-pic=hd]').textContent)&&/credits/.test(document.querySelector('[data-pic=standard]').textContent))"),p.locator('[data-pic=hd]').inner_text())
        p.locator(S+'textarea').last.fill(WORDS)
        p.click('[data-pic=hd]'); ok(tag+'her words stay when she picks HD',press('hd') and p.locator(S+'textarea').last.input_value()==WORDS)
        p.screenshot(path='/tmp/shots/pic-'+tag.strip()+'.png',full_page=True); ok(tag+'fits the screen',x.ev('document.documentElement.scrollWidth<=innerWidth+1'))
        x.ev("window.OPEN={id:'v1',state:'working',can_cancel:false,script:'This cloth is a work of art.',audio_url:'x'};0")
        p.locator(S+'button',has_text='Review picture price').click(); p.locator(S+'button',has_text='Check again').wait_for(timeout=10000); ok(tag+'a video being made cannot be set aside','being made right now' in p.inner_text('[data-ready-stage=influencer]') and p.locator(S+'button',has_text='Set that one aside').count()==0)
        x.ev("window.OPEN={...OPEN,state:'audio_ready',can_cancel:true};0"); p.locator(S+'button',has_text='Check again').click(); w=p.locator(S+'button',has_text='Set that one aside'); w.wait_for(timeout=10000)
        ok(tag+'it says which video is open','This cloth is a work of art' in p.inner_text('[data-ready-stage=influencer]') and p.locator(S+'textarea').last.input_value()==WORDS); p.wait_for_timeout(300); p.screenshot(path='/tmp/shots/open-'+tag.strip()+'.png',full_page=True)
        w.click(); p.locator(S+'button',has_text='Change: Standard').wait_for(timeout=10000); ok(tag+'one tap sets it aside and goes on to the price',x.ev('OPEN===null')); x.ev("INV=INV.filter((c,i)=>c[1].action!=='quote'||i===INV.map(z=>z[1].action).lastIndexOf('quote'))")
        q=[c[1] for c in x.ev('INV') if c[1].get('action')=='quote']; ok(tag+'HD is asked for by name',len(q)==1 and q[0].get('quality')=='hd',q); ok(tag+'the page says HD before paying','HD talking picture' in p.inner_text('[data-ready-stage=influencer]'))
        p.locator(S+'button',has_text='Change: Standard').click(); p.wait_for_selector('[data-pic=chat]',timeout=10000)
        ok(tag+'changing her mind keeps words, room and choice',press('hd') and p.locator(S+'textarea').last.input_value()==WORDS and p.input_value('select[aria-label="Choose saved location"]')=='kitchen')
        p.click('[data-pic=chat]'); ok(tag+'ChatGPT way: no price button',p.locator(S+'button',has_text='Review picture price').count()==0)
        p.locator(S+'button',has_text='Make it in ChatGPT').click(); p.wait_for_selector('.gpt-modal',timeout=10000); m=p.locator('.gpt-modal')
        ok(tag+'ChatGPT window has the words','PICTURE WORDS for kitchen' in x.ev("document.querySelector('.gpt-modal').textContent+[...document.querySelectorAll('.gpt-modal textarea')].map(t=>t.value).join(' ')"))
        ok(tag+'and the room picture to save','Kitchen' in m.locator('.gpt-files').inner_text(),m.locator('.gpt-files').inner_text()); p.screenshot(path='/tmp/shots/picgpt-'+tag.strip()+'.png')
        m.get_by_label('Close ChatGPT instructions').click(); p.wait_for_timeout(300); ok(tag+'closing goes back to the same page',press('chat') and p.locator(S+'textarea').last.input_value()==WORDS)
        # Bring a picture back; the first save fails, and the picture is not lost.
        x.ev("""()=>{ window.N=0; window.gptPic=async o=>{ window.ASK=(window.ASK||0)+1; return {image:'data:image/jpeg;base64,AAAA',import_id:'i1'}; };
          window.gptImport=async b=>{ window.IMP=b; return ++N===1?{error:'Lost connection.'}:{ok:true,storage_verified:true,creation_id:'gp1'}; };
          const f=sb.from.bind(sb); sb.from=t=>{ if(t!=='shoot_list')return f(t); const real=f(t),sel=real.select.bind(real); real.select=(c,...z)=>/^id,title,category,character_id/.test(c)?(()=>{const k={eq:()=>k,maybeSingle:async()=>({data:{id:'gp1',title:'Content Before Coffee',category:'Looks',character_id:'c1',picture_path:'u/gp1.png',video_path:null},error:null})};return k;})():sel(c,...z); return real; }; }""")
        over=x.ev("gptPic.toString().includes('ASK')"); ok(tag+'(test) the ChatGPT window is replaced',over)
        p.locator(S+'button',has_text='Make it in ChatGPT').click(); again=p.locator(S+'button',has_text='Try saving my picture again'); again.wait_for(timeout=10000); ok(tag+'a lost connection says so and keeps the picture','kept here' in p.inner_text('[data-ready-stage=influencer]'))
        again.click(); p.locator(S+'.inline-voice-host textarea').first.wait_for(timeout=15000)
        ok(tag+'only asked for the picture once',x.ev('ASK')==1 and x.ev('IMP.character_id')=='c9',(x.ev('ASK'),x.ev('IMP')))
        ok(tag+'her words are ready to be spoken',WORDS in x.ev("[...document.querySelectorAll('[data-ready-stage=influencer] .inline-voice-host textarea')].map(t=>t.value)"),x.ev("[...document.querySelectorAll('[data-ready-stage=influencer] textarea')].map(t=>t.value)"))
        p.wait_for_timeout(500); p.screenshot(path='/tmp/shots/picback-'+tag.strip()+'.png',full_page=True); ok(tag+'still fits the screen',x.ev('document.documentElement.scrollWidth<=innerWidth+1'))
        ok(tag+'nothing was started or paid',not x.starts() and not [c for c in x.ev('INV') if c[1].get('action') in('start','film_claim','record')])
        s=x.ev("[saveHref('https://a.b/storage/v1/object/sign/character-worlds/x.png?token=1',\"Auntie Lux's Pool\"),saveHref('blob:x','a'),saveHref('https://a.b/c.png','a')]")
        ok(tag+'location save link downloads instead of opening',s[0].endswith('&download=Auntie%20Luxs%20Pool.jpg') and s[1:]==['blob:x','https://a.b/c.png'],s)
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print('ALL PASS' if all(res) else f'{sum(res)} of {len(res)}')
