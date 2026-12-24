"""The three-clip Product Video: the quiet before and after her words is left out, her words never are, and the flash at the end of a clip is gone.
Clips are made here: 8 seconds, bursts that rise and fall like words, a soft room sound, a pop and a white flash in the last moments.
Joined for real, frame by frame and with the older recorder. ANN=folder also joins ann0-2.mp4 (not in the repo) and keeps the result in OUT."""
import functools,http.server,json,os,re,subprocess,threading,base64,wave
import numpy as np
from playwright.sync_api import sync_playwright
root=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'));hard=open(root+'/tests/studio-safety/joining_hard.py').read()
JS=re.search(r"JS=r'''(.*?)'''",hard,re.S).group(1);ns=dict(base64=base64,subprocess=subprocess);exec(hard[hard.index('def enc('):hard.index('class H(')],ns)
D='/tmp/trimclips';os.makedirs(D,exist_ok=True);SR=48000
def clip(n,color,words,room=.02,pop=True,secs=8):
    rng=np.random.default_rng(n);x=rng.normal(0,room,SR*secs)
    for a,b,vol in words:
        k=int((b-a)*SR);t=np.arange(k)/SR;x[int(a*SR):int(a*SR)+k]+=vol*np.sin(2*np.pi*(180+40*n)*t)*np.sin(np.pi*t/(b-a))**.5*(1+.4*np.sin(2*np.pi*7*t))
    if pop: x[int((secs-.08)*SR):int((secs-.03)*SR)]+=.5
    f=f'{D}/{n}';w=wave.open(f+'.wav','wb');w.setparams((1,2,SR,0,'NONE',''));w.writeframes((np.clip(x,-1,1)*32000).astype(np.int16).tobytes());w.close()
    subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i',f"color={color}:s=360x640:r=24:d={secs},drawbox=color=white:t=fill:enable='gt(t,{secs-.21})'",'-i',f+'.wav','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p','-c:a','aac','-shortest',f+'.mp4'],check=True)
