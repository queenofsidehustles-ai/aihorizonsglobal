import base64,hashlib,re,json,sys,time,threading,http.server,functools,os
from playwright.sync_api import sync_playwright
ROOT=os.environ.get('SITE',os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..')))
class Hd(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Hd,directory=ROOT)); threading.Thread(target=srv.serve_forever,daemon=True).start()
U=f'http://127.0.0.1:{srv.server_port}/hq/'
STUB=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'stub.js')).read()
def C(i,n,**k): return dict(dict(id=i,user_id='u1',name=n,lock='A woman. Warm brown skin.',status='kept',sheet_path='s/'+i,face_path='u1/closeup/'+i,engine='budget',created_at='2026-12-01',updated_at='2026-12-01T00:00:00Z'),**k)
def seed():
    cast=[dict(name=n,role='Lead',about='x',look='A woman with braids',gender='woman') for n in ('Ama','Bea','Cee','Dee')]
    sc=[dict(id=f'sc{i}',series_id='s1',episode=1,n=i,place='Kitchen',who='Ama',line='Hi',action='talks',picture_prompt='p',film_prompt='f',picture_path=f'p{i}',filmed=False,clip_path=None,picture_check=None,film_fix=[]) for i in (1,2,3)]
    sc.append(dict(sc[0],id='e2',episode=2,picture_path=None))
    return dict(characters=[C('c1','Ama'),C('c2','Bea',status='draft',sheet_path=None,face_path=None),C('c3','Cee',status='draft',sheet_path=None,face_path=None),C('c9','Nova')],
      members=[dict(user_id='u1',first_name='Mo',track='dc')],
      story_series=[dict(id='s1',status='written',choices={'genre':['Drama']},idea=None,title='Recovery test',logline='l',story='Once.',cast_list=cast,episodes=[dict(n=1,title='One',hook='h',cliffhanger='c'),dict(n=2,title='Two',hook='h',cliffhanger='c'),dict(n=3,title='Three',hook='h',cliffhanger='c')],film_tool='Film here',picture_engine='budget',updated_at='2026-12-10T00:00:00Z')],
      story_scenes=sc, story_jobs=[], make_jobs=[dict(id='jb',user_id='u1',character_id='c2',mode='try_on',status='done',changes=None,source_path=None,result_path='r/jb',created_at='2026-12-12T00:00:00Z')],
      shoot_list=[dict(id='sh1',user_id='u1',title='Coffee shop',category='x',character_id='c9',picture_path='pp',video_path=None,scene='s',created_at='2026-12-12T00:00:00Z')], story_sets=[])
def jsonb(v):
    # The real account gives a saved draft back with its parts in another order (short names first, then a to z). A test that keeps the order hides bugs.
    if isinstance(v,dict): return {k:jsonb(v[k]) for k in sorted(v,key=lambda k:(len(k),k))}
    return [jsonb(x) for x in v] if isinstance(v,list) else v
res=[]
import atexit
@atexit.register
def _exit_code():
    if not all(res): os._exit(1) # a FAIL anywhere fails the run, so a test runner can't report success
