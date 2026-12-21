# My cast: tick and delete many characters, a character still being made is kept, older sheets show and can be used again (desktop and phone). No credits used.
import sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from t import *
db=seed(); db['characters']=[C(f'c{i}',f'Star {i:02d}') for i in range(1,31)]; db['story_series'][0]['cast_list'][0]['name']='Star 03'
db['make_jobs']=[dict(id='jw',user_id='u1',character_id='c5',mode='ready',status='working',created_at='2026-12-21T00:00:00Z')]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome') if os.path.exists('/usr/bin/google-chrome') else p.chromium.launch()
    for ph in (False,True):
        tag='phone ' if ph else 'desk '; g=P(b,phone=ph,db=json.loads(json.dumps(db)),hash='#cast'); q=g.p; msgs=[]; ans=[True]
        q.on('dialog',lambda d:(msgs.append(d.message),d.accept() if ans[0] else d.dismiss())); q.wait_for_selector('#castPickBtn'); q.wait_for_timeout(700)
        ok(tag+'cards open as usual',q.evaluate("!document.querySelector('.ca-tick')&&document.querySelector('#castDelBar').hidden")); q.click('#castPickBtn'); ok(tag+'30 to tick',q.locator('#castGrid .ca-tick').count()==30)
        def t(i): q.evaluate("n=>[...document.querySelectorAll('#castGrid .ca-card')].find(a=>a.querySelector('b').textContent===n).click()",f'Star {i:02d}')
        for i in (3,4,5): t(i)
        ok(tag+'ticking stays on the page',q.evaluate('location.hash')=='#cast' and '3 picked' in q.inner_text('#castDelBar'))
        if os.environ.get('SHOT'): q.screenshot(path=os.environ['SHOT']+('-phone' if ph else '-desk')+'.png')
        ans[0]=False; q.click('#castDelBar .btn'); q.wait_for_timeout(500); ok(tag+'cancel deletes nothing',q.evaluate('DB.characters.length')==30); ok(tag+'asks with names and warns about a series',msgs and 'Star 03, Star 04' in msgs[-1] and 'Star 05' not in msgs[-1] and 'In a series: Star 03' in msgs[-1],msgs)
        ans[0]=True; q.click('#castDelBar .btn'); q.wait_for_function('DB.characters.length===28',timeout=8000); q.wait_for_timeout(700); ids=q.evaluate('DB.characters.map(c=>c.id)'); ok(tag+'only the two picked are gone, the one being made is kept','c3' not in ids and 'c4' not in ids and 'c5' in ids,ids); ok(tag+'list is updated',q.locator('#castGrid .ca-card').count()==28)
        q.click('#castPickBtn'); ok(tag+'stop deleting',not q.locator('.ca-tick').count())
        q.evaluate("()=>{ window.LOG=[]; const px='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22/>'; sb.storage.from=()=>({ createSignedUrl:async p=>({data:{signedUrl:px}}), list:async(d,o)=>({data:o.search.startsWith('old-c7')?[{name:'old-c7-100'}]:[]}), copy:async(a,z)=>(LOG.push('copy '+a+' '+z),{error:null}), download:async p=>(LOG.push('get '+p),{data:new Blob(['x'],{type:'image/png'})}), upload:async p=>(LOG.push('put '+p),{error:null}), remove:async L=>(LOG.push('rm '+L),{}) }); location.hash='#cast/c7'; }"); q.wait_for_function("[...document.querySelectorAll('summary')].some(s=>/Older sheets/.test(s.textContent))",timeout=8000)
        q.evaluate("[...document.querySelectorAll('summary')].find(s=>/Older sheets/.test(s.textContent)).parentElement.open=true"); q.wait_for_function("[...document.querySelectorAll('button')].some(s=>/Use this sheet again/.test(s.textContent))"); q.evaluate("[...document.querySelectorAll('button')].find(s=>/Use this sheet again/.test(s.textContent)).click()"); q.wait_for_function("LOG.some(x=>/^rm/.test(x))",timeout=8000); L=q.evaluate('LOG'); ok(tag+'going back keeps the current sheet first',L[0].startswith('get') and L[1].startswith('copy s/c7 u1/old-c7-') and L[2]=='put s/c7' and L[3]=='rm u1/old-c7-100',L)
        q.evaluate("location.hash='#cast/c8'"); q.wait_for_timeout(700); q.evaluate("castDel(cbChars.find(c=>c.id==='c8'))"); q.wait_for_function("!DB.characters.some(c=>c.id==='c8')",timeout=8000); ok(tag+'delete from the character page still works',True)
        ok(tag+'no sideways scroll',q.evaluate('document.documentElement.scrollWidth<=innerWidth+1')); ok(tag+'no page errors',not g.errs,g.errs[:3]); g.ctx.close()
    b.close()
print(sum(res),'/',len(res))
