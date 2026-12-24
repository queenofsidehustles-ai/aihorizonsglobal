# Smart ideas for "Where is she?": Outfit swap, Build a scene with My product, UGC Brief. Free ideas when the smart ones are off.
from t import *
B=open(os.path.join(ROOT,'supabase-functions','builder','builder.json')).read()
def db():
    d=seed(); d['my_products']=[dict(id='11111111-1111-4111-8111-111111111111',user_id='u1',title='Ribbed lounge set sage',image_path='prod/set',created_at='2026-12-18'),
                      dict(id='22222222-2222-4222-8222-222222222222',user_id='u1',title='Insulated coffee tumbler',image_path='prod/mug',created_at='2026-12-17')]
    return d
def W(s): time.sleep(s)
PNG="(()=>{const c=document.createElement('canvas');c.width=300;c.height=400;const g=c.getContext('2d');g.fillStyle='#8a9';g.fillRect(0,0,300,400);return c.toDataURL('image/jpeg',0.9);})()"
def setup(x):
    p=x.p; x.ev("location.hash='#scenes'"); W(1.5); x.ev("SBL="+B+";0"); x.ev("const u="+PNG+";window.shootUrl=async()=>u;0"); p.add_style_tag(content='#dmHint,#dmFab,#dmPanel{display:none!important}')
    x.ev("scWho=scAll.find(c=>c.id==='c1');starPick.set(scWho);0")
def go(p):
    W(.8)
    if p.locator('#payGo').count() and p.locator('#payGo').is_visible(): p.click('#payGo')
    p.wait_for_selector('.zm-ov',timeout=20000)
def make_call(x): return [b for f,b in x.calls if 'studio-make' in f and b.get('action')=='start']
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        tag='phone ' if phone else 'desk '
        # 1 Outfit swap: smart ideas show, tapping fills where, skipping uses the top one
        x=P(b,phone,db()); p=x.p; setup(x)
        x.ev("picsOwn='outfit';picsFit="+PNG+";picsIdeas=null;picsDraw();0"); p.wait_for_selector('.pics-own .idea-row',timeout=20000); W(.3); x.ev("document.querySelector('.pics-own .idea-row').scrollIntoView({block:'center'})"); p.screenshot(path='/tmp/'+tag.strip()+'-swap-ideas.png')
        t=p.inner_text('.pics-own'); ok(tag+'outfit swap shows ideas','Ideas for this outfit' in t and 'Cozy sofa morning' in t,t.replace(chr(10),' | ')[:600])
        sent=[bb for f,bb in x.calls if 'spot-ideas' in f]; ok(tag+'outfit picture sent to smart ideas',sent and str(sent[-1].get('image','')).startswith('data:image'))
        p.screenshot(path='/tmp/'+tag.strip()+'-swap-ideas.png')
        x.calls.clear(); p.locator('button',has_text='Budget version').first.click(); go(p)
        c=make_call(x); ok(tag+'skipped where uses top idea',c and 'cozy living room' in c[-1].get('scene',''),[str(z.get('scene'))[:120] for z in c])
        p.keyboard.press('Escape')
        p.wait_for_selector('.zm-ov',state='detached',timeout=3000)
        p.locator('.idea-row .chip',has_text='Coffee run').click(); W(.4)
        ok(tag+'tapping an idea fills where','sunny cafe sidewalk' in p.input_value('#picsFitWhere'))
        # 2 Build a scene with My product: top idea fills place and action
        x.ev("picsOwn=false;sbS.mode='scene';Object.assign(sbS,{place:null,moment:'',edit:{},open:'style',wear:'prod',prod:null});picsDraw();sbDraw();0"); W(.8)
        p.locator('.chip',has_text='Ribbed lounge set').click(); W(1.2)
        x.ev("sbS.open='where';sbDraw();document.querySelector('#sbBox .idea-row').scrollIntoView({block:'center'})"); W(.3); p.screenshot(path='/tmp/'+tag.strip()+'-scene-ideas.png'); x.ev("sbS.open=null;sbDraw()"); W(.2)
        t=p.inner_text('#sbBox'); ok(tag+'product fills where with top idea','Cozy sofa morning' in t and 'relaxing on the sofa' in t,t[:500])
        x.ev("sbS.open='where';sbDraw();0"); W(.3); p.locator('#sbBox .idea-row .chip',has_text='Mirror check').click(); W(.4)
        t=p.inner_text('#sbBox'); ok(tag+'tap another idea','Mirror check' in t and 'doing a mirror check' in t)
        x.calls.clear(); p.locator('.sb-bar button',has_text='Make my picture').click(); go(p)
        c=make_call(x); ok(tag+'scene uses the idea and wears the set',c and 'full-length mirror' in c[-1].get('scene','') and 'mirror check' in c[-1].get('scene','') and str(c[-1].get('outfit_image','')).startswith('data:image'))
        p.keyboard.press('Escape')
        p.wait_for_selector('.zm-ov',state='detached',timeout=3000)
        # 3 UGC brief shows ideas for the product
        x.ev("ugc.pid='11111111-1111-4111-8111-111111111111';ugc.pname='Ribbed lounge set sage';ugc.wear=true;ugc.plan=null;ugc.what='outfit';ugc.kind='talk';ugc.advancedRequested=ugc.openMore=true;sbS.mode='ugc';picsDraw();sbDraw();0"); W(1.2)

        p.locator('#pvAdvanced button',has_text='Suggest a place').click(); p.locator('#sbBox .idea-row .chip',has_text='Coffee run').click(timeout=5000); W(.3)
        ok(tag+'UGC idea fills where she films','sunny sidewalk outside a caf' in x.ev("ugc.place"))
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
        # 4 Smart ideas off: free ideas from the product name
        x=P(b,phone,db()); p=x.p; x.ideas_off=True; setup(x)
        x.ev("sbS.mode='scene';Object.assign(sbS,{place:null,moment:'',edit:{},open:'style',wear:'prod',prod:null});picsDraw();sbDraw();0"); W(.8)
        p.locator('.chip',has_text='coffee tumbler').click(); W(1.2)
        p.wait_for_function("sbS.prodIdeas?.free === true")
        p.locator("#sbBox .sb-step-h",has_text="Where is she?").click()
        t=p.inner_text('#sbBox'); ok(tag+'free ideas when smart ideas are off','Cozy morning coffee' in t and 'holding' in t.lower(),t[:500])
        x.ev("picsOwn='outfit';picsFit="+PNG+";picsIdeas=null;picsDraw();0"); p.wait_for_selector('.pics-own .idea-row',timeout=20000); W(.3)
        ok(tag+'outfit swap free ideas','City street, golden hour' in p.inner_text('.pics-own'))
        ok(tag+'no page errors (free)',not x.errs,x.errs); x.ctx.close()
    b.close()
print('ALL PASS' if all(res) else f'{res.count(False)} FAILED')
