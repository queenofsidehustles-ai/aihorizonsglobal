# Fixing a storyboard before paying for pictures: fix a scene's words, remove or add a scene, plan it again,
# a sample picture first, ChatGPT tucked away, and the quick-start recipe.
from t import *
def W(s): time.sleep(s)
def board(x,ep):
    x.ev(f"(async()=>{{sr.cur=sr.list.find(x=>x.id==='s1');sr.ep={ep};await srLoadScenes();srGo('board')}})()"); time.sleep(1.5)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    for phone in (False,True):
        tag='phone ' if phone else 'desk '
        x=P(b,phone); p=x.p; p.add_style_tag(content='#dmHint,#dmFab,#dmPanel{display:none!important}')
        x.ev("const a=DB.story_scenes.find(r=>r.id==='e2');a.place='Kitchen';a.action='She cooks';a.picture_prompt='Ama in the Kitchen. She cooks';a.film_prompt='She cooks';DB.story_scenes.push(Object.assign({},a,{id:'e2b',n:2,action:'She sits'}),Object.assign({},a,{id:'e2c',n:3,action:'She leaves'}));0")
        x.ev("location.hash='#story'"); p.wait_for_function("sr.list.length>0"); board(x,2)
        t=p.inner_text('#sr')
        ok(tag+'sample card first','Next: make one sample picture' in t and 'Make scene 1 first' in t, t[:400])
        ok(tag+'skip option',p.locator('#srNext button',has_text='Skip the check').count()==1)
        ok(tag+'engine folded once chosen',x.ev("!document.querySelector('#sr details.sr-card').open"))
        # Dec 20: the free ChatGPT way shows on every scene without a picture, with a way to bring the picture back.
        ok(tag+'free ChatGPT copy on each empty scene',p.locator('button',has_text='Free in ChatGPT: copy').count()==3)
        ok(tag+'bring back my ChatGPT picture',p.locator('label',has_text='Add my own picture').count()==3)
        ok(tag+'free way named',p.locator('summary',has_text='Free way: make the scene pictures in your ChatGPT').count()==1)
        # fix words
        p.locator('button',has_text='Fix words').first.click(); W(.3)
        f=p.locator('.sr-edit textarea'); f.nth(0).fill('Garden'); f.nth(3).fill('She waters roses')
        p.locator('.sr-edit button',has_text='Save').click(); W(1)
        r=x.ev("DB.story_scenes.find(r=>r.id==='e2')")
        ok(tag+'scene words saved',r['place']=='Garden' and r['action']=='She waters roses',r)
        ok(tag+'picture words follow',r['picture_prompt']=='Ama in the Garden. She waters roses' and r['film_prompt']=='She waters roses',r)
        # remove scene 1
        p.once('dialog',lambda d:d.accept()); p.locator('button[aria-label="Remove scene 1"]').click(); W(1.2)
        ns=x.ev("DB.story_scenes.filter(r=>r.episode===2).map(r=>[r.id,r.n]).sort((a,b)=>a[1]-b[1])")
        ok(tag+'removed and renumbered',ns==[['e2b',1],['e2c',2]],ns)
        # add a scene
        p.locator('button',has_text='Add a scene').click(); W(1.2)
        ok(tag+'new scene opens to fill in',p.locator('.sr-edit').count()==1)
        f=p.locator('.sr-edit textarea'); f.nth(3).fill('She laughs'); p.locator('.sr-edit button',has_text='Save').click(); W(1)
        r=x.ev("DB.story_scenes.find(r=>r.episode===2&&r.n===3)")
        ok(tag+'added scene saved with picture words',r and r['action']=='She laughs' and 'She laughs' in r['picture_prompt'],r)
        # plan again
        p.once('dialog',lambda d:d.accept()); p.locator('button',has_text='Plan this episode again').click(); W(1.2)
        ok(tag+'plan again clears the episode',x.ev("DB.story_scenes.filter(r=>r.episode===2).length")==0)
        ok(tag+'storyboard card back',p.locator('button',has_text='Plan my scenes').count()>0)
        ok(tag+'sample offered with storyboard',x.ev("!!(document.querySelector('#swSample')||{}).checked"))
        # storyboard + sample
        x.calls.clear(); p.locator('button',has_text='Plan my scenes').first.click(); W(1)
        if p.locator('#payGo').count() and p.locator('#payGo').is_visible(): p.click('#payGo')
        W(1.5); x.ev("DB.story_scenes.push(Object.assign({},DB.story_scenes[0],{id:'n1',episode:2,n:1,picture_path:null}),Object.assign({},DB.story_scenes[0],{id:'n2',episode:2,n:2,picture_path:null}));0"); W(10)
        for _ in range(20):
            st=[bb for f,bb in x.calls if bb.get('action')=='start']
            if st: break
            p.wait_for_timeout(500)
        ok(tag+'sample started with its place, and no scene is paid for until that is done',[bb.get('place') for f,bb in x.calls if bb.get('action')=='set_start']==['Kitchen'] and not st,[bb for f,bb in x.calls][-6:])
        # some made: the card says check and make the rest
        x.ev("DB.story_scenes.find(r=>r.id==='sc3').picture_path=null;0"); board(x,1)
        ok(tag+'after a sample: make the other',p.locator('#srNext',has_text='Faces look right').count()==1)
        # quick start
        x.ev("srGo('s2')"); W(.8); p.locator('summary',has_text='More choices').click(); W(.2); p.locator('button',has_text='Quick start').click(); W(.6)
        ok(tag+'quick start sets the recipe',x.ev("sr.ch.mains==='3' && sr.ch.support==='No' && sr.idea.includes('one place, with three people')"))
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print('ALL PASS' if all(res) else f'{res.count(False)} FAILED')
