"""A whole Story Room episode, really put together by the studio's own code, from free sample clips: 8 and 12 scenes, different voices, captions, title
and ending card, on a browser slowed down like a busy phone. The finished file is then opened with ffmpeg and checked: length, size, picture order,
every voice in its own place, nothing extra, nothing frozen. Also: closing the page halfway, a clip with no sound, a clip that won't load, moving
pictures with saved voices, an ad ending, and the older way. Chrome on Linux has no AAC encoder, so ffmpeg stands in for it."""
import subprocess,tempfile,re as _re
from t import *
from joining_enc import JS,enc
import numpy as np
D=tempfile.mkdtemp(); FQ=[330,440,550,660,770,880,990,1100,1210,1320,1430,1540]
def ff(*a): subprocess.run(['ffmpeg','-v','error','-y',*a],check=True)
COL=['red','green','blue','yellow','purple','orange','cyan','magenta','white','gray','brown','pink']
def clip(i,secs=8,sound=True):
    # Beeps like words: on 0.35s, off 0.15s, from 0.6s to secs-1. A different pitch for each scene.
    f=f'{D}/c{i}{"" if sound else "q"}.mp4'
    if not os.path.exists(f):
        a=['-f','lavfi','-i',f"color={COL[i]}:s=720x1280:r=24:d={secs}[a];color=black:s=120x120:r=24:d={secs}[b];[a][b]overlay=x='mod(t*90,600)':y=200"]
        a+=['-f','lavfi','-i',f"aevalsrc='{'0.4*sin(2*PI*%d*t)*between(mod(t,0.5),0,0.35)*between(t,0.6,%s)'%(FQ[i],secs-1) if sound else '0'}':s=48000:d={secs}",'-shortest','-c:v','libx264','-preset','ultrafast','-pix_fmt','yuv420p','-c:a','aac',f]
        ff(*a)
    return open(f,'rb').read()
def voice(i,secs): # scene 2's voice is four times quieter, and has to come out as loud as the others
    f=f'{D}/v{i}.wav'; ff('-f','lavfi','-i',f"aevalsrc='{0.1 if i==1 else 0.4}*sin(2*PI*{FQ[i]}*t)*between(mod(t,0.5),0,0.35)':s=24000:d={secs}",f); return base64.b64encode(open(f,'rb').read()).decode()
def pcm(f): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','8000','-f','f32le','-'],capture_output=True).stdout,dtype=np.float32)
def loud(a,fq,t0,t1):
    s=a[int(t0*8000):int(t1*8000)]; n=len(s); k=np.arange(n)/8000; return abs((s*np.exp(-2j*np.pi*fq*k)).sum())*2/n
def frame(f,t,w=72,h=128):
    r=subprocess.run(['ffmpeg','-v','error','-ss',str(t),'-i',f,'-frames:v','1','-vf','scale=%d:%d'%(w,h),'-f','rawvideo','-pix_fmt','rgb24','-'],capture_output=True).stdout; return np.frombuffer(r,dtype=np.uint8).reshape(h,w,3)
