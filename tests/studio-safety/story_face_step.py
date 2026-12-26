# One real face per person: a character with only a sheet has to show a face before any picture is paid for (desktop and phone). Nothing here reaches a paid service.
from t import *
from drama_w import W
from story4 import db,scenes
PNG='data:image/svg+xml;utf8,'
def sheet(w,h): return "data:image/svg+xml;utf8,"+f"<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%22{w}%22 height=%22{h}%22><rect width=%22{w}%22 height=%22{h}%22 fill=%22%23ddd%22/><circle cx=%22{w//4}%22 cy=%22{h//2}%22 r=%22{h//8}%22 fill=%22%23854%22/></svg>"
class F(W):
    state='none'; box=None; frm=None
    def rt(s,r):
        if '/functions/v1/studio-story' in r.request.url:
            b=json.loads(r.request.post_data or '{}'); a=b.get('action')
            if a in('face_make','face_check','face_use','faces_find','faces_compare'):
                s.calls.append(('studio-story',b))
                if a=='face_make': s.state='done'; return r.fulfill(json=dict(ok=True,job_id=b.get('job_id'),task_id='t'))
                if a=='face_check': return r.fulfill(json=dict(status=s.state,url=sheet(400,400) if s.state=='done' else None,**({'from':s.frm} if s.frm else {})))
                if a=='face_use': s.state='none'; return r.fulfill(json=dict(ok=True,face_path='u1/closeup/c1-9'))
                if a=='faces_find': return r.fulfill(json=dict(ok=True,faces=[dict(name=n,view='front',box=s.box) for n in b['people']] if s.box else []))
                pr=[dict(kind='face',text="Kofi Mensah doesn't look like the real one: the gray hair is gone.")]; return r.fulfill(json=dict(ok=True,people=[dict(name="Kofi Mensah",match="no",text=pr[0]["text"])],problems=pr,check=dict(good=False,problems=pr,checked=dict(people=['Kofi Mensah'],faces=True,room=False))))
        return super().rt(r)
    def did(s,a): return [b for f,b in s.calls if b.get('action')==a]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox'])
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '
        def start(d,w=2400,h=1400):
            x=F(b,phone,d,key=False,hash='#story'); p=x.p; p.on('dialog',lambda q:q.accept()); p.wait_for_timeout(900)
            x.ev("u=>{shUrlFor=async()=>u}",) if 0 else p.evaluate("u=>{shUrlFor=async()=>u}",sheet(w,h))
            x.ev("(async()=>{sr.cur=sr.list[0];sr.ep=1;await srLoadScenes();srGo('pics')})()"); p.wait_for_timeout(1200); return x,p
        def bare(who=('Kofi Mensah',),sc=None,**k):
            d=db(sc=sc or scenes()); [c.update(face_path=None) for c in d['characters'] if c['name'] in who]; d['story_series'][0]['choices'].update(k); return d
        x,p=start(bare())
        ok(tag+"asks for the one face that's missing",'Show us Kofi Mensah' in p.inner_text('#rfCard') and 'Ama' not in p.inner_text('#rfCard'),p.inner_text('#rfCard'))
        foot=p.inner_text('#srNext'); ok(tag+'the next step is the face, not a payment',"First: show us Kofi Mensah's face" in foot and '¢' not in foot,foot)
        x.ev("(()=>{srMakeAll(sr.cur,srEp(),sr.scenes,document.createElement('button'))})()"); p.wait_for_timeout(300); ok(tag+'no way around it',not x.did('start') and not p.locator('.pay-ov:visible').count())
        ok(tag+'nothing to approve before she taps a face',p.locator('#rfCard button',has_text='Yes').count()==0)
        im=p.locator('#rfSheet'); im.scroll_into_view_if_needed(); bx=im.bounding_box(); im.click(position=dict(x=bx['width']*.25,y=bx['height']*.5)); p.wait_for_timeout(300)
        px=x.ev("(()=>{const c=document.querySelector('#rfCard canvas'),q=c.getContext('2d').getImageData(c.width/2,c.height/2,1,1).data;return [q[0],q[1],q[2]]})()"); ok(tag+'the cut-out is what she tapped',px[0]>px[2]+40 and px[0]<170,px)
        p.locator('#rfCard button',has_text="Yes, that's Kofi").click(); p.wait_for_timeout(700)
        ok(tag+'a big clear face is free: saved, nothing made',len(x.did('face_use'))==1 and x.did('face_use')[0].get('image','').startswith('data:image/jpeg') and not x.did('face_make'))
        ok(tag+'then the pictures open up',p.locator('#rfCard').count()==0 and "Make scene 1's picture" in p.inner_text('#srNext'),p.inner_text('#srNext'))
        # the one she needs right now is asked for first, and an old check never says the faces match
        x,p=start(bare(('Ama Boateng','Kofi Mensah'))); x.ev("rfStop(sr.cur,sr.scenes.filter(s=>s.who==='Kofi Mensah'&&!s.line.includes('Ama')))"); p.wait_for_timeout(500); ok(tag+'asks for the person this picture needs','Show us Kofi Mensah' in p.inner_text('#rfCard') and 'Then Ama Boateng' in p.inner_text('#rfCard'),p.inner_text('#rfCard')[:120])
        r=x.ev("pcNote(sr.cur,1,{n:9,picture_check:{good:true,problems:[],checked:{people:['Kofi Mensah'],room:true}}}).textContent"); ok(tag+'an old check never says faces match','Looks good' not in r and 'Not all faces could be checked' in r,r)
        # a tiny face is never copied as a blur
        x,p=start(bare(),1344,500); im=p.locator('#rfSheet'); im.scroll_into_view_if_needed(); bx=im.bounding_box(); im.click(position=dict(x=bx['width']*.25,y=bx['height']*.5)); p.wait_for_timeout(300); t=p.inner_text('#rfCard')
        ok(tag+'a tiny face: only a sharp new one is offered, with its price','very small' in t and 'free' not in t.split('very small')[1].split('Use a photo')[0] and 'Make a sharp close-up · 12 credits' in t,t)
        p.locator('#rfCard button',has_text='sharp close-up').click(); p.wait_for_timeout(500); pay=p.locator('button:visible',has_text=re.compile('^(Yes|Make it|Continue|OK)')); 
        if pay.count(): pay.last.click()
        p.wait_for_timeout(10000); ok(tag+'it waits for her yes',len(x.did('face_make'))==1 and not x.did('face_use') and "Yes, that's Kofi Mensah" in p.inner_text('#rfCard'),p.inner_text('#rfCard'))
        p.locator('#rfCard button',has_text='No, try again').click(); p.wait_for_timeout(400); ok(tag+'no means no',not x.did('face_use') and p.locator('#rfSheet').count()==1)
        # one she never answered comes back
        x,p=start(bare()); x.state='done'; x.ev("srDraw()"); p.wait_for_timeout(900); p.locator('#rfCard button',has_text="Yes, that's Kofi").click(); p.wait_for_timeout(500); u=x.did('face_use'); ok(tag+'an unanswered one comes back, and her yes keeps it',len(u)==1 and 'image' not in u[0])
        # the studio finds the face by itself: she only says yes
        x,p=start(bare()); x.box=[200,350,300,650]; x.ev("srDraw()"); p.wait_for_timeout(1500); t=p.inner_text('#rfCard'); ok(tag+'the face is found for her','We found this face' in t and "Yes, that's Kofi Mensah · free" in t,t)
        # every new picture has its faces compared, cut out, beside the real one
        x,p=start(bare(who=())); x.box=[100,100,400,400]; r=x.ev("(async()=>{const r=await pcCheck(sr.cur,1,sr.scenes.find(s=>s.who==='Kofi Mensah'));return [r,pcNote(sr.cur,1,sr.scenes.find(s=>s.who==='Kofi Mensah')).textContent]})()"); c=x.did('faces_compare'); ok(tag+'the faces get their own look, and what it says is on the picture',len(c)==1 and c[0]['of']=='picture' and [q['name'] for q in c[0]['pairs']]==['Kofi Mensah'] and 'the gray hair is gone' in r[1],[r,len(c)])
        x.box=None; n=len(x.did('faces_compare')); r=x.ev("(async()=>{const s=sr.scenes.find(s=>s.who==='Kofi Mensah');await pcCheck(sr.cur,1,s);pcSeen[pcKey(sr.cur,1,s.n)].checked.people=['Kofi Mensah'];return pcNote(sr.cur,1,s).textContent})()"); ok(tag+'faces nobody compared are never called a match',len(x.did('faces_compare'))==n+1 and x.did('faces_compare')[-1]['pairs']==[] and x.did('faces_compare')[-1]['unseen']==['Kofi Mensah'] and 'Looks good' not in r,r)
        # one answer to "who is here": the finder's. The other check is told, and the card says it is working, then fills itself in
        x,p=start(bare(who=(),sc=scenes(4,4))); x.box=[100,100,400,400]; r=x.ev("""(async()=>{ const s=sr.scenes.find(s=>s.who==='Kofi Mensah'); sr.sel=s.n; srDraw(); const p=pcCheck(sr.cur,1,s); const a=(document.querySelector('[data-pc="'+s.n+'"]')||{}).textContent; srDraw(); const b=(document.querySelector('[data-pc="'+s.n+'"]')||{}).textContent; await p; return [a,b,document.querySelector('[data-pc="'+s.n+'"]').textContent] })()"""); q=x.did('inspect')[-1]
        ok(tag+'it says it is checking, then the warning appears by itself, no refresh','Checking the faces' in (r[1] or '') and 'the gray hair is gone' in r[2],r); ok(tag+'the second check is told who is there','Kofi Mensah' in q['found'] and q['absent']==[],q)
        x.box=None; x.ev("pcCheck(sr.cur,1,sr.scenes.find(s=>s.who==='Kofi Mensah')).then(()=>1)"); p.wait_for_timeout(400); q=x.did('inspect')[-1]; ok(tag+'and who is not','Kofi Mensah' in q['absent'] and not q['found'],q)
        # HD for people together, and the price says so before she taps
        r=x.ev("""(()=>{ const x=sr.cur; x.picture_engine='budget'; const one=sr.scenes.map(s=>srInScene(x,s).length); return [one, sr.scenes.map(s=>srEngFor(x,s)), srCents(x,sr.scenes), sr.scenes.reduce((n,s)=>n+(srInScene(x,s).length>1?ENG.gpt.cents:ENG.budget.cents),0), srCents({...x,choices:{...x.choices,look:'Comic'}},sr.scenes), ENG.budget.cents*sr.scenes.length] })()"""); ok(tag+'two or more people are made in HD, alone stays Standard',all((e=='gpt')==(n>1) for n,e in zip(r[0],r[1])) and r[2]==r[3],r); ok(tag+'drawn styles keep Standard',r[4]==r[5],r)
        # a wrong face can be replaced, and a close-up that isn't the same person says so before she says yes
        x,p=start(bare(who=()),1344,500); x.ev("document.querySelectorAll('#sr details').forEach(d=>d.open=true)"); p.locator('button',has_text="Change Kofi Mensah's face").first.click(); p.wait_for_timeout(500); ok(tag+'a saved face can be changed','Show us Kofi Mensah' in p.inner_text('#rfCard')); x.frm=sheet(400,400); x.state='done'; x.ev("srDraw()"); p.wait_for_timeout(2500); ok(tag+'a close-up of somebody else is called out','This may not be the same person' in p.inner_text('#rfCard') and 'gray hair is gone' in p.inner_text('#rfWarn'),p.inner_text('#rfCard')); p.locator('#rfCard button',has_text="Yes, that's Kofi").click(); p.wait_for_timeout(600); ok(tag+'and then it closes',p.locator('#rfCard').count()==0)
        # the face she approves is the face that was sent
        x,p=start(bare(),1344,500); x.frm=sheet(90,90); im=p.locator('#rfSheet'); im.scroll_into_view_if_needed(); bx=im.bounding_box(); im.click(position=dict(x=bx['width']*.25,y=bx['height']*.5)); p.wait_for_timeout(200); y=x.ev('window.scrollY'); im.click(position=dict(x=bx['width']*.25,y=bx['height']*.5)); p.wait_for_timeout(500); ok(tag+'tapping the face does not move the page',abs(x.ev('window.scrollY')-y)<3)
        p.locator('#rfCard button',has_text='sharp close-up').click(); p.wait_for_timeout(9000); im=p.locator('#rfCard img'); ok(tag+'the left picture is the one that was really sent',im.count()==2 and '90' in im.first.get_attribute('src')[:140] and 'The face we copied' in p.inner_text('#rfCard'),p.inner_text('#rfCard'))
        # an episode she already started waits too, one that is being filmed doesn't
        x,p=start(bare(sc=scenes(4,2))); ok(tag+'half-made episode waits too',p.locator('#rfCard').count()==1 and 'show us' in p.inner_text('#srNext')); x.ev("(()=>{srMakeScene=async()=>{window.BAD=1}})()"); x.ev("srMakeAll(sr.cur,srEp(),sr.scenes.slice(2),document.createElement('button'))"); p.wait_for_timeout(200); ok(tag+'and pays for nothing',not x.ev('window.BAD'))
        sc=scenes(4,4); sc[0].update(clip_path='c/1',filmed=True); x,p=start(bare(sc=sc)); ok(tag+'already filming: left alone until she makes a picture again',p.locator('#rfCard').count()==0)
        x.ev("(()=>{sr.sel=2;srDraw()})()") if sc[1]['who'].startswith('Kofi') else x.ev("(()=>{sr.sel=sr.scenes.find(s=>s.who==='Kofi Mensah').n;srDraw()})()"); p.wait_for_timeout(300); p.locator('#srPic button',has_text='Make a new one').click(); p.wait_for_timeout(700); ok(tag+'then the face step opens, and nothing is paid',p.locator('#rfCard').count()==1 and not x.did('start'))
        x,p=start(bare(look='Comic')); ok(tag+'drawn styles are left alone',p.locator('#rfCard').count()==0)
        x,p=start(bare(who=())); ok(tag+'everybody has a face: nothing new on the page',p.locator('#rfCard').count()==0 and "Make scene 1's picture" in p.inner_text('#srNext'))
        # what the clip check says is on the clip
        r=x.ev("""(()=>{const s={n:1,clip_path:'c1',picture_check:{good:true,problems:[],checked:{people:[]},clip:{path:'c1',good:false,problems:[{text:"Kofi's face is wider."}]}}};return [vcNote(s).textContent,vcNote({...s,clip_path:'c2'}).textContent,vcNote({...s,picture_check:null}).textContent,pcNote(sr.cur,1,{n:9,picture_check:{clip:{}}})]})()"""); ok(tag+'clip note: shown for this clip only',"Kofi's face is wider." in r[0] and all('not checked' in q for q in r[1:3]),r)
        ok(tag+'no page errors',not x.errs,x.errs)
