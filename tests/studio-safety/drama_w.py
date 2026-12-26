# The pretend member who pays with credits. Shared by drama.py and story4.py.
from t import *
PR={'budget':3,'gpt':12,'pro':14,'veo':23,'ready':93,'picture_markup':1.5,'video_markup':1.5,'per_second':{'5':31},'character':{'budget':10,'gpt':25}}
class W(P): # a member who pays with credits
    bal=200
    def rt(s,r):
        if '/functions/v1/studio-make' in r.request.url and json.loads(r.request.post_data or '{}').get('action')=='wallet': return r.fulfill(json=dict(ok=True,on=True,balance=s.bal,packs=[],history=[],own_key_ok=False,prices=PR))
        return super().rt(r)
WRITE="""()=>{const old=swCall;window.SAVE=1;window.NEW='New title';swCall=async b=>{ if(b.action!=='write_series') return old(b); window.SENT=b; window.MID=JSON.parse(JSON.stringify(DB.story_series.find(z=>z.id===b.series_id)));
 await new Promise(r=>setTimeout(r,300)); if(window.LOST) throw Error('net'); if(!SAVE) return {error:"The writer didn't finish this time."}; const r=DB.story_series.find(z=>z.id===b.series_id); Object.assign(r,{status:'written',title:NEW,logline:'L',story:'S',cast_list:[{name:'Ama',role:'Lead',about:'x',look:'A woman',gender:'woman'}],episodes:[{n:1,title:'One',hook:'h',cliffhanger:'c'},{n:2,title:'Two',hook:'h',cliffhanger:'c'}]}); return {ok:true}; };}"""
