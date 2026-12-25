# A member's own voices: ElevenLabs and Google keys, picked, heard, saved and used in an episode. The two companies are played by this test, so nothing is spent.
# Also: her keys go to the company they belong to and nowhere else, not even into our own requests, the database, the address or the page's log.
from t import *
EL='sk_el_PRETEND_1234567890'; GG='AIzaPRETEND_GOOGLE_1234'
import struct,math
def wav(): n=16000; return b'RIFF'+struct.pack('<I',36+n*2)+b'WAVEfmt '+struct.pack('<IHHIIHH',16,1,1,16000,32000,2,16)+b'data'+struct.pack('<I',n*2)+b''.join(struct.pack('<h',int(9000*math.sin(i/6))) for i in range(n))
class V(P):
    mode='ok'
    def __init__(s,*a,**k): s.seen=[]; s.log=[]; super().__init__(*a,**k); s.p.on('console',lambda m:s.log.append(m.text))
    def rt(s,r):
        q=r.request; u=q.url; s.seen.append((u,json.dumps(q.headers),q.post_data or ''))
        if 'api.elevenlabs.io' in u:
            if s.mode=='bad': return r.fulfill(status=401,json={'detail':{'status':'invalid_api_key','message':'no'}})
            if s.mode=='broke': return r.fulfill(status=401,json={'detail':{'status':'quota_exceeded','message':'quota'}})
            if u.endswith('/voices'): return r.fulfill(json={'voices':[{'voice_id':'stock1','name':'Stock Sara','category':'premade','labels':{'gender':'female'},'preview_url':''},{'voice_id':'mine1','name':'My Own Voice','category':'cloned','labels':{},'preview_url':''}]})
            return r.fulfill(content_type='audio/wav',body=wav())
        if 'generativelanguage' in u: return r.fulfill(json={'candidates':[{'content':{'parts':[{'inlineData':{'mimeType':'audio/L16;rate=24000','data':base64.b64encode(wav()[44:]).decode()}}]}}]})
        return super().rt(r)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/google-chrome'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    for phone in (False,True):
        tag='phone ' if phone else 'desktop '; d=seed(); d['story_series'][0]['cast_list']=d['story_series'][0]['cast_list'][:1]; d['story_series'][0]['film_tool']='Story Panels'; x=V(b,phone,d,hash='#story'); p=x.p; T=lambda n:p.wait_for_timeout(n*1000); T(.8)
        x.ev("(async()=>{sr.cur=sr.list[0];srGo('cast')})()"); T(.6); p.locator('#sr button',has_text='Pick her voice').click(); T(.3); p.locator('.vc-box .chip',has_text='My ElevenLabs voices').click(); T(.2); t=p.inner_text('.vc-box'); ok(tag+'says where the voice is exact and where it is only close','exact voice is used in moving pictures' in t and 'close, not the same' in t and 'permission' in t)
        p.fill('.vc-key input','short'); p.locator('.vc-key button',has_text='Save').click(); T(.2); ok(tag+'half a key is refused',x.ev("elKeyGet()")==''); p.fill('.vc-key input',EL); p.locator('.vc-key button',has_text='Save').click(); T(.6)
        names=p.locator('.vc-opt b').all_inner_texts(); ok(tag+'her voices are listed, her own first',names==['My Own Voice ⭐','Stock Sara'],names); p.locator('.vc-opt button').first.click(); T(.2); p.locator('.vc-box button',has_text='say the sample line').click(); T(.6); ok(tag+'she can hear it',any('/text-to-speech/mine1' in q[0] for q in x.seen)); p.locator('.vc-box button',has_text="Save Ama's voice").click(); T(.8)
        v=x.ev("DB.characters.find(c=>c.name==='Ama').voice"); ok(tag+'saved on the character, without the key',v['provider']=='eleven' and v['voice']=='el:mine1' and EL not in json.dumps(v),v); p.reload(); T(1.5); ok(tag+'still there after a refresh',x.ev("(sr.chars.find(c=>c.name==='Ama').voice||{}).voice")=='el:mine1' and x.ev('elKeyGet()')==EL)
        x.ev("(async()=>{sr.cur=sr.list[0];sr.ep=1;await srLoadScenes();srGo('film')})()"); T(.8); ok(tag+'moving pictures are ready with only that key',p.locator('.sr-foot .sr-btn').first.is_enabled() and p.locator('#srVoiceNeed').count()==0); x.seen.clear(); x.ev("(async()=>{const v=srVoiceFor('Ama');window.O=await vcSpeak('Hi there',v.voice,v.direction)})()"); T(.5); q=[z for z in x.seen if 'elevenlabs' in z[0]]; ok(tag+'the episode speaks with that exact voice',len(q)==1 and '/text-to-speech/mine1' in q[0][0] and 'Hi there' in q[0][2],q)
        for m,want in (('bad',"key didn't work"),('broke','out of credits')): x.mode=m; r=p.evaluate("vcSpeak('x','el:mine1','').then(()=>'spoke',e=>vcErr(e))"); ok(tag+f'plain words when the key is {m}',want in r,r)
        x.mode='ok'; x.ev(f"vcKeySet('{GG}')"); r=p.evaluate("vcSpeak('x','Kore','warm').then(u=>u.slice(0,5))"); ok(tag+'Google voices still work',r=='blob:'); g=[z for z in x.seen if 'generativelanguage' in z[0]]; ok(tag+'the Google key is never in an address',g and all(GG not in z[0] for z in g))
        x.ev("swCall({action:'status'});ssCall({action:'credit'}).catch(()=>{});walCall({action:'wallet'}).catch(()=>{})"); T(.8); other=[z[0][:90] for z in x.seen if ('elevenlabs' not in z[0] and EL in ''.join(z)) or ('generativelanguage' not in z[0] and GG in ''.join(z))]; ok(tag+'neither key goes anywhere else',not other,other); ok(tag+'neither key is in the page log or the database',not any(EL in m or GG in m for m in x.log) and EL not in x.ev('JSON.stringify(DB)') and GG not in x.ev('JSON.stringify(DB)'))
        ok(tag+'keys belong to the signed-in member only',x.ev("Object.keys(localStorage).filter(k=>/eleven|gemini/.test(k)).every(k=>k.endsWith('_u1'))")); ok(tag+'no page errors',not x.errs,x.errs); x.ctx.close()
    b.close()
print(sum(res),'of',len(res))
