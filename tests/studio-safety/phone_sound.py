"""Talking clips are joined one voice at a time (found on a real Android phone, Dec 23 2026: all three talked at once). Runs the phone test page with free sample clips,
then runs it with the fix taken out, to prove the studio's own sound check refuses it."""
import functools,http.server,os,threading
from playwright.sync_api import sync_playwright
root=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'));studio=open(root+'/hq/index.html').read()
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=root));threading.Thread(target=srv.serve_forever,daemon=True).start()
broken=studio
for a,b in (("v.pause(); try{ v.currentTime=0; }catch(e){} vids.push(v); }","vids.push(v); }"),("await wait(vdRewind([...vids,...over.map(q=>q.v)]));",""),("k.gain.value=0;","k.gain.value=1;"),("k.gain.value=vids[i]===v?1:0;","k.gain.value=1;")):
    assert broken.count(a)==1,a;broken=broken.replace(a,b)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for name,page,want in (('fixed',studio,True),('without the fix',broken,False)):
        p=b.new_page();p.route('**/hq/index.html',(lambda body:lambda r:r.fulfill(content_type='text/html',body=body))(page));p.goto(f'http://127.0.0.1:{srv.server_port}/hq/phone-test/index.html')
        for t in (('three','show') if want else ('three',)):
            p.wait_for_selector(f'#go-{t}:not([disabled])');p.click(f'#go-{t}');p.wait_for_function(f'R.{t}&&(R.{t}.check||R.{t}.error)',timeout=90000);r=p.evaluate(f'R.{t}')
            if not want: assert "sound didn't come out right" in (r.get('error') or ''),(name,t,r);continue
            assert not r.get('error'),r;assert r['check']['sound']=='ok',(name,t,r);assert r['check']['picture']=='ok',r
        print('PASS',name,'· one voice at a time' if want else '· the studio refuses to save it');p.close()
    b.close()
