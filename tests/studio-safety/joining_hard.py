"""The worst cases when joining, on the phone test page with free sample clips:
1. a phone that loses pictures even at the slowest speed: nothing may be skipped or frozen;
2. the first way dies halfway: the backup must start every player, close-ups too, from the beginning;
3. a backup recording that lost a part, or froze: refused with a plain message, never saved as finished."""
import base64,functools,http.server,json,os,re,subprocess,threading
from playwright.sync_api import sync_playwright
root=os.environ.get('ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'))
JS=r'''(()=>{class AE{constructor(o){this.o=o;this.p=[];this.state="unconfigured";}static async isConfigSupported(c){return{supported:c.codec==="mp4a.40.2",config:c};}
configure(c){this.c=c;this.state="configured";}encode(a){const n=a.numberOfFrames,ch=a.numberOfChannels,out=new Float32Array(n*ch);for(let c=0;c<ch;c++){const d=new Float32Array(n);a.copyTo(d,{planeIndex:c,format:"f32-planar"});for(let i=0;i<n;i++)out[i*ch+c]=d[i];}this.p.push(out);}
async flush(){const t=this.p.reduce((a,x)=>a+x.length,0),all=new Float32Array(t);let i=0;for(const x of this.p){all.set(x,i);i+=x.length;}const b=new Uint8Array(all.buffer);let s="";for(let k=0;k<b.length;k+=32768)s+=String.fromCharCode(...b.subarray(k,k+32768));const f=await window.__aac(btoa(s),this.c.sampleRate,this.c.numberOfChannels);let ts=0;f.forEach((q,k)=>{const d=Uint8Array.from(atob(q),c=>c.charCodeAt(0));this.o.output({byteLength:d.length,timestamp:ts,type:"key",copyTo(x){x.set(d);}},k?{}:{decoderConfig:{}});ts+=1024/this.c.sampleRate*1e6;});}close(){this.state="closed";}}window.AudioEncoder=AE;})();'''
def enc(b,rate,ch):
    r=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(rate),'-ac',str(ch),'-i','-','-c:a','aac','-b:a','160k','-f','adts','-'],input=base64.b64decode(b),capture_output=True).stdout;out=[];i=0
    while i+7<=len(r):
        n=((r[i+3]&3)<<11)|(r[i+4]<<3)|(r[i+5]>>5);h=7 if r[i+1]&1 else 9;out.append(base64.b64encode(r[i+h:i+n]).decode());i+=n
    return out
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=root));threading.Thread(target=srv.serve_forever,daemon=True).start()
WANT=dict(three=24,show=15,silent=15,combo=16.3)
SKIP="""(()=>{const f=HTMLVideoElement.prototype.requestVideoFrameCallback;let at=0;HTMLVideoElement.prototype.requestVideoFrameCallback=function(cb){const v=this,go=(n,m)=>{const t=performance.now();if(!v.paused&&t-at<900)return f.call(v,go);at=t;cb(n,m);};return f.call(v,go);};})();"""
DIE="""(()=>{let n=0;const e=VideoEncoder.prototype.encode;VideoEncoder.prototype.encode=function(...a){if(++n>300)throw Error('encoder died');return e.apply(this,a);};
window.__vids=[];const src=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'src');Object.defineProperty(HTMLMediaElement.prototype,'src',{get:src.get,set(x){if(this.tagName==='VIDEO'&&!window.__vids.includes(this))window.__vids.push(this);src.set.call(this,x);}});
const s=MediaRecorder.prototype.start;MediaRecorder.prototype.start=function(...a){window.__at=window.__vids.filter(v=>v.src&&!v.isConnected).map(v=>[v.currentTime,v.playbackRate,!!v.onseeked]);return s.apply(this,a);};})();"""
NOENC="delete window.VideoEncoder;"
SHORT="const _s=MediaRecorder.prototype.start;MediaRecorder.prototype.start=function(...a){_s.apply(this,a);setTimeout(()=>{try{this.pause();}catch{}},6000);};"
STALL="const _s=MediaRecorder.prototype.start;MediaRecorder.prototype.start=function(...a){_s.apply(this,a);setTimeout(()=>{const t=performance.now();while(performance.now()-t<2500);},5000);};"
bad=[]
def say(ok,name,more=''):
    print('PASS' if ok else 'FAIL',name,more,flush=True)
    if not ok: bad.append(name)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    def page(js):
        p=b.new_page();p.expose_function('__aac',enc);p.add_init_script(JS);p.add_init_script(js);p.goto(f'http://127.0.0.1:{srv.server_port}/hq/phone-test/index.html');p.wait_for_selector('#go-three:not([disabled])');return p
    def run(p,t):
        p.click(f'#go-{t}');p.wait_for_function(f'R.{t}&&(R.{t}.check||R.{t}.error)',timeout=280000);return p.evaluate(f'R.{t}')
    only=os.environ.get('ONLY','')
    if only in('','skip'): # the close-up samples themselves stand still for up to 0.27s
        p=page(SKIP)
        for t,secs in WANT.items():
            r=run(p,t)
            if r.get('error'): say(False,'skipping phone '+t,r['error']);continue
            d=p.evaluate("async t=>{const b=await(await fetch(document.getElementById('go-'+t).parentElement.querySelector('video').src)).blob();return new Promise(y=>{const f=new FileReader();f.onload=()=>y(f.result.split(',')[1]);f.readAsDataURL(b)})}",t);raw=base64.b64decode(d);open('/tmp/_join.mp4','wb').write(raw)
            at=[float(x['pts_time']) for x in json.loads(subprocess.run(['ffprobe','-v','error','-of','json','-select_streams','v','-show_entries','packet=pts_time','/tmp/_join.mp4'],capture_output=True,text=True).stdout)['packets']];gap=max(y-x for x,y in zip(at,at[1:]))
            q=subprocess.run(['ffmpeg','-hide_banner','-i','/tmp/_join.mp4','-vf','freezedetect=n=0.0005:d=0.3','-map','0:v','-f','null','-'],capture_output=True).stderr.decode();fz=re.findall(r'freeze_start: ([\d.]+)[\s\S]*?freeze_duration: ([\d.]+)',q)
            say(r.get('how')=='frame by frame' and r['check']['picture']=='ok' and gap<.15 and not fz and abs(r['check']['seconds']-secs)<.4,'skipping phone '+t,f"biggest gap {gap:.2f}s, freezes {fz}, took {r['took']}s")
        p.close()
    if only in('','die'):
        p=page(DIE);r=run(p,'show');at=p.evaluate('window.__at')
        say(not r.get('error') and at and len(at)>=3 and all(t<.05 and rate==1 and not cb for t,rate,cb in at),'backup starts every player from the beginning',str(at)+' '+str(r.get('error') or r['check']));p.close()
    if only in('','refuse'):
        for name,js in (('cut short',SHORT),('frozen',STALL)):
            for t in ('three','silent','combo'):
                p=page(NOENC+js);r=run(p,t);say('too busy' in (r.get('error') or '') and 'saved' in r['error'],f'backup {name} is refused: {t}',str(r.get('error') or r.get('check')));p.close()
    b.close()
assert not bad,bad
