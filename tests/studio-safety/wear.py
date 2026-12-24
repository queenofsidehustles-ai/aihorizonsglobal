# My product in Make pictures and UGC Brief: an outfit she WEARS goes as the outfit picture, anything else she holds.
from t import *
import json as J
B=open(os.path.join(ROOT,'supabase-functions','builder','builder.json')).read()
def db():
    d=seed(); d['kit_resources']=[dict(slug='builder',body=B)]
    d['my_products']=[dict(id='11111111-1111-4111-8111-111111111111',user_id='u1',title='Ribbed lounge set sage',image_path='prod/set',created_at='2026-12-18'),
                      dict(id='22222222-2222-4222-8222-222222222222',user_id='u1',title='Vitamin C serum',image_path='prod/serum',created_at='2026-12-17')]
    return d
def W(s): time.sleep(s)
def go(p):
    W(.8)
    if p.locator('#payGo').count() and p.locator('#payGo').is_visible(): p.click('#payGo')
    W(2.5)
def make_call(x): return [b for f,b in x.calls if 'studio-make' in f and b.get('action')=='start']
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    for phone in (False,True):
        tag='phone ' if phone else 'desk '
        x=P(b,phone,db()); p=x.p
        x.ev("location.hash='#scenes'"); W(1.5); x.ev("SBL="+B+";0"); x.ev("(()=>{const c=document.createElement('canvas');c.width=300;c.height=400;const g=c.getContext('2d');g.fillStyle='#8a9';g.fillRect(0,0,300,400);const u=c.toDataURL('image/png');window.shootUrl=async()=>u;})()"); p.add_style_tag(content='#dmHint,#dmFab,#dmPanel{display:none!important}'); x.ev("scWho=scAll.find(c=>c.id==='c1');starPick.set(scWho);sbS.mode='scene';picsDraw();sbDraw();0"); W(.5)
        x.ev("sbS.place=SBL.groups[0].places[0];sbS.moment='final outfit check in the mirror';sbS.open='style';sbDraw();0"); W(.3)
        p.locator('.sb-wopt',has_text='My product').click(); W(.8)
        p.locator('.chip',has_text='Ribbed lounge set').click(); W(.3)
        x.ev("document.querySelector('.sb-step-box.open').scrollIntoView()"); p.screenshot(path='/tmp/'+tag.strip()+'-step3.png')
        ok(tag+'outfit guessed as worn','wearing Ribbed' in p.inner_text('#sbBox'),p.inner_text('#sbBox')[:300])
        x.calls.clear(); p.locator('.sb-bar button',has_text='Make my picture').click(); go(p)
        c=make_call(x); ok(tag+'worn product sent as outfit picture',c and str(c[-1].get('outfit_image','')).startswith('data:image') and 'product_id' not in c[-1],[{k:str(v)[:40] for k,v in z.items()} for z in c])
        ok(tag+'prompt says wear it',c and 'her product' in c[-1].get('scene',''))
        x.ev("document.querySelectorAll('.zm-ov').forEach(e=>e.remove())"); W(.3); x.ev("sbS.open='style';sbDraw();0"); W(.3); p.locator('.chip',has_text='Vitamin C').click(); W(.3)
        ok(tag+'serum guessed as held','holding Vitamin' in p.inner_text('#sbBox'))
        x.calls.clear(); p.locator('.sb-bar button',has_text='Make my picture').click(); go(p)
        c=make_call(x); ok(tag+'held product sent as product',c and c[-1].get('product_id')=='22222222-2222-4222-8222-222222222222' and 'outfit_image' not in c[-1])
        x.ev("document.querySelectorAll('.zm-ov').forEach(e=>e.remove())"); W(.3)
        # UGC brief carries over into Build a scene
        x.ev("Object.assign(sbS,{prod:null,wear:undefined,prodFrom:null});ugc.pid='11111111-1111-4111-8111-111111111111';ugc.pname='Ribbed lounge set sage';ugc.wear=undefined;ugc.what='';ugc.kind='shots';ugc.formatOverride='shots';ugc.advancedRequested=ugc.openMore=true;sbS.mode='ugc';picsDraw();sbDraw();0"); W(1)
        t=p.inner_text('#sbBox'); ok(tag+'UGC shows wears/holds, wears picked','Wear it' in t and p.locator('.sb-wopt[aria-pressed=true]',has_text='👗 Wear it').count()==1,t[:400])
        x.ev("ugc.plan={format:'Try-on',place:'Modern apartment',hooks:['h1'],shots:[{title:'One',picture:'standing in the mirror',action:'turns',line:'hi'}]};ugc.approved=true;sbDraw();0"); W(.3)
        ok(tag+'whole video offered for worn outfit', p.locator('button',has_text='Make the whole video').is_visible())
        x.ev("document.querySelectorAll('.zm-ov').forEach(e=>e.remove())"); x.calls.clear(); p.locator('#ugcPlan button',has_text='Make this picture').first.click(); go(p)
        c=make_call(x); ok(tag+'UGC shot wears the outfit',c and str(c[-1].get('outfit_image','')).startswith('data:image') and 'product_id' not in c[-1] and 'WEARING' in c[-1].get('scene',''),[{k:str(v)[:60] for k,v in z.items()} for z in c] or p.inner_text('#ugcPlan')[:300])
        x.ev("sbS.mode='scene';picsDraw();sbDraw();0"); W(.5)
        ok(tag+'product carried into Build a scene','wearing Ribbed' in p.inner_text('#sbBox'))
        p.screenshot(path='/tmp/'+tag.strip()+'-wear.png')
        ok(tag+'no page errors',not x.errs,x.errs)
        x.ev("sbS.mode='ugc';picsDraw();sbDraw();0"); W(.5)
        x.ev("ugc.plan.shots.push({title:'Two',picture:'walking',action:'walks',line:''});sbDraw();0"); W(.3); x.ev("document.querySelectorAll('.zm-ov').forEach(e=>e.remove())")
        x.calls.clear(); p.locator('#ugcPlan button',has_text='Make the whole video').click(); W(.3); p.locator('button',has_text='Tap again to start').click(); W(1.5)
        c=[bb for f,bb in x.calls if 'whole-video' in f]; ok(tag+'whole video sends wear',c and c[-1].get('wear') is True and c[-1].get('product_id') and all('WEARING' in z['text'] for z in c[-1]['scenes']),c[-1:] )
        x.ctx.close()
    b.close()
print('ALL PASS' if all(res) else f'{res.count(False)} FAILED')
