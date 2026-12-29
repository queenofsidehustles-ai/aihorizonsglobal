# Three ways to share a My World video: no talking, voiceover (really mixed in the browser), talks to the camera (Dec 28 2026).
import t,subprocess,tempfile
from t import *
D=tempfile.mkdtemp(); film=D+'/film.mp4'; wav=D+'/v.wav'
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','lavfi','-i','testsrc=size=720x1280:rate=30:duration=6','-f','lavfi','-i','sine=frequency=300:duration=6','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-shortest',film],check=True)
subprocess.run(['ffmpeg','-loglevel','error','-y','-f','lavfi','-i','sine=frequency=1500:duration=3','-ar','24000','-ac','1','-c:a','pcm_s16le','-map_metadata','-1','-fflags','+bitexact',wav],check=True)
MP4='data:video/mp4;base64,'+base64.b64encode(open(film,'rb').read()).decode(); WAV=base64.b64encode(open(wav,'rb').read()).decode()
# Chrome on Linux has no AAC encoder: ffmpeg stands in for it (same as joining.py).
JS=r'''(()=>{class AE{constructor(o){this.o=o;this.p=[];this.state="unconfigured";}static async isConfigSupported(c){return{supported:c.codec==="mp4a.40.2",config:c};}
configure(c){this.c=c;this.state="configured";}encode(a){const n=a.numberOfFrames,ch=a.numberOfChannels,out=new Float32Array(n*ch);for(let c=0;c<ch;c++){const d=new Float32Array(n);a.copyTo(d,{planeIndex:c,format:"f32-planar"});for(let i=0;i<n;i++)out[i*ch+c]=d[i];}this.p.push(out);}
async flush(){const t=this.p.reduce((a,x)=>a+x.length,0),all=new Float32Array(t);let i=0;for(const x of this.p){all.set(x,i);i+=x.length;}const b=new Uint8Array(all.buffer);let s="";for(let k=0;k<b.length;k+=32768)s+=String.fromCharCode(...b.subarray(k,k+32768));const f=await window.__aac(btoa(s),this.c.sampleRate,this.c.numberOfChannels);let ts=0;f.forEach((q,k)=>{const d=Uint8Array.from(atob(q),c=>c.charCodeAt(0));this.o.output({byteLength:d.length,timestamp:ts,type:"key",copyTo(x){x.set(d);}},k?{}:{decoderConfig:{}});ts+=1024/this.c.sampleRate*1e6;});}close(){this.state="closed";}}window.AudioEncoder=AE;})();'''
def enc(b,rate,ch):
    r=subprocess.run(['ffmpeg','-v','error','-f','f32le','-ar',str(rate),'-ac',str(ch),'-i','-','-c:a','aac','-b:a','160k','-f','adts','-'],input=base64.b64decode(b),capture_output=True).stdout;out=[];i=0
    while i+7<=len(r):
        n=((r[i+3]&3)<<11)|(r[i+4]<<3)|(r[i+5]>>5);h=7 if r[i+1]&1 else 9;out.append(base64.b64encode(r[i+h:i+n]).decode());i+=n
    return out
base=P.rt
def rt(s,r):
    b=json.loads(r.request.post_data or '{}') if '/functions/v1/' in r.request.url and r.request.method=='POST' else {}
    if '/functions/v1/studio-make' in r.request.url and b.get('action')=='check': s.calls.append(('studio-make',b)); return r.fulfill(status=200,content_type='application/json',body=json.dumps({'status':'done','url':MP4,'shoot_id':'shF','job_id':b.get('job_id')}))
    return base(s,r)
P.rt=rt
PATCH="""()=>{ const old=sb.functions.invoke; window.INV=[]; sb.functions.invoke=async(f,o)=>{ const b=o&&o.body||{}; INV.push([f,b]); if(b.action==='world_ready_status') return {data:{world_ready:true},error:null}; if(f==='studio-influencer') return {data:{enabled:true,project:null,character_voice:{provider:'google',voice:'Kore',model:'gemini-3.8-flash-tts',name:'Kore'}},error:null}; return old(f,o); };
 const rp=sb.rpc; sb.rpc=async(n,a)=>n==='dc_world_read'?{data:{slots:[{slot:'closet',active:true,approved:{id:'11111111-1111-4111-8111-111111111111',path:'x.png'}}]},error:null}:n==='dc_world_ready_pending'?{data:null,error:null}:rp(n,a); keySet('dc_gemini_key','k'); }"""
