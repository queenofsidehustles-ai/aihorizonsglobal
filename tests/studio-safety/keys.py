# Unassigned legacy keys must never follow the first member to sign in.
from t import *
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'))
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '; W=lambda s:p.wait_for_timeout(s*1000)
        x=P(b,phone,key=False,ls={'dc_kie_key':'kie-old-1234567890','dc_gemini_key':'gem-old-1234567890'}); p=x.p; W(.6)
        ok(tag+'legacy keys never assigned',x.ev("kieKeyGet()")=='' and x.ev("vcKeyGet()")=='')
        ok(tag+'old shared copies are gone',x.ev("localStorage.getItem('dc_kie_key')===null && localStorage.getItem('dc_gemini_key')===null"))
        ok(tag+'no legacy copies under member ID',x.ev("!localStorage.dc_kie_key_u1 && !localStorage.dc_gemini_key_u1"))
        x.ev("keySet(KIE_KEY,'kie-one-1234567890');vcKeySet('gem-one-1234567890')")
        x.ev("sessionStorage.T_UID='u2'"); p.reload(); p.wait_for_selector('#app:not([hidden])'); W(.6)
        ok(tag+'another member on the same browser has no key',x.ev("kieKeyGet()")=='' and x.ev("vcKeyGet()")=='')
        x.ev("vcKeySet('gem-two-1234567890')"); ok(tag+"member 2's own key is hers",x.ev("vcKeyGet()")=='gem-two-1234567890')
        x.ev("sessionStorage.T_UID='u1'"); p.reload(); p.wait_for_selector('#app:not([hidden])'); W(.6)
        ok(tag+'member 1 back: still has her keys, not member 2s',x.ev("kieKeyGet()")=='kie-one-1234567890' and x.ev("vcKeyGet()")=='gem-one-1234567890')
        x.ev("vcKeySet('')"); ok(tag+'removing her key removes only hers',x.ev("vcKeyGet()")=='' and x.ev("localStorage.getItem('dc_gemini_key_u2')")=='gem-two-1234567890')
        ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