def ok(n,c,x=''): res.append(bool(c)); print(('PASS ' if c else 'FAIL ')+n,x if not c else '',flush=True)
class P:
    def __init__(s,b,phone=False,db=None,fail=(),key=True,hash='#home',ls=None,live=False):
        s.ctx=b.new_context(viewport=dict(width=390,height=844) if phone else dict(width=1280,height=900)); s.p=s.ctx.new_page(); s.calls=[]; s.errs=[]; s.job='done'; s.lose=False
        s.p.on('pageerror',lambda e:s.errs.append(str(e)+" || "+(e.stack or "")[:1500]))
        # Safari refuses a lock name over 1,024 characters or one starting with "-". Chrome takes anything, so without this a test hides an iPhone-only failure.
        s.p.add_init_script("if(navigator.locks){const L=navigator.locks,q=L.request.bind(L);L.request=(n,...a)=>String(n).length>1024||String(n)[0]==='-'?Promise.reject(new DOMException('Safari lock name rule','NotSupportedError')):q(n,...a)}")
        s.p.add_init_script("window.T_SEED="+json.dumps(db or seed())+";if(!sessionStorage.T_INIT){sessionStorage.T_INIT=1;sessionStorage.T_FAIL="+json.dumps(json.dumps(list(fail)))+";"+("localStorage.dc_kie_key_u1='k';" if key else "")+"localStorage.dc_cast_mute='1';"+"".join(f"localStorage.dc_first_v1_u{i}_intro='seen';" for i in range(1,6))+"".join(f"localStorage.setItem({json.dumps(k)},{json.dumps(v)});" for k,v in (ls or {}).items())+"}")
        s.ctx.route('**/*',s.rt); s.p.goto(U+hash); s.p.wait_for_selector('#app:not([hidden])',timeout=15000); s.p.evaluate("()=>{ const z=window.setTimeout; window.FAST=1; }"); s.p.wait_for_timeout(.6*1000)
    def rt(s,r):
        u=r.request.url
        if u.split('?')[0] == U:
            # The local mock has different bytes from the pinned CDN asset.
            digest=base64.b64encode(hashlib.sha384(STUB.encode()).digest()).decode()
            html=open(os.path.join(ROOT,'hq','index.html')).read()
            html=re.sub(r'(supabase-js@[^"]+" integrity="sha384-)[^"]+',lambda m:m[1]+digest,html)
            return r.fulfill(content_type='text/html; charset=utf-8',body=html)
        if 'supabase-js' in u: return r.fulfill(content_type='text/javascript',body=STUB)
        if u.startswith(U.rsplit('/hq',1)[0]) or u.startswith('data:') or u.startswith('blob:'): return r.continue_()
        if '/functions/v1/' in u:
            b=json.loads(r.request.post_data or '{}'); f=u.split('/v1/')[1]; s.calls.append((f,b)); a=b.get('action')
            if s.lose and a in('start','film'): return r.abort()
            o={'ok':True}
            if a=='pv_account':
                if not hasattr(s,'pv_drafts'): s.pv_drafts={}
                k=(b.get('product_id'),b.get('character_id'))
                d=s.pv_drafts.get(k)
                if b.get('list'): o={'ok':True,'drafts':[{'pid':k[0],'star':k[1],'photo':v['state'].get('photo')} for k,v in s.pv_drafts.items() if not v['state'].get('done')]}
                elif b.get('save'):
                    if b.get('revision')!=(d or {}).get('revision',0): o={'error':'conflict'}
                    elif d and d['state']!=b['state'] and any(j['state']=='reserved' for j in getattr(s,'pv_slots',[])): o={'error':'pending'}
                    else:
                        s.pv_drafts[k]={'revision':(d or {}).get('revision',0)+1,'state':b['state']}
                        o={'ok':True,'revision':s.pv_drafts[k]['revision']}
                else: o={'ok':True,'draft':d and dict(d,state=jsonb(d['state'])),'slots':getattr(s,'pv_slots',[])}
            if a=='start' or a=='film': o={'ok':True,'job_id':b.get('job_id','j'),'task_id':'t','now':{'status':'done'}} if 'story' in f else {'ok':True,'job_id':b.get('job_id','j'),'id':'w1'}
            if a in('check','film_check'): o={'status':'done','url':'data:image/png;base64,iVBORw0KGgo=','shoot_id':'sh1','job_id':b.get('job_id')}
            if a=='import_status': o={'ok':True,'import_version':2,'environment':'test'}
            if a=='import_pic' and b.get('target')=='look': o={'ok':True,'job_id':'look1','creation_id':'cr1','storage_verified':True,'url':'data:image/png;base64,iVBORw0KGgo='}
            if a=='credit': o={'ok':True,'credits':5000}
            if 'spot-ideas' in f: o={'fallback':True} if getattr(s,'ideas_off',False) else {'ok':True,'what':'grey lounge set','wear':'2222' not in str(b.get('product_id','')),'keep':['frosted coral-pink round jar','rose-gold metallic lid',"white 'COLLAGEN JELLY CREAM' text on the front"],'ideas':[{'label':'Cozy sofa morning','place':'a cozy living room with soft morning light','action':'relaxing on the sofa in the grey set'},{'label':'Mirror check','place':'a bright bedroom with a full-length mirror','action':'doing a mirror check'},{'label':'Coffee run','place':'a sunny cafe sidewalk','action':'walking with an iced coffee'}]}
            if a=='status': o={'ok':True,'on':True,'left':{'series':9,'board':9}}
            if 'studio-write' in f and getattr(s,'sw_nocredits',False) and a!='status': o={'error':'nocredits','why':'nocredits'}
            elif a=='storyboard' and b.get('background'): o={'ok':True,'started':True,'episode':b.get('episode'),'queued':len(b.get('rest') or [])}
            if a=='film_ready': o={'ok':True,'scenes':[{'n':n,'path':'p','version':'v','people':getattr(s,'looks',{}).get(n,[])} for n in b.get('scenes',[])]}
            if a=='inspect': o={'ok':True,'good':True,'checked':{'people':[],'room':False},'problems':[]}
            return r.fulfill(status=200,content_type='application/json',body=json.dumps(o))
        return r.abort()
    def starts(s): return [b for f,b in s.calls if b.get('action') in('start','film','set_start','pack_start','storyboard') and not(f=='x')]
    def ev(s,j): return s.p.evaluate(j)
    def open_series(s,v='series'):
        s.p.evaluate("location.hash='#story'"); s.p.wait_for_function("sr.list.length>0&&document.querySelector('#sr .sr-band')"); s.p.wait_for_timeout(.2*1000)
        s.ev("async v=>{sr.cur=sr.list[0];sr.ep=1;if(v==='board')await srLoadScenes();srGo(v)}" if 0 else f"(async()=>{{sr.cur=sr.list.find(x=>x.status==='written');sr.ep=1;if('{v}'==='board')await srLoadScenes();srGo('{v}')}})()"); s.p.wait_for_timeout(.5*1000)


def pv_plan(p, wait=9000):
    """Product Video as a member does it: ask for the free plan, approve it, open the optional script and picture details."""
    p.click('#pvPrepare'); p.wait_for_selector('#pvReview',timeout=wait)
    p.locator('#pvReview button',has_text='I love it').click(); p.wait_for_selector('#ugcPlan')
    d=p.locator('#ugcPlan summary',has_text='Edit script and picture details')
    if d.count(): d.click()

def faces_yes(p):
    """Filming shows the scene pictures together before the charge. Returns how many review dialogs appeared."""
    n=0
    while True:
        p.wait_for_selector('dialog[open], .pay-ov',timeout=8000)
        if not p.locator('dialog[open]').count(): return n
        p.locator('dialog[open] button',has_text=re.compile('Yes, use (this picture|these pictures)')).click(); n+=1; p.wait_for_timeout(250)
