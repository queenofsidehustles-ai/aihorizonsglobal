"""The finished lip combo is a real MP4, checked by its bytes and by ffprobe, not by its name. Uses the phone test page and free sample clips.
Chrome here has no AAC encoder, which is the browser that used to save WebM. The second run hides the video encoder, for browsers without one."""
import base64,functools,http.server,json,os,subprocess,sys,tempfile,threading
from playwright.sync_api import sync_playwright
root=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=root));threading.Thread(target=srv.serve_forever,daemon=True).start()
def probe(f,*a): return json.loads(subprocess.run(['ffprobe','-v','error','-of','json',*a,f],capture_output=True,text=True,check=True).stdout)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for name,hide in (('video encoder',False),('recorder only',True)):
        p=b.new_page(viewport=dict(width=390,height=844));errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
        if hide: p.add_init_script('delete window.VideoEncoder')
        p.goto(f'http://127.0.0.1:{srv.server_port}/hq/phone-test/index.html');p.wait_for_selector('#go-combo:not([disabled])');p.click('#go-combo')
        p.wait_for_function("R.combo&&(R.combo.check||R.combo.error)",timeout=90000);r=p.evaluate('R.combo');assert not r.get('error'),r
        assert r['ext']=='mp4' and r['phone'] and r['check']['picture']=='ok' and r['check']['size']=='720x1280',r
        data=base64.b64decode(p.evaluate("""async()=>{const b=await(await fetch(document.querySelector('section:last-of-type video,video').src)).blob();return new Promise(y=>{const f=new FileReader();f.onload=()=>y(f.result.split(',')[1]);f.readAsDataURL(b);});}"""))
        assert data[4:8]==b'ftyp','not an MP4 inside'
        with tempfile.NamedTemporaryFile(suffix='.bin') as t: # no .mp4 name to help it
            t.write(data);t.flush();q=probe(t.name,'-show_streams','-show_format');v=[s for s in q['streams'] if s['codec_type']=='video'][0]
            assert 'mp4' in q['format']['format_name'] and v['codec_name']=='h264' and '420p' in v['pix_fmt'] and (v['width'],v['height'])==(720,1280),v
            # Two live-recorded pictures can fall in the same 1/30 s. That is fine to play, but it made this check fail now and then, so times are kept as they are.
            assert not subprocess.run(['ffmpeg','-v','error','-i',t.name,'-fps_mode','passthrough','-enc_time_base','1:90000','-f','null','-'],capture_output=True,text=True).stderr
            at=[float(x['pts_time']) for x in probe(t.name,'-select_streams','v','-show_entries','packet=pts_time')['packets']];at.sort();assert all(b>a for a,b in zip(at,at[1:])),'every picture has its own moment'
            assert 15.5<at[-1]<17.5,'nothing cut off at the end'
            if not hide:
                a=[s for s in q['streams'] if s['codec_type']=='audio'];assert a and a[0]['codec_name']=='aac' and 15.5<float(q['format']['duration'])<17
                assert data.index(b'moov')<data.index(b'mdat'),'starts before it is fully downloaded'
        assert not errs,errs;print('PASS',name,'real MP4 ·',v['codec_name'],v['profile'],q['format']['duration'][:5],'s',round(len(data)/1e6,1),'MB');p.close()
    b.close()