def main():
    n=int(os.environ.get('SCENES','0'))
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
        def ep(n,**k):
            d=seed(); d['story_series'][0].update(title='The Long Walk Home',choices={'genre':['Drama'],**k.get('ch',{})},cast_list=[dict(name='Ama',role='Lead',about='x',look='x',gender='woman'),dict(name='Nova',role='Lead',about='x',look='x',gender='woman')])
            d['story_scenes']=[dict(id=f's{i}',series_id='s1',episode=1,n=i+1,place='Porch',who='Ama' if i%2 else 'Nova',line=f'This is line number {i+1}, and every word of it has to be there.',action='talks',picture_prompt='p',film_prompt='f',picture_path=f'pic{i}',filmed=True,clip_path=f'clip{i}' if not k.get('pics') else None,picture_check=None,film_fix=[]) for i in range(n)]
            x=P(b,True,d,hash='#home'); p=x.p; p.expose_function('__aac',enc); p.evaluate(JS)
            clips={f'clip{i}':base64.b64encode(k['clip'](i) if 'clip' in k else clip(i)).decode() for i in range(n)} if not k.get('pics') else {}
            p.evaluate("""([c,n])=>{const B=(b,t)=>{const a=Uint8Array.from(atob(b),q=>q.charCodeAt(0));return URL.createObjectURL(new Blob([a],{type:t}))};const U={};for(const k in c)U[k]=B(c[k],'video/mp4');const C=['red','green','blue','yellow','purple','orange','cyan','magenta','white','gray','brown','pink'];
              for(let i=0;i<n;i++){const v=document.createElement('canvas');v.width=720;v.height=1280;const g=v.getContext('2d');g.fillStyle=C[i];g.fillRect(0,0,720,1280);U['pic'+i]=v.toDataURL('image/jpeg');}
              window.U=U;sb.storage.from=()=>({createSignedUrl:async q=>({data:U[q]?{signedUrl:U[q]}:null,error:U[q]?null:{message:'gone'}}),upload:async()=>({error:null}),remove:async()=>({})});}""",[clips,n])
            p.evaluate("(async()=>{location.hash='#story';})()"); p.wait_for_timeout(900); p.evaluate("(async()=>{sr.cur=sr.list[0];sr.ep=1;await srLoadScenes();})()"); p.wait_for_timeout(400); return x
        RUN="""o=>{window.R=null;window.SAY=[];window.PG=[];srRender(sr.cur,srEp(),{status:t=>SAY.push(t),progress:q=>PG.push(q)},o).then(async r=>{const q=await fetch(r.url).then(z=>z.blob());const f=new FileReader();f.onload=()=>{window.R={...r,size:q.size,data:f.result.split(',')[1]}};f.readAsDataURL(q)},e=>{window.R={err:e.user||String(e&&e.stack||e)}});}"""
        def go(x,o,slow=1,wait=600000):
            if slow>1: x.ctx.new_cdp_session(x.p).send('Emulation.setCPUThrottlingRate',{'rate':slow})
            t0=time.time(); x.p.evaluate(RUN,o); x.p.wait_for_function('window.R',timeout=wait); r=x.p.evaluate('R'); r['took']=round(time.time()-t0); f=None
            if r.get('data'): f=f'{D}/out.mp4'; open(f,'wb').write(base64.b64decode(r.pop('data')))
            return r,f
        def film(tag,r,f,n,clip_s=None,at=None,v0=.6,v1=7.0,end=2.6,start=2.2):
            if r.get('err'): ok(tag+': finished',False,r); return
            # Real clips: the quiet before the first word and after the last is cut (Dec 26). Beeps run from 0.6 to 6.85 of 8 seconds, so 0.46 to 7.2 stays; the last scene holds a little longer.
            cut,more=0,0
            if clip_s is None: cut,more,clip_s=.46,.55,6.74; ok(tag+': the quiet around the words is left out',abs(r['seconds']-(start+n*clip_s+more+end))<.25,r['seconds'])
            at=at or (lambda i:start+i*clip_s)
            q=json.loads(subprocess.run(['ffprobe','-v','error','-show_streams','-show_format','-of','json',f],capture_output=True).stdout); V=next(s for s in q['streams'] if s['codec_type']=='video'); A=next(s for s in q['streams'] if s['codec_type']=='audio'); total=start+n*clip_s+more+end
            ok(tag+f': {r["how"]}, {float(q["format"]["duration"]):.1f}s, {r["size"]/1e6:.0f} MB, took {r["took"]}s',r['how']=='frame by frame' and abs(float(q['format']['duration'])-total)<.4 and V['codec_name']=='h264' and (V['width'],V['height'])==(720,1280) and A['codec_name']=='aac',(r,total,q['format']))
            a=pcm(f); lo=[]; ex=[]
            for i in range(n):
                s=at(i)-cut; on=min(loud(a,FQ[i],s+w,s+w+.3) for w in (1.02,2.02,3.02,int(v1)-.98)); lo.append(on); ex.append(max(loud(a,FQ[j],s+.6,s+v1) for j in range(n) if j!=i))
            ok(tag+': every voice is whole and in its own scene',(min(lo)>.1 and max(lo)/min(lo)<1.08) if tag=='moving pictures' else min(lo)>.2,[round(q,2) for q in lo]); ok(tag+': no voice over another',max(ex)<.03,[round(q,3) for q in ex])
            ok(tag+': quiet title and ending',np.abs(a[:int((start)*8000)]).max(initial=0)<.02 and np.abs(a[int((total-end+.1)*8000):]).max(initial=0)<.02)
            px=lambda t:frame(f,t)[90:95,5:10].reshape(-1,3).mean(0); rgb=dict(red=(254,0,0),green=(0,128,0),blue=(0,0,254),yellow=(254,254,0),purple=(128,0,128),orange=(254,165,0),cyan=(0,254,254),magenta=(254,0,254),white=(254,254,254),gray=(128,128,128),brown=(165,42,42),pink=(254,192,203))
            bad=[i for i in range(n) for t in (.5,clip_s/2,clip_s-.2) if np.abs(px(at(i)+t)-np.array(rgb[COL[i]])).max()>45]; ok(tag+': pictures in the right order, start, middle and end of each scene',not bad,(bad,[px(at(i)+1).round().tolist() for i in bad[:2]]))
            cap=[]
            for i in range(n): z=frame(f,at(i)+clip_s/2,360,640)[440:580,30:330]; cap.append((int((z.min(2)>225).sum()),int((z.max(2)<40).sum())))
            ok(tag+': words on screen in every scene',all(q[0]>300 and q[1]>300 for q in cap),cap)
            t=frame(f,1).astype(int); e=frame(f,total-1).astype(int); ok(tag+': title card and ending card',all(q[:40,30:40].mean((0,1))[0]<90 and q[:40,30:40].mean((0,1))[1]<40 for q in (t,e)) and (t[50:90].min(2)>180).sum()>20 and (e[50:90].min(2)>180).sum()>20,(t[:40,30:40].mean((0,1)),e[:40,30:40].mean((0,1))))
            fz=subprocess.run(['ffmpeg','-hide_banner','-ss',str(start),'-t',str(n*clip_s+more),'-i',f,'-vf','freezedetect=n=0.0005:d=0.5','-map','0:v','-f','null','-'],capture_output=True).stderr.decode(); return re.findall(r'freeze_duration: ([\d.]+)',fz)
        # 1. eight scenes on a normal phone, twelve on a very slow one
        for n,slow in ((8,1),(12,6)):
            x=ep(n); r,f=go(x,{'clips':True},slow); fz=film(f'{n} scenes, {"slow phone" if slow>1 else "good phone"}',r,f,n); ok(f'{n} scenes: nothing frozen',fz==[],fz); ok(f'{n} scenes: progress moves, no page errors',x.ev('PG[PG.length-1]>.9') and not x.errs,x.errs)
            if n==8: subprocess.run(['cp',f,'/tmp/episode_sample.mp4'])
            x.ctx.close()
        # 2. she leaves halfway, then comes back
        x=ep(3); x.p.evaluate("setTimeout(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))},2500)"); r,_=go(x,{'clips':True}); ok('leaving the page: stops, says why, nothing called finished','Keep this page open and in front' in r.get('err','') and x.ev("!DB.story_series[0].choices.videos"),r)
        x.p.evaluate("Object.defineProperty(document,'hidden',{value:false,configurable:true})"); r,f=go(x,{'clips':True}); film('trying again after leaving',r,f,3); x.ctx.close()
        # 3. a talking scene with no sound, and a clip that won't come
        x=ep(3,clip=lambda i:clip(i,8,i!=1)); r,_=go(x,{'clips':True}); ok('a silent talking clip is pointed out before it is used',"can't hear any talking in scene 2" in r.get('err',''),r); r,_=go(x,{'clips':True}); ok('her choice to use it anyway',r.get('how')=='frame by frame',r); x.p.evaluate("sr.scenes[2].clip_path='missing';DB.story_scenes[2].clip_path='missing'"); r,_=go(x,{'clips':True}); ok("a clip that can't be opened: says which one","Scene 3's clip could not be opened" in r.get('err',''),r); x.ctx.close()
        # 4. moving pictures with saved voices
        x=ep(4,pics=True); vs=[voice(i,3.0) for i in range(4)]; x.p.evaluate("v=>{window.CNT=0;vcSpeak=async t=>{CNT++;const n=+/number (\\d+)/.exec(t)[1]-1;const a=Uint8Array.from(atob(v[n]),q=>q.charCodeAt(0));return URL.createObjectURL(new Blob([a],{type:'audio/wav'}))}}",vs); r,f=go(x,{})
        film('moving pictures',r,f,4,3.8,lambda i:2.2+i*3.8,v1=3.2); r,f=go(x,{}); ok('moving pictures: lines already recorded are not recorded again',x.ev('CNT')==4 and r.get('how')=='frame by frame',x.ev('CNT')); x.ctx.close()
        # 5. an ad ends on the business card
        x=ep(2,ch={'ad_card':dict(on=True,name='Shine Maids',phone='555-0100',area='Orlando')}); r,f=go(x,{'clips':True}); ok('ad: opens on the first scene, ends on the business',r.get('how')=='frame by frame' and abs(r['seconds']-20)<.2 and (frame(f,.5)[90:95,5:10].reshape(-1,3).mean(0)>[200,-1,-1]).all() and frame(f,18.5)[:40,30:40].mean((0,1))[2]>50,r); x.ctx.close()
        # 6. a browser without the first way records it live, or says so. It never saves a broken one
        x=ep(2); x.p.evaluate("window.VideoEncoder=undefined"); r,f=go(x,{'clips':True}); ok('older way: whole, or a plain message',r.get('how')=='recorded live' or 'Your clips are saved' in r.get('err',''),r); print('   older way said:',r.get('how') or r.get('err')); x.ctx.close()
        b.close()
    print(sum(res),'of',len(res))
if __name__=='__main__': main()
