# Dramatina asks who stars: the request is kept, the names can be tapped, and My World videos are never offered (Dec 28 2026).
import t
from t import *
t.STUB=t.STUB.replace("host:false","host:true")
CAST=[{'id':'c1','name':'Ama','man':False},{'id':'c9','name':'Nova','man':False}]
REQ='Make a reel with Amma in a luxurious kitchen'
base=P.rt
def rt(s,r):
    if '/functions/v1/studio-make' in r.request.url:
        b=json.loads(r.request.post_data or '{}')
        if b.get('action')=='agent_plan':
            s.calls.append(('studio-make',b))
            if getattr(s,'down',False): s.down=False; return r.abort()
            if not b.get('before'): out={'ok':True,'plan':{'kind':'ask','say':'Did you mean Ama?'},'pick':CAST[:1],'cast':CAST}
            else:
                st=[c for c in CAST if c['id']==b.get('star_id')] or CAST[:1]
                out={'ok':True,'run_id':'r1','plan':{'kind':'reel','mode':'lifestyle','say':'Lovely.','character_id':st[0]['id'],'template_id':'coffee-run','closet_id':'','product_source':'none','product_id':'','wear':False,'title':'Kitchen','caption':'Hi','series_idea':''},'price':199,'star':st[0],'cast':CAST}
            return r.fulfill(status=200,content_type='application/json',body=json.dumps(out))
    return base(s,r)
P.rt=rt
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    for phone in (False,True):
        tag='phone ' if phone else 'desk '
        for how in ('tap','list','type'):
            x=P(b,phone,seed()); p=x.p; x.ev("location.hash='#home'"); p.wait_for_selector('#agentBox:not([hidden]) #agText',timeout=20000)
            if how=='tap': x.ev("(async()=>{await readyLoad(); READY.list.push(...DCWorldActivities)})()")
            p.fill('#agText',REQ); p.locator('#agentBox button',has_text='Send').click(); p.get_by_text('Did you mean Ama?').wait_for(timeout=15000)
            first=[c for f,c in x.calls if c.get('action')=='agent_plan'][0]
            if how=='tap': ok(tag+'no My World video is offered',len(first['catalog']['templates'])>50 and not [q for q in first['catalog']['templates'] if q['id'].startswith('world-')])
            ok(tag+how+': her request is shown as saved',REQ in p.inner_text('#agentBox'))
            if how=='tap':
                x.down=True; p.locator('#agentBox button',has_text='⭐ Ama').click(); p.get_by_text("Couldn't reach the studio").wait_for(); ok(tag+'lost connection: the question and names stay',p.locator('#agentBox button',has_text='⭐ Ama').count()==1)
                p.screenshot(path='/tmp/asks-'+tag.strip()+'.png'); p.locator('#agentBox button',has_text='⭐ Ama').click()
            elif how=='list': p.select_option('.ag-star',label='Nova')
            else: p.fill('#agText','Ama'); p.locator('#agentBox button',has_text='Send').click()
            p.get_by_text('Yes, make it').wait_for(timeout=15000)
            last=[c for f,c in x.calls if c.get('action')=='agent_plan'][-1]
            ok(tag+how+': the original request goes with the answer',last.get('before')==REQ and last.get('star_id')=={'tap':'c1','list':'c9','type':None}[how],last.get('before'))
            p.locator('#agentBox button',has_text='Change something').click(); ok(tag+how+': Change something still has the whole request',p.input_value('#agText')==REQ)
            ok(tag+how+': no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print('ALL PASS' if all(res) else f'{sum(res)} of {len(res)}')