def go(x,id,first=False):
    if first: x.ev("("+PATCH+")()")
    x.ev("location.hash='#ready/"+id+"'"); x.p.wait_for_timeout(2500)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--autoplay-policy=no-user-gesture-required'])
    for phone in (False,True):
        tag='phone ' if phone else 'desk '; d=seed(); d['characters'][0]['voice']=dict(provider='google',voice='Kore',model='gemini-3.8-flash-tts')
        d['characters']=d['characters'][:1]; d['make_jobs'].append(dict(id='jf',user_id='u1',character_id='c1',mode='ready',changes='world-pack-with-me',status='done',result_path='r/x',created_at='2026-12-28T00:00:00Z'))
        x=P(b,phone,d); p=x.p; x.ev("location.hash='#ready'"); p.wait_for_timeout(2000); p.expose_function('__aac',enc); p.evaluate(JS); go(x,'world-pack-with-me',True)
        try: p.wait_for_selector('.rd-say',timeout=15000)
        except Exception: print(p.inner_text('#rdBox')[:600])
        ok(tag+'three choices, no talking first',p.locator('.rd-say [data-say]').count()==3 and p.get_attribute('.rd-say [data-say=none]','aria-pressed')=='true')
        ok(tag+'no talking keeps the page as it was',p.locator('[data-ready-stage=influencer]').count()==0 and p.locator('.rd-foot').count()==1)
        p.click('.rd-say [data-say=talk]'); p.wait_for_selector('select[aria-label="Choose what the character is doing"]',timeout=20000)
        m=p.locator('select[aria-label="Choose what the character is doing"] option').all_inner_texts()
        ok(tag+'talking opens the talking steps with its own action first',m[0]=='What this video is about' and '✨ Surprise me' in m and len(m)==7,m)
        go(x,'world-kente-day'); p.wait_for_selector('.rd-say'); p.click('.rd-say [data-say=talk]'); p.get_by_text('happens away from home').wait_for(timeout=15000); ok(tag+'away from home needs no room',p.locator('select[aria-label="Choose saved location"]').count()==0)
        go(x,'world-the-unboxing-ritual'); p.wait_for_selector('.rd-say'); ok(tag+'product video: voiceover, and talking goes to Product Video',p.locator('.rd-say [data-say]').count()==2 and p.locator('.rd-say [data-product-studio]').count()==1)
        go(x,'world-mic-check'); p.wait_for_timeout(1500); ok(tag+'talking templates are unchanged',p.locator('.rd-say').count()==0)
        go(x,'world-pack-with-me'); p.wait_for_selector('.rd-say'); p.click('.rd-say [data-say=voice]'); p.wait_for_selector('[data-filmed]',timeout=20000); p.click('[data-filmed]'); p.wait_for_selector('.rd-voice textarea',timeout=40000)
        p.fill('.rd-voice textarea','I never travel without these three little things and a good pair of sunglasses')
        x.ev("DCVoiceAudio.synthesize=async()=>"+json.dumps(WAV)+";void 0"); p.locator('.rd-voice button',has_text='Record').click(); p.wait_for_selector('.rd-voice audio')
        ok(tag+'her words are kept',x.ev("Object.keys(localStorage).filter(k=>k.startsWith('dc_say_')).some(k=>localStorage[k].includes('sunglasses'))"))
        if phone: p.screenshot(path='/tmp/say-phone.png'); 
        p.locator('.rd-voice button',has_text='Put it on my video').click()
        try: p.wait_for_selector('.rd-voice video',timeout=90000)
        except Exception: print('NOTE',p.inner_text('.rd-voice').replace(chr(10),' | '))
        z=p.evaluate("""async()=>{ const v=document.querySelector('.rd-voice video'); if(!v) return null; const ab=await (await fetch(v.src)).arrayBuffer(), ac=new OfflineAudioContext(1,48000,48000), a=await ac.decodeAudioData(ab), d=a.getChannelData(0), sr=a.sampleRate; const amp=(f,t)=>{ let c=0,s=0,n=Math.floor(sr*.5),o=Math.floor(t*sr); for(let i=0;i<n;i++){ const w=2*Math.PI*f*i/sr; c+=d[o+i]*Math.cos(w); s+=d[o+i]*Math.sin(w);} return 2*Math.hypot(c,s)/n; }; return {dur:a.duration,v1:amp(1500,1.5),f1:amp(300,1.5),v2:amp(1500,4.6),f2:amp(300,4.6)}; }""")
        ok(tag+'the voice is on the video, and its own sound drops under it, then comes back',z and abs(z['dur']-6)<.4 and z['v1']>.05 and z['f2']>.05 and z['f1']<z['f2']*.35 and z['v2']<.01,z)
        ok(tag+'nothing was filmed or paid',not x.starts() and not [q for q in x.ev('INV') if q[1].get('action') in('start','quote')])
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print('ALL PASS' if all(res) else f'{sum(res)} of {len(res)}')