clip(0,'red',[(.6,2.2,.4),(2.5,4.0,.35),(4.4,5.4,.4)]);clip(1,'green',[(.15,3.5,.4),(3.8,7.1,.35)]);clip(2,'blue',[(.7,2.6,.4)])
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def translate_path(self,p):
        p=p.split('?')[0]
        for k,v in (('/hq/phone-test/T/',D),('/hq/phone-test/A/',os.environ.get('ANN',D))):
            if p.startswith(k): return v+'/'+p[len(k):]
        return super().translate_path(p)
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=root));threading.Thread(target=srv.serve_forever,daemon=True).start()
bad=[]
def ok(n,c,x=''):
    print('PASS' if c else 'FAIL',n,'' if c else x,flush=True)
    if not c: bad.append(n)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--autoplay-policy=no-user-gesture-required'])
    def page(js=''):
        p=b.new_page();p.expose_function('__aac',ns['enc']);p.add_init_script(JS);p.add_init_script(js or '0');p.goto(f'http://127.0.0.1:{srv.server_port}/hq/phone-test/index.html');p.wait_for_selector('#go-three:not([disabled])');return p
    def join(p,urls,words,out,**o):
        r=p.evaluate("""async([u,w,o])=>{try{const v=await kit.vdJoin(u,()=>{},{requireSound:true,punch:true,...(w?{trim:w}:{}),...o});const q=await(await fetch(v.url)).blob();return new Promise(y=>{const f=new FileReader();f.onload=()=>y({how:v.how,why:v.why,data:f.result.split(',')[1]});f.readAsDataURL(q)})}catch(e){return{error:String(e.message),why:e.why}}}""",[urls,words,o])
        if not r.get('error'): open(out,'wb').write(base64.b64decode(r.pop('data')))
        return r
    def look(f):
        dur=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',f],capture_output=True,text=True).stdout.replace('N/A','0'))
        px=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-vf','fps=24,scale=9:16','-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout,np.uint8).reshape(-1,16,9,3)[:,13,4].astype(int)
        s=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-vn','-ac','1','-ar','16000','-f','f32le','-'],capture_output=True).stdout,np.float32);n=len(s)//320
        return dur or len(s)/16000,px,np.sqrt((s[:n*320].reshape(n,320)**2).mean(1))
    quiet=lambda e:max((len(x) for x in ''.join('q' if v<.09 else '.' for v in e).split('.')),default=0)/50
    U=['T/0.mp4','T/1.mp4','T/2.mp4'];W=[13,16,6];p=page()
    r=join(p,U,W,'/tmp/trim1.mp4');d,px,e=look('/tmp/trim1.mp4') if not r.get('error') else (0,np.zeros((1,3)),np.zeros(1))
    ok('joined frame by frame',r.get('how')=='frame by frame',json.dumps(r));ok('24 seconds became about 15.6',14.6<d<16.2,d);ok('no quiet spot longer than a breath',quiet(e[:-50])<.75,quiet(e[:-50]))
    ok('the flash at the end of each clip is gone',not (px.min(1)>200).any(),int((px.min(1)>200).sum()));said=(e>.13).sum()/50;ok('no pop',e[-15:].max()<.09,e[-15:].max())
    r=join(p,U,None,'/tmp/trim0.mp4');d,px,e=look('/tmp/trim0.mp4');ok('every other video: joined whole, as before',r.get('how')=='frame by frame' and 23.8<d<24.3,(r,d));whole=sum((e[k*400:k*400+390]>.13).sum() for k in range(3))/50;ok('every word is still there',abs(said-whole)<.15,(said,whole))
    r=join(p,U,[40,40,30],'/tmp/trim2.mp4');d,_,_=look('/tmp/trim2.mp4');ok('not sure where her words are: nothing is cut',23.8<d<24.3,d)
    r=join(p,U,W,'/tmp/trim3.mp4',live=True);d,px,e=look('/tmp/trim3.mp4') if not r.get('error') else (0,np.zeros((1,3)),np.zeros(1));ok('the older recorder leaves the quiet out too, or refuses',(r.get('how')=='recorded live' and 14.4<d<17 and abs((e>.13).sum()/50-whole)<.5) or 'free' in (r.get('error') or ''),(json.dumps(r),d))
    # the rule by itself
    rule=re.search(r'function vdTalk\(.*?\n\}',open(root+'/hq/index.html').read(),re.S).group(0)
    T=p.evaluate("()=>{"+rule+"""const f=(runs,n=400,room=.02)=>{const l=new Float32Array(n).fill(room);for(const[a,b,v]of runs)for(let i=a;i<b;i++)l[i]=v;return l;},t=(l,w,x)=>{const k=vdTalk(l,l.length/50,w,x);return[+k.from.toFixed(2),+k.to.toFixed(2)];};
      return{silent:t(f([]),6),none:t(f([[50,300,.2]]),0),toEnd:t(f([[10,398,.2]]),18),soft:t(f([[50,200,.2],[205,240,.06]]),10),pop:t(f([[50,200,.2],[395,399,.3]]),8),pause:t(f([[50,120,.2],[180,260,.2]]),9),last:t(f([[30,130,.2]]),6,true)}}""")
    ok('rules: silent or unknown stays whole; talk to the end only loses the flash; soft last word, pauses and pops',T=={'silent':[0,8],'none':[0,8],'toEnd':[0,8],'soft':[.86,5.15],'pop':[.86,4.35],'pause':[.86,5.55],'last':[.46,3.5]},T)
    if os.environ.get('ANN'):
        r=join(p,['A/ann0.mp4','A/ann1.mp4','A/ann2.mp4'],[13,16,6],os.environ.get('OUT','/tmp/ann.mp4'));print('ANN',r,look(os.environ.get('OUT','/tmp/ann.mp4'))[0])
    b.close()
assert not bad,bad
