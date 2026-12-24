"""Every kind of joined video on a phone that can't keep up (the browser is slowed 8 times): right pictures, right voices, no freezes, right length.
A busy Android phone gave stuttering talking reels and a late ending on Dec 23 2026. Runs the phone test page with free sample clips. Chrome on Linux has no
AAC encoder, so ffmpeg stands in for it; everything else is the studio's own code."""
import base64,functools,http.server,os,re,subprocess,threading
from playwright.sync_api import sync_playwright
root=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'))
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
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    p=b.new_page();errs=[];p.on('pageerror',lambda e:errs.append(str(e)));p.expose_function('__aac',enc);p.add_init_script(JS)
    p.goto(f'http://127.0.0.1:{srv.server_port}/hq/phone-test/index.html');p.wait_for_selector('#go-three:not([disabled])');p.context.new_cdp_session(p).send('Emulation.setCPUThrottlingRate',{'rate':8})
    for t,secs in WANT.items():
        p.wait_for_selector(f'#go-{t}:not([disabled])',timeout=60000);p.click(f'#go-{t}');p.wait_for_function(f'R.{t}&&(R.{t}.check||R.{t}.error)',timeout=180000);r=p.evaluate(f'R.{t}');assert not r.get('error'),(t,r)
        assert r['how']=='frame by frame' and r['ext']=='mp4' and r['check']['picture']=='ok' and abs(r['check']['seconds']-secs)<.4 and (r['check']['sound']=='ok' or 'silent expected' in r['check']['sound']),(t,r)
        d=p.evaluate("async t=>{const b=await(await fetch(document.getElementById('go-'+t).parentElement.querySelector('video').src)).blob();return new Promise(y=>{const f=new FileReader();f.onload=()=>y(f.result.split(',')[1]);f.readAsDataURL(b)})}",t)
        q=subprocess.run(['ffmpeg','-hide_banner','-i','-','-vf','freezedetect=n=0.0005:d=0.4','-map','0:v','-f','null','-'],input=base64.b64decode(d),capture_output=True).stderr.decode();fz=re.findall(r'freeze_duration: ([\d.]+)',q);assert not fz,(t,'froze',fz)
        print('PASS',t,r['check']['seconds'],'s, no freezes, took',r['took'],'s on a slow phone')
    assert not errs,errs;b.close()
