# Dramatina's plan card: the name she says stars, and the Starring dropdown changes it before anything is paid (Dec 20 2026).
import t
from t import *
t.STUB=t.STUB.replace("host:false","host:true")
CAST=[{'id':'c1','name':'Ama','man':False},{'id':'c9','name':'Nova','man':False},{'id':'cm','name':'Anthony','man':True}]
base=P.rt
def rt(s,r):
    u=r.request.url
    if '/functions/v1/studio-make' in u:
        b=json.loads(r.request.post_data or '{}'); a=b.get('action')
        if a=='agent_plan':
            s.calls.append(('studio-make',b)); plan={'kind':'reel','mode':'lifestyle','say':'Ama at brunch, lovely.','character_id':'c1','template_id':'coffee-run','closet_id':'','product_source':'none','product_id':'','wear':False,'title':'Brunch','caption':'Brunch with me','series_idea':''}
            return r.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'run_id':'r1','plan':plan,'price':199,'star':CAST[0],'cast':CAST}))
        if a=='agent_star':
            s.calls.append(('studio-make',b)); x=[c for c in CAST if c['id']==b['character_id']][0]
            return r.fulfill(status=200,content_type='application/json',body=json.dumps({'ok':True,'plan':{'kind':'reel','mode':'lifestyle','say':'','character_id':x['id'],'template_id':b.get('template_id'),'closet_id':b.get('closet_id',''),'product_source':'none','product_id':'','wear':False,'title':'Brunch','caption':'Brunch with me','series_idea':''},'star':x}))
    return base(s,r)
P.rt=rt
def W(s): time.sleep(s)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    for phone in (False,True):
        tag='phone ' if phone else 'desk '
        x=P(b,phone,seed()); p=x.p; x.ev("location.hash='#home'"); p.wait_for_selector('#agentBox:not([hidden]) #agText',timeout=20000)
        p.fill('#agText','make a brunch reel with Ama'); p.locator('#agentBox button',has_text='Send').click(); p.wait_for_selector('.ag-star',timeout=15000)
        t1=p.inner_text('#agentBox'); ok(tag+'plan card: Starring is a dropdown with the whole cast',x.ev("[...document.querySelectorAll('.ag-star option')].map(o=>o.textContent).join(',')")=='Ama,Anthony,Nova' and x.ev("document.querySelector('.ag-star').selectedOptions[0].textContent")=='Ama',t1[:200])
        p.screenshot(path='/tmp/star-'+tag.strip()+'-1.png')
        x.calls.clear(); p.select_option('.ag-star',label='Nova'); p.wait_for_function("()=>(document.getElementById('toast')||{}).textContent.includes('Nova is starring')",timeout=15000); W(.3)
        sent=[bb for f,bb in x.calls if bb.get('action')=='agent_star']
        ok(tag+'pick Nova: saved on the plan',sent and sent[0]['character_id']=='c9' and sent[0]['run_id']=='r1',sent)
        ok(tag+'pick Nova: card says so',"Nova is starring now" in p.inner_text('#agentBox') and x.ev("document.querySelector('.ag-star').selectedOptions[0].textContent")=='Nova')
        x.calls.clear(); p.select_option('.ag-star',label='Anthony'); p.wait_for_function("()=>(document.getElementById('toast')||{}).textContent.includes('Anthony is starring')",timeout=15000); W(.3)
        sent=[bb for f,bb in x.calls if bb.get('action')=='agent_star']
        tm=x.ev("(window.READY.list.find(t=>t.id===%s)||{}).men" % json.dumps(sent[0].get('template_id') if sent else ''))
        ok(tag+'pick Anthony (a man): a video made for men',sent and sent[0]['character_id']=='cm' and tm and len(tm)>0,sent)
        p.screenshot(path='/tmp/star-'+tag.strip()+'-2.png')
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print('ALL PASS' if all(res) else f'{sum(res)} of {len(res)}')
