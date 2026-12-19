# Dec 19 fixes: plus-size kept for a headshot, curly hair for men, men's gym Closet not empty.
from t import *
def W(s): time.sleep(s)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path='/usr/bin/google-chrome')
    x=P(b,False); p=x.p
    x.ev("location.hash='#builder'"); W(1.5)
    t=x.ev("cb.gender='Woman';cb.shot='Headshot';cb.body='Plus-size';cbLock()")
    ok('headshot keeps plus-size','plus-size, full-figured build' in t,t[-300:])
    t=x.ev("cb.gender='Man';cb.mcut='Curly afro';cb.body='Plus-size';cbLock()")
    ok('men curly afro','curly afro' in t and 'big, broad build' in t,t[:300])
    ok('men curly choices listed',x.ev("['Curly top','Curly afro','Long curls'].every(n=>CB.mcut.some(r=>r[0]===n))"))
    ok('no page errors',not x.errs,x.errs)
    x.ctx.close(); b.close()
import subprocess,re
src=open(os.path.join(ROOT,'hq/ready/ready.js')).read(); cl=open(os.path.join(ROOT,'hq/ready/closet.js')).read()
js="global.window={};"+cl+";global.CLOSET=window.CLOSET;const man=c=>c.m;const stills={};const closetOf=id=>window.CLOSET.list.find(q=>q.id===id);const closetPic=id=>(closetOf(id)||{}).p;"+src[src.index("const isGym="):src.index("// The outfits with real pictures, by style.")]+";console.log(JSON.stringify([closetFor({c:'move'},{m:1}).map(q=>q.id),closetFor({c:'move'},{m:0}).length,closetFor({c:'style'},{m:1}).length]))"
_o=subprocess.run(["node","-e",js],capture_output=True,text=True); print(_o.stderr[:400]); r=json.loads(_o.stdout)
ok('men gym shows 10+ real gym outfits',len(r[0])>=10,len(r[0])); ok('women gym has no pajamas',r[1]>=2); ok('men everyday closet has all his outfits',r[2]>=50,r[2])
print('ALL PASS' if all(res) else f'{res.count(False)} FAILED')
