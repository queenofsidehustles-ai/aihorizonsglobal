"""Joined talking clips with a sound encoder that behaves like Safari's (real iPhone, Dec 24 2026): it hands back a wrapped label that players misread.
The finished FILE is checked outside the browser: every second of sound must be there, once, in order.
Then the sound is damaged on purpose. The first way must refuse it and say why, and the backup must be used, or refused as well."""
import functools,http.server,json,os,re,subprocess,threading,base64
import numpy as np
from playwright.sync_api import sync_playwright
root=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'));hard=open(root+'/tests/studio-safety/joining_hard.py').read()
JS=re.search(r"JS=r'''(.*?)'''",hard,re.S).group(1);ns=dict(base64=base64,subprocess=subprocess);exec(hard[hard.index('def enc('):hard.index('class H(')],ns)
# The true label, 0x11 0x90 (AAC-LC, 48000 Hz, stereo), inside the wrapper Safari returns.
WRAPPED=[3,128,128,128,34,0,0,0,4,128,128,128,20,64,20,0,24,0,0,2,113,0,0,2,113,0,5,128,128,128,2,0x11,0x90,6,128,128,128,1,2]
SAFARI=JS.replace('k?{}:{decoderConfig:{}}','k?{}:{decoderConfig:{description:new Uint8Array(%s)}}'%WRAPPED);assert SAFARI!=JS
good=ns['enc']
def dropped(b,r,c): x=good(b,r,c);return x[:200]+x[400:]+x[200:400]      # numbers skipped, then out of order
def doubled(b,r,c):                                                       # two voices at once
    a=np.frombuffer(base64.b64decode(b),np.float32);return good(base64.b64encode((a+np.roll(a,8*r*c)).astype(np.float32).tobytes()).decode(),r,c)
MUTE="const _g=AudioContext.prototype.createMediaElementSource;AudioContext.prototype.createMediaElementSource=function(v){const s=_g.call(this,v),g=this.createGain();s.connect(g);const c=s.connect.bind(s);s.connect=d=>g.connect(d);const t=this;setInterval(()=>{g.gain.value=(t.currentTime%6)>3?0:1;},50);return s;};"
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=root));threading.Thread(target=srv.serve_forever,daemon=True).start()
def pcm(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-vn','-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32)
def seconds(f,urls,tol):
    w=np.concatenate([pcm(f'{root}/hq/phone-test/{u}') for u in urls]);g=np.concatenate([pcm(f),np.zeros(16000*2,np.float32)]);bad=[];k=int(tol*16000)
    for s in range(len(w)//16000):
        a=w[s*16000:(s+1)*16000];o=max(0,s*16000-1600);b=g[o:(s+1)*16000+k]
        if np.sqrt((a*a).mean())<.002: continue
        if len(b)<len(a): bad.append(s+1);continue
        n=len(b)+len(a);c=np.fft.irfft(np.fft.rfft(b,n)*np.conj(np.fft.rfft(a,n)),n)[:len(b)-len(a)+1];cs=np.concatenate([[0],np.cumsum(b.astype(float)**2)]);e=np.sqrt((cs[len(a):]-cs[:-len(a)])*float(a@a))+1e-9
        if float((c/e).max())<.8: bad.append(s+1)
    return bad
fails=[]
def say(ok,name,more=''):
    print('PASS' if ok else 'FAIL',name,more,flush=True)
    if not ok: fails.append(name)
T=dict(three=['talk1.mp4','talk2.mp4','talk3.mp4'],show=['long.mp4'])
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    def run(t,enc,js=''):
        p=b.new_page();p.expose_function('__aac',enc);p.add_init_script(SAFARI);p.add_init_script(js or '0');p.goto(f'http://127.0.0.1:{srv.server_port}/hq/phone-test/index.html');p.wait_for_selector(f'#go-{t}:not([disabled])');p.click(f'#go-{t}');p.wait_for_function(f'R.{t}&&(R.{t}.check||R.{t}.error)',timeout=280000)
        r=p.evaluate(f'R.{t}');f=f'/tmp/_safari_{t}.mp4'
        if not r.get('error'):
            d=p.evaluate("async t=>{const b=await(await fetch(document.getElementById('go-'+t).parentElement.querySelector('video').src)).blob();return new Promise(y=>{const f=new FileReader();f.onload=()=>y(f.result.split(',')[1]);f.readAsDataURL(b)})}",t);open(f,'wb').write(base64.b64decode(d))
        r['hits']=p.evaluate('window.__hits||0');p.close();return r,f
    for t,u in T.items():
        r,f=run(t,good);bad=seconds(f,u,.1) if not r.get('error') else 'error'
        say(r.get('how')=='frame by frame' and r['check']['sound']=='ok' and bad==[],f'Safari label, {t}: the saved file has every second of sound',json.dumps(r)+f' missing: {bad}')
    for name,enc in (('numbers skipped',dropped),('two voices at once',doubled)):
        r,f=run('three',enc);bad=seconds(f,T['three'],.6) if not r.get('error') else 'error'
        say(r.get('how')=='recorded live' and 'refused' in (r.get('why') or '') and bad==[],f'{name}: refused, and the backup is complete',json.dumps(r)+f' missing: {bad}')
    # The iPhone's quiet seek at the last piece of the close-up video (Dec 24 2026): it needs asking twice, or the clip opened again.
    for name,need in (('needs asking twice',1),('needs opening again',2)):
        js="""(()=>{const NEED=%d,P=HTMLMediaElement.prototype,c=Object.getOwnPropertyDescriptor(P,'currentTime'),h=Object.getOwnPropertyDescriptor(P,'onseeked'),k=Object.getOwnPropertyDescriptor(P,'seeking'),ld=P.load,st=new WeakMap();window.__hits=0;
        const near=t=>t>11.9&&t<12.02;Object.defineProperty(P,'currentTime',{get(){const q=st.get(this);return q&&q.stuck?12:c.get.call(this);},set(t){const q=st.get(this)||{n:0,loads:0,stuck:false,done:false};st.set(this,q);if(near(t)&&this.duration>14&&!this.isConnected&&!q.done){window.__hits++;q.n++;if(NEED===0){q.mute=true;q.done=true;}else if(NEED===1&&q.n<2||NEED===2&&!q.loads){q.stuck=true;return;}else{q.stuck=false;q.done=true;}}else if(!near(t))q.mute=false;c.set.call(this,t);}});
        Object.defineProperty(P,'seeking',{get(){const q=st.get(this);return q&&q.stuck?true:k.get.call(this);}});P.load=function(){const q=st.get(this);if(q){if(q.stuck)q.loads++;}return ld.call(this);};
        Object.defineProperty(P,'onseeked',{get:h.get,set(f){const v=this;h.set.call(this,f&&function(e){const q=st.get(v);if(q&&(q.mute||q.stuck))return;return f.call(v,e);});}});})();"""%need
        r,f=run('show',good,js);bad=seconds(f,T['show'],.1) if not r.get('error') else 'error'
        say(r['hits']>1 and r.get('how')=='frame by frame' and r['check']['sound']=='ok' and r['check']['picture']=='ok' and bad==[],'quiet seek, '+name+': still frame by frame',json.dumps(r)+f' missing: {bad}')
    r,f=run('three',dropped,MUTE);say("sound didn't come out right" in (r.get('error') or '') and 'free' in r['error'],'both ways damaged: never saved as finished',json.dumps(r))
    b.close()
assert not fails,fails
